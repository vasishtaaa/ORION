import os
import re
import sys
from playwright.sync_api import sync_playwright
BASE=os.environ.get('ORION_TEST_URL','http://127.0.0.1:4173').rstrip('/')
ROUTES=['/','/terminal','/screener','/analyst','/news','/dashboard','/markets','/movers','/sectors','/earnings','/economic-events','/telemetry','/stocks','/watchlist']
SIZES=[('compact',320,640),('phone',360,800),('tablet',768,1024),('laptop',1280,720),('laptop-wide',1366,768),('desktop',1440,900)]
def verify_close_visible(page, button):
    button.wait_for()
    box=button.bounding_box()
    v=page.viewport_size
    assert box and box['x']>=-1 and box['y']>=-1 and box['x']+box['width']<=v['width']+1 and box['y']+box['height']<=v['height']+1, f'Close control outside viewport: {box}'
    assert box['height']>=40 and box['width']>=40,f'Close control too small: {box}'

def close_popup(page, label, title):
    dialog=page.get_by_role('dialog',name=title)
    dialog.wait_for()
    button=dialog.get_by_role('button',name=label,exact=True)
    verify_close_visible(page,button)
    button.click()
    dialog.wait_for(state='hidden')

failures=[]
engine=os.environ.get('BROWSER','chromium')
with sync_playwright() as p:
    browser=getattr(p,engine).launch(headless=True)
    for name,w,h in SIZES:
        ctx=browser.new_context(viewport={'width':w,'height':h},reduced_motion='reduce',locale='en-IN',timezone_id='Asia/Kolkata')
        page=ctx.new_page()
        page.set_default_timeout(8000)
        errors=[]
        page.on('pageerror',lambda error:errors.append(str(error)))
        for route in ROUTES:
            errors.clear()
            try:
                response=page.goto(BASE+route,wait_until='domcontentloaded',timeout=30000)
                assert response and response.ok,f'HTTP {response.status if response else "none"}'
                page.get_by_text('Demo mode.',exact=True).wait_for(timeout=8000)
                page.wait_for_timeout(400)
                assert page.locator('main#main-content').count()==1,'Missing main content or skip-link target'
                overflow=page.evaluate('Math.max(document.documentElement.scrollWidth,document.body.scrollWidth)-innerWidth')
                assert overflow<=2,f'document overflows {overflow}px'
                assert not errors,f'page errors {errors}'
                print(f'PASS {engine} {name} {route}',flush=True)
            except Exception as error:
                failures.append(f'{engine} {name} {route}: {error}')
                print(f'FAIL {failures[-1]}',flush=True)
        try:
            page.goto(BASE+'/',wait_until='domcontentloaded')
            trigger=page.get_by_role('button',name='Open navigation',exact=True)
            verify_close_visible(page,trigger)
            trigger.click()
            nav=page.get_by_role('navigation',name='Workspace navigation')
            nav.wait_for()
            assert page.get_by_role('button',name='Close navigation',exact=True).get_attribute('aria-expanded')=='true'
            assert sorted(nav.get_by_role('link').evaluate_all("(nodes)=>nodes.map(n=>n.getAttribute('href'))"))==sorted(ROUTES[1:]),'Menu missing workspace routes'
            page.keyboard.press('Escape')
            nav.wait_for(state='hidden')
            trigger.click()
            nav.wait_for()
            page.get_by_text('Demo mode.',exact=True).click()
            nav.wait_for(state='hidden')
            trigger.click()
            nav.wait_for()
            nav.get_by_role('link',name='Terminal',exact=True).click()
            page.wait_for_url(re.compile(r'/terminal/?$'),wait_until='domcontentloaded')
            page.get_by_role('button',name='Trading Desk').wait_for()
            print(f'PASS {engine} {name} navigation to terminal',flush=True)
            island_trigger=page.get_by_role('button',name='Open workspace island')
            verify_close_visible(page,island_trigger)
            nav_island=page.locator('header.orion-glass-header')
            box=nav_island.bounding_box()
            assert box and box['x']>0 and box['x']+box['width']<w and box['y']>=0,'Navigation island must be inset'
            assert nav_island.evaluate("(el)=>getComputedStyle(el).position")=='sticky'
            assert page.locator('.orion-assistant-inline').count()==1
            assert page.get_by_role('button',name='Open voice assistant',exact=True).evaluate("(el)=>!!el.closest('header.orion-glass-header')")
            if name in ('compact','phone','desktop'):
                os.makedirs('screenshots',exist_ok=True)
                page.screenshot(path=f'screenshots/{engine}-{name}-island-collapsed.png')
            island_trigger.click()
            island=page.locator('#orion-workspace-island')
            island.wait_for()
            verify_close_visible(page,page.get_by_role('button',name='Dismiss workspace island'))
            assert island.get_by_role('link',name='Watchlist').is_visible()
            if name in ('compact','phone','desktop'):
                page.screenshot(path=f'screenshots/{engine}-{name}-island-expanded.png')
            page.keyboard.press('Escape')
            island.wait_for(state='hidden')
            assert island_trigger.evaluate('(el)=>document.activeElement===el')
            island_trigger.click()
            island.wait_for()
            page.get_by_role('button',name='Dismiss workspace island').click()
            island.wait_for(state='hidden')
            print(f'PASS {engine} {name} workspace island opens, dismisses and restores focus',flush=True)
            assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--bg').trim().toLowerCase()")=='#080b11'
            assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toLowerCase()")=='#00ff87'
            page.get_by_role('button',name='Search ticker',exact=True).click()
            close_popup(page,'Close search','Find a ticker')
            page.get_by_role('button',name='Search ticker',exact=True).click()
            page.get_by_role('textbox',name='Ticker symbol').fill('INFY')
            page.get_by_role('button',name='Open',exact=True).click()
            page.wait_for_timeout(700)
            print(f'PASS {engine} {name} ticker search',flush=True)
            page.get_by_role('button',name='Switch to light mode').click()
            assert page.locator('html').get_attribute('data-theme')=='light'
            assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--accent').trim().toLowerCase()")=='#006b3a'
            page.reload(wait_until='domcontentloaded')
            assert page.locator('html').get_attribute('data-theme')=='light'
            page.get_by_role('button',name='Switch to dark mode').click()
            print(f'PASS {engine} {name} persistent theme',flush=True)
            page.get_by_role('button',name='Paper Desk').click()
            page.get_by_role('spinbutton',name='Paper order shares').fill('1')
            page.get_by_role('button',name='BUY MKT').click()
            page.get_by_text('BUY filled:',exact=False).wait_for()
            page.get_by_role('button',name='SELL MKT').click()
            page.get_by_text('SELL filled:',exact=False).wait_for()
            assert page.get_by_role('button',name='Open Positions (0)').count()==1,'Paper order did not close'
            page.get_by_role('button',name='Open Positions (0)').wait_for()
            print(f'PASS {engine} {name} navigation, search, persistent theme, paper buy/sell',flush=True)
        except Exception as error:
            failures.append(f'{engine} {name} interactions: {error}')
            print(f'FAIL {failures[-1]}',flush=True)
        try:
            page.goto(BASE+'/terminal',wait_until='domcontentloaded')
            page.get_by_role('button',name='Trading Desk').wait_for()
            if w<1280:
                page.get_by_role('button',name='Open navigation').click()
                page.get_by_role('button',name='Shortcuts',exact=True).click()
            else:
                page.get_by_role('button',name='Keyboard shortcuts',exact=True).click()
            close_popup(page,'Close shortcuts','ORION keyboard shortcuts')
            page.get_by_role('button',name='Alerts and notifications').click()
            close_popup(page,'Close alerts','Alert Center')
            page.get_by_role('button',name='Alerts and notifications').click()
            page.get_by_role('dialog',name='Alert Center').wait_for()
            page.keyboard.press('Escape')
            page.get_by_role('dialog',name='Alert Center').wait_for(state='hidden')
            page.get_by_role('button',name='Price alerts',exact=True).click()
            close_popup(page,'Close price alerts',re.compile('Price alerts'))
            page.get_by_role('button',name='Price alerts',exact=True).click()
            page.get_by_role('spinbutton',name='Target price').fill('999999')
            page.get_by_role('button',name='Set Chime').click()
            page.get_by_role('dialog',name=re.compile('Price alerts')).wait_for(state='hidden')
            page.get_by_role('button',name='Price alerts',exact=True).click()
            remove_alert=page.get_by_role('button',name='Remove alert at 999999')
            remove_alert.scroll_into_view_if_needed()
            verify_close_visible(page,remove_alert)
            remove_alert.click()
            remove_alert.wait_for(state='hidden')
            close_popup(page,'Close price alerts',re.compile('Price alerts'))
            page.get_by_role('button',name='Snapshot Preview').click()
            dialog=page.get_by_role('dialog',name=re.compile('Telemetry Snapshot'))
            dialog.wait_for()
            dialog.locator('.orion-dialog-body').evaluate("(el)=>{el.scrollTop=el.scrollHeight}")
            close_popup(page,'Close dialog',re.compile('Telemetry Snapshot'))
            page.get_by_role('button',name='Open voice assistant',exact=True).click()
            close_popup(page,'Close voice assistant','ORION voice assistant')
            page.goto(BASE+'/watchlist',wait_until='domcontentloaded')
            page.get_by_role('textbox',name='Add ticker to watchlist').fill('NTPC_NSE')
            page.get_by_role('button',name='Add to Watchlist').click()
            dismiss=page.get_by_role('button',name='Dismiss toast: Added NTPC_NSE to watchlist')
            verify_close_visible(page,dismiss)
            dismiss.click()
            dismiss.wait_for(state='hidden')
            remove=page.get_by_role('button',name='Remove NTPC_NSE from watchlist',exact=True)
            remove.scroll_into_view_if_needed()
            verify_close_visible(page,remove)
            remove.click()
            remove.wait_for(state='hidden')
            print(f'PASS {engine} {name} original palette, popup visibility/dismissal and item removal',flush=True)
        except Exception as error:
            failures.append(f'{engine} {name} popup interactions: {error}')
            print(f'FAIL {failures[-1]}',flush=True)
        if name in ('compact','desktop'):
            try:
                page.goto(BASE+'/',wait_until='domcontentloaded')
                quote=page.get_by_test_id('hero-quote')
                frame=page.get_by_test_id('quote-frame')
                frame.wait_for()
                a=quote.get_attribute('data-price')
                t=frame.get_attribute('data-frame')
                page.wait_for_function("(t)=>document.querySelector('[data-testid=quote-frame]')?.getAttribute('data-frame')!==t",arg=t)
                b=quote.get_attribute('data-price')
                if a==b:
                    page.wait_for_function("(p)=>document.querySelector('[data-testid=hero-quote]')?.getAttribute('data-price')!==p",arg=a)
                    b=quote.get_attribute('data-price')
                assert a!=b,'Simulated quote did not update'
                values=page.evaluate("""()=>{const h=document.querySelector('[data-testid=hero-quote]');return [h?.getAttribute('data-price'),document.querySelector('[data-quote="'+h?.getAttribute('data-ticker')+'"]')?.getAttribute('data-price')]}""")
                assert values[0]==values[1],f'Quote board and hero diverged: {values}'
                assert page.get_by_text('Demo mode.',exact=True).is_visible()
                assert 'Trebuchet MS' in page.evaluate("getComputedStyle(document.body).fontFamily")
                page.emulate_media(reduced_motion='reduce')
                assert page.locator('.orion-scroll-section').first.evaluate("(el)=>getComputedStyle(el).animationName")=='none'
                assert page.get_by_role('heading',name='A view beyond the last price.').is_visible()
                print(f'PASS {engine} {name} moving simulated quotes, source timestamp and reduced motion',flush=True)
                page.goto(BASE+'/dashboard',wait_until='domcontentloaded')
                mover=page.get_by_role('button',name=re.compile(r'Vol:')).first
                mover.wait_for()
                mover.click()
                page.wait_for_url(re.compile(r'/terminal/?
            except Exception as error:
                failures.append(f'{engine} {name} simulation and motion: {error}')
                print(f'FAIL {failures[-1]}',flush=True)
        ctx.close()
    browser.close()
if failures:
    print('\n'.join(failures),file=sys.stderr);sys.exit(1)
),wait_until='domcontentloaded')
                page.get_by_role('button',name='Trading Desk').wait_for()
                print(f'PASS {engine} {name} dashboard mover opens terminal',flush=True)
            except Exception as error:
                failures.append(f'{engine} {name} simulation and motion: {error}')
                print(f'FAIL {failures[-1]}',flush=True)
        ctx.close()
    browser.close()
if failures:
    print('\n'.join(failures),file=sys.stderr);sys.exit(1)
