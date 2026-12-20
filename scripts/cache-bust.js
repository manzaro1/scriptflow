import { readFileSync, writeFileSync, readdirSync, existsSync } from 'fs';
import { join } from 'path';

const distDir = './dist';
const assetsDir = join(distDir, 'assets');
const timestamp = Date.now();

if (!existsSync(assetsDir)) {
  console.log('Single-file build detected; cache busting is not needed.');
  process.exit(0);
}

const files = readdirSync(assetsDir);
const jsFile = files.find(f => f.startsWith('index-') && f.endsWith('.js'));
const cssFile = files.find(f => f.startsWith('index-') && f.endsWith('.css'));

let html = readFileSync(join(distDir, 'index.html'), 'utf-8');
if (jsFile) html = html.replace(/src="\/assets\/[^\"]+\.js(?:\?[^\"]+)?"/, `src="/assets/${jsFile}?v=${timestamp}"`);
if (cssFile) html = html.replace(/href="\/assets\/[^\"]+\.css(?:\?[^\"]+)?"/, `href="/assets/${cssFile}?v=${timestamp}"`);
writeFileSync(join(distDir, 'index.html'), html);
console.log(`Updated asset cache-busting timestamp: ${timestamp}`);