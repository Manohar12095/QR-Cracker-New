"""Browser smoke test for the whole app: every route renders, the main tools work, nothing throws.
Run: python3 tests/e2e/smoke.py   (needs playwright + chromium, and zxing-cpp + pillow + numpy for decoding checks)"""
import io, os, sys, threading, http.server, socketserver, functools, json
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from playwright.sync_api import sync_playwright

PORT = 8091
U = f"http://127.0.0.1:{PORT}/"
ok = True
def check(name, cond, extra=""):
    global ok
    ok &= bool(cond)
    print(("PASS " if cond else "FAIL ") + name, "" if cond else extra)

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

def serve():
    handler = functools.partial(Quiet, directory=ROOT)
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd

ROUTES = ["#/", "#/qr", "#/qr/scan", "#/qr/bulk", "#/barcode", "#/barcode/scan", "#/barcode/bulk", "#/cipher/encode",
          "#/cipher/classical", "#/cipher/modern", "#/cipher/detect", "#/cipher/matrix", "#/learn", "#/learn/base64", "#/quiz",
          "#/tools", "#/settings", "#/about", "#/does-not-exist"]

httpd = serve()
with sync_playwright() as p:
    browser = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    ctx = browser.new_context(viewport={"width": 1366, "height": 900}, accept_downloads=True, permissions=["clipboard-read", "clipboard-write"])
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)[:200]))
    page.on("console", lambda m: errors.append("CONSOLE " + m.text[:200]) if m.type == "error" and "favicon" not in m.text else None)

    page.goto(U, wait_until="networkidle")
    page.wait_for_selector("#view .hero", timeout=15000)
    check("home renders the hero", page.locator("#view .hero").count() == 1)
    check("home has a hero canvas (3D)", page.locator("#hero-canvas").count() == 1)
    check("theme attribute is set", page.evaluate("document.documentElement.dataset.theme") == "paper")
    check("brand logo loads", page.evaluate("(() => { const i = document.querySelector('.brand-logo'); return !!i && i.complete && i.naturalWidth > 0; })()"))
    check("footer credits are shown", "IN NET CREATIONS" in page.inner_text("footer") and "Manohar_S" in page.inner_text("footer"))
    check("dock is pinned to the bottom", page.evaluate("(() => { const d = document.querySelector('.dock').getBoundingClientRect(); return d.top > innerHeight * 0.5 && d.bottom <= innerHeight + 1; })()"))
    page.evaluate("document.querySelector('[data-skip]').click()")
    page.wait_for_timeout(250)
    check("skip link focuses content without changing the route", page.evaluate("location.hash !== '#view' && document.activeElement && document.activeElement.id === 'view'"))
    check("toasts never block clicks", page.evaluate("getComputedStyle(document.querySelector('#toasts')).pointerEvents") == "none")
    page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
    page.wait_for_timeout(400)
    check("footer clears the bottom dock", page.evaluate("(() => { const f = document.querySelector('.foot').getBoundingClientRect(); const d = document.querySelector('.dock').getBoundingClientRect(); return f.bottom <= d.top + 1; })()"))

    for r in ROUTES:
        page.goto(U + r, wait_until="networkidle")
        page.wait_for_timeout(350)
        txt = page.inner_text("#view")
        check(f"route {r} renders content", len(txt.strip()) > 20, txt[:120])

    page.goto(U + "#/barcode/scan", wait_until="networkidle")
    page.wait_for_timeout(350)
    check("drop zone lays out as a block", page.evaluate("getComputedStyle(document.querySelector('#bs-drop')).display") == "block")
    check("drop zone text stays inside its box", page.evaluate("""(() => {
      const z = document.querySelector('#bs-drop').getBoundingClientRect();
      return [...document.querySelectorAll('#bs-drop strong, #bs-drop > span')].every((n) => {
        const r = n.getBoundingClientRect();
        return r.left >= z.left - 1 && r.right <= z.right + 1 && r.top >= z.top - 1 && r.bottom <= z.bottom + 1;
      });
    })()"""))

    # Missing icons would show up here
    missing = page.evaluate("window.__missingIcons ? [...window.__missingIcons] : []")
    check("every icon name exists", not missing, missing)

    # QR studio: the default code, a test scan, and a real PNG download that decodes
    page.goto(U + "#/qr", wait_until="networkidle")
    page.wait_for_selector("#qr-preview canvas", timeout=20000)
    page.fill("#f-url", "https://example.com/menu")
    page.wait_for_timeout(900)
    page.wait_for_function("document.querySelector('#qr-test') && document.querySelector('#qr-test').innerText.toLowerCase().includes('test scan')", timeout=20000)
    test_text = page.inner_text("#qr-test")
    check("QR test scan passes", "passed" in test_text.lower(), test_text[:200])
    with page.expect_download(timeout=20000) as dl:
        page.click("#ex-png")
    data = open(dl.value.path(), "rb").read()
    check("QR PNG download is a real PNG", data[:8] == b"\x89PNG\r\n\x1a\n" and len(data) > 2000, len(data))
    try:
        import zxingcpp
        from PIL import Image
        img = Image.open(io.BytesIO(data)).convert("RGB")
        found = [r.text for r in zxingcpp.read_barcodes(img)]
        check("QR PNG decodes back to the URL", "https://example.com/menu" in found, found)
    except ImportError:
        print("SKIP decode check (install zxing-cpp pillow numpy)")

    # Emptying a required field must clear the old preview's byte count too.
    page.fill("#f-url", "")
    page.wait_for_timeout(500)
    check("empty required field clears the QR byte count", page.inner_text("#qr-bytes").strip() == "", page.inner_text("#qr-bytes"))
    page.fill("#f-url", "https://example.com/menu")
    page.wait_for_timeout(600)

    # Barcode: EAN-13 with check digit added; downloaded PNG decodes
    page.goto(U + "#/barcode", wait_until="networkidle")
    page.wait_for_selector("#bc-preview canvas", timeout=20000)
    page.select_option("#bc-format", "ean13")
    page.fill("#bc-value", "400638133393")
    page.wait_for_timeout(700)
    check("barcode check digit added", "4006381333931" in page.inner_text("#bc-msg"), page.inner_text("#bc-msg"))
    with page.expect_download(timeout=20000) as dl:
        page.click("#bc-png")
    try:
        import zxingcpp
        from PIL import Image
        img = Image.open(io.BytesIO(open(dl.value.path(), "rb").read())).convert("RGB")
        found = [r.text for r in zxingcpp.read_barcodes(img)]
        check("barcode PNG decodes to 4006381333931", "4006381333931" in found, found)
    except ImportError:
        pass

    # Cipher: base64, a classical cipher, and the detector
    page.goto(U + "#/cipher/encode", wait_until="networkidle")
    page.fill("#enc-in", "Hello, World!")
    page.wait_for_timeout(300)
    check("base64 of Hello, World!", page.inner_text("#enc-out").strip() == "SGVsbG8sIFdvcmxkIQ==", page.inner_text("#enc-out"))
    page.goto(U + "#/cipher/classical", wait_until="networkidle")
    page.wait_for_selector("#cl-in", timeout=10000)
    page.fill("#cl-in", "ATTACK AT DAWN")
    page.wait_for_timeout(300)
    check("caesar shift 3", "DWWDFN DW GDZQ" in page.inner_text("#cl-out"), page.inner_text("#cl-out"))
    page.goto(U + "#/cipher/detect", wait_until="networkidle")
    page.fill("#det-in", "SGVsbG8sIFdvcmxkIQ==")
    page.wait_for_timeout(400)
    check("detector finds Base64", "Base64" in page.inner_text("#det-out"), page.inner_text("#det-out")[:200])

    # The matrix segmented control must stay on one line.
    page.goto(U + "#/cipher/matrix", wait_until="networkidle")
    page.wait_for_timeout(300)
    check("matrix segmented control stays on one line", page.evaluate("""(() => {
      const s = document.querySelector('.seg');
      const b = s && s.querySelector('button');
      return !!s && !!b && getComputedStyle(s).flexWrap === 'nowrap' && s.getBoundingClientRect().height < b.getBoundingClientRect().height * 1.8;
    })()"""))

    # Modern cryptography: SHA-256 of abc is known
    page.goto(U + "#/cipher/modern", wait_until="networkidle")
    page.wait_for_function("document.querySelector('#h-out') && document.querySelector('#h-out').innerText.includes('ba7816bf')", timeout=20000)
    check("SHA-256 of abc matches the standard", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad" in page.inner_text("#h-out"))
    page.fill("#en-pt", "round trip ✓")
    page.click("#en-go")
    page.wait_for_function("document.querySelector('#en-ct') && document.querySelector('#en-ct').value.length > 40", timeout=30000)
    page.click("#de-go")
    page.wait_for_function("document.querySelector('#en-out') && document.querySelector('#en-out').innerText.includes('round trip')", timeout=30000)
    check("AES round trip in the browser", "round trip" in page.inner_text("#en-out"))

    # Learn: open a lesson, mark it complete, and XP goes up
    page.goto(U + "#/learn/base64", wait_until="networkidle")
    page.wait_for_selector("#lesson-done", timeout=10000)
    xp0 = page.evaluate("JSON.parse(localStorage.getItem('qrlab:v4')||'{}').quiz?.xp||0")
    page.click("#lesson-done")
    page.wait_for_timeout(300)
    xp1 = page.evaluate("JSON.parse(localStorage.getItem('qrlab:v4')||'{}').quiz?.xp||0")
    check("completing a lesson adds 20 XP", xp1 - xp0 == 20, (xp0, xp1))

    # Quiz: practice round, answer one, see the explanation
    page.goto(U + "#/quiz", wait_until="networkidle")
    page.click("#q-start")
    page.wait_for_selector(".quiz-opt", timeout=10000)
    page.click(".quiz-opt >> nth=0")
    page.wait_for_selector("#explain .quiz-explain", timeout=5000)
    check("quiz explains the answer", "Correct" in page.inner_text("#explain") or "Not quite" in page.inner_text("#explain"))

    # Settings: theme change applies immediately
    page.goto(U + "#/settings", wait_until="networkidle")
    page.click("button[data-set='theme'][data-value='paper']")
    page.wait_for_timeout(200)
    check("paper theme applies", page.evaluate("document.documentElement.dataset.theme") == "paper")
    page.click("button[data-set='theme'][data-value='prism']")

    # Navigation resets the scroll offset instead of keeping the old page's position.
    page.goto(U + "#/learn", wait_until="networkidle")
    page.evaluate("window.scrollTo(0, 520)")
    page.wait_for_timeout(200)
    page.click(".dock a[href='#/qr']")
    page.wait_for_timeout(600)
    check("navigating resets the scroll to the top", page.evaluate("window.scrollY") == 0, page.evaluate("window.scrollY"))

    # Command palette
    page.goto(U + "#/", wait_until="networkidle")
    page.keyboard.press("Control+k")
    page.wait_for_function("document.activeElement && document.activeElement.id === 'palette-input'", timeout=3000)
    page.keyboard.type("quiz")
    page.wait_for_timeout(200)
    check("palette finds the quiz", "Quiz" in page.inner_text("#palette-list"))
    page.keyboard.press("Escape")

    # Tools: password generator is random and the right length
    page.goto(U + "#/tools", wait_until="networkidle")
    page.wait_for_timeout(300)
    pw = page.inner_text("#pw-out")
    check("password has the chosen length", len(pw) == 20, pw)

    real = [e for e in errors if "favicon" not in e]
    check("no page or console errors", not real, real[:6])
    browser.close()
httpd.shutdown()
print("ALL PASS" if ok else "SOME FAILED")
sys.exit(0 if ok else 1)
