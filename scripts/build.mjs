import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const root = path.resolve(new URL('..', import.meta.url).pathname);
const srcDir = path.join(root, 'src');
const distDir = path.join(root, 'dist');
fs.mkdirSync(distDir, { recursive: true });

// Ordered module list (dependency-sorted)
const moduleFiles = [
  'sprites.js',
  'config.js',
  'storage.js',
  'physics.js',
  'audio.js',
  'renderer.js',
  'poster.js',
  'app.js',
];

function stripModuleSyntax(code) {
  return code
    // Strip multi-line and single-line ES imports
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    // Convert `export const/function/let/class` -> plain declaration
    .replace(/^\s*export\s+(?=(?:const|let|var|function|class)\b)/gm, '')
    .trim();
}

const bundledJs = [
  '(function () {',
  "'use strict';",
  ...moduleFiles.map((fname) => {
    const raw = fs.readFileSync(path.join(srcDir, fname), 'utf8');
    return `\n// === ${fname} ===\n${stripModuleSyntax(raw)}`;
  }),
  '})();',
].join('\n');

const css = fs.readFileSync(path.join(srcDir, 'styles.css'), 'utf8');
const template = fs.readFileSync(path.join(srcDir, 'template.html'), 'utf8');

const finalHtml = template
  .replace('/*__INLINE_CSS__*/', () => css)
  .replace('/*__INLINE_JS__*/', () => bundledJs);

const outHtmlPath = path.join(distDir, 'index.html');
fs.writeFileSync(outHtmlPath, finalHtml, 'utf8');

// Package Douyin Xiaozhan uploadable ZIP (contains index.html at root)
const outZipPath = path.join(distDir, 'feiyue-daqiceng-douyin.zip');
if (fs.existsSync(outZipPath)) fs.unlinkSync(outZipPath);

// Build ZIP via Python's stdlib zipfile (always available on Ubuntu, deterministic)
execFileSync(
  'python3',
  [
    '-c',
    `import zipfile, sys
with zipfile.ZipFile(sys.argv[1], 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    zf.write(sys.argv[2], arcname='index.html')
`,
    outZipPath,
    outHtmlPath,
  ],
  { stdio: 'inherit' }
);

const htmlKb = (fs.statSync(outHtmlPath).size / 1024).toFixed(1);
const zipKb = (fs.statSync(outZipPath).size / 1024).toFixed(1);
console.log(`Built dist/index.html (${htmlKb} KB) and dist/feiyue-daqiceng-douyin.zip (${zipKb} KB)`);
