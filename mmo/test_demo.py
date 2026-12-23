"""Local end-to-end checks; requires playwright plus installed Chromium."""
import json, os, time
from playwright.sync_api import sync_playwright
URL=os.environ.get('HIVE_URL','http://127.0.0.1:8766')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),headless=True,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    a,b=browser.new_page(viewport={'width':1280,'height':720}),browser.new_page(viewport={'width':1280,'height':720})
    bad=[]; states={'a':None,'b':None}; ids={}
    def watch(page,key):
        page.on('pageerror',lambda e: bad.append(str(e)))
        def socket(sock):
            def receive(payload):
                d=json.loads(payload)
                if d.get('type')=='state': states[key]=d
                if d.get('type')=='welcome': ids[key]=d['id']
            sock.on('framereceived',receive)
        page.on('websocket',socket)
    watch(a,'a'); watch(b,'b')
    for page,name in [(a,'Альфа'),(b,'Бета')]:
        page.goto(URL)
        page.locator('#name').fill(name);page.locator('#joinForm button').click()
        page.locator('#join').wait_for(state='hidden')
    a.wait_for_function("document.querySelector('#online').textContent.endsWith('2')")
    b.wait_for_function("document.querySelector('#online').textContent.endsWith('2')")
    a.wait_for_timeout(200)
    def pos(key,id): return next((v['x'],v['z']) for v in states[key]['players'] if v['id']==id)
    initial=pos('a',ids['b'])
    b.locator('body').click(position={'x':700,'y':380})
    b.keyboard.down('KeyW');b.wait_for_timeout(950);b.keyboard.up('KeyW')
    a.wait_for_timeout(250)
    moved=pos('a',ids['b']);assert initial!=moved,(initial,moved)
    assert abs(moved[1]-initial[1])<=6
    a.locator('#chatInput').fill('Проверка связи');a.locator('#chatForm button').click()
    b.locator('#messages').get_by_text('Проверка связи',exact=False).wait_for()
    a.screenshot(path='/tmp/hive-test-a.png')
    b.close();a.wait_for_function("document.querySelector('#online').textContent.endsWith('1')")
    assert not bad,bad
    print('PASS: 2 browser clients, shared authoritative move, chat, disconnect; no page errors.')
    browser.close()
