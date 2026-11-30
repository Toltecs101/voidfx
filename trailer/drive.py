import asyncio, sys, base64, subprocess, os, json
from playwright.async_api import async_playwright
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, "out"); os.makedirs(OUT, exist_ok=True)
URL = "file://" + os.path.abspath(os.path.join(HERE, "..", "index.html"))
async def open_page(p):
    b = await p.chromium.launch(args=["--no-sandbox"])
    pg = await b.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" and "ERR_FAILED" not in m.text else None)
    await pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    await pg.goto(URL); await pg.wait_for_timeout(400)
    await pg.add_script_tag(path=os.path.join(HERE, "composer.js"))
    return b, pg, errs
async def stills(fs):
    async with async_playwright() as p:
        b, pg, errs = await open_page(p)
        for f in fs:
            d = await pg.evaluate("(f) => window.__t2.still(f)", f)
            open(f"{OUT}/s-{f}.png", "wb").write(base64.b64decode(d.split(",")[1]))
        print("\n".join(errs) or "no errors"); await b.close()
async def render(a, b_):
    async with async_playwright() as p:
        b, pg, errs = await open_page(p)
        # scenes are rendered in chunks of whole shots so stage state stays continuous
        tmp = f"{OUT}/part-{a:04d}.tmp.mp4"
        ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", "30", "-c:v", "png", "-i", "-",
            "-vf", "scale=1920:1080:flags=neighbor,format=yuv420p", "-c:v", "libx264", "-crf", "17", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", "30", "-f", "mp4", tmp], stdin=subprocess.PIPE)
        for s in range(a, b_, 10):
            for d in await pg.evaluate("([a,n]) => window.__t2.frames(a,n)", [s, min(10, b_ - s)]): ff.stdin.write(base64.b64decode(d.split(",")[1]))
        ff.stdin.close()
        if ff.wait() == 0: os.replace(tmp, f"{OUT}/part-{a:04d}.mp4"); print("part", a, b_)
        print("\n".join(errs) or "no errors"); await b.close()
if __name__ == "__main__":
    if sys.argv[1] == "stills": asyncio.run(stills(json.loads(sys.argv[2])))
    else: asyncio.run(render(int(sys.argv[2]), int(sys.argv[3])))
