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
| `me.md` | The “Me” section the page opens on | `title` | The text |
| `work/*.md` | A row in “Where I worked” | `title`, `from`, `to` (leave out if current) | Your role |
| `projects/*.md` | A row in “Things I made” | `title`, `url`, `date` | One-line description |
| `privacy.md` | The privacy page | `title`, `description` | The text |
| `writing/*.md` with a `url` | A link in “Things I wrote” | `title`, `url`, `date` | One-line description |
| `writing/*.md` without a `url` | An article at `/writing/<file name>/` | `title`, `summary`, `date`, optional `lang` | The article |

- `hidden: true` keeps a file out of the site. Some projects are parked this way.
- `date` is a day (`2026-12-25`) or just a year (`2026`). It sets the order and the stop on the year wheel. Leave it out and the item goes last and only shows under All.
- Everything is listed newest first; jobs go by when they ended.
- Search covers titles, descriptions and the full text of hosted articles. The build makes its index.
- `description` is what search engines show for an article; without it they get `summary`. `related` lists the file names under “Read next”.
- After a real change to an article, set `updated` to that day. It goes in the sitemap and triggers a ping to Bing.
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
