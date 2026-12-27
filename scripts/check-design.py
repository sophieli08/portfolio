"""Checks the stylesheets against the design system in assets/css/site.css (:root). Exits 1 on any break.

Run from the repo root:  python3 scripts/check-design.py   (the pre-commit hook in .githooks runs it)

  type     font-size only var(--fs-*); line-height only var(--lh-*), 0, 1 or normal; one family, var(--font-body)
  weight   400 or 600, nothing else. 600 is for headings, titles, and whatever is selected, current or hovered
  style    no italics, anywhere
  color    literal colors only where a custom property is named (--name: #hex); everything else uses var()
  space    margin, padding and gap only in var(--space-*), the grid variables or --indent;
           raw px only for nudges of 3px or less

A line that has to break a rule says why in a comment starting "off-scale:". @font-face blocks are skipped.
"""
import re, sys, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
CSS = sorted((ROOT / 'assets/css').glob('*.css'))
HTML = [ROOT / 'index.html', ROOT / '404.html', ROOT / 'about.html', ROOT / 'play.html', *sorted((ROOT / 'play').glob('*.html')), *sorted((ROOT / 'project').glob('*.html'))]

COLOR = re.compile(r'#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|lab|lch)\(')
DECL = re.compile(r'(?<![\w-])(--[\w-]+|[a-z-]+)\s*:\s*([^;{}]*)')
SPACE_PROPS = re.compile(r'(margin|padding|gap|row-gap|column-gap)(-[a-z-]+)?$')

def check_value(prop, value):
    v = value.strip().removesuffix('!important').strip()
    if prop.startswith('--') or prop.startswith('mask') or prop.startswith('-webkit-mask'):
        return None
    if COLOR.search(v):
        return 'a literal color: name it in :root and use var()'
    if prop == 'font-size' and not re.fullmatch(r'var\(--fs-[a-z]+\)|inherit|1em', v):
        return 'a font size off the scale: use var(--fs-label|body|title|heading)'
    if prop == 'line-height' and not re.fullmatch(r'var\(--lh-[a-z]+\)|0|1|normal|inherit', v):
        return 'a line height off the scale: use var(--lh-*)'
    if prop == 'font-weight' and v not in ('400', '600', 'inherit', 'normal'):
        return 'a weight other than 400 or 600'
    if prop == 'font-style' and v != 'normal':
        return 'italics: the site has none'
    if prop == 'font-family' and v not in ('var(--font-body)', 'inherit'):
        return 'another font: use var(--font-body)'
    if prop == 'font' and v != 'inherit':
        return 'the font shorthand: set size, line height and weight from the scale instead'
    if SPACE_PROPS.match(prop):
        for m in re.finditer(r'(?<![\w.-])-?(\d+(?:\.\d+)?)px', v):
            if float(m.group(1)) > 3:
                return f'{m.group(0)} of spacing: use var(--space-*), the grid variables or --indent'
    return None

problems = []
for path in CSS:
    in_font_face = 0
    for n, line in enumerate(path.read_text().split('\n'), 1):
        if '@font-face' in line:
            in_font_face = 1
        if in_font_face:
            if '}' in line: in_font_face = 0
            continue
        if 'off-scale:' in line:
            continue
        code = re.sub(r'/\*.*?\*/', '', line)
        for prop, value in DECL.findall(code):
            if re.fullmatch(r'[a-z-]+', value.strip()) and prop in ('a', 'hover', 'focus'):  # pseudo-classes, not declarations
                continue
            why = check_value(prop, value)
            if why:
                problems.append(f'{path.relative_to(ROOT)}:{n}  {prop}: {value.strip()}  -> {why}')
for path in HTML:
    text = path.read_text()
    for m in re.finditer(r'<i>|font-style\s*:\s*italic|style="[^"]*(?:font-size|color)\s*:', text):
        n = text.count('\n', 0, m.start()) + 1
        problems.append(f'{path.relative_to(ROOT)}:{n}  {m.group(0)}  -> type and color belong in the stylesheets')

if problems:
    print('\n'.join(problems))
    print(f'\n{len(problems)} break(s) of the design system. Fix them, or say why on the line with /* off-scale: … */.')
    sys.exit(1)
print('design system: all clear')
