"""Builds index.html: the original Effect Lab bundle (lab/index.html) plus the Crucible (crucible/)."""
import pathlib, re, sys
root = pathlib.Path(__file__).parent
orig = (root / "lab" / "index.html").read_text()
src = root / "crucible"
js = "\n".join((src / f).read_text() for f in sorted(p.name for p in src.glob("*.js")))
css = (src / "styles.css").read_text()
markup = (src / "markup.html").read_text()

s = orig
def sub_once(old, new):
    global s
    n = s.count(old)
    if n != 1:
        sys.exit(f"expected one match for {old[:60]!r}, found {n}")
    s = s.replace(old, new)

# 1. let the Crucible reach the Lab's registry and toolkit (one added statement)
sub_once("requestAnimationFrame(eu);})();", "requestAnimationFrame(eu);window.__voidfx={Rn,Mr,Bench:bo,get current(){return Ge},get opts(){return Kl()}};})();")
# 2. styles
sub_once("@media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto !important; } }\n</style>", "@media (prefers-reduced-motion: reduce) { * { scroll-behavior: auto !important; } }\n" + css + "</style>")
# 3. section switcher, Lab wrapper and the Crucible
nav, rest = markup.split("  <section id=\"crucible-view\"", 1)
sub_once('  <section id="bench-wrap"', nav + '  <div id="lab-view">\n  <section id="bench-wrap"')
sub_once("    <div id=\"grid\"></div>\n  </section>\n</main>", "    <div id=\"grid\"></div>\n  </section>\n  </div>\n  <section id=\"crucible-view\"" + rest + "</main>")
# 4. a way to send the bench effect to the Crucible
sub_once('<span class="seed">seed <span id="seed-o">1</span></span>', '<span class="seed">seed <span id="seed-o">1</span></span><button type="button" id="to-crucible">Use in Crucible</button>')
# 5. the Crucible script
sub_once("</script>\n</body>", "</script>\n<script>\n{\n\"use strict\";\nif (window.__voidfx) {\n" + js + "\n}\n}\n</script>\n</body>")
# 6. photosensitivity warning, shown over everything until the viewer continues
sub_once("<body>\n<main>", "<body>\n" + (src / "warning.html").read_text() + "<main>")
(root / "index.html").write_text(s)
print("built", len(s), "bytes")
