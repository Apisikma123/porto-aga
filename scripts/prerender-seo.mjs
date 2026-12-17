import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { marked } from 'marked';

const root = process.cwd();
const distDir = join(root, 'dist');
const siteUrl = 'https://porto-aga.vercel.app';
const webByAgaUrl = 'https://web-by-aga.vercel.app/';

marked.use({ gfm: true, breaks: true });

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const projects = JSON.parse(readFileSync(join(root, 'public', 'all_projects.json'), 'utf8'));

// 1. Pre-render static cards inside dist/projects.html
const projectsHtmlPath = join(distDir, 'projects.html');
let projectsHtml = readFileSync(projectsHtmlPath, 'utf8');

const staticCardsHtml = projects
  .map((p) => {
    const href = `/project/${encodeURIComponent(p.id)}`;
    const tags = (p.tags || [p.language || 'Code'])
      .slice(0, 3)
      .map((t) => `<span class="px-2 py-0.5 rounded bg-white/5 border border-white/10">${escapeHtml(t)}</span>`)
      .join('');
    return `
      <article class="project-catalog-card group rounded-2xl border border-white/10 bg-zinc-950/80 backdrop-blur-xl overflow-hidden flex flex-col justify-between">
        <a href="${href}" class="block p-5 sm:p-6">
          <div class="flex justify-between items-center mb-2">
            <span class="eyebrow text-xs text-[#FF385C]">${escapeHtml((p.category || 'SOFTWARE').toUpperCase())}</span>
            <span class="font-mono text-xs text-zinc-400">@Apisikma123</span>
          </div>
          <h2 class="font-bold text-base text-white mb-2">${escapeHtml(p.displayName)}</h2>
          <p class="text-xs text-zinc-300 font-light leading-relaxed mb-4">${escapeHtml(p.description || '')}</p>
          <div class="flex gap-1.5 flex-wrap font-mono text-xs text-zinc-400">${tags}</div>
        </a>
        <div class="p-4 pt-3 border-t border-white/5 flex items-center justify-between font-mono text-xs gap-2.5">
          <a href="${href}" class="flex-1 h-9 rounded-xl bg-white/5 border border-white/10 text-zinc-200 px-3.5 inline-flex items-center justify-center font-semibold text-xs uppercase tracking-wider">Detail Proyek</a>
          ${
            p.liveUrl
              ? `<a href="${escapeHtml(p.liveUrl)}" target="_blank" rel="noopener noreferrer" class="px-3 h-9 rounded-xl bg-white/5 border border-white/10 text-zinc-300 inline-flex items-center justify-center">Live</a>`
              : ''
          }
        </div>
      </article>`.trim();
  })
  .join('\n');

projectsHtml = projectsHtml
  .replace(
    'id="loading-state" class="py-24',
    'id="loading-state" class="hidden py-24'
  )
  .replace(
    /<!-- Dynamically rendered by renderProjects\(\) -->[\s\S]*?<\/div>\s*\n\s*<\/main>/,
    `${staticCardsHtml}\n      </div>\n\n    </main>`
  );

writeFileSync(projectsHtmlPath, projectsHtml, 'utf8');

// 2. Generate 21 static unique /project/<id>.html pages + enrich bare /project.html fallback
const projectTemplate = readFileSync(join(distDir, 'project.html'), 'utf8');
const projectOutDir = join(distDir, 'project');
mkdirSync(projectOutDir, { recursive: true });

