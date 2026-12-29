"""Use the same dated source rows as the app. No provider logins or network fixtures."""
import json
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

base = os.getenv("ORION_TEST_URL", "http://127.0.0.1:4173").rstrip("/")
engine = os.getenv("BROWSER", "chromium")
channel = os.getenv("ORION_CHROME_CHANNEL")
report = json.loads(Path("public/research.json").read_text(encoding="utf8"))
snapshot = json.loads(Path("public/market.json").read_text(encoding="utf8"))

with sync_playwright() as pw:
    browser = getattr(pw, engine).launch(**({"channel": channel} if channel else {}))
    context = browser.new_context(viewport={"width": 820, "height": 950},
                                  reduced_motion="reduce", has_touch=True)
    errors = []
    page = context.new_page()
    page.on("pageerror", lambda err: errors.append(str(err)))
    page.set_default_timeout(10000)

    def visit(path):
        assert page.goto(base + path).ok
        if path == "/":
            page.locator("main.orion-front #workspace").wait_for()
        else:
            page.locator("main.od[data-ready=true]").wait_for()
        page.evaluate("document.fonts.ready.then(() => true)")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), (path, page.evaluate("""() => [...document.querySelectorAll("main *")].filter(el=>el.getBoundingClientRect().right > innerWidth + 1).slice(0,5).map(el=>[el.tagName,el.className,el.getBoundingClientRect().right])"""))

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    visit("/")
    expect(page.locator("main h1")).to_contain_text("Read the market")
    assert not page.locator(".stock,.chart,.aperture-art canvas").count()
    assert page.evaluate("document.documentElement.scrollHeight > innerHeight * 2")
    page.locator("#questions summary").first.click()
    expect(page.locator("#questions details[open]")).to_have_count(1)
    page.get_by_role("link", name="Enter ORION").click()
    expect(page.locator(".chart")).to_be_visible()

    button("Show watchlist").tap()
    page.locator("dialog .pick-stock").filter(has_text="INFY").tap()
    expect(page.locator(".symbol-tools b")).to_have_text("INFY")
    page.keyboard.press("Control+k")
    expect(page.get_by_role("searchbox")).to_be_focused()
    button("Compare INFY").click()
    button("Compare TCS").click()
    button("Compare 2/5").click()
    page.get_by_label("Benchmark", exact=True).select_option("TCS")
    expect(page.locator("dialog tbody tr").nth(1).locator("th")).to_have_text("TCS")
    page.keyboard.press("Escape")

    market = context.request.get(base + "/api/market").json()
    stocks = market.get("stocks", snapshot["stocks"])
    bars = next(x["bars"] for x in stocks if x["symbol"] == "INFY")
    chart = page.locator(".chart")
    button("100D").click()
    chart.press("Home")
    expect(chart).to_have_attribute("data-pinned-date", bars[0]["date"])
    button("20D").click()
    button("Reveal session").click()
    expect(page.locator(".candle-data")).to_have_attribute("data-session", bars[0]["date"])
    chart.press("End")
    button("60D").click()
    expect(chart).to_have_attribute("data-pinned-date", bars[-1]["date"])
    button("Clear selection").click()
    chart.tap()
    assert chart.get_attribute("data-pinned-date") in [x["date"] for x in bars[-60:]]

    visit("/screener")
    page.get_by_label("Screen date").select_option("20")
    expect(page.get_by_label("Screen date")).to_have_value("20")
    button("Compare top five").click()
    expect(page.locator("tbody tr")).to_have_count(6)
    end_dates = page.locator("tbody tr:not(:first-child) td:nth-child(3)").all_text_contents()
    assert len(end_dates) == 5 and max(end_dates) <= stocks[0]["bars"][-21]["date"], (end_dates, page.get_by_label("Screen date").input_value())
    page.get_by_text("Advanced filters and saved screens").click()
    expect(button("Alert on new matches")).to_be_disabled()
    page.get_by_label("Screen date").select_option("0")
    button("Gainers").click()
    button("Save filters").click()
    button("Alert on new matches").click()
    expect(button("Stop tracking")).to_be_visible()
    # Use membership at the previous recorded close to test a daily transition.
    old = [s["symbol"] for s in stocks if s["bars"][-2]["c"] > s["bars"][-3]["c"]]
    today = [s["symbol"] for s in stocks if s["bars"][-1]["c"] > s["bars"][-2]["c"]]
    tracking = page.evaluate("JSON.parse(localStorage.getItem('desk.tracking'))")
    assert sorted(tracking["symbols"]) == sorted(today)
    tracking["symbols"] = old
    page.evaluate("data => localStorage.setItem('desk.tracking', JSON.stringify(data))", tracking)
    visit("/stocks")
    if set(today) - set(old):
        expect(page.get_by_text("joined your screen")).to_be_visible()
        button("Dismiss").click()
        expect(page.get_by_text("joined your screen")).to_have_count(0)
    page.locator(".trend button").nth(4).click()
    expect(page.locator(".trend button").nth(4)).to_have_attribute("aria-pressed", "true")
    page.get_by_role("button", name="Tata Consultancy Services").click()
    expect(page.get_by_text("Tata Consultancy Services", exact=True)).to_be_visible()

    visit("/analyst?symbol=INFY")
    page.get_by_text("Check a local statement").click()
    rows = report["reports"]["INFY"]["sections"]["quarters"][:2]
    document = "\n".join("\t".join(row) for row in rows)
    page.locator('input[type="file"]').set_input_files(
        {"name": "quarters.tsv", "mimeType": "text/tab-separated-values", "buffer": document.encode()})
    button("Check figures").click()
    count = len(rows[0]) - 1
    expect(page.get_by_text(f"{count} / {count} match")).to_be_visible()
    assert not errors, errors
    browser.close()
    print("PASS", engine, "workspace interactions")
