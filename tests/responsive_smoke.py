"""Exercise the real-data routes in an isolated browser, with paper orders only."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

base = os.getenv("ORION_TEST_URL", "http://127.0.0.1:4173").rstrip("/")
engine = os.getenv("BROWSER", "chromium")
screenshots = Path(os.getenv("ORION_SCREENSHOT_DIR", "screenshots"))
screenshots.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    browser = getattr(pw, engine).launch()
    for width in [320, 360, 768, 1280, 1366, 1440]:
        page = browser.new_page(viewport={"width": width, "height": 820}, reduced_motion="reduce")
        page.set_default_timeout(10000)
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        for folder in sorted(Path("app").glob("*/page.tsx")):
            route = folder.parent.name
            assert page.goto(base + "/" + route).ok
            if route == "playground":
                page.get_by_role("heading", name="Simulation playground").wait_for()
            elif route in ("login", "signup"):
                page.locator("#access-heading").wait_for()
            else:
                page.locator("main.od[data-ready=true]").wait_for()
            page.evaluate("document.fonts.ready.then(() => true)")
            assert page.locator("[data-orion-boot]").count() == 0
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), route
            assert page.locator("html").get_attribute("data-theme") == "dark"
        page.goto(base)
        page.locator("[data-orion-boot]").wait_for(state="detached")
        assert not page.locator(".stock,.chart").count()
        page.get_by_role("link", name="Enter ORION").click()
        page.locator(".chart").wait_for()
        page.screenshot(path=screenshots / f"{engine}-{width}.png")
        page.get_by_role("button", name="Search", exact=True).click()
        page.get_by_role("dialog").get_by_role("searchbox").fill("TCS")
        page.locator("dialog .stock b").first.click()
        page.get_by_text("Layers", exact=True).click()
        page.get_by_text("MACD", exact=True).click()
        page.get_by_text("Paper trade", exact=True).click()
        cap = page.get_by_placeholder("Set your limit")
        cap.fill("1")
        review = page.get_by_text("Review paper trade", exact=True)
        assert review.is_disabled()
        cap.fill("100000")
        review.click()
        page.get_by_text("Confirm paper trade", exact=True).click()
        page.get_by_role("link", name="Portfolio").click()
        page.get_by_text("TCS", exact=True).first.wait_for()
        page.get_by_text("Hide values").click()
        assert not page.locator(".pane").get_by_text("₹").count()
        assert not errors, errors
        print("PASS", engine, width)
        page.close()
    browser.close()
