from pathlib import Path
import os
from playwright.sync_api import sync_playwright

base = os.getenv("ORION_TEST_URL", "http://127.0.0.1:4173").rstrip("/")
out = Path("optical-screenshots")
out.mkdir(exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width in [320, 360, 1440]:
        page = browser.new_page(viewport={"width":width,"height":800})
        page.goto(base, wait_until="domcontentloaded")
        page.locator("dialog[open] .orion-aperture").wait_for()
        page.get_by_text("Skip intro").click()
        page.wait_for_function("sessionStorage.getItem('orion.entrance')==='1'")
        page.reload(wait_until="networkidle")
        assert page.locator("[data-orion-boot]").count()==0
        page.screenshot(path=out/f"{width}-landing.png")
        page.get_by_role("link",name="Enter ORION").click()
        page.locator(".chart").wait_for()
        page.screenshot(path=out/f"{width}-terminal.png")
        page.close()
    browser.close()
