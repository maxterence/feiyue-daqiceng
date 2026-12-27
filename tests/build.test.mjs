import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('/home/antigravity/feipo-bike/dist');
const htmlPath = path.join(distDir, 'index.html');
const zipPath = path.join(distDir, 'feiyue-daqiceng-douyin.zip');

test('dist/index.html is a valid self-contained zero-external-URL single-file HTML5 bundle with zero WebP', () => {
  assert.ok(fs.existsSync(htmlPath), 'dist/index.html must exist');
  const stat = fs.statSync(htmlPath);
  assert.ok(stat.size < 2 * 1024 * 1024, `Expected dist/index.html < 2MB, got ${stat.size} bytes`);

  const html = fs.readFileSync(htmlPath, 'utf8');
  assert.ok(html.includes('飞跃大气层'), 'Must include game title 飞跃大气层');
  assert.ok(html.includes('fxCanvas'), 'Must include #fxCanvas overlay for 3D FPV mode');
  assert.ok(html.includes('data:image/png;base64,'), 'Must embed transparent PNG sprites');
  assert.ok(/(?:^|\s)\.hidden\s*\{\s*display:\s*none/m.test(html), 'Must define global .hidden display:none rule for modals & HUD');
  assert.equal(/image\/webp|\.webp/i.test(html), false, 'Must NOT contain any WebP assets');
  assert.equal(
    /<(?:script|link|img)[^>]+(?:src|href)\s*=\s*["']https?:\/\//i.test(html),
    false,
    'Must NOT reference external HTTP/HTTPS scripts, stylesheets, or images'
  );

  // Extract inline script and validate JS syntax with Function constructor
  const match = html.match(/<script>([\s\S]*?)<\/script>/);
  assert.ok(match && match[1].length > 1000, 'Inline script must exist');
  assert.doesNotThrow(() => new Function(match[1]), 'Inline JS bundle must parse cleanly without syntax errors');
});

test('dist/feiyue-daqiceng-douyin.zip exists, is valid ZIP, and strictly under 50MB', () => {
  assert.ok(fs.existsSync(zipPath), 'Douyin ZIP package must exist');
  const stat = fs.statSync(zipPath);
  assert.ok(stat.size > 1000 && stat.size < 50 * 1024 * 1024, `Unexpected ZIP size: ${stat.size}`);
  const head = Buffer.alloc(4);
  const fd = fs.openSync(zipPath, 'r');
  fs.readSync(fd, head, 0, 4, 0);
  fs.closeSync(fd);
  assert.deepEqual([...head], [0x50, 0x4b, 0x03, 0x04], 'ZIP must start with PK\\x03\\x04');
});
