# kucukkanat.com

A one-page site built from Markdown. Every push to `main` deploys it to GitHub Pages.

```bash
bun install
bun run build   # writes dist/
bun run dev     # builds, then serves http://localhost:4380
```

## Editing content

Everything you read on the site is in `content/`. You can edit it on github.com, phone included: open a file, tap the pencil, commit to `main`.

| Path | What it is | Frontmatter | Body |
|---|---|---|---|
| `home.md` | Name, intro, profile links, footer | `name`, `description`, `links`, `footer` | The intro |
| `work/*.md` | A row in “Where I worked” | `title`, `from`, `to` (leave out if current) | Your role |
| `projects/*.md` | A row in “Things I made” | `title`, `url`, `year`, `order` | One-line description |
| `writing/*.md` with a `url` | A link in “Things I wrote” | `title`, `url`, `year`, `order` | One-line description |
| `writing/*.md` without a `url` | An article at `/writing/<file name>/` | `title`, `summary`, optional `date` (a day or just a year) and `lang` | The article |

- `hidden: true` keeps a file out of the site. Some projects are parked this way.
- The year wheel uses `from`/`to`, `year` or an article’s `date`. Leave `year` out and the item only shows under All.
- Lower `order` comes first. Articles are listed above links, newest first.
- Put images in `public/` and link them as `/name.jpg`.
- A missing field fails the build and names the file, so the live site stays as it was.

An article:

```markdown
---
title: Small, finished games
date: 2026-12-25
summary: Why I pick a size I can ship
---
The hard part of making a game is not starting.
```

The previous site, a 3D airship, is on the [`theship`](https://github.com/kucukkanat/kucukkanat.github.io/tree/theship) branch.
