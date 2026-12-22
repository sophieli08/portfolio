# Portfolio

- Follow [DESIGN.md](DESIGN.md) for every visual change: four type sizes, two weights, no italics, named colors, spacing on the scale, everything on the grid, and the project page order.
- Run `python3 scripts/check-design.py` before committing (the pre-commit hook does this when `core.hooksPath` is `.githooks`).
- After editing `index.html`, run `python3 scripts/project-pages.py` to regenerate `project/*.html` and `sitemap.xml`.
- If a change needs a new rule or breaks one on purpose, update DESIGN.md in the same commit.
