from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import os
os.chdir(Path(__file__).resolve().parents[1]/'out')
class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path=urlsplit(self.path).path
        target=Path('.'+path)
        if not target.is_file() and not target.is_dir() and target.with_suffix('.html').exists():
            self.path=path+'.html'
        return super().do_GET()
ThreadingHTTPServer(('127.0.0.1',4173),Handler).serve_forever()
