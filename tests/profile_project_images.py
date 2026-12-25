from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

OUT=Path('profile-assets')
OUT.mkdir(exist_ok=True)
def webp(src,name):
    image=Image.open(src).convert('RGB')
    image.thumbnail((1280,1050),Image.Resampling.LANCZOS)
    path=OUT/name
    for quality in (88,82,76,70,64):
        image.save(path,'WEBP',quality=quality,method=6)
        if path.stat().st_size <= 350000: break
    assert path.stat().st_size <= 350000, path.stat().st_size
    print(name,image.size,path.stat().st_size,flush=True)

with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    # Fresh unsigned-in public site session; no real account or portfolio data.
    ctx=browser.new_context(viewport={'width':1440,'height':1120},device_scale_factor=1,reduced_motion='reduce',locale='en-IN',timezone_id='Asia/Kolkata')
    page=ctx.new_page()
    page.goto('https://orion-three-beta.vercel.app/terminal',wait_until='networkidle',timeout=60000)
    page.get_by_text('Simulated data.',exact=True).wait_for()
    page.get_by_role('img',name='Candlestick price chart').wait_for()
    page.locator('[data-orion-boot]').wait_for(state='detached')
    page.wait_for_timeout(500)
    page.screenshot(path='/tmp/orion-actual.png',animations='disabled')
    webp('/tmp/orion-actual.png','orion-terminal.webp')
    ctx.close()
    ctx=browser.new_context(viewport={'width':1440,'height':1000},device_scale_factor=1,reduced_motion='reduce',locale='en-IN',timezone_id='Asia/Kolkata')
    page=ctx.new_page()
    page.goto('https://digital-estate-nu.vercel.app/',wait_until='networkidle',timeout=60000)
    section=page.locator('#access-preview')
    section.scroll_into_view_if_needed()
    section.get_by_role('heading',name='Who could open this file?').wait_for()
    btn=section.get_by_role('button',name='Next access stage',exact=True)
    btn.click()
    btn.click()
    section.get_by_text('After the wait, access is granted.',exact=False).wait_for()
    section.screenshot(path='/tmp/digitalestate-actual.png',animations='disabled')
    webp('/tmp/digitalestate-actual.png','digitalestate-demo.webp')
    ctx.close()
    browser.close()