for (const p of projects) {
  const safeSlug = encodeURIComponent(p.id);
  const canonicalUrl = `${siteUrl}/project/${safeSlug}`;
  const title = `${p.displayName} | Muhammad Aga Putra`;
  const desc = (p.description || p.descriptionEn || `Dokumentasi proyek ${p.displayName} oleh Muhammad Aga Putra.`).slice(0, 160);
  const ogImg = p.previewImage ? `${siteUrl}${p.previewImage}` : `${siteUrl}/preview-hero.jpg`;
  const rawReadmeHtml = p.readme ? String(marked.parse(p.readme)) : `<p>${escapeHtml(desc)}</p>`;
  const readmeHtml = rawReadmeHtml.replace(/<(\/?)h1\b/gi, '<$1h2');
  const tagsHtml = (p.tags || [])
    .map((t) => `<span class="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-xs font-mono text-zinc-300">${escapeHtml(t)}</span>`)
    .join(' ');

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': p.html_url ? 'SoftwareSourceCode' : 'CreativeWork',
        '@id': `${canonicalUrl}#work`,
        name: p.displayName,
        description: desc,
        url: canonicalUrl,
        image: ogImg,
        programmingLanguage: p.language || undefined,
        codeRepository: p.html_url || undefined,
        author: {
          '@type': 'Person',
          '@id': `${siteUrl}/#person`,
          name: 'Muhammad Aga Putra',
          url: `${siteUrl}/`,
          worksFor: {
            '@type': 'Organization',
            '@id': `${webByAgaUrl}#organization`,
            name: 'Web by Aga',
            url: webByAgaUrl,
          },
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Portfolio', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Projects', item: `${siteUrl}/projects` },
          { '@type': 'ListItem', position: 3, name: p.displayName, item: canonicalUrl },
        ],
      },
    ],
  });

  const staticRootHtml = `
<main class="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 md:px-10 pt-24 pb-16 text-zinc-100">
  <nav aria-label="Breadcrumb" class="mb-6 font-mono text-xs text-zinc-400">
    <a href="/" class="hover:text-white">Portfolio</a> /
    <a href="/projects" class="hover:text-white">Projects</a> /
    <span class="text-white">${escapeHtml(p.displayName)}</span>
  </nav>
  <header class="border-b border-white/10 pb-6 mb-8">
    <p class="font-mono text-xs text-[#DC143C] uppercase tracking-wider mb-2">${escapeHtml(p.category || 'Software Engineering')}</p>
    <h1 class="text-2xl sm:text-4xl font-black text-white tracking-tight mb-3">${escapeHtml(p.displayName)}</h1>
    <p class="text-sm sm:text-base text-zinc-300 leading-relaxed mb-4">${escapeHtml(p.description || '')}</p>
    <div class="flex flex-wrap gap-2 mb-5">${tagsHtml}</div>
    <div class="flex flex-wrap gap-3 font-mono text-xs">
      <a href="/projects" class="px-4 py-2 rounded-lg border border-white/15 text-zinc-200 hover:text-white">Semua Karya (21)</a>
      ${p.liveUrl ? `<a href="${escapeHtml(p.liveUrl)}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold">Live Website</a>` : ''}
      ${p.html_url ? `<a href="${escapeHtml(p.html_url)}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-lg border border-white/15 text-zinc-200">GitHub Repo</a>` : ''}
      <a href="${webByAgaUrl}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-lg bg-[#DC143C] text-white font-semibold">Web by Aga (Jasa Website)</a>
    </div>
  </header>
  <article class="markdown-body">${readmeHtml}</article>
</main>`.trim();

  const pageHtml = projectTemplate
    .replace(/<title[^>]*>[\s\S]*?<\/title>/, `<title id="page-title">${escapeHtml(title)}</title>`)
    .replace(/(<meta\s+name="title"\s+content=")[^"]*(")/, `$1${escapeHtml(title)}$2`)
    .replace(/(<meta[^>]*id="page-desc"[^>]*content=")[^"]*(")/, `$1${escapeHtml(desc)}$2`)
    .replace(/(<meta\s+name="robots"\s+content=")[^"]*(")/, '$1index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1$2')
    .replace(/(<link\s+rel="canonical"\s+href=")[^"]*(")/, `$1${canonicalUrl}$2`)
    .replace(/(<meta[^>]*id="og-title"[^>]*content=")[^"]*(")/, `$1${escapeHtml(title)}$2`)
    .replace(/(<meta[^>]*id="og-desc"[^>]*content=")[^"]*(")/, `$1${escapeHtml(desc)}$2`)
    .replace(/(<meta[^>]*id="og-image"[^>]*content=")[^"]*(")/, `$1${escapeHtml(ogImg)}$2`)
    .replace(/(<meta[^>]*id="tw-title"[^>]*content=")[^"]*(")/, `$1${escapeHtml(title)}$2`)
    .replace(/(<meta[^>]*id="tw-desc"[^>]*content=")[^"]*(")/, `$1${escapeHtml(desc)}$2`)
    .replace(/(<meta[^>]*id="tw-image"[^>]*content=")[^"]*(")/, `$1${escapeHtml(ogImg)}$2`)
    .replace('</head>', `  <script type="application/ld+json">${jsonLd}</script>\n  </head>`)
    .replace('<div id="root" class="relative z-10 min-h-screen w-full flex-1"></div>', `<div id="root" class="relative z-10 min-h-screen w-full flex-1">${staticRootHtml}</div>`);

  writeFileSync(join(projectOutDir, `${p.id}.html`), pageHtml, 'utf8');
}

// Non-empty fallback for bare /project.html (remains noindex, follow)
const bareFallback = projectTemplate.replace(
  '<div id="root" class="relative z-10 min-h-screen w-full flex-1"></div>',
  `<div id="root" class="relative z-10 min-h-screen w-full flex-1"><main class="max-w-3xl mx-auto px-6 pt-28 pb-16 text-zinc-200"><h1 class="text-2xl font-bold text-white mb-3">Detail Proyek Muhammad Aga Putra</h1><p class="text-sm text-zinc-400 mb-6">Pilih salah satu dari 21 proyek perangkat lunak pada direktori karya atau kunjungi layanan jasa website bisnis.</p><div class="flex flex-wrap gap-3 font-mono text-xs"><a href="/projects" class="px-4 py-2 rounded-lg bg-[#DC143C] text-white">Buka Semua Proyek (21)</a><a href="${webByAgaUrl}" target="_blank" rel="noopener noreferrer" class="px-4 py-2 rounded-lg border border-white/15 text-zinc-200">Web by Aga</a></div></main></div>`
);
writeFileSync(join(distDir, 'project.html'), bareFallback, 'utf8');

// 3. Generate clean canonical sitemap.xml (UTF-8, cleanUrls without .html redirects)
const today = new Date().toISOString().slice(0, 10);
const projectEntries = projects
  .map(
    (p) => `  <url>
    <loc>${siteUrl}/project/${encodeURIComponent(p.id)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
  </url>`
  )
  .join('\n');

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${siteUrl}/</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
    <image:image>
      <image:loc>${siteUrl}/preview-hero.jpg</image:loc>
      <image:title>Muhammad Aga Putra - Software Engineer and Frontend Specialist Portfolio</image:title>
      <image:caption>Official 3D WebGL Portfolio Showcase by Muhammad Aga Putra</image:caption>
    </image:image>
  </url>
  <url>
    <loc>${siteUrl}/projects</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
${projectEntries}
</urlset>
`;

writeFileSync(join(distDir, 'sitemap.xml'), sitemapXml, 'utf8');
writeFileSync(join(root, 'public', 'sitemap.xml'), sitemapXml, 'utf8');

console.log(`Prerendered /projects + ${projects.length} project pages + sitemap.xml (${2 + projects.length} URLs)`);
