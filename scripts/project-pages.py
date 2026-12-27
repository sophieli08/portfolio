#!/usr/bin/env python3
"""Write project/<slug>.html for each project sheet in index.html.

Each sheet (a <template data-project="...">) opens over the homepage at /project/<slug>. Before
these pages existed, those URLs were rewritten to /, so a shared link got the homepage's title and
preview image. Each generated page is index.html with its own title, description, canonical URL and
link preview (assets/og/<slug>.jpg); site.js then opens the sheet as it would for any direct visit.
It also rewrites sitemap.xml: the homepage, Dormant's case study and every sheet, and copies the
homepage's sidebar (intro, interests, socials) and footer into play.html, about.html and play/*.html.

Run after any change to index.html:  python3 scripts/project-pages.py
"""
import html
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://www.sophieli.dev"
HOME_IMAGE = "/assets/sophie-li-portfolio-cebf33996e.jpg"

# What each link preview shows (assets/og/<slug>.jpg, 1200 x 630).
IMAGE_ALT = {
    "penn-spark": "Penn Spark design elements: gradient stars, waves, arches and the flame lightbulb logo on cream",
    "the-signal-society": "The Signal Society homepage, its name spelled in cut-out letters among stickers on navy",
    "csa-cultural-show-t-shirt": "Front and back of the CSA Cultural Show T-shirt, with a 2026 poker chip and red and gold playing cards",
    "rising-star-fund": "The Rising Star Fund logo, a blue shooting star with a looping trail",
}


def text(fragment):
    return html.unescape(re.sub(r"<[^>]+>", "", fragment)).strip()


def attr(value):
    return html.escape(value, quote=True)


def sub_once(pattern, repl, s):
    out, n = re.subn(pattern, lambda m: repl, s, count=1)
    if n != 1:
        raise SystemExit(f"index.html: no match for {pattern}")
    return out


def page(index, slug, tpl):
    title = text(re.search(r'<h2 id="sheet-title">(.*?)</h2>', tpl, re.S).group(1)) + " / Sophie Li"
    desc = text(re.search(r'<p class="sheet-lede">(.*?)</p>', tpl, re.S).group(1))
    url = f"{SITE}/project/{slug}"
    image = f"{SITE}/assets/og/{slug}.jpg"
    alt = IMAGE_ALT[slug]
    s = index
    s = sub_once(r"<title>.*?</title>", f"<title>{html.escape(title)}</title>", s)
    s = sub_once(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{attr(desc)}">', s)
    s = sub_once(r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{attr(title)}">', s)
    s = sub_once(r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{attr(desc)}">', s)
    s = sub_once(r'<meta property="og:url" content="[^"]*">', f'<meta property="og:url" content="{url}">', s)
    s = sub_once(r'<link rel="canonical" href="[^"]*">', f'<link rel="canonical" href="{url}">', s)
    s = sub_once(r'<meta property="og:image:width" content="\d+">', '<meta property="og:image:width" content="1200">', s)
    s = sub_once(r'<meta property="og:image:height" content="\d+">', '<meta property="og:image:height" content="630">', s)
    s = sub_once(r'<meta property="og:image:alt" content="[^"]*">', f'<meta property="og:image:alt" content="{attr(alt)}">', s)
    s = sub_once(r'<meta name="twitter:image:alt" content="[^"]*">', f'<meta name="twitter:image:alt" content="{attr(alt)}">', s)
    # The WebPage schema's url (the one followed by primaryImageOfPage), not the WebSite's.
    s, n = re.subn(r'"url": "https://www.sophieli.dev/",(\s*)"primaryImageOfPage"', f'"url": "{url}",\\1"primaryImageOfPage"', s)
    if n != 1:
        raise SystemExit("index.html: no WebPage url")
    s = s.replace(f'"primaryImageOfPage": "{SITE}{HOME_IMAGE}"', f'"primaryImageOfPage": "{image}"')
    # The preview image in the head; the WebSite schema keeps describing the whole site.
    for tag in ("og:image", "twitter:image"):
        key = "property" if tag.startswith("og") else "name"
        s = sub_once(f'<meta {key}="{tag}" content="[^"]*">', f'<meta {key}="{tag}" content="{image}">', s)
    s = sub_once(r'<link rel="image_src" href="[^"]*">', f'<link rel="image_src" href="{image}">', s)
    s = sub_once(r'<img hidden loading="lazy" src="[^"]*" width="2400" height="1260" alt="">',
                 f'<img hidden loading="lazy" src="{image}" width="1200" height="630" alt="">', s)
    return sub_once(r"<!DOCTYPE html>\n", "<!DOCTYPE html>\n<!-- Generated from index.html by scripts/project-pages.py:"
                    " edit index.html, then rerun. -->\n", s)


def sync_shell(index, name):
    """Copy the homepage's sidebar (everything under the name and page links) and footer into a page,
    so Work, Play and About share them. Each page keeps its own name link and current page."""
    sidebar = re.search(r"(?s)</nav>\n      </div>\n(.*?)    </aside>", index).group(1)
    footer = re.search(r"(?s)<footer>.*?</footer>", index).group(0)
    path = ROOT / name
    s = path.read_text()
    s, n = re.subn(r"(?s)(</nav>\n      </div>\n).*?(    </aside>)", lambda m: m.group(1) + sidebar + m.group(2), s, count=1)
    if n != 1:
        raise SystemExit(f"{name}: no sidebar")
    s, n = re.subn(r"(?s)<footer>.*?</footer>", lambda m: footer, s, count=1)
    if n != 1:
        raise SystemExit(f"{name}: no footer")
    path.write_text(s)
    print("synced sidebar and footer in", name)


def main():
    index = (ROOT / "index.html").read_text()
    for name in ("play.html", "about.html", "play/books.html", "play/writing.html"):
        sync_shell(index, name)
    templates = re.findall(r'<template data-project="([\w-]+)">(.*?)</template>', index, re.S)
    for slug, tpl in templates:
        if not (ROOT / "assets/og" / f"{slug}.jpg").exists():
            raise SystemExit(f"missing assets/og/{slug}.jpg")
        out = ROOT / "project" / f"{slug}.html"
        out.write_text(page(index, slug, tpl))
        print("wrote", out.relative_to(ROOT))
    urls = [f"{SITE}/", f"{SITE}/play", f"{SITE}/play/books", f"{SITE}/play/writing", f"{SITE}/about", f"{SITE}/project/dormant"] + [f"{SITE}/project/{slug}" for slug, _ in templates]
    (ROOT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n'
                                      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                      + "".join(f"  <url><loc>{u}</loc></url>\n" for u in urls) + "</urlset>\n")
    print("wrote sitemap.xml")


if __name__ == "__main__":
    main()
