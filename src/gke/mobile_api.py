"""Token-authenticated HTTP API for the GKE Android companion app."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread, Lock
from datetime import datetime, timezone
import hmac, json, os, uuid
from gke.concept_network import build_concept_network

ROOT=Path(__file__).resolve().parents[2]
REPORTS=ROOT/'reports'; JOBS={}; LOCK=Lock()
API_TOKEN=os.environ.get('GKE_API_TOKEN','')
if not API_TOKEN:
    secret_file=Path.home()/'.config'/'gke'/'mobile_api.env'
    if secret_file.exists():
        for line in secret_file.read_text(encoding='utf-8').splitlines():
            if line.startswith('GKE_API_TOKEN='):
                API_TOKEN=line.split('=',1)[1].strip()
                break

def run_network_job(job_id, cfg):
    with LOCK: JOBS[job_id]['status']='running'
    try:
        result=build_concept_network(cfg['top_k'],cfg['min_edge_frequency'],cfg['max_edges'],cfg.get('start_year'),cfg.get('end_year'))
        with LOCK: JOBS[job_id].update(status='completed',result=result,finished_at=datetime.now(timezone.utc).isoformat())
    except Exception as exc:
        with LOCK: JOBS[job_id].update(status='failed',error=str(exc),finished_at=datetime.now(timezone.utc).isoformat())

class Handler(BaseHTTPRequestHandler):
    def _send(self,status,payload):
        body=json.dumps(payload,ensure_ascii=False).encode(); self.send_response(status); self.send_header('Content-Type','application/json; charset=utf-8'); self.send_header('Content-Length',str(len(body))); self.send_header('Cache-Control','no-store'); self.send_header('Access-Control-Allow-Headers','Content-Type, Authorization'); self.send_header('Access-Control-Allow-Methods','GET,POST,OPTIONS'); self.end_headers(); self.wfile.write(body)
    def _send_text(self,status,body,content_type):
        data=body.encode('utf-8') if isinstance(body,str) else body
        self.send_response(status); self.send_header('Content-Type',content_type); self.send_header('Content-Length',str(len(data))); self.send_header('Cache-Control','no-store'); self.send_header('X-Content-Type-Options','nosniff'); self.send_header('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; connect-src 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'"); self.end_headers(); self.wfile.write(data)
    def _authorized(self):
        supplied=self.headers.get('Authorization','')
        expected='Bearer '+API_TOKEN
        return bool(API_TOKEN) and hmac.compare_digest(supplied.encode(),expected.encode())
    def do_OPTIONS(self): self._send(204,{})
    def do_GET(self):
        if self.path=='/api/health': self._send(200,{'ok':True,'service':'Global Knowledge Engine','api_version':'1.1','authentication_required':True}); return
        if not self._authorized(): self._send(401,{'error':'unauthorized'}); return
        if self.path.startswith('/api/jobs/'):
            jid=self.path.rsplit('/',1)[-1]
            with LOCK: job=JOBS.get(jid)
            if job:
                # Keep polling responses small; the generated network is fetched separately.
                payload={k:v for k,v in job.items() if k!='result'}
                if job.get('status')=='completed': payload['result_summary']=job.get('result')
                self._send(200,payload)
            else: self._send(404,{'error':'job_not_found'})
        elif self.path=='/api/historical-presence':
            p=REPORTS/'historical_presence_timeline.json'
            if not p.exists(): self._send(404,{'error':'historical_presence_not_found','message':'Build the historical presence report first.'})
            else:
                try: self._send(200,json.loads(p.read_text(encoding='utf-8')))
                except (OSError,json.JSONDecodeError): self._send(500,{'error':'historical_presence_unavailable'})
        elif self.path=='/api/historical-presence/dashboard':
            p=REPORTS/'historical_presence_dashboard.html'
            if not p.exists(): self._send(404,{'error':'historical_dashboard_not_found','message':'Build the historical presence dashboard first.'})
            else:
                try: self._send_text(200,p.read_text(encoding='utf-8'),'text/html; charset=utf-8')
                except OSError: self._send(500,{'error':'historical_dashboard_unavailable'})
        elif self.path=='/api/network/latest':
            p=REPORTS/'global_concept_network.json'
            if not p.exists(): self._send(404,{'error':'network_not_found','message':'Build a network first.'})
            else:
                try: self._send(200,json.loads(p.read_text(encoding='utf-8')))
                except (OSError,json.JSONDecodeError): self._send(500,{'error':'network_unavailable'})
        else: self._send(404,{'error':'not_found'})
    def do_POST(self):
        if not self._authorized(): self._send(401,{'error':'unauthorized'}); return
        if self.path!='/api/network': self._send(404,{'error':'not_found'}); return
        try:
            n=int(self.headers.get('Content-Length','0'))
            if n>16384: self._send(413,{'error':'request_too_large'}); return
            cfg=json.loads(self.rfile.read(n) or b'{}')
            top=int(cfg.get('top_k',100)); edge=int(cfg.get('min_edge_frequency',2)); max_edges=int(cfg.get('max_edges',5000))
            start=cfg.get('start_year'); end=cfg.get('end_year')
            start=None if start in (None,'') else int(start); end=None if end in (None,'') else int(end)
            if not 1<=top<=1000 or not 1<=edge<=100000 or not 1<=max_edges<=50000: raise ValueError('top_k: 1..1000, min_edge_frequency: 1..100000, max_edges: 1..50000')
            if start is not None and end is not None and start>end: raise ValueError('start_year must be <= end_year')
            if (start is not None and abs(start)>3000) or (end is not None and abs(end)>3000): raise ValueError('Supported signed year range is -3000..3000')
            cfg={'top_k':top,'min_edge_frequency':edge,'max_edges':max_edges,'start_year':start,'end_year':end}
            jid=uuid.uuid4().hex[:12]; job={'job_id':jid,'status':'queued','config':cfg,'created_at':datetime.now(timezone.utc).isoformat()}
            with LOCK: JOBS[jid]=job
            Thread(target=run_network_job,args=(jid,cfg),daemon=True).start()
            self._send(202,job)
        except (ValueError,TypeError,json.JSONDecodeError) as exc: self._send(400,{'error':'invalid_config','message':str(exc)})
    def log_message(self,*args): pass

def serve(host='127.0.0.1',port=8765):
    if not API_TOKEN or len(API_TOKEN)<32:
        raise SystemExit('Set GKE_API_TOKEN to a random secret of at least 32 characters before starting the mobile API.')
    print(f'GKE mobile API listening on {host}:{port}; bearer-token authentication enabled. Use HTTPS or a trusted private tunnel off-device.',flush=True)
    ThreadingHTTPServer((host,port),Handler).serve_forever()
