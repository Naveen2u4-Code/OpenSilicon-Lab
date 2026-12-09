"""Render the course's circuit figures and place them in the module pages.

    python tools/figures/build.py                 # render every module's SVGs and insert them into the pages
    python tools/figures/build.py a05 a06         # only these modules
    python tools/figures/build.py --sheet out.html  # also write a review sheet of every figure

Needs: pip install schemdraw ziamath latex2mathml

Figures are defined in figs_<module>.py. Each entry names the page heading it belongs under:
("h4", "Resistive load") puts it at the top of that panel, ("h2", "6. ...") right under the section heading.
Re-running replaces the figures it inserted earlier (marked data-fig="<module>/<name>"), so it is safe to repeat.
"""
import html
import importlib
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
sys.path.insert(0, HERE)

PAGES = {
    "a01": "analog/a01-circuit-analysis.html",
    "a02": "analog/a02-semiconductor-devices.html",
    "a03": "analog/a03-opamps.html",
    "a04": "analog/a04-digital-for-analog.html",
    "a05": "analog/a05-single-stage-amplifiers.html",
    "a06": "analog/a06-current-mirrors.html",
    "a07": "analog/a07-differential-pairs.html",
    "a08": "analog/a08-frequency-response.html",
    "a09": "analog/a09-feedback-stability.html",
    "a10": "analog/a10-opamp-design.html",
    "a11": "analog/a11-references.html",
    "a12": "analog/a12-power-management.html",
    "a13": "analog/a13-comparators-switched-capacitors.html",
    "a14": "analog/a14-nyquist-data-converters.html",
    "a15": "analog/a15-oversampling-converters.html",
    "a16": "analog/a16-plls-high-speed-io-rf.html",
}
PX_PER_PT = 1.15  # SVG user units are points; draw every figure at the same scale
WIDE_PX = 360     # wider figures make their panel span the full row (.schem.wide in style.css)


def svg_size(path):
    s = open(path, encoding="utf-8").read(600)
    m = re.search(r'viewBox="([-\d.e]+) ([-\d.e]+) ([\d.e]+) ([\d.e]+)"', s)
    return float(m.group(3)), float(m.group(4))


def render(mod):
    m = importlib.import_module("figs_" + mod)
    out = os.path.join(ROOT, "assets", "figs", mod)
    os.makedirs(out, exist_ok=True)
    done = []
    for f in m.FIGS:
        path = os.path.join(out, f["name"] + ".svg")
        f["draw"]().save(path)
        w, h = svg_size(path)
        done.append(dict(f, path=path, w=w * PX_PER_PT, h=h * PX_PER_PT))
    return done


def figure_html(mod, f):
    src = "../assets/figs/%s/%s.svg" % (mod, f["name"])
    cls = "schem wide" if f["w"] > WIDE_PX else "schem"
    return ('<figure class="%s" data-fig="%s/%s"><img src="%s" width="%d" height="%d" alt="%s" loading="lazy">'
            '<figcaption>%s</figcaption></figure>') % (
        cls, mod, f["name"], src, round(f["w"]), round(f["h"]), html.escape(f["alt"], quote=True), f["caption"])


def place(mod, figs):
    path = os.path.join(ROOT, PAGES[mod])
    s = open(path, encoding="utf-8").read()
    # remove figures this script inserted before
    s = re.sub(r'\n?<figure class="schem[^"]*" data-fig="%s/[^"]+">.*?</figure>' % mod, "", s, flags=re.S)
    missing = []
    for f in figs:
        kind, title = f["anchor"]
        # heading text may contain inline tags (<sub>), so compare on the tag-free text
        pat = re.compile(r"(<%s[^>]*>)(.*?)(</%s>)" % (kind, kind), re.S)
        hit = None
        for m in pat.finditer(s):
            if re.sub(r"<[^>]+>", "", m.group(2)).strip() == title:
                hit = m
                break
        if not hit:
            missing.append(title)
            continue
        s = s[:hit.end()] + "\n" + figure_html(mod, f) + s[hit.end():]
    open(path, "w", encoding="utf-8", newline="").write(s)
    return missing


def sheet(path, results):
    rows = []
    for mod, figs in results:
        for f in figs:
            rows.append('<div class="c"><img src="%s" width="%d"><p><b>%s/%s</b> &middot; %s</p></div>' % (
                "file:///" + f["path"].replace("\\", "/"), round(f["w"]), mod, f["name"], f["caption"]))
    open(path, "w", encoding="utf-8").write(
        "<!doctype html><meta charset=utf-8><style>body{font:13px system-ui;background:#f6f6fb;margin:16px}"
        ".c{display:inline-block;vertical-align:top;background:#fff;border-radius:10px;padding:12px;margin:6px;max-width:560px}"
        "p{margin:6px 0 0;color:#555;max-width:520px}img{max-width:100%;height:auto}</style>" + "".join(rows))


if __name__ == "__main__":
    args = sys.argv[1:]
    sheet_path = None
    if "--sheet" in args:
        i = args.index("--sheet"); sheet_path = args[i + 1]; del args[i:i + 2]
    no_place = "--no-place" in args
    args = [a for a in args if a != "--no-place"]
    mods = args or [m for m in PAGES if os.path.exists(os.path.join(HERE, "figs_%s.py" % m))]
    results = []
    for mod in mods:
        figs = render(mod)
        results.append((mod, figs))
        miss = [] if no_place else place(mod, figs)
        print("%s: %d figures%s" % (mod, len(figs), ("; NOT PLACED: " + ", ".join(miss)) if miss else ""))
    if sheet_path:
        sheet(sheet_path, results)
