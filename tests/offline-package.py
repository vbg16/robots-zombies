"""Exercise an extracted ZIP with all requests fulfilled from local files only."""
import sys
import json
import tempfile
from pathlib import Path
from urllib.parse import urlparse, unquote
from zipfile import ZipFile
from playwright.sync_api import sync_playwright

with tempfile.TemporaryDirectory() as temp, sync_playwright() as p:
    root = Path(temp)
    errors, loaded = [], set()
    with ZipFile(sys.argv[1]) as archive:
        archive.extractall(root)
        beta = json.loads(archive.read("version.json"))["channel"] == "beta"
        editor_files = [name for name in archive.namelist() if name.startswith("tools/skills-panel/")
                        or name in ("en-editor.js", "painel-skills.html")]
        if beta:
            assert not editor_files, editor_files
        else:
            assert "tools/skills-panel/panel.js" in editor_files
    browser = p.chromium.launch(executable_path=sys.argv[2])
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    page.on("pageerror", lambda error: errors.append(str(error)))

    def local(route):
        url = urlparse(route.request.url)
        file = (root / unquote(url.path.lstrip("/"))).resolve()
        if url.netloc != "screwvivors.invalid" or root not in file.parents or not file.is_file():
            errors.append(route.request.url)
            route.abort()
            return
        loaded.add(url.path)
        route.fulfill(path=file)

    page.route("**/*", local)
    page.context.set_offline(True)
    url = "https://screwvivors.invalid/index.html"
    page.goto(url)
    page.wait_for_function("typeof reset === 'function'")
    assert page.locator("#open-skills-panel").count() == int(not beta)
    assert "template=bug.yml" in page.get_attribute("#report-bug", "href")
    page.select_option("#title-screen select", "en")
    assert "REPORT BUG" in page.inner_text("#report-bug")
    stored = page.evaluate("""() => {
      const skills=structuredClone(ScrewBalance.catalog);
      const item=skills.find(s=>s.id==='damage');
      item.name='CUSTOM DAMAGE';
      item.effects[0].value=4;
      if(ScrewBalance.validate && !ScrewBalance.validate(skills).ok) throw Error('Invalid fixture');
      const data=JSON.stringify({version:1,catalogRevision:ScrewBalance.catalogRevision,skills});
      localStorage.setItem('screwvivors.balance.v1',data);
      const saved=emptyProfile();
      saved.bolts=37;
      localStorage.setItem('screwvivors.profile.v1',JSON.stringify(saved));
      return data;
    }""")
    page.goto(url+"?painel=skills")
    if not beta:
        page.wait_for_selector("#skills-panel-root button")
        page.goto(url)
    page.wait_for_selector("#enter-garage")
    assert not page.locator("#skills-panel-root").count()
    assert page.evaluate("document.documentElement.lang") == "en"
    assert page.evaluate("typeof ScrewBalance.save") == ("undefined" if beta else "function")
    page.click("#enter-garage")
    assert page.evaluate("profile.bolts") == 37
    page.click("#launch")
    page.click("#deploy-run")
    page.wait_for_selector("#combat:visible")
    assert page.evaluate("runBalance.find(s=>s.id==='damage').effects[0].value") == (2 if beta else 4)
    assert page.evaluate("localStorage.getItem('screwvivors.balance.v1')") == stored
    assert page.evaluate("""() => {
        const old=player.damage;
        SKILLS.find(s=>s.id==='damage').apply();
        return player.damage/old;
    }""") == (2 if beta else 4)
    page.mouse.move(890, 370)
    page.mouse.down()
    page.wait_for_function("player.ammo < 24")
    page.mouse.up()
    page.keyboard.press("p")
    page.wait_for_selector('[data-mode=paused]:visible')
    page.click("#start")
    page.evaluate("hurtPlayer(9999)")
    page.wait_for_selector('[data-mode=over] #run-result:visible')
    page.click("#start")
    page.evaluate("clock=1199.99;tick(.02)")
    page.wait_for_selector('[data-mode=won] #run-result:visible')
    page.click("#return-garage")
    page.wait_for_selector("#garage:visible")
    assert not errors, errors
    print("PASS", len(loaded), "local resources, offline emulation, manual terminal fixtures,", "beta" if beta else "development")
    browser.close()
