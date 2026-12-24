from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import os
os.chdir(Path(__file__).resolve().parents[1]/'out')
class Handler(SimpleHTTPRequestHandler):
    def _rewrite(self):
        path=urlsplit(self.path).path
        target=Path('.'+path)
        if path != '/' and not target.is_file() and target.with_suffix('.html').is_file():
            self.path=path.rstrip('/')+'.html'
    def do_GET(self):
        self._rewrite()
        return super().do_GET()
    def do_HEAD(self):
        self._rewrite()
        return super().do_HEAD()
ThreadingHTTPServer(('127.0.0.1',4173),Handler).serve_forever()
