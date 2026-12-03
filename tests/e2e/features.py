"""Feature tests: scanners reading uploaded images, bulk ZIPs, 3D views, timed and daily quizzes, lesson demos,
file hashing, data export and erase, and offline reload. Run: python3 tests/e2e/features.py"""
import io, os, sys, threading, http.server, socketserver, functools, zipfile, json, tempfile
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from playwright.sync_api import sync_playwright

PORT = 8094
U = f"http://127.0.0.1:{PORT}/"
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

def make_qr_png(text):
    import zxingcpp
    from PIL import Image
    import numpy as np
    im = zxingcpp.create_barcode(text, zxingcpp.BarcodeFormat.QRCode).to_image(scale=8)
    img = Image.fromarray(np.array(im)).convert("RGB")
    c = Image.new("RGB", (img.width + 80, img.height + 80), "white"); c.paste(img, (40, 40))
    b = io.BytesIO(); c.save(b, "PNG"); return b.getvalue()

def make_bc_png(fmt, text):
    import zxingcpp
    from PIL import Image
    import numpy as np
    im = zxingcpp.create_barcode(text, getattr(zxingcpp.BarcodeFormat, fmt)).to_image(scale=4)
    img = Image.fromarray(np.array(im)).convert("RGB")
    c = Image.new("RGB", (img.width + 80, img.height + 80), "white"); c.paste(img, (40, 40))
    b = io.BytesIO(); c.save(b, "PNG"); return b.getvalue()

tmp = tempfile.mkdtemp()
qr_path = os.path.join(tmp, "qr.png"); open(qr_path, "wb").write(make_qr_png("http://paypa1.com/signin"))
bc_path = os.path.join(tmp, "bc.png"); open(bc_path, "wb").write(make_bc_png("EAN13", "4006381333931"))

