#!/usr/bin/env python3
"""Outbound HTTPS worker that bridges Cloudflare's mobile queue to the local GKE API."""
import json, os, time, hashlib, urllib.request, urllib.error
from pathlib import Path

CLOUD = os.environ.get('GKE_CLOUD_URL', 'https://gke-mobile.gke-global-knowledge.workers.dev').rstrip('/')
LOCAL = os.environ.get('GKE_LOCAL_URL', 'http://127.0.0.1:8765').rstrip('/')
TOKEN = os.environ.get('GKE_API_TOKEN', '')
if not TOKEN:
    secret_file = Path.home() / '.config' / 'gke' / 'mobile_api.env'
    if secret_file.exists():
        for line in secret_file.read_text(encoding='utf-8').splitlines():
            if line.startswith('GKE_API_TOKEN='):
                TOKEN = line.split('=', 1)[1].strip()
                break
UA = 'GKE-Cloud-Agent/1.0'

if len(TOKEN) < 32:
    raise SystemExit('GKE_API_TOKEN missing or too short')

def call(url, method='GET', payload=None, agent=False):
    data = None if payload is None else json.dumps(payload).encode()
    headers = {'User-Agent': UA, 'Accept': 'application/json'}
    if data is not None: headers['Content-Type'] = 'application/json'
    headers['X-GKE-Agent' if agent else 'Authorization'] = TOKEN if agent else 'Bearer ' + TOKEN
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=35) as res:
            return res.status, json.loads(res.read().decode())
    except urllib.error.HTTPError as exc:
        body = exc.read().decode(errors='replace')
        try: body = json.loads(body)
        except Exception: pass
        return exc.code, body

def fetch_local_dashboard():
    req = urllib.request.Request(f'{LOCAL}/api/historical-presence/dashboard', headers={
        'User-Agent': UA, 'Accept': 'text/html', 'Authorization': 'Bearer ' + TOKEN
    })
    with urllib.request.urlopen(req, timeout=60) as res:
        return res.read().decode('utf-8')

def verify_cloud_dashboard(expected_version):
    req = urllib.request.Request(f'{CLOUD}/api/historical-presence/dashboard', headers={
        'User-Agent': UA, 'Accept': 'text/html', 'Authorization': 'Bearer ' + TOKEN
    })
    with urllib.request.urlopen(req, timeout=60) as res:
        content = res.read()
        content_type = res.headers.get('Content-Type', '')
    actual = hashlib.sha256(content).hexdigest()
    if actual != expected_version or not content_type.startswith('text/html'):
        raise RuntimeError('cloud dashboard integrity or content-type verification failed')
    return len(content)

def sync_dashboard():
    try:
        html = fetch_local_dashboard()
        version = hashlib.sha256(html.encode('utf-8')).hexdigest()
        chunks = [html[i:i+8000] for i in range(0, len(html), 8000)] or ['']
        for index, chunk in enumerate(chunks):
            status, result = call(f'{CLOUD}/api/worker/historical-presence', 'POST', {
                'version': version, 'index': index, 'total': len(chunks),
                'content': chunk, 'content_type': 'text/html; charset=utf-8'
            }, True)
            if status != 200:
                raise RuntimeError(f'cloud dashboard upload HTTP {status}: {result}')
        verified_bytes = verify_cloud_dashboard(version)
        print(f'historical dashboard synced and verified: version={version[:12]}, chunks={len(chunks)}, bytes={verified_bytes}', flush=True)
        return version
    except Exception as exc:
        print(f'historical dashboard sync unavailable: {type(exc).__name__}: {exc}', flush=True)
        return None

def deliver_failure(job_id, message):
    try: call(f'{CLOUD}/api/worker/jobs/{job_id}/result', 'POST', {'status':'failed','error':str(message)[:900]}, True)
    except Exception: pass

def process(job):
    cloud_id = job['job_id']; cfg = job['config']
    status, local_job = call(f'{LOCAL}/api/network', 'POST', cfg)
    if status not in (200, 202):
        deliver_failure(cloud_id, f'local_api_{status}: {local_job}')
        return
    local_id = local_job['job_id']
    deadline = time.time() + 3600
    while time.time() < deadline:
        time.sleep(2)
        status, state = call(f'{LOCAL}/api/jobs/{local_id}')
        if status != 200:
            continue
        if state.get('status') == 'failed':
            deliver_failure(cloud_id, state.get('error', 'local_job_failed'))
            return
        if state.get('status') == 'completed':
            status, network = call(f'{LOCAL}/api/network/latest')
            if status != 200:
                deliver_failure(cloud_id, f'latest_network_{status}: {network}')
                return
            status, result = call(f'{CLOUD}/api/worker/jobs/{cloud_id}/result', 'POST', {'status':'completed','result':network}, True)
            if status != 200:
                print(f'cloud result delivery failed: HTTP {status} {result}', flush=True)
            else:
                print(f'completed cloud job {cloud_id}: {len(network.get("nodes", []))} nodes, {len(network.get("edges", []))} edges', flush=True)
            return
    deliver_failure(cloud_id, 'local_job_timeout_after_1h')

print(f'GKE cloud agent active: {CLOUD} -> {LOCAL}', flush=True)
last_dashboard_sync = 0
sync_dashboard()
while True:
    if time.time() - last_dashboard_sync >= 600:
        sync_dashboard()
        last_dashboard_sync = time.time()
    try:
        status, data = call(f'{CLOUD}/api/worker/next', agent=True)
        if status == 200 and data.get('job'):
            print(f'received cloud job {data["job"]["job_id"]}', flush=True)
            process(data['job'])
        elif status not in (200, 204):
            print(f'queue poll returned HTTP {status}: {data}', flush=True)
    except Exception as exc:
        print(f'agent connection error: {type(exc).__name__}: {exc}', flush=True)
    time.sleep(5)
