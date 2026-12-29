import json, os, statistics
from pathlib import Path
from playwright.sync_api import sync_playwright

BASELINE='https://orion-three-beta.vercel.app/dashboard'
CANDIDATE=os.environ.get('ORION_TEST_URL','http://127.0.0.1:4173').rstrip('/')+'/dashboard'
OUT=Path('optical-screenshots')
OUT.mkdir(exist_ok=True)
BENCH="""async () => {
  const header=document.querySelector('.orion-refractive-header');
  const lens=header.querySelector('.orion-real-lens');
  const initialKey=lens.getAttribute('data-map-key');
  const times=[];let activeSamples=0,unfiltered=0,mapChanges=0,filterSamples=[];
  let last=await new Promise(requestAnimationFrame);
  for(let i=0;i<132;i++){
    window.scrollBy({top:i<66?14:-14,behavior:'instant'});
    const now=await new Promise(requestAnimationFrame);
    if(i>=12)times.push(now-last);
    last=now;
    if(i%15===8){
      if(header.dataset.scrolling==='true')activeSamples++;
      const filter=getComputedStyle(lens).backdropFilter;filterSamples.push(filter);if(filter==='none')unfiltered++;
      if(initialKey && lens.getAttribute('data-map-key')!==initialKey)mapChanges++;
    }
  }
  const sorted=times.slice().sort((a,b)=>a-b),q=(p)=>sorted[Math.floor((sorted.length-1)*p)];
  return {median:q(.5),p95:q(.95),max:sorted.at(-1),late:times.filter(x=>x>34).length,frames:times.length,activeSamples,unfiltered,mapChanges,filterSamples};
}"""
results={}
with sync_playwright() as p:
    browser=p.chromium.launch(headless=True)
    for name,w,h,dpr,throttle in [('mobile',360,800,2,4),('desktop',1440,900,1,1)]:
        results[name]={}
        for label,url in [('baseline',BASELINE),('candidate',CANDIDATE)]:
            ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='no-preference',locale='en-IN',timezone_id='Asia/Kolkata')
            page=ctx.new_page()
            page.goto(url,wait_until='networkidle',timeout=60000)
            page.locator('[data-orion-boot]').wait_for(state='detached',timeout=8000)
            page.wait_for_function("document.querySelector('header .orion-real-lens')?.dataset.refraction==='svg'",timeout=15000)
            if throttle!=1:
                cdp=ctx.new_cdp_session(page)
                cdp.send('Emulation.setCPUThrottlingRate',{'rate':throttle})
            samples=[]
            for _ in range(2):
                page.evaluate("window.scrollTo(0,0)")
                page.wait_for_timeout(700)
                sample=page.evaluate(BENCH)
                samples.append(sample)
                page.wait_for_timeout(700)
            a={k:statistics.median(x[k] for x in samples) for k in samples[0] if k!='filterSamples'}
            print(name,label,'filters',samples[0]['filterSamples'],flush=True)
            results[name][label]=a
            print(name,label,json.dumps(a),flush=True)
            if label=='candidate':
                assert a['unfiltered']>=5 and a['activeSamples']>=5,'Expensive filter remains active while scrolling'
                assert a['mapChanges']==0,'Refraction texture changed during active scrolling'
                page.wait_for_timeout(500)
                page.wait_for_function("document.querySelector('header')?.dataset.scrolling==='false' && getComputedStyle(document.querySelector('header .orion-real-lens')).backdropFilter.includes('url(')",timeout=10000)
            ctx.close()
        old=results[name]['baseline'];new=results[name]['candidate']
        # A real browser cadence comparison on the same hosted runner. Timing is
        # noisy and not a physical phone guarantee; guard significant regression.
        assert new['p95']<=max(42,old['p95']*1.15),f'{name} candidate worsened frame p95 {old["p95"]:.1f} → {new["p95"]:.1f} ms'
        print(f'{name} p95 frame interval {old["p95"]:.1f} → {new["p95"]:.1f} ms; >34ms frames {old["late"]} → {new["late"]}',flush=True)
    browser.close()
(OUT/'scroll-performance.json').write_text(json.dumps(results,indent=2))
