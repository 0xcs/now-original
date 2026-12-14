import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const manifest = JSON.parse(readFileSync('extension/manifest.json', 'utf8'));

test('the store summary matches the package and fits in search results', () => {
  const listing = readFileSync('store/listing.md', 'utf8');
  assert.equal(listing.match(/^Summary: (.+)$/m)?.[1], manifest.description);
  assert.ok(manifest.description.length > 0 && manifest.description.length <= 132);
});

test('toolbar and store artwork use the expected sizes and PNG formats', () => {
  const check = (file, width, height, type) => {
    const png = readFileSync(file);
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', file);
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20), png[24], png[25]],
      [width, height, 8, type], file);
  };
  assert.deepEqual(manifest.icons, manifest.action.default_icon);
  for (const size of [16, 32, 48, 128]) {
    check('extension/' + manifest.icons[size], size, size, 6);
  }
  check('store/brand/promo-440x280.png', 440, 280, 2);
  for (const name of ['01-filters', '02-thumbnails', '03-voice', '04-channels', '05-watch']) {
    check('store/screenshots/' + name + '.png', 1280, 800, 2);
  }
});
