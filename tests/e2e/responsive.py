"""Responsive and mobile-accessibility test: every route at phone, tablet and desktop widths.
Fails on horizontal page overflow, a dock that leaves the viewport, missing names on the dock,
or serious/critical axe issues (including WCAG 2.2 target size) on a phone viewport.
Run: python3 tests/e2e/responsive.py   (needs playwright + chromium)"""
import os, sys, threading, http.server, socketserver, functools
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from playwright.sync_api import sync_playwright

PORT = 8097
U = f"http://127.0.0.1:{PORT}/"
ROUTES = ["#/", "#/qr", "#/qr/scan", "#/qr/bulk", "#/barcode", "#/barcode/scan", "#/barcode/bulk",
          "#/cipher/encode", "#/cipher/classical", "#/cipher/modern", "#/cipher/detect", "#/cipher/matrix",
          "#/learn", "#/learn/base64", "#/quiz", "#/tools", "#/settings", "#/about", "#/does-not-exist"]
VIEWPORTS = [(320, 720, "small phone"), (390, 844, "phone"), (844, 390, "phone landscape"), (768, 1024, "tablet"), (1024, 768, "tablet landscape"), (1280, 900, "desktop")]
AXE = os.path.join(ROOT, "vendor", "axe.min.js")
ok = True
def check(name, cond, extra=""):
    global ok
    ok &= bool(cond)
    print(("PASS " if cond else "FAIL ") + name, "" if cond else extra)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.ThreadingTCPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=httpd.serve_forever, daemon=True).start()

OVERFLOW = """() => {
  const vw = window.innerWidth;
  const docW = document.documentElement.scrollWidth;
  const dock = document.querySelector('.dock');
  const dr = dock ? dock.getBoundingClientRect() : null;
  const nav = document.querySelectorAll('.dock-link');
  const unnamed = [...document.querySelectorAll('.dock a, .dock button')].filter((el) => {
    const text = (el.innerText || '').trim();
    return !text && !(el.getAttribute('aria-label') || el.getAttribute('title'));
  }).length;
  return {
    vw, docW,
    overflow: docW > vw + 1 || document.body.scrollWidth > vw + 1,
    dockOut: dr ? (dr.left < -1 || dr.right > vw + 1) : false,
    dockAtBottom: dr ? (dr.top > window.innerHeight * 0.5 && dr.bottom <= window.innerHeight + 1) : false,
    unnamed, links: nav.length,
  };
}"""

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for w, h, label in VIEWPORTS:
        ctx = b.new_context(viewport={"width": w, "height": h}, is_mobile=w < 900, has_touch=w < 900)
        pg = ctx.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)[:160]))
        pg.on("console", lambda m: errs.append("CONSOLE " + m.text[:160]) if m.type == "error" and "favicon" not in m.text else None)
        bad = []
        for r in ROUTES:
            pg.goto(U + r, wait_until="networkidle")
            pg.wait_for_timeout(350)
            res = pg.evaluate(OVERFLOW)
            if res["overflow"] or res["dockOut"] or res["dockAtBottom"] is False or res["unnamed"] or res["links"] < 6:
                bad.append((r, res))
        check(f"{label} {w}x{h}: all routes fit, dock at the bottom, named and in view", not bad, bad[:3])
        check(f"{label} {w}x{h}: no page or console errors", not errs, errs[:3])
        ctx.close()

    # On a narrow screen the lesson sidebar must flow above the article instead of
    # sticking over it and swallowing clicks on the exercises.
    ctx = b.new_context(viewport={"width": 560, "height": 800}, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.goto(U + "#/learn/caesar-cipher", wait_until="networkidle")
    pg.wait_for_timeout(500)
    res = pg.evaluate("""() => {
      const nav = document.querySelector('.lesson-nav');
      const art = document.querySelector('.lesson-layout article');
      if (!nav || !art) return null;
      const n = nav.getBoundingClientRect(), a = art.getBoundingClientRect();
      return { position: getComputedStyle(nav).position, overlap: n.bottom > a.top + 1 && n.top < a.bottom - 1 };
    }""")
    check("lesson sidebar flows above the article on a narrow screen", res and res["position"] == "static" and not res["overlap"], res)
    ctx.close()

    # Mobile accessibility on a phone viewport, including WCAG 2.2 target size.
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    for r in ROUTES:
        pg.goto(U + r, wait_until="networkidle")
        pg.wait_for_timeout(400)
        pg.add_script_tag(path=AXE)
        res = pg.evaluate("""async () => {
            const out = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa'] } });
            return out.violations.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }));
        }""")
        check(f"phone a11y {r}", not res, res[:3])
    ctx.close()

    # The requested defaults: Paper theme, motion On, particles High.
    ctx = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    pg = ctx.new_page()
    pg.goto(U + "#/settings", wait_until="networkidle")
    pg.wait_for_timeout(500)
    check("default theme is Paper", pg.evaluate("document.documentElement.dataset.theme") == "paper")
    for key, value in (("theme", "paper"), ("motion", "on"), ("particles", "high")):
        pressed = pg.get_attribute(f"button[data-set='{key}'][data-value='{value}']", "aria-pressed")
        check(f"default {key} is {value}", pressed == "true", pressed)
    ctx.close()
    b.close()
httpd.shutdown()
print("ALL PASS" if ok else "SOME FAILED")
sys.exit(0 if ok else 1)
