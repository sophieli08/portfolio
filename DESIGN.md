# Design system

The rules every page of sophieli.dev follows. The values live in `:root` at the top of `assets/css/site.css`; this file says how to use them.

`python3 scripts/check-design.py` enforces the parts that can be checked, and the pre-commit hook runs it before every commit. After cloning, turn the hook on once with `git config core.hooksPath .githooks`.

If a line truly has to break a rule, say why on that line with a comment that starts with `off-scale:`, for example `/* off-scale: centers 44px tap targets */`. Keep these rare.

## Font

- **Figtree** for all text, through `var(--font-body)`. There is one file, upright only, with weights 400 to 600.
- **Hand-lettered titles**, meaning the name and the project titles, are Sophie's calligraphy, drawn by `assets/js/ink.js`. Every title has the same lowercase height: 64px in the source images, shown at 20–28px. A new title comes from `scripts/title-strokes.py`.
- **Logos aren't text.** The Dormant wordmark is the only other typeface, and it appears only inside the logo.

## Type scale

The site uses four sizes and nothing else.

| Role | Size / line height | Look | Used for |
|---|---|---|---|
| Label | `--fs-label` 13 / `--lh-body` 23px (`--lh-label` 18px when it wraps) | Regular, **uppercase**, letter spacing `.105em`, label gray | Fact names, card meta, page links (Work, Play, About), view switches, project links, captions, footer place |
| Body | `--fs-body` 16 / `--lh-body` 23px | Regular, gray | Everything you read |
| Title | `--fs-title` 18 / `--lh-title` 24px | Semibold, letter spacing `-0.01em`, dark | Card titles, subsection headings (h3) |
| Heading | `--fs-heading` 24 / `--lh-heading` 30px | Semibold, letter spacing `-0.02em`, dark | Section and page headings (h2) |

**Captions** under or beside pictures and videos are labels: small, uppercase and letter-spaced. They're label gray, or the panel's own color on a project's colored panel (Dormant's green).

Card labels may tighten their letter spacing only when a card is too narrow to fit them on one line.

### Weight

- **Two weights only:** regular (400) and semibold (600).
- **Semibold** is for headings, titles, and whatever is **selected, current or hovered** in a list: the current page (Work, Play or About), the current section in the Dormant menu, and a hovered list item.
- **Nothing else is bold**, including words inside a sentence.

### Italics

- **None, anywhere.** `em` and `i` render upright.
- **Emphasis or state** is shown with color (blue for current or selected) or with weight.

### Writing

- **Plain, descriptive headings** that say what the section is about. Avoid punchy or aphoristic lines, and especially the "X, not Y" shape.
- **Sentence case.** Labels become uppercase through CSS, not by typing capitals.

## Color

### Text

Text uses only these four colors, each tinted toward the blue so they belong together. Contrast is measured on white.

| Variable | Value | Contrast | Used for |
|---|---|---|---|
| `--dark` | `#2b3247` | 12.7:1 | Headings, titles, fact values |
| `--gray` | `#646a7c` | 5.4:1 | Everything else you read |
| `--gray-label` | `#868a96` | 3.5:1 | Small uppercase labels, a step lighter so the values under them stand out |
| `--accent` / `--accent-deep` | `#91afe7` | 2.2:1 | **Blue means you can interact with it** |

Blue is the color of the hand-lettered name. It is used for:
- links
- hover
- the current page and current section
- indicator dots, icons and symbols
- focus rings
- highlighted text

Card titles are gray, and the whole card label turns blue on hover.

The blue doesn't reach the 4.5:1 that accessibility guidelines ask for text. That was a deliberate choice, to match the lettering. To darken blue text later, change `--accent-deep` only.

### Everything else

Every other color has a name in `:root`, with a comment saying what it's for:
- the page white
- the selection highlight
- cover tints for each project
- the lavender-to-pink washes
- shadows and frosted glass
- Dormant's own greens (`--dc-*`)

