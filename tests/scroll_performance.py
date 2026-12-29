import os
from playwright.sync_api import sync_playwright

base = os.getenv("ORION_TEST_URL", "http://127.0.0.1:4173").rstrip("/")
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width in [360,1440]:
        page=browser.new_page(viewport={"width":width,"height":800})
        page.goto(base+"/news",wait_until="networkidle")
        page.locator(".record").first.wait_for()
        p95=page.evaluate("""async()=>{
          let t=performance.now(),samples=[]
          for(let i=0;i<120;i++){
            scrollBy(0,16)
            let now=await new Promise(requestAnimationFrame)
            samples.push(now-t)
            t=now
          }
          return samples.sort((a,b)=>a-b)[113]
        }""")
        print(width,"scroll frame p95",p95)
        assert p95<100 and page.evaluate("scrollY>0")
        assert page.locator("nav").evaluate("n=>n.getBoundingClientRect().bottom<=innerHeight && n.getBoundingClientRect().top>=0")
        page.close()
    browser.close()
