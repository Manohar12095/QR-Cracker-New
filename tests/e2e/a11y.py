"""Accessibility scan (axe-core, WCAG 2.x A and AA) of every route. Fails on serious or critical issues.
Run: python3 tests/e2e/a11y.py   (set A11Y_THEMES=prism,aurora,paper to scan every theme)"""
import os, sys, threading, http.server, socketserver, functools, collections
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from playwright.sync_api import sync_playwright

PORT = 8096
ROUTES = ["#/", "#/qr", "#/qr/scan", "#/qr/bulk", "#/barcode", "#/barcode/scan", "#/barcode/bulk", "#/cipher/encode",
          "#/cipher/classical", "#/cipher/modern", "#/cipher/detect", "#/cipher/matrix", "#/learn", "#/learn/base64", "#/quiz",
          "#/tools", "#/settings", "#/about"]

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

socketserver.TCPServer.allow_reuse_address = True
httpd = socketserver.ThreadingTCPServer(("127.0.0.1", PORT), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=httpd.serve_forever, daemon=True).start()
AXE = os.path.join(ROOT, "vendor", "axe.min.js")
totals = collections.Counter()
failing = []
THEMES = [t.strip() for t in os.environ.get("A11Y_THEMES", "paper").split(",") if t.strip()]
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    for theme in THEMES:
        ctx = b.new_context(viewport={"width": 1366, "height": 900})
        ctx.add_init_script("try { const k='qrlab:v4'; const s=JSON.parse(localStorage.getItem(k)||'{}'); s.settings=Object.assign({},s.settings,{theme:'" + theme + "'}); localStorage.setItem(k, JSON.stringify(s)); } catch (e) {}")
        pg = ctx.new_page()
        print(f"--- theme: {theme}")
        for r in ROUTES:
            pg.goto(f"http://127.0.0.1:{PORT}/{r}", wait_until="networkidle")
            pg.wait_for_timeout(700)
            pg.add_script_tag(path=AXE)
            res = pg.evaluate("""async () => {
                const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
                return r.violations.map(v => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length,
                    sample: (v.nodes[0] && (v.nodes[0].target || []).join(' ')) || '', html: (v.nodes[0] && (v.nodes[0].html || '')).slice(0, 140) }));
            }""")
            bad = [v for v in res if v["impact"] in ("serious", "critical")]
            for v in res:
                totals[(v["impact"], v["id"])] += v["nodes"]
            if bad:
                failing.append((f"{theme} {r}", bad))
            print(f"{r:20s} serious/critical: {len(bad)}   all: {len(res)}")
            if "--all" in sys.argv:
                for v in res:
                    print("    ", v["impact"], v["id"], v["nodes"], "-", v["help"], "|", v["sample"], "|", v["html"][:90])
        ctx.close()
    b.close()
httpd.shutdown()
print("\nIssues by rule (elements):")
for (impact, rule), n in sorted(totals.items(), key=lambda x: ({"critical": 0, "serious": 1, "moderate": 2, "minor": 3}.get(x[0][0], 4), -x[1])):
    print(f"  {impact:9s} {rule:30s} {n}")
for route, bad in failing:
    for v in bad:
        print(f"\n{route}: {v['impact']} {v['id']} — {v['help']}\n   {v['sample']}\n   {v['html']}")
print("\nPASS: no serious or critical issues" if not failing else f"\nFAIL: {len(failing)} route(s) with serious or critical issues")
sys.exit(0 if not failing else 1)