Stylesheets never write a color directly; they use `var()`. A new color gets a name first.

Project pages may use their own product's colors inside their own panels, the way Dormant uses its greens.

## Spacing

- **Steps:** `--space-1` to `--space-8`, which are **4, 8, 16, 24, 32, 48, 64, 96px**. Margins, padding and gaps use only these.
- **Layout distances:** `--grid-gap` (20px), `--grid-margin` (28px) and `--indent` (14px, the room for a list dot, and how far a hovered or current item steps right).
- **Optical nudges** of 3px or less are allowed, to line things up.
- **Functional sizes** that aren't spacing say why with `off-scale:`. Examples are the 44px tap targets, room for a fixed button, and scroll offsets that match a sticky header.

## Grid

| Screen | Columns |
|---|---|
| Desktop | 12, with 20px gutters and 28px page margins |
| Very wide screens (2100px and up) | 16 |
| Tablets | 8 |
| Phones | 4, with 16px gutters |

- **Text column:** write-ups and project sheets use 8 columns (`--content-cols`), or 4 on phones.
- **Facts:** each fact takes 2 columns, so four fit across a sheet and two on phones.
- **Controls on columns** are centered, one to a column: the Layered / Index switch.
- **Inside a panel**, everything sits one gutter (`--grid-gap`) in from the panel's edges: the caption in the top left corner, play and replay in the top right.
- **Edges:** every block starts and ends on a column line. Text stops before its block ends: a description is capped at about 25em so lines stay readable.

## A project page, in order

1. The project's logo, fit whole into a 64px square, with 16px below it (`class="sheet-icon sheet-logo"`). Every project has one, as a transparent image, or inline SVG for Dormant
2. The hand-lettered title
3. One line of description, in body gray
4. Links, in label style: blue if it is a link, label gray if not, separated by `/`
5. The facts: Timeline, Role, Skills, With, Tools, Organization, Status, as fits
6. The work

On the homepage, each project's sheet in `index.html` follows the same order. Dormant has its own page, `project/dormant.html`, and starts the same way.

## Work, Play and About

- **Three pages, in this order, in the sidebar:** Work (the homepage, `index.html`, every project), Play (`play.html`) and About (`about.html`). The current one is marked like a selected item: blue, semibold, with the dot.
- **Play and About use the homepage's layout:** the same sidebar and footer (the name, which links home, the page links, the intro, the interests and socials at the bottom, and the clock and place), copied from `index.html` by `scripts/project-pages.py`, and the page's writing and photos in 8 columns where the cards would be. Their styles are in `assets/css/page.css`.
- **Pages under Play** live in `play/` and are linked from `play.html`: books (`play/books.html`) and writing (`play/writing.html`). They use the same layout, with Play marked as the current page.
- **Quotes** on `play.html` sit under those links as body text, in quotation marks.
- **Book covers** (`assets/books/`) follow the photo grid at 2:3, with the title and author as the caption. The title is body text and the author a label, like the clock and place in the footer.
- **Photos** there are four across, two columns each (two across on phones), with label captions.
- **While a page is a draft** it opens with the hand-lettered "under construction" (`assets/under-construction.png`, or the stacked version on phones), and `.page-todo` boxes say what is still to write. Remove both before it goes live.

## Motion

- **Respect reduced motion.** Every animation honors `prefers-reduced-motion`.
- **The cursor** is a see-through circle in the lettering's blue (`--cursor`). It is 16px, eases up to 24px over anything you can press, and shrinks to 12px or less while pressed. Over text that can't be pressed it becomes a slim upright bar (`--cursor-text`) the height of the text, like the iPad's. It never bounces. With reduced motion it changes size at once.
- **The computer's own cursor** stays for touch, high contrast modes, and whenever the circle can't be drawn. Don't decide who gets the circle with `hover` or `pointer` media queries: laptops with touchscreens often fail them.
- **Ask before adding.** New motion or decoration gets asked about before it is added, not added and then shown.
