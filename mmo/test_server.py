import asyncio, json, unittest, time, math
from aiohttp.test_utils import TestServer, TestClient
from server import create_app, clear, step, SPEED, RUN_SPEED, WORLD

async def until(sock,predicate):
    end=time.monotonic()+3
    while time.monotonic()<end:
        msg=await sock.receive_json(timeout=max(.01,end-time.monotonic()))
        if predicate(msg): return msg
    raise AssertionError('no matching packet')

class Checks(unittest.IsolatedAsyncioTestCase):
    async def test_server(self):
        async with TestClient(TestServer(create_app())) as client:
            response=await client.get('/')
            self.assertIn('УЛЕЙ',await response.text())
            for path in ('/assets/v04b/game.js','/assets/v04b/gothic.js','/assets/v04b/world.json','/assets/v04b/style.css',' /atelier/src/state.mjs'.strip(),'/atelier/'):
                r=await client.get(path);self.assertEqual(r.status,200,path);await r.read()
            a,b=await client.ws_connect('/ws'),await client.ws_connect('/ws')
            await a.send_json({'type':'join','name':'Альфа','color':'amber'})
            ai=(await until(a,lambda d:d['type']=='welcome'))['id']
            await b.send_json({'type':'join','name':'Бета','color':'steel','appearance':{'height':999,'top':'none','hairstyle':'braid01','bad':'x'}})
            bi=(await until(b,lambda d:d['type']=='welcome'))['id']
            state=await until(a,lambda d:d['type']=='state' and len(d['players'])==2)
            initial=next(p for p in state['players'] if p['id']==bi)
            self.assertEqual(initial['appearance']['hairstyle'],'braid01'); self.assertEqual(initial['appearance']['top'],'suit'); self.assertNotIn('bad',initial['appearance'])
            self.assertLess(initial['appearance']['height'],999)
            await b.send_json({'type':'move','dx':1,'dz':0,'x':999})
            state=await until(a,lambda d:d['type']=='state' and any(p['id']==bi and p['x']>initial['x'] for p in d['players']))
            moved=next(p for p in state['players'] if p['id']==bi)
            self.assertLess(moved['x'],2);self.assertEqual(moved['z'],initial['z'])
            await b.send_json({'type':'move','dx':0,'dz':0})
            await b.send_json({'type':'action','action':'jump'})
            jumped=await until(a,lambda d:d['type']=='state' and any(v['id']==bi and v['pose']=='jump' and v['y']>0 for v in d['players']))
            self.assertTrue(any(v['id']==bi and v['y']>0 for v in jumped['players']))
            await until(a,lambda d:d['type']=='state' and any(v['id']==bi and v['pose']=='idle' and v['y']==0 for v in d['players']))
            await b.send_json({'type':'action','action':'kneel'})
            await until(a,lambda d:d['type']=='state' and any(v['id']==bi and v['pose']=='kneel' for v in d['players']))
            await b.send_json({'type':'action','action':'kneel'})
            await until(a,lambda d:d['type']=='state' and any(v['id']==bi and v['pose']=='idle' for v in d['players']))

            await a.send_json({'type':'chat','text':'Проверка связи'})
            self.assertEqual((await until(b,lambda d:d['type']=='chat'))['text'],'Проверка связи')
            await b.close(); await until(a,lambda d:d['type']=='state' and len(d['players'])==1)
            await a.close()
    async def test_obstacles(self):
        p={'x':5.5,'z':0,'move':(1,0),'yaw':0}
        self.assertTrue(clear(0,8))
        self.assertTrue(all(not clear(x,z) for x,z,*_ in WORLD['props']))
        self.assertTrue(all(clear(0,z) for z in range(-39,40)))
        for _ in range(10): step(p,.05)
        self.assertTrue(clear(p['x'],p['z']))
        p={'x':41.8,'z':0,'move':(1,0),'yaw':0}
        for _ in range(10): step(p,.05)
        self.assertLessEqual(p['x'],42.55)
        p={'x':0,'z':8,'move':(1,1),'yaw':0}
        step(p,.05);self.assertAlmostEqual(math.hypot(p['x'],p['z']-8),SPEED*.05)
        p={'x':0,'z':8,'move':(0,-1),'yaw':0,'running':True};step(p,.05);self.assertAlmostEqual(8-p['z'],RUN_SPEED*.05)
if __name__=='__main__': unittest.main()
