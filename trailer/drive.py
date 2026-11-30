import asyncio, sys, base64, subprocess, os, json
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__))
URL = "file://" + os.path.join(HERE, "..", "index.html")
OUT = os.path.join(HERE, "out")
os.makedirs(OUT, exist_ok=True)
async def page_with_composer(p):
    b = await p.chromium.launch(args=["--no-sandbox"])
    pg = await b.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "ERR_FAILED" not in m.text else None)
    await pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    await pg.goto(URL); await pg.wait_for_timeout(400)
    await pg.add_script_tag(path=os.path.join(HERE, "composer.js"))
    return b, pg, errs
async def stills(spec):
    async with async_playwright() as p:
        b, pg, errs = await page_with_composer(p)
        for name, f in spec:
            d = await pg.evaluate("([n,f]) => window.__trailer.still(n,f)", [name, f])
            path = f"{OUT}/still-{name}-{f}.png"
            open(path, "wb").write(base64.b64decode(d.split(",")[1]))
            subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", path, "-vf", "scale=1920:1080:flags=neighbor", path.replace(".png", "-big.png")])
        print("\n".join(errs) or "no errors"); await b.close()
async def render(names):
    async with async_playwright() as p:
        b, pg, errs = await page_with_composer(p)
        order = await pg.evaluate("window.__trailer.ORDER"); lens = await pg.evaluate("window.__trailer.lens")
        for name, n in zip(order, lens):
            if names and name not in names: continue
            await pg.evaluate("(n) => window.__trailer.setup(n)", name)
            tmp = f"{OUT}/scene-{name}.tmp.mp4"
            ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", "30", "-c:v", "png", "-i", "-",
                                   "-vf", "scale=1920:1080:flags=neighbor,format=yuv420p", "-c:v", "libx264", "-crf", "18", "-preset", "veryfast",
                                   "-pix_fmt", "yuv420p", "-r", "30", "-f", "mp4", tmp], stdin=subprocess.PIPE)
            for start in range(0, n, 15):
                frames = await pg.evaluate("([a,c]) => window.__trailer.frames(a,c)", [start, min(15, n - start)])
                for d in frames: ff.stdin.write(base64.b64decode(d.split(",")[1]))
            ff.stdin.close(); rc = ff.wait()
            if rc == 0: os.replace(tmp, f"{OUT}/scene-{name}.mp4"); print("scene", name, n, "frames")
            else: print("FAILED", name)
        print("\n".join(errs) or "no errors"); await b.close()
if __name__ == "__main__":
    if sys.argv[1] == "stills": asyncio.run(stills(json.loads(sys.argv[2])))
    else: asyncio.run(render(sys.argv[2:]))
