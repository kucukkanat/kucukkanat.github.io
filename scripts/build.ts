// content/**/*.md → dist/. See README.md for the content format.
import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { marked } from 'marked';

const SITE = 'https://kucukkanat.com';
const root = join(import.meta.dir, '..');
const dist = join(root, 'dist');

// ---------- content ----------
type Fields = Record<string, unknown>;
interface Doc { id: string; file: string; fm: Fields; body: string }

const fail = (file: string, message: string): never => { throw new Error(`${file}: ${message}`); };

async function read(file: string): Promise<Doc> {
  const source = (await Bun.file(join(root, 'content', file)).text()).replace(/\r\n/g, '\n');
  const match = source.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return fail(file, 'must start with a frontmatter block between two --- lines');
  return { id: basename(file, '.md'), file, fm: (Bun.YAML.parse(match[1]!) ?? {}) as Fields, body: match[2]!.trim() };
}

async function folder(name: string): Promise<Doc[]> {
  const files = readdirSync(join(root, 'content', name)).filter((f) => f.endsWith('.md')).sort();
  const docs = await Promise.all(files.map((f) => read(`${name}/${f}`)));
  return docs.filter((d) => d.fm.hidden !== true);
}

const str = (d: Doc, key: string): string => {
  const value = d.fm[key];
  return typeof value === 'string' && value ? value : fail(d.file, `"${key}" is required`);
};
const year = (d: Doc, key: string): number => {
  const value = d.fm[key];
  return typeof value === 'number' && value > 1900 && value < 2200 ? value : fail(d.file, `"${key}" must be a year`);
};

/** `date` is a day or just a year. It is optional: an undated item sorts last and only appears under All. */
const isoDate = (d: Doc): string => {
  if (d.fm.date === undefined) return '';
  const value = d.fm.date instanceof Date ? d.fm.date.toISOString().slice(0, 10) : String(d.fm.date);
  return /^\d{4}(-\d{2}-\d{2})?$/.test(value) ? value : fail(d.file, '"date" must be YYYY-MM-DD or just YYYY');
};
const newestFirst = (a: Doc, b: Doc) => isoDate(b).localeCompare(isoDate(a)) || a.id.localeCompare(b.id);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = (s: string) => marked.parseInline(s, { async: false }) as string;

// ---------- page shell ----------
const css = await Bun.file(join(root, 'src/style.css')).text();
const themeScript = await Bun.file(join(root, 'src/theme.js')).text();
const filterScript = await Bun.file(join(root, 'src/filter.js')).text();

const page = (o: { title: string; description: string; path: string; lang?: string; body: string }) => `<!doctype html>
<html lang="${o.lang ?? 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.description)}">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.description)}">
<meta property="og:url" content="${SITE}${o.path}">
<link rel="canonical" href="${SITE}${o.path}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/barlow-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>
<style>
${css}</style>
<script>try{const t=localStorage.getItem('theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch{}</script>
</head>
<body>
<div class="wrap theme"><button id="theme" type="button" hidden></button></div>
${o.body}
<script>
${themeScript}</script>
</body>
</html>
`;

type Kind = 'Work' | 'Write' | 'Build';
interface Row { name: string; what: string; from?: number; to?: number; id?: string }

/** The filter reads data-from and data-to. No data-to means "still going"; neither means "only under All". */
const row = ({ name, what, from, to, id }: Row) =>
  `<li${from === undefined ? '' : ` data-from="${from}"`}${to === undefined ? '' : ` data-to="${to}"`}${id ? ` data-id="${id}"` : ''}><span>${name}</span><span>${what}</span></li>`;
const list = (kind: Kind, title: string, rows: Row[]) => rows.length === 0 ? '' : `<section class="cols" data-kind="${kind}">
<h2>${title}</h2>
<ul>
${rows.map(row).join('\n')}
</ul>
</section>`;

const job = (d: Doc): Row & { from: number } => {
  const from = year(d, 'from');
  const to = d.fm.to === undefined ? undefined : year(d, 'to');
  if (to !== undefined && to < from) fail(d.file, '"to" is before "from"');
  const period = to === undefined ? `since ${from}` : to === from ? `${from}` : `${from}–${to}`;
  return { name: esc(str(d, 'title')), what: `${inline(d.body)}, ${period}`, from, to };
};
const inYear = (d: Doc) => {
  const y = Number(isoDate(d).slice(0, 4));
  return y ? { from: y, to: y } : {};
};

// The wheel's years and marks are drawn by src/filter.js.
const filter = (first: number) => `<div class="filter" id="filter" data-first="${first}">
<div class="kinds" role="group" aria-label="Filter by type">
${(['Work', 'Write', 'Build'] satisfies Kind[]).map((k) => `<button type="button" data-pick="${k}" aria-pressed="false">${k}</button>`).join('<span aria-hidden="true">•</span>')}
<button type="button" id="find" aria-label="Search"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M10.5 3.5a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM15.7 15.7 21 21" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>
</div>
<form class="search" id="search" role="search" hidden>
<input type="search" id="q" aria-label="Search" placeholder="Search" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">
<button type="button" id="close">Close</button>
</form>
<div class="band"><div class="wheel">
<input type="range" id="year" min="0" value="0" step="1" autocomplete="off" aria-label="Filter by year">
<div class="drum" id="drum" aria-hidden="true"></div>
</div></div>
</div>
<noscript><style>.filter{display:none}</style></noscript>`;

