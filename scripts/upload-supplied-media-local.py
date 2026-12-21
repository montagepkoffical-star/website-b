"""Upload reviewed product files to the WEBSITE-B-Containers local Supabase stack.

Reads the service token from the running Docker container without printing or
persisting it. Run from my-app: python scripts/upload-supplied-media-local.py
"""
from pathlib import Path
import json
import mimetypes
import subprocess
import urllib.error
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
FILES = ROOT / 'public' / 'product-media'
CONTAINER = 'supabase_storage_WEBSITE-B-Containers'
API = 'http://127.0.0.1:56321/storage/v1/object/product-media/supplied/'

def service_key():
    result = subprocess.run(['docker', 'inspect', CONTAINER], check=True, capture_output=True, text=True)
    env = dict(entry.split('=', 1) for entry in json.loads(result.stdout)[0]['Config']['Env'] if '=' in entry)
    return env['SERVICE_KEY']

def main():
    token = service_key()
    files = sorted(p for p in FILES.iterdir() if p.is_file())
    for index, path in enumerate(files, 1):
        kind = mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
        request = urllib.request.Request(
            API + path.name,
            data=path.read_bytes(),
            headers={'apikey': token, 'Authorization': 'Bearer ' + token,
                     'Content-Type': kind, 'x-upsert': 'true'},
            method='POST',
        )
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                response.read()
        except urllib.error.HTTPError as error:
            raise RuntimeError(f'Upload failed for {path.name}: HTTP {error.code} {error.read()[:200]!r}') from error
        if index % 25 == 0 or index == len(files):
            print(f'Uploaded {index}/{len(files)} files')

if __name__ == '__main__': main()
