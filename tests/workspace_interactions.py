"""Use the same dated source rows as the app. No provider logins or network fixtures."""
import csv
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
        elif path == "/playground":
            page.get_by_role("heading", name="Simulation playground").wait_for()
        else:
            page.locator("main.od[data-ready=true]").wait_for()
        page.evaluate("document.fonts.ready.then(() => true)")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), (path, page.evaluate("""() => [...document.querySelectorAll("main *")].filter(el=>el.getBoundingClientRect().right > innerWidth + 1).slice(0,5).map(el=>[el.tagName,el.className,el.getBoundingClientRect().right])"""))

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    visit("/")
    expect(page.locator("main h1")).to_contain_text("Read the market")
    assert not page.locator(".stock,.chart,.opening canvas").count()
    assert page.evaluate("document.documentElement.scrollHeight > innerHeight * 2")
    page.locator("#questions summary").first.click()
    expect(page.locator("#questions details[open]")).to_have_count(1)
    page.get_by_role("link", name="Sign in", exact=True).click()
    expect(page.locator("#access-heading")).to_have_text("Sign in to ORION")
    page.get_by_role("link", name="Create an account").click()
    expect(page.locator("#access-heading")).to_have_text("Create an account")
    page.get_by_role("link", name="Open terminal").click()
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
    button("Relative").click()
    slider = page.get_by_label("Comparison session")
    slider.press("Home")
    expect(page.locator("dialog span").filter(has_text="+0.00 pp")).to_have_count(2)
    button("Heatmap").click()
    expect(slider).to_have_value("0")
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
    chart.press("PageDown")
    expect(chart).to_have_attribute("data-pinned-date", bars[-6]["date"])
    chart.press("PageUp")
    expect(chart).to_have_attribute("data-pinned-date", bars[-1]["date"])
    button("Clear selection").click()
    chart.tap()
    assert chart.get_attribute("data-pinned-date") in [x["date"] for x in bars[-60:]]
    button("Alerts").click()
    page.get_by_label("Alert price").fill(str(bars[-1]["c"]))
    button("Save alert").click()
    expect(page.get_by_text("Reached", exact=True)).to_be_visible()
    button("Remove INFY alert").click()
    page.keyboard.press("Escape")
    button("Search").click()
    button("All stocks").click()
    page.get_by_role("searchbox").fill("INE009A01021")
    button("Pin NSE INFY").click()
    expect(button("Pin BSE INFY")).to_be_visible()
    page.keyboard.press("Escape")

    page.keyboard.press("Control+j")
    switcher = page.get_by_role("combobox", name="Find a page")
    switcher.fill("Playground")
    switcher.press("Enter")
    expect(page.get_by_role("heading", name="Simulation playground")).to_be_visible()
    before = page.evaluate("localStorage.getItem('desk.paper')")
    expect(button("Simulate sell")).to_be_disabled()
    button("Simulate buy").click()
    day = page.locator("time").get_attribute("datetime")
    button("Next session").click()
    expect(page.locator("time")).not_to_have_attribute("datetime", day)
    button("Simulate sell").click()
    expect(button("Simulate sell")).to_be_disabled()
    assert page.evaluate("localStorage.getItem('desk.paper')") == before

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
    visit("/stocks?symbol=INFY")
    if set(today) - set(old):
        expect(page.get_by_text("joined your screen")).to_be_visible()
        button("Dismiss").click()
        expect(page.get_by_text("joined your screen")).to_have_count(0)
    page.locator(".trend button").nth(4).click()
    expect(page.locator(".trend button").nth(4)).to_have_attribute("aria-pressed", "true")
    quarters = report["reports"]["INFY"]["sections"]["quarters"]
    current = page.locator('td[aria-current="true"]')
    expect(current).to_have_text(next(r[5] for r in quarters if r[0] == "Net Profit"))
    button("Plot EPS in Rs").click()
    expect(current).to_have_text(next(r[5] for r in quarters if r[0] == "EPS in Rs"))
    with page.expect_download() as export:
        button("Statement CSV").click()
    with export.value.path().open(encoding="utf-8-sig", newline="") as file:
        assert list(csv.reader(file)) == [[r[0], *(v.replace(",", "") for v in r[:0:-1])] for r in quarters]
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
    page.evaluate("localStorage.setItem('desk.lite', 'true')")
    page.set_viewport_size({"width": 360, "height": 800})
    visit("/news")
    button("Save story").nth(0).click()
    button("Save story").nth(1).click()
    button("Saved").click()
    headlines = page.locator(".headline")
    expect(headlines).to_have_count(2)
    headlines.first.click()
    button("Save story").click()
    page.keyboard.press("ArrowRight")
    page.keyboard.press("Escape")
    expect(headlines).to_have_count(1)
    expect(headlines).to_be_focused()
    page.get_by_label("Filter headlines").fill("no_matching_headline")
    expect(headlines).to_have_count(0)
    button("Clear filters").click()
    expect(headlines).to_have_count(1)
    assert not errors, errors
    browser.close()
    print("PASS", engine, "workspace interactions")
