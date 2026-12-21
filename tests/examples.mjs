/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Angel Castillo
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { example } from '../examples.js';

const binding = new URL('../vendor/index.js', import.meta.url).href;
const datasets = new URL('../data/', import.meta.url);

for (const [name, expected] of Object.entries({
  weak: '1.162',
  full: '1.138',
  a2261: '0.089569\n0.282757\n0.538934\n0.838488',
})) {
  test(`the ${name} download runs against the laboratory's own binding`, () => {
    const js = example(name, false);
    const py = example(name, true);
    for (const file of [js, py]) {
      assert.equal(file.input, name + '.json');
      assert.ok(file.source.includes(file.input));
      assert.ok(file.install.endsWith('0.1.0'));
    }
    // Resolve the package to the bundled release without installing from npm.
    const source = js.source.replace('@biglup/cluster-mass-inversion', binding);
    const result = execFileSync(process.execPath, ['--input-type=module', '-e', source],
      { cwd: datasets, encoding: 'utf8' });
    assert.equal(result.trim(), expected);
  });
}

test('local imports use a fixed filename in both downloads', () => {
  for (const python of [true, false]) {
    const sample = example('custom', python);
    assert.ok(sample.custom);
    assert.equal(sample.input, 'profile.json');
    assert.ok(sample.source.includes('profile.json'));
    assert.doesNotMatch(sample.source, /weak\.json|full\.json|a2261\.json/);
  }
});
