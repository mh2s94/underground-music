"""Still pictures of the metal, the site icons and the share picture, all drawn by assets/metal.js itself.
python ops/brand/make.py [stills] [icons] [share]        nothing named = all three
Needs: pip install playwright opencv-python-headless numpy, and a Chromium (path in CHROMIUM, or the one of Playwright)."""
import base64, os, re, sys
import cv2, numpy as np
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")) + "/"
A, WHAT = ROOT + "assets/", set(sys.argv[1:]) or {"stills", "icons", "share"}
TURN = re.search(r"const TURN = (\{.*?\});", open(A + "stage.js").read())[1]  # yaw, pitch and size of every shape
TOP = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"'

# The mark at 16 pixels: the same U, drawn as one stroke with the bands of light of the metal
FAVICON = f'''<svg {TOP}><title>UNDERGROUND</title><defs><linearGradient id="c" gradientUnits="userSpaceOnUse" x1="0" y1="9" x2="0" y2="56"><stop offset="0" stop-color="#fff"/><stop offset=".22" stop-color="#b9bfc6"/><stop offset=".46" stop-color="#f7f8fa"/><stop offset=".6" stop-color="#d4d8dd"/><stop offset=".68" stop-color="#4d5359"/><stop offset=".84" stop-color="#7d838a"/><stop offset="1" stop-color="#e4e7ea"/></linearGradient></defs><rect width="64" height="64" rx="14"/><path d="M20.5 15.5V34a11.5 11.5 0 0 0 23 0V15.5" fill="none" stroke="url(#c)" stroke-width="12" stroke-linecap="round"/></svg>
'''
FONT = lambda f: base64.b64encode(open(A + "fonts/" + f, "rb").read()).decode()
SHARE = lambda: '''<!doctype html><meta charset=utf-8><style>@font-face{font-family:A;src:url(data:font/woff2;base64,%s);font-stretch:62%% 112%%}@font-face{font-family:G;src:url(data:font/woff2;base64,%s);font-weight:400 700}
*{margin:0}body{background:#000;color:#fff;width:1200px;height:630px;overflow:hidden;position:relative}
#n{position:absolute;left:68px;top:136px;font:700 208px/.83 A;font-stretch:62%%;letter-spacing:-.012em;text-transform:uppercase}
#s{position:absolute;left:76px;top:500px;font:500 32px/42px G;color:#b3b3b3}#w{position:absolute;left:76px;top:70px;font:700 24px/1 A;font-stretch:112%%}canvas{position:absolute;right:-46px;top:-15px;width:660px;height:660px}</style>
<canvas id=c width=1320 height=1320></canvas><p id=w>music.mikasa.me</p><p id=n>Under<br>ground</p><p id=s>News, reviews, charts and radio<br>from the loud end of music</p>''' % (FONT("archivo-latin-700-wdth.woff2"), FONT("geist-latin-wght.woff2"))
# One picture of the metal on black: k pixels wide, shape, yaw, pitch, size, height of the middle
DRAW = """([k,shape,vx,vy,s,oy])=>{const c=document.createElement('canvas');c.width=c.height=k;const M=Metal(c,{steps:120,keep:true}),n=M.SHAPES[shape];Object.assign(M.st,{a:n,b:n,m:0,vx,vy,s,t:.6,oy});M.draw();
const o=document.createElement('canvas');o.width=o.height=k;const x=o.getContext('2d');x.fillRect(0,0,k,k);x.drawImage(c,0,0);M.gl.getExtension('WEBGL_lose_context')?.loseContext();return o.toDataURL('image/png')}"""


def small(im, n): return cv2.resize(im, (n, n), interpolation=cv2.INTER_AREA)
def save(path, im, *how): cv2.imwrite(path, im, list(how)); print(os.path.relpath(path, ROOT), im.shape[1], "x", im.shape[0], os.path.getsize(path) // 1024, "KB")


def rounded(im, n, r=.22):  # rounded corners, transparent outside
    k, m = 4, np.zeros((n * 4, n * 4), np.uint8); q, e = int(n * k * r), n * k
    cv2.rectangle(m, (q, 0), (e - q, e), 255, -1); cv2.rectangle(m, (0, q), (e, e - q), 255, -1)
    for x, y in ((q, q), (e - q - 1, q), (q, e - q - 1), (e - q - 1, e - q - 1)): cv2.circle(m, (x, y), q, 255, -1)
    return np.dstack([small(im, n), small(m, n)])


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get("CHROMIUM") or None, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = b.new_page(viewport={"width": 1200, "height": 630}); page.set_content("<body></body>"); page.add_script_tag(path=A + "metal.js")
    draw = lambda *a: cv2.imdecode(np.frombuffer(base64.b64decode(page.evaluate(DRAW, list(a)).split(",")[1]), np.uint8), 1)
    if "stills" in WHAT:
        for name, (yaw, pitch, size) in page.evaluate("(" + TURN + ")").items(): save(A + f"metal/{name}.webp", small(draw(1280, name, yaw, pitch, size * 1.16, -.01), 640), cv2.IMWRITE_WEBP_QUALITY, 82)
    if "icons" in WHAT:
        big, mask, png = draw(2048, "news", .40, .12, 1.22, -.012), draw(2048, "news", .40, .12, .92, -.012), (cv2.IMWRITE_PNG_COMPRESSION, 9)
        save(A + "icon-192.png", rounded(big, 192), *png); save(A + "icon-512.png", rounded(big, 512), *png); save(A + "icon-maskable-512.png", small(mask, 512), *png); save(A + "apple-touch-icon.png", small(big, 180), *png)
        save(ROOT + "ops/brand/metal-u-1024.webp", small(big, 1024), cv2.IMWRITE_WEBP_QUALITY, 90)
        with open(A + "favicon.svg", "w") as f: f.write(FAVICON)
    if "share" in WHAT:
        page.set_content(SHARE()); page.add_script_tag(path=A + "metal.js"); page.evaluate("document.fonts.ready")
        page.evaluate("()=>{const M=Metal(document.getElementById('c'),{steps:120,keep:true});Object.assign(M.st,{a:1,b:1,m:0,vx:.46,vy:.12,s:.98,t:.6,oy:-.02});M.draw()}"); page.wait_for_timeout(500)
        save(A + "og.png", cv2.imdecode(np.frombuffer(page.screenshot(), np.uint8), 1), cv2.IMWRITE_PNG_COMPRESSION, 9)
    b.close()
