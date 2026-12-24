import json,re,sys,time,threading,urllib.parse
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from qiskit import qasm3
from qiskit.providers.basic_provider import BasicSimulator
from qiskit_ibm_runtime.fake_provider import FakeFez,FakePhoenix
from qiskit_ibm_runtime.utils.utils import is_isa_circuit
import os,qiskit_ibm_runtime
P=os.path.join(os.path.dirname(qiskit_ibm_runtime.__file__),'fake_provider','backends','')
B={'ibm_fez':('fez',FakeFez().target),'ibm_phoenix':('phoenix',FakePhoenix().target)}
KEY='mock-key-for-testing-only-0123456789abcdef01';CRN='crn:v1:bluemix:public:quantum-computing:us-east:a/abc123:11111111-2222:​:'.replace('\u200b','')
jobs={};LOG=[];ctl={'fail429':0}
def runjob(j):
    time.sleep(.5);
    if j['st']!='Queued':return
    j['st']='Running';time.sleep(.6)
    if j['st']!='Running':return
    try:
        q,_,shots=j['p']['params']['pubs'][0];ids=sorted({int(x) for x in re.findall(r'\$(\d+)',q)})
        n=B[j['p']['backend']][1].num_qubits;reg=lambda size,m:re.sub(r'\$(\d+)',lambda k:f'q[{m(int(k[1]))}]',q).replace('include "stdgates.inc";',f'include "stdgates.inc";\nqubit[{size}] q;')
        msg=is_isa_circuit(qasm3.loads(reg(n,lambda i:i)),B[j['p']['backend']][1])
        if msg:j['st']='Failed';j['reason']='non-ISA: '+msg;return
        c=qasm3.loads(reg(len(ids),ids.index));mem=BasicSimulator().run(c,shots=shots,memory=True).result().get_memory()
        j['res']={'results':[{'data':{'c':{'samples':[x if x.startswith('0x') else hex(int(x.replace(' ',''),2)) for x in mem],'num_bits':c.num_clbits}},'metadata':{'circuit_metadata':{}}}],'metadata':{'version':2}};j['st']='Completed'
    except Exception as e:j['st']='Failed';j['reason']=str(e)[:200]
class H(BaseHTTPRequestHandler):
    def log_message(s,*a):pass
    def out(s,c,o=None):
        b=b'' if o is None else json.dumps(o).encode();s.send_response(c);s.send_header('Content-Length',str(len(b)));s.end_headers();s.wfile.write(b)
    def auth(s):
        ok=s.headers.get('Authorization')=='Bearer tok1' and s.headers.get('Service-CRN')==CRN and s.headers.get('IBM-API-Version')=='2026-04-15'
        if not ok:s.out(401,{'errors':[{'message':'bad auth'}]})
        return ok
    def do_POST(s):
        d=s.rfile.read(int(s.headers.get('Content-Length',0))).decode();p=s.path.split('?')[0]
        if p=='/identity/token':
            q=urllib.parse.parse_qs(d)
            return s.out(200,{'access_token':'tok1','expires_in':3600}) if q.get('apikey')==[KEY] and q['grant_type']==['urn:ibm:params:oauth:grant-type:apikey'] else s.out(400,{'errorMessage':'Provided API key could not be found.'})
        if p=='/v3/resources/search':return s.out(200,{'items':[{'crn':CRN,'name':'open-instance','service_plan_unique_id':'plan-open','doc':{'extensions':{'x':1}}}]})
        if not s.auth():return
        if p=='/api/v1/jobs':
            j=json.loads(d);LOG.append(j)
            if ctl['fail429']:ctl['fail429']-=1;return s.out(429,{'errors':[{'message':'slow'}]})
            assert j['program_id']=='sampler' and j['params']['version']==2
            i=f'job{len(jobs)}';jobs[i]={'p':j,'st':'Queued','reason':''};threading.Thread(target=runjob,args=(jobs[i],),daemon=True).start();return s.out(200,{'id':i,'backend':j['backend']})
        m=re.match(r'/api/v1/jobs/(\w+)/cancel',p)
        if m:
            j=jobs[m[1]]
            if j['st'] in('Completed','Failed'):return s.out(409,{})
            j['st']='Cancelled';return s.out(204)
        s.out(404,{})
    def do_GET(s):
        p=s.path.split('?')[0]
        if p=='/__log':return s.out(200,LOG)
        if p=='/__429':ctl['fail429']=1;return s.out(200,{})
        if p.startswith('/api/v1/plan-'):return s.out(200,{'overview_ui':{'en':{'display_name':'Open'}},'metadata':{'pricing':{'type':'free'}}})
        if not s.auth():return
        if p=='/api/v1/backends':return s.out(200,{'devices':[{'name':'ibm_fez','qubits':156,'status':{'name':'online'},'queue_length':12,'is_simulator':False,'processor_type':{'family':'Heron','revision':'2'},'clops':{'type':'x','value':195000}},{'name':'ibm_phoenix','qubits':120,'status':{'name':'paused','reason':'calibrating'},'queue_length':3,'processor_type':{'family':'Nighthawk','revision':'2'},'clops':None}]})
        if p=='/api/v1/instances/usage':return s.out(200,{'usage_consumed_seconds':37,'usage_limit_seconds':600,'usage_limit_reached':False,'usage_period':{'start_time':'2026-11-26','end_time':'2026-12-24'}})
        m=re.match(r'/api/v1/backends/(\w+)/(configuration|properties)$',p)
        if m and m[1] in B:b=B[m[1]][0];return s.out(200,json.load(open(P+f"{b}/{'conf' if m[2][0]=='c' else 'props'}_{b}.json")))
        m=re.match(r'/api/v1/jobs/(\w+)(/results|/metrics)?$',p)
        if m and m[1] in jobs:
            j=jobs[m[1]]
            if m[2]=='/results':return s.out(200,j['res']) if 'res' in j else s.out(204)
            if m[2]=='/metrics':return s.out(200,{'position_in_queue':4})
            return s.out(200,{'id':m[1],'state':{'status':j['st'],'reason':j['reason']},'status':j['st'],'usage':{'seconds':2} if j['st']=='Completed' else {}})
        s.out(404,{'errors':[{'message':'nope'}]})
ThreadingHTTPServer(('127.0.0.1',7099),H).serve_forever()
