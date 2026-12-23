import json, threading, unittest, tempfile
from http.server import ThreadingHTTPServer
from urllib.request import urlopen, Request
from urllib.error import HTTPError
from pathlib import Path
import gke.mobile_api as api

class MobileApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        api.API_TOKEN='test-token-that-is-long-enough-for-tests-123456'
        cls.server=ThreadingHTTPServer(('127.0.0.1',0),api.Handler)
        cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True); cls.thread.start()
        cls.base=f'http://127.0.0.1:{cls.server.server_port}'
    @classmethod
    def tearDownClass(cls): cls.server.shutdown(); cls.server.server_close()
    def test_health_is_public_and_reports_auth(self):
        with urlopen(self.base+'/api/health') as r:
            d=json.loads(r.read()); self.assertTrue(d['ok']); self.assertTrue(d['authentication_required'])
    def test_network_requires_bearer_token(self):
        req=Request(self.base+'/api/network',data=b'{"top_k":2}',headers={'Content-Type':'application/json'},method='POST')
        with self.assertRaises(HTTPError) as e: urlopen(req)
        self.assertEqual(e.exception.code,401)
    def test_latest_network_requires_auth(self):
        with self.assertRaises(HTTPError) as e: urlopen(self.base+'/api/network/latest')
        self.assertEqual(e.exception.code,401)
    def test_historical_presence_requires_auth(self):
        with self.assertRaises(HTTPError) as e: urlopen(self.base+'/api/historical-presence')
        self.assertEqual(e.exception.code,401)
    def test_historical_dashboard_serves_html(self):
        old=api.REPORTS
        with tempfile.TemporaryDirectory() as d:
            api.REPORTS=Path(d)
            (api.REPORTS/'historical_presence_dashboard.html').write_text('<html>GKE timeline</html>',encoding='utf8')
            req=Request(self.base+'/api/historical-presence/dashboard',headers={'Authorization':'Bearer '+api.API_TOKEN})
            with urlopen(req) as r:
                self.assertIn('text/html',r.headers.get('Content-Type',''))
                self.assertEqual(r.read().decode(),' <html>GKE timeline</html>'.strip())
        api.REPORTS=old
    def test_latest_network_serves_saved_graph(self):
        old=api.REPORTS
        with tempfile.TemporaryDirectory() as d:
            api.REPORTS=Path(d)
            (api.REPORTS/'global_concept_network.json').write_text(json.dumps({'nodes':[{'label':'Relativity'}],'edges':[]}),encoding='utf8')
            req=Request(self.base+'/api/network/latest',headers={'Authorization':'Bearer '+api.API_TOKEN})
            with urlopen(req) as r: self.assertEqual(json.loads(r.read())['nodes'][0]['label'],'Relativity')
        api.REPORTS=old
    def test_invalid_range_rejected_after_auth(self):
        req=Request(self.base+'/api/network',data=json.dumps({'start_year':2026,'end_year':-600}).encode(),headers={'Content-Type':'application/json','Authorization':'Bearer '+api.API_TOKEN},method='POST')
        with self.assertRaises(HTTPError) as e: urlopen(req)
        self.assertEqual(e.exception.code,400)
    def test_invalid_top_k_rejected_after_auth(self):
        req=Request(self.base+'/api/network',data=b'{"top_k":0}',headers={'Content-Type':'application/json','Authorization':'Bearer '+api.API_TOKEN},method='POST')
        with self.assertRaises(HTTPError) as e: urlopen(req)
        self.assertEqual(e.exception.code,400)

if __name__=='__main__': unittest.main()
