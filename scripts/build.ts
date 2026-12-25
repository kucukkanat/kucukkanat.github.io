// content/**/*.md → dist/. See README.md for the content format.
import { cpSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { basename, join } from 'node:path';
import { marked } from 'marked';

const SITE = 'https://kucukkanat.com';
const root = join(import.meta.dir, '..');
const dist = join(root, 'dist');
const NOW = new Date().getFullYear();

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
const order = (d: Doc): number => (typeof d.fm.order === 'number' ? d.fm.order : 999);

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = (s: string) => marked.parseInline(s, { async: false }) as string;

// ---------- page shell ----------
const css = await Bun.file(join(root, 'src/style.css')).text();
const themeScript = await Bun.file(join(root, 'src/theme.js')).text();
const ruleScript = await Bun.file(join(root, 'src/rule.js')).text();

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

const row = (name: string, what: string) => `<li><span>${name}</span><span>${what}</span></li>`;
const list = (title: string, rows: string[]) => rows.length === 0 ? '' : `<section class="cols">
<h2>${title}</h2>
<ul>
${rows.join('\n')}
</ul>
</section>`;

// ---------- slide rule ----------
interface Job { org: string; role: string; from: number; to: number; lane: number }

/** Puts overlapping jobs on separate lanes, so a new file never needs a position. */
function assignLanes(jobs: Omit<Job, 'lane'>[]): Job[] {
  const ends: number[] = [];
  return [...jobs]
    .sort((a, b) => a.from - b.from || (b.to - b.from) - (a.to - a.from))
    .map((job) => {
      const free = ends.findIndex((end) => end < job.from);
      const lane = free === -1 ? ends.length : free;
      ends[lane] = job.to;
      return { ...job, lane };
    });
}

function slideRule(docs: Doc[]): string {
  const jobs = assignLanes(docs.map((d) => {
    const from = year(d, 'from');
    const to = d.fm.to === undefined ? NOW : year(d, 'to');
    if (to < from) fail(d.file, '"to" is before "from"');
    return { org: str(d, 'title'), role: d.body, from, to };
  }));
  if (jobs.length === 0) return '';
  const first = Math.min(...jobs.map((j) => j.from));
  const last = Math.max(NOW, first + 1);
  const at = (y: number) => `${+(((y - first) / (last - first)) * 100).toFixed(3)}%`;
  const lanes = Math.max(3, ...jobs.map((j) => j.lane + 1));

  const ticks = Array.from({ length: (last - first) * 4 + 1 }, (_, q) =>
    `<i class="tick${q % 4 === 0 ? ' year' : q % 2 === 0 ? ' half' : ''}" style="left:${at(first + q / 4)}"></i>`).join('');
  const labels = Array.from({ length: last - first + 1 }, (_, i) =>
    `<b style="left:${at(first + i)}">${String(first + i).slice(2)}</b>`).join('');
  const on = (j: Job) => last >= j.from && last <= j.to;
  const spans = jobs.map((j) =>
    `<i class="span${on(j) ? ' on' : ''}" data-from="${j.from}" data-to="${j.to}" style="left:${at(j.from)};width:calc(${at(first + j.to - j.from)} + 6px);top:${76 + j.lane * 20}px"></i>`).join('');
  const rows = [...jobs].sort((a, b) => b.from - a.from || b.to - a.to).map((j) =>
    `<li data-from="${j.from}" data-to="${j.to}"${on(j) ? '' : ' hidden'}><span>${esc(j.org)}</span><span>${inline(j.role)}</span></li>`).join('\n');

  return `<section aria-label="Career by year">
<div class="band"><div class="wrap"><div class="rule" style="height:${88 + lanes * 20}px">
<input id="year" type="range" min="${first}" max="${last}" step="1" value="${last}" autocomplete="off" aria-label="Year">
<div class="glass" aria-hidden="true" style="left:100%"></div>
<div aria-hidden="true">${ticks}${labels}${spans}</div>
</div></div></div>
<div class="wrap cols readout">
<h2 id="shown">${last}</h2>
<ul id="jobs">
${rows}
</ul>
</div>
<noscript><style>#jobs li[hidden]{display:flex}#shown{visibility:hidden}</style></noscript>
</section>`;
}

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
const isoDate = (d: Doc) => {
  const value = d.fm.date instanceof Date ? d.fm.date.toISOString().slice(0, 10) : String(d.fm.date ?? '');
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fail(d.file, '"date" is required for an article (YYYY-MM-DD)');
};
const articles = writing.filter((d) => !d.fm.url).sort((a, b) => isoDate(b).localeCompare(isoDate(a)));
const external = writing.filter((d) => d.fm.url).sort((a, b) => order(a) - order(b));

for (const d of articles) {
  if (!/^[a-z0-9-]+$/.test(d.id)) fail(d.file, 'the file name becomes the address: use a-z, 0-9 and dashes');
  const path = `/writing/${d.id}/`;
  const lang = typeof d.fm.lang === 'string' ? d.fm.lang : 'en';
  const date = new Date(isoDate(d)).toLocaleDateString(lang === 'en' ? 'en-GB' : lang, { dateStyle: 'long', timeZone: 'UTC' });
  await Bun.write(join(dist, path, 'index.html'), page({
    title: `${str(d, 'title')} – ${name}`, description: str(d, 'summary'), path, lang,
    body: `<main class="wrap article">
<p><a href="/">${esc(name)}</a></p>
<h1>${esc(str(d, 'title'))}</h1>
<p><time datetime="${isoDate(d)}">${date}</time></p>
${marked.parse(d.body, { async: false })}</main>`,
  }));
  paths.push(path);
}

const link = (d: Doc, href: string) => `<a href="${esc(href)}">${esc(str(d, 'title'))}</a>`;
const links = Object.entries((home.fm.links ?? {}) as Record<string, string>)
  .map(([label, href]) => `<a href="${esc(href)}">${esc(label)}</a>`).join('\n');

await Bun.write(join(dist, 'index.html'), page({
  title: name, description: str(home, 'description'), path: '/',
  body: `<header class="wrap">
<h1>${esc(name)}</h1>
${marked.parse(home.body, { async: false })}</header>
${slideRule(work)}
<main class="wrap">
${list('Things I made', [...projects].sort((a, b) => order(a) - order(b)).map((d) => row(link(d, str(d, 'url')), inline(d.body))))}
${list('Things I wrote', [
    ...articles.map((d) => row(link(d, `/writing/${d.id}/`), inline(str(d, 'summary')))),
    ...external.map((d) => row(link(d, str(d, 'url')), inline(d.body))),
  ])}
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
${ruleScript}</script>`,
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

console.log(`dist/: ${work.length} jobs, ${projects.length} projects, ${external.length} links, ${articles.length} articles`);