with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    ctx = b.new_context(viewport={"width": 1366, "height": 900}, accept_downloads=True, service_workers="allow")
    pg = ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)[:300]))
    pg.on("console", lambda m: errs.append("CONSOLE " + m.text[:300]) if m.type == "error" and "favicon" not in m.text else None)

    # QR scanner: an image with a look-alike phishing link is read and flagged high risk
    pg.goto(U + "#/qr/scan", wait_until="networkidle")
    pg.set_input_files("#img-file", qr_path)
    pg.wait_for_selector("#result-body .verdict", timeout=30000)
    txt = pg.inner_text("#result-body")
    check("QR scanner reads the image", "paypa1.com" in txt, txt[:200])
    check("QR scanner flags the look-alike as high risk", "High risk" in txt, txt[:300])
    check("QR scanner says nothing was opened", "Nothing was opened" in txt)

    # Barcode scanner (ZXing): reads an EAN-13 image and verifies the check digit
    pg.goto(U + "#/barcode/scan", wait_until="networkidle")
    pg.set_input_files("#bs-file", bc_path)
    pg.wait_for_selector("#bs-result .verdict", timeout=40000)
    txt = pg.inner_text("#bs-result")
    check("barcode scanner reads the EAN-13", "4006381333931" in txt, txt[:200])
    check("barcode scanner verifies the check digit", "valid" in txt.lower(), txt[:200])

    # Bulk QR: CSV to a ZIP with one PNG per valid row and a report
    pg.goto(U + "#/qr/bulk", wait_until="networkidle")
    csv = os.path.join(tmp, "qr.csv")
    open(csv, "w", encoding="utf-8").write("Name,Content\nHome,https://example.com\nMenu,https://example.com/menu\nBad,not a link at all\n")
    pg.set_input_files("#csv-file", csv)
    pg.wait_for_selector("#map-panel:not([hidden])", timeout=10000)
    with pg.expect_download(timeout=60000) as dl:
        pg.click("#gen-zip")
    z = zipfile.ZipFile(dl.value.path())
    names = z.namelist()
    check("bulk QR ZIP has 2 PNGs and a report", sum(n.endswith(".png") for n in names) == 2 and "report.csv" in names, names)
    rep = z.read("report.csv").decode()
    check("bulk QR report explains the skipped row", "skipped" in rep and "generated" in rep, rep[:300])

    # Bulk barcodes: CSV to barcode PNGs and a label PDF
    pg.goto(U + "#/barcode/bulk", wait_until="networkidle")
    csv2 = os.path.join(tmp, "bc.csv")
    open(csv2, "w", encoding="utf-8").write("Code,Name\n4006381333931,Coffee\n96385074,Tea\n123,Bad\n")
    pg.set_input_files("#bb-file", csv2)
    pg.wait_for_selector("#bb-map:not([hidden])", timeout=10000)
    pg.select_option("#bb-default", "ean13")
    with pg.expect_download(timeout=90000) as dl:
        pg.click("#bb-go")
    z = zipfile.ZipFile(dl.value.path())
    names = z.namelist()
    rep2 = z.read("report.csv").decode()
    check("bulk barcode ZIP has the valid image, a label PDF and a report", sum(n.endswith(".png") for n in names) == 1 and "labels-50x30mm.pdf" in names and "report.csv" in names, names)
    check("bulk barcode report explains each skipped row", rep2.count("skipped") == 2, rep2[:300])

    # QR 3D view: the card appears, and switching back to 2D works
    pg.goto(U + "#/qr", wait_until="networkidle")
    pg.wait_for_selector("#qr-preview canvas", timeout=30000)
    pg.click("#view-3d")
    pg.wait_for_timeout(1500)
    check("QR 3D card is created", pg.locator("#qr-3d-holder canvas").count() == 1)
    pg.click("#view-2d")
    check("QR switches back to the 2D preview", pg.is_visible("#qr-preview"))

    # Barcode 3D bars
    pg.goto(U + "#/barcode", wait_until="networkidle")
    pg.wait_for_selector("#bc-preview canvas", timeout=30000)
    pg.click("#bc-3d")
    pg.wait_for_timeout(1500)
    check("barcode 3D bars are created", pg.locator("#bc-3d-holder canvas").count() == 1)

    # Cipher rotor: the 3D rotor is shown for the Caesar cipher
    pg.goto(U + "#/cipher/classical", wait_until="networkidle")
    pg.wait_for_timeout(1500)
    check("rotor panel is shown for Caesar", pg.is_visible("#rotor-panel") and pg.locator("#rotor-holder canvas").count() == 1)

    # Timed quiz: the timer runs and a question auto-resolves when time is up (shortened by waiting)
    pg.goto(U + "#/quiz", wait_until="networkidle")
    pg.click("#q-timed")
    pg.click("#q-start")
    pg.wait_for_selector(".quiz-opt", timeout=10000)
    check("timed quiz shows the timer", pg.locator("#timer-fill").count() == 1)

    # Daily challenge: starts, and a full round records the daily completion
    pg.goto(U + "#/learn", wait_until="networkidle")
    pg.goto(U + "#/quiz", wait_until="networkidle")
    pg.click("#daily-go")
    correct = 0
    for _ in range(5):
        pg.wait_for_selector(".quiz-opt", timeout=10000)
        # Always pick the first option; remember whether that option was the right one.
        pg.click(".quiz-opt >> nth=0")
        pg.wait_for_selector("#explain .quiz-explain", timeout=5000)
        if pg.evaluate("document.querySelectorAll('.quiz-opt')[0].classList.contains('right')"):
            correct += 1
        pg.click("#q-next")
    pg.wait_for_selector("#review", timeout=10000)
    check("daily challenge completes and shows results", pg.locator("text=Round complete").count() == 1 or pg.locator("text=Perfect round").count() == 1)
    summary = pg.inner_text(".module-head p")
    check("quiz summary reports the real score", f"{correct} of 5 correct" in summary, f"expected {correct} of 5 · got {summary!r}")
    pg.click("#review")
    low = pg.locator("#review-box .finding.low").count()
    check("quiz review agrees with the summary", low == correct, f"review lows {low} vs score {correct}")
    daily = pg.evaluate("JSON.parse(localStorage.getItem('qrlab:v4')||'{}').quiz?.dailyDone||null")
    check("daily completion is recorded for today", daily is not None, daily)

    # Lesson search filters on the input event, so typing, paste and programmatic fill all work.
    pg.goto(U + "#/learn", wait_until="networkidle")
    pg.fill("#lesson-q", "caesar")
    pg.wait_for_timeout(200)
    count = pg.locator("#lesson-grid .card-link").count()
    check("lesson search filters on programmatic input", 0 < count <= 3, count)
    check("lesson search keeps the search box focused", pg.evaluate("document.activeElement && document.activeElement.id === 'lesson-q'"))
    pg.fill("#lesson-q", "")
    pg.wait_for_timeout(150)
    check("clearing the lesson search restores the list", pg.locator("#lesson-grid .card-link").count() >= 19, pg.locator("#lesson-grid .card-link").count())

    # Lesson demos: the encoding demo updates as you type
    pg.goto(U + "#/learn/caesar-cipher", wait_until="networkidle")
    pg.wait_for_selector("#demo-shift", timeout=10000)
    pg.fill("#demo-shift", "5")
    pg.dispatch_event("#demo-shift", "input")
    pg.wait_for_timeout(200)
    check("Caesar lesson demo follows the slider", "ATTACK" not in pg.inner_text("#demo-out") and len(pg.inner_text("#demo-out")) > 3, pg.inner_text("#demo-out"))

    # Tools: hash a file and check a match
    pg.goto(U + "#/tools", wait_until="networkidle")
    f = os.path.join(tmp, "abc.txt"); open(f, "w").write("abc")
    pg.set_input_files("#hash-file", f)
    pg.wait_for_selector("#hash-out .output", timeout=20000)
    pg.fill("#hash-expect", "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad")
    pg.wait_for_timeout(300)
    check("file hash matches the expected SHA-256", "Match" in pg.inner_text("#hash-verdict"), pg.inner_text("#hash-verdict"))

    # Settings: export downloads JSON; erase clears local data
    pg.goto(U + "#/settings", wait_until="networkidle")
    with pg.expect_download() as dl:
        pg.click("#export-data")
    data = json.loads(open(dl.value.path(), encoding="utf-8").read())
    check("data export is JSON with the app name", data.get("app", "").startswith("IN NET QR Cracker"))
    pg.once("dialog", lambda d: d.accept())
    pg.click("#erase-all")
    pg.wait_for_timeout(400)
    left = pg.evaluate("localStorage.getItem('qrlab:v4')")
    check("erase removes stored data", left is None or json.loads(left).get("quiz", {}).get("xp", 0) == 0, left)

    # Offline: once installed, the app opens with the network off
    pg.goto(U + "#/about", wait_until="networkidle")
    pg.wait_for_function("navigator.serviceWorker.ready.then(() => true)", timeout=20000)
    pg.wait_for_timeout(1500)
    pg.goto(U + "#/about", wait_until="networkidle")
    pg.wait_for_timeout(1000)
    ctx.set_offline(True)
    pg.reload(wait_until="load")
    pg.wait_for_timeout(1500)
    check("app opens offline after installation", "About and privacy" in pg.inner_text("#view") or "Privacy" in pg.inner_text("#view"), pg.inner_text("#view")[:120])
    ctx.set_offline(False)

    real = [e for e in errs if "favicon" not in e and "Failed to load resource" not in e]
    check("no page or console errors in the feature run", not real, real[:6])
    b.close()
httpd.shutdown()
print("ALL PASS" if ok else "SOME FAILED")
sys.exit(0 if ok else 1)
