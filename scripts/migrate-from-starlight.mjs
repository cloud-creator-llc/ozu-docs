#!/usr/bin/env node
/**
 * One-shot: copy Starlight MDX from ozu-studio/docs-public into Mintlify layout,
 * strip Starlight components into Mintlify-friendly markdown/MDX, Eden→Ozu renames.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SRC = path.resolve(ROOT, '../ozu-studio/docs-public/src/content/docs');
const OUT = ROOT;

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, acc);
    else if (ent.name.endsWith('.mdx') || ent.name.endsWith('.md')) acc.push(p);
  }
  return acc;
}

function renamePath(rel) {
  return rel
    .replace(/eden-consult\.mdx$/i, 'ozu-consult.mdx')
    .replace(/\\/g, '/');
}

function convertBody(body) {
  let s = body;

  // Drop Starlight imports
  s = s.replace(/^import\s+\{[^}]+\}\s+from\s+['"]@astrojs\/starlight\/components['"];?\s*\n+/gm, '');

  // Aside → Tip / Warning / Note (paired replace)
  s = s.replace(/<Aside\s+type=["']tip["']\s*>([\s\S]*?)<\/Aside>/g, '<Tip>$1</Tip>');
  s = s.replace(/<Aside\s+type=["']caution["']\s*>([\s\S]*?)<\/Aside>/g, '<Warning>$1</Warning>');
  s = s.replace(/<Aside\s+type=["']danger["']\s*>([\s\S]*?)<\/Aside>/g, '<Warning>$1</Warning>');
  s = s.replace(/<Aside\s+type=["']note["']\s*>([\s\S]*?)<\/Aside>/g, '<Note>$1</Note>');
  s = s.replace(/<Aside\s*>([\s\S]*?)<\/Aside>/g, '<Note>$1</Note>');

  // CardGrid → Cards
  s = s.replace(/<CardGrid>/g, '<Cards>');
  s = s.replace(/<\/CardGrid>/g, '</Cards>');

  // Starlight Card title= icon= → Mintlify Card
  s = s.replace(/<Card\s+title=["']([^"']+)["'](?:\s+icon=["'][^"']*["'])?\s*>/g, '<Card title="$1">');

  // LinkCard → markdown link line
  s = s.replace(
    /<LinkCard\s+title=["']([^"']+)["']\s+href=["']([^"']+)["']\s*(?:\/>|>\s*<\/LinkCard>)/g,
    '[$1]($2)'
  );

  // Steps: Starlight wraps numbered list — unwrap to plain numbered list
  s = s.replace(/<Steps>\s*/g, '');
  s = s.replace(/\s*<\/Steps>/g, '\n');

  // Product renames
  const pairs = [
    [/PrePrompt Studio/g, 'Ozu'],
    [/PrePrompt's/g, "Ozu's"],
    [/PrePrompt/g, 'Ozu'],
    [/preprompt\.studio/g, 'ozu.studio'],
    [/app\.preprompt\.studio/g, 'app.ozu.studio'],
    [/docs\.preprompt\.studio/g, 'docs.ozu.studio'],
    [/support@preprompt\.studio/g, 'support@ozu.studio'],
    [/\bEden\b/g, 'Ozu'],
    [/eden-consult/g, 'ozu-consult'],
    [/\/user\/script\/eden-consult/g, '/user/script/ozu-consult']
  ];
  for (const [re, to] of pairs) s = s.replace(re, to);

  // Avoid "Ozu Ozu" from "Eden (Ozu" weirdness — light cleanup
  s = s.replace(/Ozu Ozu/g, 'Ozu');

  return s.trim() + '\n';
}

function convertFile(abs) {
  const rel = path.relative(SRC, abs);
  const outRel = renamePath(rel);
  // Skip old root index — we'll write a Mintlify index
  if (outRel === 'index.mdx') return null;

  const raw = fs.readFileSync(abs, 'utf8');
  const fmMatch = raw.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!fmMatch) {
    console.warn('No frontmatter:', rel);
    return null;
  }
  let fm = fmMatch[1];
  let body = fmMatch[2];

  fm = fm
    .replace(/PrePrompt Studio/g, 'Ozu')
    .replace(/PrePrompt/g, 'Ozu')
    .replace(/\bEden\b/g, 'Ozu')
    .replace(/preprompt\.studio/g, 'ozu.studio');

  // Quote title/description if needed for Mintlify
  fm = fm.replace(/^(title|description):\s*(.+)$/gm, (_, k, v) => {
    const t = v.trim();
    if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
      return `${k}: ${t}`;
    }
    return `${k}: ${JSON.stringify(t)}`;
  });

  body = convertBody(body);
  const out = `---\n${fm}\n---\n\n${body}`;
  const dest = path.join(OUT, outRel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, out);
  return outRel.replace(/\.mdx$/, '');
}

const files = walk(SRC);
const pages = [];
for (const f of files) {
  const page = convertFile(f);
  if (page) pages.push(page);
}

pages.sort();
console.log(`Migrated ${pages.length} pages`);
fs.writeFileSync(path.join(OUT, 'scripts/.migrated-pages.json'), JSON.stringify(pages, null, 2));
