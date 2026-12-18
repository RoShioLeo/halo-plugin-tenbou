"""Synthetic images and local OpenAI-compatible responses only."""
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import unittest
from io import BytesIO
from threading import Thread
from urllib.request import Request,urlopen
from urllib.error import HTTPError
from PIL import Image
from serve import create
from vision import Config,normalize,ReaderError

sample={'hand':['1m','2m','3m','4m','0m','6m','7p','8p','9p','1s','1s'],
        'win':10,'uncertain':[4],'melds':[{'type':'pon','tiles':['7z']*3}]}

class Mock(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass
    def do_POST(self):
        payload=json.loads(self.rfile.read(int(self.headers['Content-Length'])))
        self.server.request_data=(self.path,self.headers['Authorization'],payload)
        body=json.dumps({'choices':[{'message':{'content':self.server.reply}}]}).encode()
        self.send_response(200)
        self.send_header('Content-Type','application/json')
        self.end_headers()
        self.wfile.write(body)

@contextmanager
def service(server):
    thread=Thread(target=server.serve_forever,daemon=True)
    thread.start()
    try:
        yield server
    finally:
        server.shutdown()
        server.server_close()
        thread.join()

def mock():
    s=ThreadingHTTPServer(('127.0.0.1',0),Mock)
    s.reply=json.dumps(sample)
    return s

def fake_config(server):
    return Config('http://127.0.0.1:'+str(server.server_port)+'/v1','mock-vision','server-test-only')

class TestVision(unittest.TestCase):
    def test_unsafe_origin(self):
        for u in ['http://model.example','https://a:b@model.example','https://model.example?key=1']:
            with self.assertRaises(ReaderError):
                _=Config(u,'vision','test').endpoint

    def test_unknown(self):
        hand=normalize({'hand':['z1',None,'invalid','0p'],'win':42})
        self.assertEqual(hand['hand'],['z1',None,None,'p0'])
        self.assertEqual(hand['uncertain'],[1,2])
        self.assertIsNone(hand['win'])
        for invalid in [{},{'hand':[]},{'hand':['1s']*19},{'hand':['1p'],'melds':[{'type':'kan','tiles':['1s']*3}]}]:
            with self.assertRaises(ReaderError):
                normalize(invalid)

    def test_proxy(self):
        with service(mock()) as m, service(create(fake_config(m),0)) as s:
            buf=BytesIO()
            Image.new('RGB',(1024,152),'white').save(buf,format='JPEG')
            base='http://'+s.host
            def post(data,origin=base):
                request=Request(base+'/api/recognize',data=data,headers={
                    'Content-Type':'image/jpeg','X-Tenbou':'photo','Origin':origin})
                with urlopen(request,timeout=3) as r:
                    return json.load(r)
            with urlopen(base+'/api/status',timeout=3) as r:
                self.assertEqual(json.load(r),{'ready':True})
            with self.assertRaises(HTTPError) as e:
                post(buf.getvalue(),'https://other.example')
            self.assertEqual(e.exception.code,403)
            with self.assertRaises(HTTPError):
                post(b'bad image')
            self.assertFalse(hasattr(m,'request_data'))
            self.assertEqual(post(buf.getvalue()),normalize(sample))
            path,auth,payload=m.request_data
            self.assertEqual(path,'/v1/chat/completions')
            self.assertEqual(auth,'Bearer server-test-only')
            self.assertTrue(payload['messages'][1]['content'][1]['image_url']['url'].startswith('data:image/jpeg;base64,'))
            m.reply='malformed'
            with self.assertRaises(HTTPError) as e:
                post(buf.getvalue())
            self.assertNotIn(b'server-test-only',e.exception.read())

if __name__=='__main__':
    unittest.main()

