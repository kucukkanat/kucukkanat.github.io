// content/**/*.md → dist/. See README.md for the content format.
import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { marked } from 'marked';
import { card } from './card';

const SITE = 'https://kucukkanat.com';
const GA = 'G-ZY8VE18KE5';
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
const ld = (data: unknown) => `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
const inline = (s: string) => marked.parseInline(s, { async: false }) as string;

// ---------- page shell ----------
const css = await Bun.file(join(root, 'src/style.css')).text();
const themeScript = await Bun.file(join(root, 'src/theme.js')).text();
const analytics = (await Bun.file(join(root, 'src/analytics.js')).text()).replace('GA_ID', GA);
const filterScript = await Bun.file(join(root, 'src/filter.js')).text();

const themeButton = '<button type="button" id="theme" class="icon" hidden><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/></svg></button>';
const page = (o: { title: string; description: string; path: string; image?: string; type?: string; lang?: string; data?: unknown; body: string }) => `<!doctype html>
<html lang="${o.lang ?? 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.description)}">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.description)}">
<meta property="og:url" content="${SITE}${o.path}">
<meta property="og:type" content="${o.type ?? 'website'}">
<meta property="og:site_name" content="${esc(name)}">
<meta property="og:image" content="${SITE}${o.image ?? '/og/home.png'}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="alternate" type="application/rss+xml" title="${esc(name)}" href="/feed.xml">
<link rel="canonical" href="${SITE}${o.path}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/fonts/barlow-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>
<style>
${css}</style>${o.data ? `\n${ld(o.data)}` : ''}
<script>document.documentElement.classList.add('js');try{const t=localStorage.getItem('theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t}catch{}</script>
</head>
<body>
${o.path === '/' ? '' : `<div class="wrap theme">${themeButton}</div>\n`}${o.body}
<div class="ask" id="ask" role="region" aria-label="Analytics" hidden><p>May I count your visit with Google Analytics? It sets cookies. <a href="/privacy/">Details</a></p><div><button type="button" data-answer="yes">Yes</button><button type="button" data-answer="no">No</button></div></div>
<script>
${analytics}</script>
<script>
${themeScript}</script>
</body>
</html>
`;

type Kind = 'Me' | 'Work' | 'Write' | 'Build';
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
  return { name: esc(str(d, 'title')), what: `${inline(d.body)}, <span class="when">${period}</span>`, from, to };
};
const inYear = (d: Doc) => {
  const y = Number(isoDate(d).slice(0, 4));
  return y ? { from: y, to: y } : {};
};

// The wheel's years and marks are drawn by src/filter.js.
const filter = (first: number) => `<div class="filter" id="filter" data-first="${first}">
<div class="kinds" role="group" aria-label="Filter by type">
${themeButton}
${(['Me', 'Work', 'Write', 'Build'] satisfies Kind[]).map((k) => `<button type="button" data-pick="${k}" aria-pressed="${k === 'Me'}">${k}</button>`).join('<span aria-hidden="true">•</span>')}
<button type="button" id="find" class="icon" aria-label="Search"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M10.5 3.5a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM15.7 15.7 21 21" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>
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
const paths: { path: string; updated?: string }[] = [];

// A writing file with a `url` links out; one without is an article hosted here.
writing.sort(newestFirst);
projects.sort(newestFirst);
const articles = writing.filter((d) => !d.fm.url);

const link = (d: Doc, href: string) => `<a href="${esc(href)}">${esc(str(d, 'title'))}</a>`;
const person = {
  '@type': 'Person', '@id': `${SITE}/#me`, name, url: `${SITE}/`, alternateName: home.fm.also,
  jobTitle: home.fm.job, worksFor: { '@type': 'Organization', name: home.fm.employer },
  sameAs: Object.values((home.fm.links ?? {}) as Record<string, string>),
};
const day = (value: string, lang = 'en') => value.length === 4 ? value
  : value && new Date(value).toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { dateStyle: 'long', timeZone: 'UTC' });
const updated = (d: Doc) => d.fm.updated instanceof Date ? d.fm.updated.toISOString().slice(0, 10) : d.fm.updated ? String(d.fm.updated) : undefined;
const address = (d: Doc) => d.fm.url ? str(d, 'url') : `/writing/${d.id}/`;
const about = (d: Doc) => d.fm.url ? d.body : str(d, 'summary');
mkdirSync(join(dist, 'og'), { recursive: true });
await Bun.write(join(dist, 'og/home.png'), await card(name, str(home, 'description'), ''));

/** The articles named in `related`, or the two newest others. */
const relatedTo = (d: Doc): Doc[] => Array.isArray(d.fm.related)
  ? d.fm.related.map((id) => writing.find((w) => w.id === id) ?? fail(d.file, `"related" names "${id}", which is not in writing/`))
  : writing.filter((w) => w !== d).slice(0, 2);

for (const d of articles) {
  if (!/^[a-z0-9-]+$/.test(d.id)) fail(d.file, 'the file name becomes the address: use a-z, 0-9 and dashes');
  const path = `/writing/${d.id}/`, title = str(d, 'title'), date = isoDate(d);
  const lang = typeof d.fm.lang === 'string' ? d.fm.lang : 'en';
  const description = typeof d.fm.description === 'string' ? d.fm.description : str(d, 'summary');
  const image = `/og/${d.id}.png`;
  await Bun.write(join(dist, image), await card(title, name, date.slice(0, 4)));
  await Bun.write(join(dist, path, 'index.html'), page({
    title: `${title} – ${name}`, description, path, lang, image, type: 'article',
    data: {
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: title, description, inLanguage: lang,
      url: `${SITE}${path}`, mainEntityOfPage: `${SITE}${path}`, image: `${SITE}${image}`,
      ...(date ? { datePublished: date } : {}), author: person,
    },
    body: `<main class="wrap article" data-article="${d.id}">
<p><a href="/">${esc(name)}</a></p>
<article>
<h1>${esc(title)}</h1>
<p>By <a href="/" rel="author">${esc(name)}</a>${date ? `, <time datetime="${date}">${day(date, lang)}</time>` : ''}</p>
${marked.parse(d.body, { async: false })}</article>
<nav class="more" aria-label="More writing">
<h2>Read next</h2>
<ul>
${relatedTo(d).map((w) => `<li>${link(w, address(w))}</li>`).join('\n')}
<li><a href="/writing/">Everything I wrote</a></li>
</ul>
</nav>
</main>`,
  }));
  paths.push({ path, updated: updated(d) });
}

const simple = async (path: string, title: string, description: string, body: string, lastmod?: string) => {
  await Bun.write(join(dist, path, 'index.html'), page({
    title: `${title} – ${name}`, description, path,
    body: `<main class="wrap article"><p><a href="/">${esc(name)}</a></p>\n<h1>${title}</h1>\n${body}</main>`,
  }));
  paths.push({ path, updated: lastmod });
};
const newest = articles.map((d) => updated(d) ?? '').sort().at(-1) || undefined;
await simple('/writing/', 'Things I wrote', `Articles and notes by ${name} on engineering management, communication, AI in software teams and the command line.`,
  `<ul class="index">
${writing.map((d) => `<li>${link(d, address(d))}<span>${inline(about(d))}${isoDate(d) && !about(d).includes(isoDate(d).slice(0, 4)) ? ` (${isoDate(d).slice(0, 4)})` : ''}</span></li>`).join('\n')}
</ul>
<p><a href="/feed.xml">RSS feed</a></p>`, newest);
const privacy = await read('privacy.md');
await simple('/privacy/', str(privacy, 'title'), str(privacy, 'description'),
  `${marked.parse(privacy.body, { async: false })}<p><button type="button" id="ask-again">Change my choice</button></p>`);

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
  title: typeof home.fm.title === 'string' ? home.fm.title : name, description: str(home, 'description'), path: '/',
  data: { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebSite', '@id': `${SITE}/#site`, url: `${SITE}/`, name, alternateName: 'kucukkanat', publisher: { '@id': `${SITE}/#me` } },
    { '@type': 'ProfilePage', url: `${SITE}/`, mainEntity: person },
  ] },
  body: `${filter(first)}
<main class="wrap" id="lists">
<section class="cols about" data-kind="Me">
<h1>${esc(name)}</h1>
<div>${marked.parse(home.body, { async: false })}</div>
</section>
${list('Work', 'Where I worked', jobs)}
${list('Build', 'Things I made', made)}
${list('Write', '<a href="/writing/">Things I wrote</a>', wrote)}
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
<p><a href="/feed.xml">RSS</a> <a href="/privacy/">Privacy</a></p>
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
paths.unshift({ path: '/', updated: newest });
await Bun.write(join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) =>
    `<url><loc>${SITE}${p.path}</loc>${p.updated ? `<lastmod>${p.updated}</lastmod>` : ''}</url>`).join('\n')}\n</urlset>\n`);
await Bun.write(join(dist, 'feed.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${esc(name)}</title><link>${SITE}/writing/</link><description>${esc(str(home, 'description'))}</description><language>en</language>
<atom:link href="${SITE}/feed.xml" rel="self" type="application/rss+xml"/>
${articles.map((d) => `<item><title>${esc(str(d, 'title'))}</title><link>${SITE}/writing/${d.id}/</link><guid>${SITE}/writing/${d.id}/</guid>${
  isoDate(d).length === 10 ? `<pubDate>${new Date(isoDate(d)).toUTCString()}</pubDate>` : ''}<description>${
  esc((marked.parse(d.body, { async: false }) as string).replace(/(href|src)="\//g, `$1="${SITE}/`))}</description></item>`).join('\n')}
</channel></rss>
`);
await Bun.write(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
await Bun.write(join(dist, 'CNAME'), 'kucukkanat.com\n');

console.log(`dist/: ${work.length} jobs, ${projects.length} projects, ${writing.length} writings (${articles.length} hosted here)`);