// ---------- build ----------
rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'fonts'), { recursive: true });
cpSync(join(root, 'public'), dist, { recursive: true });
for (const subset of ['latin', 'latin-ext'])
  for (const weight of [400, 500]) {
    const font = `barlow-${subset}-${weight}-normal.woff2`;
    cpSync(join(root, 'node_modules/@fontsource/barlow/files', font), join(dist, 'fonts', font));
  }

const home = await read('home.md');
const name = str(home, 'name');
const [work, projects, writing] = await Promise.all([folder('work'), folder('projects'), folder('writing')]);
const paths = ['/'];

// A writing file with a `url` links out; one without is an article hosted here.
writing.sort(newestFirst);
projects.sort(newestFirst);
const articles = writing.filter((d) => !d.fm.url);

for (const d of articles) {
  if (!/^[a-z0-9-]+$/.test(d.id)) fail(d.file, 'the file name becomes the address: use a-z, 0-9 and dashes');
  const path = `/writing/${d.id}/`;
  const lang = typeof d.fm.lang === 'string' ? d.fm.lang : 'en';
  const date = isoDate(d).length === 4 ? isoDate(d) : isoDate(d) && new Date(isoDate(d)).toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { dateStyle: 'long', timeZone: 'UTC' });
  await Bun.write(join(dist, path, 'index.html'), page({
    title: `${str(d, 'title')} – ${name}`, description: str(d, 'summary'), path, lang,
    body: `<main class="wrap article">
<p><a href="/">${esc(name)}</a></p>
<h1>${esc(str(d, 'title'))}</h1>
${date ? `<p><time datetime="${isoDate(d)}">${date}</time></p>` : ''}
${marked.parse(d.body, { async: false })}</main>`,
  }));
  paths.push(path);
}

const link = (d: Doc, href: string) => `<a href="${esc(href)}">${esc(str(d, 'title'))}</a>`;
const jobs = work.map(job).sort((a, b) => (b.to ?? 9999) - (a.to ?? 9999) || b.from - a.from);
const made: Row[] = projects.map((d) => ({ name: link(d, str(d, 'url')), what: inline(d.body), ...inYear(d) }));
const wrote: Row[] = writing.map((d) => d.fm.url
  ? { name: link(d, str(d, 'url')), what: inline(d.body), ...inYear(d) }
  : { name: link(d, `/writing/${d.id}/`), what: inline(str(d, 'summary')), ...inYear(d), id: d.id });
const first = Math.min(new Date().getFullYear(), ...[...jobs, ...made, ...wrote].flatMap((x) => x.from ?? []));
// Article text for the search, fetched when a visitor opens it.
const plain = (md: string) => (marked.parse(md, { async: false }) as string)
  .replace(/<[^>]+>/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
  .replace(/\s+/g, ' ').trim();
await Bun.write(join(dist, 'search.json'), JSON.stringify(Object.fromEntries(articles.map((d) => [d.id, plain(d.body)]))));

const links = Object.entries((home.fm.links ?? {}) as Record<string, string>)
  .map(([label, href]) => `<a href="${esc(href)}">${esc(label)}</a>`).join('\n');

await Bun.write(join(dist, 'index.html'), page({
  title: name, description: str(home, 'description'), path: '/',
  body: `<header class="wrap">
<h1>${esc(name)}</h1>
${marked.parse(home.body, { async: false })}</header>
${filter(first)}
<main class="wrap" id="lists">
${list('Work', 'Where I worked', jobs)}
${list('Build', 'Things I made', made)}
${list('Write', 'Things I wrote', wrote)}
<p id="empty" hidden></p>
<div id="reset" hidden><button type="button">Show everything</button></div>
<p id="status" role="status" class="sr-only"></p>
</main>
<footer class="wrap cols">
<h2>Find me</h2>
<div>
<nav aria-label="Profiles">
${links}
</nav>
${home.fm.footer ? `<p>${inline(String(home.fm.footer))}</p>` : ''}
</div>
</footer>
<script>
${filterScript}</script>`,
}));

await Bun.write(join(dist, '404.html'), page({
  title: `Page not found – ${name}`, description: 'This page does not exist.', path: '/404.html',
  body: `<main class="wrap article"><h1>Page not found</h1><p>It may have sailed with the old site. <a href="/">Go to the homepage</a>.</p></main>`,
}));
await Bun.write(join(dist, 'plain/index.html'),
  `<!doctype html><meta charset="utf-8"><title>${esc(name)}</title><link rel="canonical" href="${SITE}/"><meta http-equiv="refresh" content="0;url=/"><a href="/">${esc(name)}</a>\n`);
await Bun.write(join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${SITE}${p}</loc></url>`).join('')}</urlset>\n`);
await Bun.write(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
await Bun.write(join(dist, 'CNAME'), 'kucukkanat.com\n');

console.log(`dist/: ${work.length} jobs, ${projects.length} projects, ${writing.length} writings (${articles.length} hosted here)`);
