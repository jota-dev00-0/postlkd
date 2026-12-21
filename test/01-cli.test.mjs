import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('01-cli binário Postlkd no pacote e lockfile', async () => {
  const metadata = await Promise.all(['package.json', 'package-lock.json']
    .map(async (name) => JSON.parse(await readFile(name, 'utf8'))));
  assert.equal(metadata[0].bin.postlkd, 'dist/index.js');
  assert.deepEqual(metadata[1].packages[''].bin, metadata[0].bin);
  assert.match(await readFile('dist/index.js', 'utf8'), /^#!\/usr\/bin\/env node/);
});
