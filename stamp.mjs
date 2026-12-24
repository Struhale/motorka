// Put a content hash into index.html so browsers never mix an old script with a new page.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
let html = readFileSync('index.html', 'utf8');
for (const f of ['app.js', 'style.css']) {
  const v = createHash('sha256').update(readFileSync(f)).digest('hex').slice(0, 10);
  html = html.replace(new RegExp(`"${f.replace('.', '\\.')}(\\?v=\\w+)?"`), `"${f}?v=${v}"`);
}
writeFileSync('index.html', html);
