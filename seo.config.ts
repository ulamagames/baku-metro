// @ts-ignore Node types are not installed; this file only runs in the Vite build.
import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'

// robots.txt, sitemap.xml and llms.txt, generated at build time from the
// station list (src/stations.ts) and passport notes (src/passport.ts), so
// they follow every new station and text change.
const SITE = 'https://metro.ulamagames.org/'

type Station = { id: string, name: string, english: string, line: string, opened: string }
function stations(): Station[] {
  const src = readFileSync('src/stations.ts', 'utf8')
  const out: Station[] = []
  const re = /\n {2}'?([a-z0-9]+)'?: \{\s*id: '([^']+)',\s*name: '[^']*',\s*fullName: '([^']+)',\s*english: '([^']+)',\s*line: '([^']+)',\s*opened: '([^']+)'/g
  for (const m of src.matchAll(re)) out.push({ id: m[2], name: m[3], english: m[4], line: m[5], opened: m[6] })
  return out
}
function history(): Record<string, string> {
  const src = readFileSync('src/passport.ts', 'utf8')
  const out: Record<string, string> = {}
  for (const m of src.matchAll(/\n {2}'?([a-z0-9]+)'?: '((?:[^'\\]|\\.)*)',/g)) out[m[1]] = m[2].replace(/\\'/g, "'")
  return out
}
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function seoFiles(): Plugin {
  return {
    name: 'seo-files',
    apply: 'build',
    generateBundle() {
      const list = stations(), notes = history(), today = new Date().toISOString().slice(0, 10)
      const robots = `# Baku Metro — https://metro.ulamagames.org
User-agent: *
Allow: /
Disallow: /api/
Disallow: /ws

# AI assistants and search: welcome. A summary for them is at /llms.txt.
User-agent: GPTBot
Allow: /
User-agent: ClaudeBot
Allow: /
User-agent: PerplexityBot
Allow: /
User-agent: Google-Extended
Allow: /

Sitemap: ${SITE}sitemap.xml
`
      const urls = [`  <url>
    <loc>${SITE}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
    <image:image><image:loc>${SITE}og.jpg</image:loc><image:title>Baku Metro</image:title></image:image>
    <video:video>
      <video:thumbnail_loc>${SITE}og.jpg</video:thumbnail_loc>
      <video:title>Baku Metro — walk through Nizami station</video:title>
      <video:description>A walk through Nizami Gəncəvi station of the Baku Metro and a ride on the 81-765 train, in the browser game Baku Metro.</video:description>
      <video:content_loc>https://ulamagames.org/media/walk/preview.mp4</video:content_loc>
      <video:duration>60</video:duration>
    </video:video>
  </url>`, ...list.map(s => `  <url>
    <loc>${SITE}?station=${s.id}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.7</priority>
    <image:image><image:loc>${SITE}previews/${s.id}.jpg</image:loc><image:title>${esc(s.name)} station — Baku Metro</image:title></image:image>
  </url>`)]
      const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">
${urls.join('\n')}
</urlset>
`
      const llms = `# Baku Metro

> A free first-person 3D browser game through ${list.length} stations of the Baku Metro (Azerbaijan), made in Baku by Ulama Games. Walk the station halls, ride the 81-765 trains between stations, drive the train from the cab and collect a stamp for every station in a passport. Each station is modelled after photographs of the real one.

- Play: ${SITE}
- Studio: https://ulamagames.org/
- Source code: https://github.com/ulamagames/baku-metro (non-commercial license)
- Trailer: https://ulamagames.org/media/walk/preview.mp4
- Runs in desktop Chrome or Edge (WebGPU); phones and tablets get touch controls. Free, no sign-up.

## Stations

${list.map(s => `- [${s.name}](${SITE}?station=${s.id}) — ${s.english}; ${s.line}, opened ${s.opened}.${notes[s.id] ? ' ' + notes[s.id] : ''}`).join('\n')}

## Controls

- W A S D move, Shift run, C crouch, V first/third person
- E sit down or transfer between lines, G drive the train, L passport
- 1–6 preset phrases to other players in the same station (no free chat)

## Notes

- Fan project, not affiliated with Bakı Metropoliteni.
- Other players in the same station are shown live; there is no free text chat.
- Station links: ${SITE}?station=<id>, e.g. ${SITE}?station=nizami
`
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots })
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap })
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: llms })
    },
  }
}
