import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
OUT=Path('startup-screenshots')
OUT.mkdir(exist_ok=True)

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(headless=True)
        for name,w,h in [('desktop',1440,900),('phone',360,800)]:
            ctx=await browser.new_context(viewport={'width':w,'height':h},device_scale_factor=1,reduced_motion='no-preference')
            page=await ctx.new_page()
            async def delayed_script(route):
                # Simulate a slow JS-chunk download, not a product-side delay.
                await asyncio.sleep(2.2)
                await route.continue_()
            await page.route('**/_next/static/**/*.js',delayed_script)
            await page.goto('https://orion-three-beta.vercel.app/',wait_until='commit')
            boot=page.locator('[data-orion-boot]')
            await boot.wait_for(state='visible',timeout=5000)
            await page.screenshot(path=OUT/f'{name}-actual-slow-start.png')
            await boot.wait_for(state='detached',timeout=30000)
            await page.locator('header .orion-brand-mark').wait_for()
            await page.screenshot(path=OUT/f'{name}-ready.png')
            print(name,'actual hydration loading state shown during slow chunk download; disappeared when ready',flush=True)
            await ctx.close()
        await browser.close()
asyncio.run(main())
