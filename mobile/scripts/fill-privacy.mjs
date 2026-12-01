// Fills {{RESPONSIBLE_NAME}} and {{CONTACT_EMAIL}} in the exported privacy page.
//
//   RESPONSIBLE_NAME=... CONTACT_EMAIL=... node scripts/fill-privacy.mjs dist/privacy.html
//
// Without both values the page is deleted and a warning is printed: no page is
// better than a legal page with placeholders in it. With --require a missing
// value is an error instead (release builds).
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const required = args.includes('--require');
const file = args.find((a) => !a.startsWith('--'));
const name = (process.env.RESPONSIBLE_NAME ?? '').trim();
const email = (process.env.CONTACT_EMAIL ?? '').trim();
const missing = [!name && 'PRIVACY_RESPONSIBLE_NAME', !email && 'PRIVACY_CONTACT_EMAIL'].filter(Boolean);

const say = (level, text) => console.log(process.env.GITHUB_ACTIONS ? `::${level}::${text}` : `${level}: ${text}`);

if (missing.length > 0 || !/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email)) {
  const why = missing.length > 0 ? `repository variable ${missing.join(' and ')} not set` : 'PRIVACY_CONTACT_EMAIL is not an email address';
  if (required) {
    say('error', `Privacy page: ${why}. See deploy/PRODUCTION.md.`);
    process.exit(1);
  }
  if (file && existsSync(file)) rmSync(file);
  say('warning', `Privacy page left out of this build: ${why}. See deploy/PRODUCTION.md.`);
  process.exit(0);
}

if (!file) process.exit(0); // --require without a file: only the check.

const escapeHtml = (text) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const html = readFileSync(file, 'utf8').replaceAll('{{RESPONSIBLE_NAME}}', escapeHtml(name)).replaceAll('{{CONTACT_EMAIL}}', escapeHtml(email));
const left = html.match(/\{\{[A-Z_]+\}\}/g);
if (left) {
  say('error', `Privacy page still has placeholders: ${[...new Set(left)].join(', ')}`);
  process.exit(1);
}
writeFileSync(file, html);
console.log(`Privacy page filled in: ${file}`);
