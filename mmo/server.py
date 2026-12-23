"""Private LAN prototype. Never trusts client position or HTML."""
from aiohttp import web, WSMsgType
from quests import init_quests, interact_quest
from npcs import npc_roster, interact_npc
from pathlib import Path
import asyncio, json, math, secrets, time, argparse, contextlib, os, hmac
ROOT = Path(__file__).parent / 'client'
WORLD = json.loads((ROOT / 'world.json').read_text())
OBSTACLES = WORLD['buildings'] + WORLD['barriers'] + WORLD.get('props', [])
TICK = .05
SPEED = 4.2
RUN_SPEED = 7.0
GRAVITY = 15.0
JUMP_SPEED = 5.4
LIMIT = 12
CODE = os.environ.get('GAME_ACCESS_CODE', '')
SCHEMA = json.loads((ROOT.parent / 'appearance-schema.json').read_text())
ATELIER = ROOT.parent.parent
COLORS = {'amber','crimson','steel','jade'}
RADIUS = .45
PLAYERS = web.AppKey('players', dict)

def clear(x,z):
    return abs(x) <= WORLD['size']/2-RADIUS and abs(z) <= WORLD['size']/2-RADIUS and all(
        abs(x-bx)>w/2+RADIUS or abs(z-bz)>d/2+RADIUS for bx,bz,w,d,_ in OBSTACLES)
def step(p,dt):
    p.setdefault('y',0.0); p.setdefault('vy',0.0)
    p.setdefault('kneeling',False); p.setdefault('running',False)
    dx,dz = p['move']
    norm = math.hypot(dx,dz)
    if norm > 1: dx,dz = dx/norm,dz/norm
    if p['kneeling']: dx=dz=0
    if math.hypot(dx,dz)>.01: p['yaw']=math.atan2(dx,dz)
    x,z = p['x'], p['z']
    sp = RUN_SPEED if p['running'] else SPEED
    if clear(x+dx*sp*dt,z): x+=dx*sp*dt
    if clear(x,z+dz*sp*dt): z+=dz*sp*dt
    moved=math.hypot(x-p['x'],z-p['z'])>.001
    p['x'],p['z']=x,z
    if p.get('jump_pending') and p['y']<=.001 and not p['kneeling']:
        p['vy']=JUMP_SPEED
    p['jump_pending']=False
    if p['y']>0 or p['vy']>0:
        p['vy']-=GRAVITY*dt
        p['y']+=p['vy']*dt
        if p['y']<=0: p['y']=p['vy']=0.0
    p['pose']='jump' if p['y']>0 else 'kneel' if p['kneeling'] else 'run' if moved and p['running'] else 'walk' if moved else 'idle'


def normalize_appearance(value):
    out = dict(SCHEMA['defaults'])
    if isinstance(value,dict):
        for k,r in SCHEMA['fields'].items():
            v=value.get(k)
            if type(v) in (float,int) and abs(v)<=1000000 and math.isfinite(v):
                out[k]=max(r['min'],min(r['max'],v))
        for k,options in SCHEMA['options'].items():
            v=value.get(k)
            if isinstance(v,str) and v in options: out[k]=v
    return out

def public(p, include_appearance):
    out={k:p[k] for k in ('id','name','color','x','z','yaw','y','pose')}
    if include_appearance: out['appearance']=p['appearance']
    return out

async def ticker(app):
    previous_roster=()
    while True:
        await asyncio.sleep(TICK)
        now=time.monotonic()
        players=list(app[PLAYERS].values())
        for p in players:
            if now-p['input_at']>.35: p['move']=(0,0)
            step(p,TICK)
        roster=tuple(p['id'] for p in players)
        packet=json.dumps({'type':'state','players':[public(p, roster!=previous_roster) for p in players]},ensure_ascii=False)
        previous_roster=roster
        async def send(p):
            try: await asyncio.wait_for(p['ws'].send_str(packet),.2)
            except (ConnectionError,asyncio.TimeoutError):
                await p['ws'].close()
        if players: await asyncio.gather(*(send(p) for p in players),return_exceptions=True)

