"""Local prototype. Bind to loopback only, never serve this directory."""
import argparse
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import BoundedSemaphore, Lock
from time import monotonic
from vision import Config, LIMIT, ReaderError, recognize

class App(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass

    def send(self,status,value):
        html=isinstance(value,bytes)
        body=value if html else json.dumps(value,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type',('text/html' if html else 'application/json')+'; charset=utf-8')
        self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('X-Frame-Options','DENY')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.headers.get('Host')!=self.server.host:
            return self.send(403,{})
        if self.path in ('/','/Tenbou.html'):
            return self.send(200,Path(__file__).with_name('Tenbou.html').read_bytes())
        if self.path=='/api/status':
            try:
                self.server.config.endpoint
                return self.send(200,{'ready':True})
            except (ReaderError,ValueError):
                return self.send(200,{'ready':False})
        self.send(404,{})

    def do_POST(self):
        s=self.server
        if self.path!='/api/recognize':
            return self.send(404,{})
        if (self.headers.get('Host')!=s.host or self.headers.get('Origin')!='http://'+s.host
                or self.headers.get('X-Tenbou')!='photo' or self.headers.get('Content-Type')!='image/jpeg'):
            return self.send(403,{'error':'请从点棒页面上传图片'})
        try:
            size=int(self.headers.get('Content-Length','0'))
        except ValueError:
            size=0
        if not 0<size<=LIMIT:
            return self.send(413,{'error':'图片需小于 5 MB'})
        if not s.busy.acquire(False):
            return self.send(429,{'error':'正在识别，请稍候'})
        try:
            with s.lock:
                s.uses=[stamp for stamp in s.uses if monotonic()-stamp<3600]
                if len(s.uses)>=30:
                    return self.send(429,{'error':'每小时最多识别 30 次'})
                s.uses.append(monotonic())
            self.connection.settimeout(15)
            data=self.rfile.read(size)
            result=recognize(s.config,data)
            self.send(200,result)
        except ReaderError as exc:
            self.send(422,{'error':str(exc)})
        except (ConnectionError,TimeoutError):
            pass
        except Exception:
            self.send(502,{'error':'识别失败，请检查服务端配置'})
        finally:
            s.busy.release()

def create(config,port):
    s=ThreadingHTTPServer(('127.0.0.1',port),App)
    s.host='127.0.0.1:'+str(s.server_port)
    s.busy=BoundedSemaphore(2)
    s.config=config
    s.lock=Lock()
    s.uses=[]
    return s

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--port',type=int,default=8726)
    server=create(Config.load(),cli.parse_args().port)
    print('Tenbou http://'+server.host+'/',flush=True)
    server.serve_forever()

