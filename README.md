# portfolio
sophieli.dev

Type, color, spacing and layout follow [DESIGN.md](DESIGN.md). `python3 scripts/check-design.py` checks them, and runs before every commit once the hook is on: `git config core.hooksPath .githooks`.

## Project pages

Each project sheet in `index.html` also has its own page at `project/<slug>.html`, so a shared link gets that project's title and preview image (`assets/og/<slug>.jpg`). These pages and `sitemap.xml` are generated: after editing `index.html`, run `python3 scripts/project-pages.py`.
