import os
import re
import sys
from playwright.sync_api import sync_playwright
BASE=os.environ.get('ORION_TEST_URL','http://127.0.0.1:4173').rstrip('/')
ROUTES=['/','/terminal','/screener','/analyst','/news','/dashboard','/markets','/movers','/sectors','/earnings','/economic-events','/telemetry','/stocks','/watchlist']
SIZES=[('phone',360,800),('tablet',768,1024),('desktop',1440,900)]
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
            if w<1440:
                page.get_by_role('button',name='Open navigation').click()
                page.get_by_role('navigation',name='Workspace navigation').get_by_role('link',name='Terminal',exact=True).click()
            else:
                page.get_by_role('navigation',name='Main navigation').get_by_role('link',name='Terminal',exact=True).click()
            page.wait_for_url(re.compile(r'/terminal/?
            page.get_by_role('button',name='Search ticker',exact=True).click()
            page.get_by_role('textbox',name='Ticker symbol').fill('INFY')
            page.get_by_role('button',name='Open',exact=True).click()
            page.wait_for_timeout(700)
            print(f'PASS {engine} {name} ticker search',flush=True)
            page.get_by_role('button',name='Switch to light mode').click()
            assert page.locator('html').get_attribute('data-theme')=='light'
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
        ctx.close()
    browser.close()
if failures:
    print('\n'.join(failures),file=sys.stderr);sys.exit(1)
),wait_until='domcontentloaded')
            page.get_by_role('button',name='Trading Desk').wait_for()
            print(f'PASS {engine} {name} navigation to terminal',flush=True)
            page.get_by_role('button',name='Search ticker',exact=True).click()
            page.get_by_role('textbox',name='Ticker symbol').fill('INFY')
            page.get_by_role('button',name='Open',exact=True).click()
            page.wait_for_timeout(700)
            page.get_by_role('button',name='Switch to light mode').click()
            assert page.locator('html').get_attribute('data-theme')=='light'
            page.reload(wait_until='domcontentloaded')
            assert page.locator('html').get_attribute('data-theme')=='light'
            page.get_by_role('button',name='Switch to dark mode').click()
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
        ctx.close()
    browser.close()
if failures:
    print('\n'.join(failures),file=sys.stderr);sys.exit(1)
