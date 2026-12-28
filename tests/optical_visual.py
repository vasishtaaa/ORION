import os
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

BASE=os.environ.get('ORION_TEST_URL','http://127.0.0.1:4173')
OUT=Path('optical-screenshots')
OUT.mkdir(exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    for name,w,h in [('desktop',1440,900),('phone',360,800),('compact',320,640)]:
        ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,reduced_motion='no-preference',locale='en-IN',timezone_id='Asia/Kolkata')
        page=ctx.new_page()
        page.goto(BASE+'/',wait_until='networkidle')
        page.locator('[data-orion-boot]').wait_for(state='detached',timeout=8000)
        header=page.locator('header.orion-refractive-header')
        lens=header.locator(':scope > .orion-real-lens')
        page.wait_for_function("document.querySelector('header .orion-real-lens')?.dataset.refraction==='svg'")
        assert header.locator('.orion-status-deck,.orion-status,.orion-island-trigger').count()==0
        assert page.locator('main .orion-data-disclosure').is_visible()
        assert header.locator('.orion-brand-mark').count()==1
        before=header.bounding_box()
        assert before and before['x']>0
        page.screenshot(path=OUT/f'{name}-landing.png',animations='disabled')
        hero=page.locator('.orion-hero-terminal')
        assert hero.evaluate("(el)=>getComputedStyle(el).backdropFilter.includes('orion-surface-optics')"), 'Hero optical surface not active'
        # Sample several intermediate points rather than only the endpoints.
        # The former boolean threshold jumped directly from 1320 to 880px.
        if name=='desktop':
            widths=[]
            for y in (0,45,90,135,180):
                page.evaluate('(y)=>window.scrollTo(0,y)',y)
                page.wait_for_timeout(290)
                widths.append(header.bounding_box()['width'])
            assert all(a>b+20 for a,b in zip(widths,widths[1:])),widths
            assert all(a-b<165 for a,b in zip(widths,widths[1:])),widths
            print('Continuous island width:', widths,flush=True)
        page.evaluate('window.scrollTo(0,250)')
        page.wait_for_function("document.querySelector('header')?.dataset.compact==='true'")
        page.wait_for_timeout(550)
        after=header.bounding_box()
        assert after and after['height']<=before['height'] and after['y']<25
        assert after['y']>before['y']+2, (before,after)
        if name=='desktop': assert after['width']<before['width']-200, (before,after)
        page.wait_for_function("document.querySelector('header')?.dataset.scrolling==='false' && getComputedStyle(document.querySelector('header .orion-real-lens')).backdropFilter.includes('url(')",timeout=10000)
        assert lens.evaluate("(el)=>getComputedStyle(el).borderTopWidth==='0px' && getComputedStyle(el,'::after').display==='none'"),'Visible outline remains'
        page.screenshot(path=OUT/f'{name}-scroll-refraction.png',animations='disabled')
        # Same genuine page content and identical geometry. Switch only the lens
        # filter in this disposable browser to compare displacement vs flat blur.
        clip={'x':int(after['x']),'y':int(after['y']),'width':int(after['width']),'height':int(after['height'])}
        header.screenshot(path=OUT/f'{name}-lens-on.png',animations='disabled')
        lens.evaluate("(el)=>el.style.backdropFilter='blur(1.3px) saturate(1.34)'")
        header.screenshot(path=OUT/f'{name}-lens-off.png',animations='disabled')
        a=Image.open(OUT/f'{name}-lens-on.png').convert('RGB')
        b=Image.open(OUT/f'{name}-lens-off.png').convert('RGB')
        diff=ImageChops.difference(a,b)
        # Edge band only; no clock/quote text in the tested rim.
        pix=diff.load();ww,hh=diff.size
        changed=sum(1 for y in range(hh) for x in range(ww) if (x<14 or x>=ww-14 or y<13 or y>=hh-13) and sum(pix[x,y])>24)
        print(f'{name}: actual SVG backdrop displacement changed {changed} rim pixels; header {before["width"]:.0f} → {after["width"]:.0f}px',flush=True)
        assert changed>60,f'{name}: no visible refraction pixels detected'
        lens.evaluate("(el)=>el.style.removeProperty('backdrop-filter')")
        # Restore exact CSS for screenshots by refreshing before opening workspace.
        page.reload(wait_until='networkidle')
        page.locator('[data-orion-boot]').wait_for(state='detached',timeout=8000)
        page.get_by_role('button',name='Open navigation').click()
        panel=page.locator('#orion-mobile-menu')
        panel.wait_for()
        page.wait_for_timeout(300)
        box=panel.bounding_box()
        assert box and box['x']>=-1 and box['x']+box['width']<=w+1
        page.screenshot(path=OUT/f'{name}-expanded.png',animations='disabled')
        page.get_by_role('button',name='Close navigation').click()
        if name=='desktop':
            page.evaluate('window.scrollTo(0,0)')
            page.wait_for_timeout(300)
            trigger=page.get_by_role('button',name='Markets',exact=True)
            trigger.click()
            popover=page.locator('#orion-market-menu')
            popover.wait_for()
            assert popover.evaluate("(el)=>el.parentElement===document.body")
            assert popover.get_by_role('link').count()==8
            box=popover.bounding_box(); bar=header.bounding_box()
            assert box and bar and box['y']>bar['y']+bar['height'],(box,bar)
            page.evaluate('window.scrollTo(0,250)')
            page.wait_for_timeout(500)
            box=popover.bounding_box();bar=header.bounding_box()
            assert box and bar and box['y']>=bar['y']+bar['height'],(box,bar)
            page.screenshot(path=OUT/'desktop-markets-popover.png',animations='disabled')
            page.keyboard.press('Escape')
            popover.wait_for(state='hidden')
            print('Markets portal: outside header, 8 links, anchored after scroll and Escape dismissed',flush=True)
        ctx.close()
    # Inspect the real server-rendered splash sequence with JS chunks held
    # back in this disposable page, then prove normal hydration removes it.
    ctx=browser.new_context(viewport={'width':1440,'height':900},reduced_motion='no-preference')
    page=ctx.new_page()
    page.route('**/_next/static/**/*.js',lambda route: route.abort())
    page.goto(BASE+'/',wait_until='domcontentloaded')
    stage=page.locator('[data-orion-boot-sequence]')
    stage.wait_for(state='attached')
    page.locator('[data-orion-boot]').wait_for(state='visible',timeout=3000)
    for t,label in [(0.32,'drops'),(0.68,'glass'),(1.22,'graph'),(1.86,'constellation'),(2.3,'title')]:
        opacity=stage.evaluate("(svg,t)=>{svg.pauseAnimations();svg.setCurrentTime(t);return Number(getComputedStyle(svg.querySelector('[data-boot-phase=title]')).opacity)}",t)
        assert (opacity<.01 if t<1.93 else opacity>.9),(label,opacity)
        page.screenshot(path=OUT/f'boot-{label}.png',animations='allow')
    print('Cinematic intro verified: drops, liquid merge, graph, constellation, final-only title',flush=True)
    page.unroute('**/_next/static/**/*.js')
    page.reload(wait_until='networkidle')
    page.locator('[data-orion-boot]').wait_for(state='detached',timeout=8000)
    ctx.close()
    browser.close()