async def connection(req):
    app=req.app
    if len(app[PLAYERS])>=LIMIT: raise web.HTTPServiceUnavailable(text='Сервер заполнен')
    origin=req.headers.get('Origin')
    if origin and origin not in ('http://'+req.host,'https://'+req.host):
        raise web.HTTPForbidden(text='Недопустимый Origin')
    ws=web.WebSocketResponse(heartbeat=20,max_msg_size=4096,compress=False)
    await ws.prepare(req)
    id=secrets.token_hex(6)
    p=None
    try:
        # handshake. Private LAN demo: no account system yet.
        first=await ws.receive(timeout=10)
        if first.type!=WSMsgType.TEXT: return ws
        try: d=json.loads(first.data)
        except (ValueError,TypeError): return ws
        if not isinstance(d,dict) or d.get('type')!='join': return ws
        if CODE:
            attempt=d.get('accessCode')
            if not isinstance(attempt,str) or len(attempt)>128 or not hmac.compare_digest(attempt.encode(),CODE.encode()):
                await ws.send_json({'type':'denied','message':'Неверный код доступа к сектору.'})
                return ws
        name=d.get('name')
        color=d.get('color')
        if not isinstance(name,str): name='Странник'
        name=' '.join(name.split())[:22] or 'Странник'
        if not isinstance(color,str) or color not in COLORS: color='amber'
        if len(app[PLAYERS])>=LIMIT: return ws
        x,z=WORLD['spawn']
        p={'id':id,'name':name,'color':color,'x':x,'z':z,'yaw':0,
           'appearance':normalize_appearance(d.get('appearance')),
           'y':0.0,'vy':0.0,'pose':'idle','kneeling':False,'running':False,
           'move':(0,0),'input_at':0,'chat_at':0,'rate_start':time.monotonic(),'count':0,'ws':ws}
        app[PLAYERS][id]=p
        await ws.send_json({'type':'welcome','id':id,'tick':TICK})
        await ws.send_json(init_quests(p))
        await ws.send_json(npc_roster())
        async for msg in ws:
            if msg.type!=WSMsgType.TEXT: continue
            now=time.monotonic()
            if now-p['rate_start']>=1: p['rate_start']=now; p['count']=0
            p['count']+=1
            if p['count']>60: await ws.close(code=1008); break
            try: d=json.loads(msg.data)
            except (ValueError,TypeError): continue
            if not isinstance(d,dict): continue
            if d.get('type')=='move':
                a,b=d.get('dx'),d.get('dz')
                if all(type(t) in (float,int) and abs(t)<=1 and math.isfinite(t) for t in (a,b)):
                    p['move']=(a,b);p['input_at']=now;p['running']=d.get('run') is True
                    if abs(a)+abs(b)>.01 and p['kneeling']: p['kneeling']=False
            elif d.get('type')=='action':
                action=d.get('action')
                if action=='jump' and p['y']<=.001 and not p['kneeling']: p['jump_pending']=True
                elif action=='kneel' and p['y']<=.001:
                    p['kneeling']=not p['kneeling'];p['move']=(0,0)
            elif d.get('type')=='quest':
                await ws.send_json(interact_quest(p,d.get('target')))
            elif d.get('type')=='npc':
                await ws.send_json(interact_npc(p,d.get('id'),d.get('choice')))
            elif d.get('type')=='chat':
                t=d.get('text')
                if isinstance(t,str) and now-p['chat_at']>=.6:
                    t=' '.join(t.split())[:200]
                    if t:
                        p['chat_at']=now
                        packet={'type':'chat','id':p['id'],'name':p['name'],'text':t}
                        await asyncio.gather(*(o['ws'].send_json(packet) for o in list(app[PLAYERS].values())),return_exceptions=True)
    except (asyncio.TimeoutError,ConnectionError): pass
    finally:
        if p: app[PLAYERS].pop(id,None)
        await ws.close()
    return ws

async def background(app):
    task=asyncio.create_task(ticker(app))
    yield
    task.cancel()
    with contextlib.suppress(asyncio.CancelledError): await task

def create_app():
    app=web.Application(client_max_size=16_384)
    app[PLAYERS]={}
    app.cleanup_ctx.append(background)
    app.router.add_get('/ws',connection)
    async def index(req): return web.FileResponse(ROOT/'index.html', headers={'Cache-Control':'no-cache, must-revalidate'})
    async def editor(req): return web.FileResponse(ATELIER/'index.html')
    async def health(req): return web.Response(text='ok')
    app.router.add_get('/',index)
    app.router.add_get('/health',health)
    app.router.add_get('/atelier/',editor)
    app.router.add_get('/atelier/v05/',editor)
    app.router.add_get('/atelier/v08/',editor)
    app.router.add_get('/atelier/v09/',editor)
    app.router.add_get('/atelier/v10/',editor)
    app.router.add_static('/atelier/v10/src',ATELIER/'src',show_index=False)
    app.router.add_static('/assets/v10',ROOT,show_index=False)
    app.router.add_static('/atelier/v09/src',ATELIER/'src',show_index=False)
    app.router.add_static('/assets/v09',ROOT,show_index=False)
    app.router.add_static('/atelier/v08/src',ATELIER/'src',show_index=False)
    app.router.add_static('/assets/v08',ROOT,show_index=False)
    app.router.add_static('/atelier/v07b/src',ATELIER/'src',show_index=False)
    app.router.add_static('/atelier/v07/src',ATELIER/'src',show_index=False)
    app.router.add_static('/atelier/v05/src',ATELIER/'src',show_index=False)
    app.router.add_static('/atelier/src',ATELIER/'src',show_index=False)
    app.router.add_static('/assets/v07b',ROOT,show_index=False)
    app.router.add_static('/assets/v07',ROOT,show_index=False)
    app.router.add_static('/assets/v06',ROOT,show_index=False)
    app.router.add_static('/assets/v05',ROOT,show_index=False)
    app.router.add_static('/assets/v04b',ROOT,show_index=False)
    app.router.add_static('/assets/v04',ROOT,show_index=False)
    app.router.add_static('/assets',ROOT,show_index=False)
    return app
if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--host',default='127.0.0.1')
    parser.add_argument('--port',type=int,default=int(os.environ.get('PORT','8766')))
    if os.environ.get('RENDER') and not CODE: raise RuntimeError('Set GAME_ACCESS_CODE before publishing this test sector.')
    args=parser.parse_args()
    web.run_app(create_app(),host=args.host,port=args.port)
