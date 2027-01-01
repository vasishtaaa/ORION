"""Verify landing, auth routes, and account-required gating (no guest bypass)."""
import os
from playwright.sync_api import expect, sync_playwright

base = os.getenv("ORION_TEST_URL", "http://127.0.0.1:4173").rstrip("/")
engine = os.getenv("BROWSER", "chromium")
channel = os.getenv("ORION_CHROME_CHANNEL")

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
        page.evaluate("document.fonts.ready.then(() => true)")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), path

    visit("/")
    expect(page.locator("main h1")).to_contain_text("Read the market")
    expect(page.get_by_text("Account required")).to_be_visible()
    expect(page.get_by_text("Guest access")).to_have_count(0)
    assert not page.locator(".stock,.chart,.opening canvas").count()
    assert page.evaluate("document.documentElement.scrollHeight > innerHeight * 2")
    page.locator("#questions summary").first.click()
    expect(page.locator("#questions details[open]")).to_have_count(1)

    page.get_by_role("link", name="Enter ORION").click()
    expect(page.locator("#access-heading")).to_have_text("Sign in to ORION")
    expect(page.get_by_role("link", name="Open terminal")).to_have_count(0)
    expect(page.get_by_text("Guest access")).to_have_count(0)

    page.get_by_role("link", name="Create an account").click()
    expect(page.locator("#access-heading")).to_have_text("Create an account")
    expect(page.get_by_role("link", name="Open terminal")).to_have_count(0)

    for gated in ["/terminal", "/playground", "/screener", "/stocks", "/news"]:
        visit(gated)
        expect(page.locator("#gate-heading")).to_be_visible()
        expect(page.locator(".chart")).to_have_count(0)
        expect(page.get_by_role("button", name="Simulate buy")).to_have_count(0)

    assert not errors, errors
    browser.close()
    print("PASS", engine, "auth gate & guest removal checks")
