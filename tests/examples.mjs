/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Angel Castillo
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { example } from '../examples.js';
import { nativeExample } from '../native-examples.js';
import { readFileSync } from 'node:fs';

const binding = new URL('../vendor/index.js', import.meta.url).href;
const datasets = new URL('../data/', import.meta.url);

for (const [name, expected] of Object.entries({
  weak: '1.162',
  full: '1.138',
  a2261: '0.089569\n0.282757\n0.538934\n0.838488',
})) {
  test(`the ${name} download runs against the laboratory's own binding`, () => {
    const js = example(name, 'js');
    const py = example(name, 'py');
    for (const file of [js, py, example(name, 'ts')]) {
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

test('local imports use a fixed filename in JSON examples', () => {
  for (const lang of ['js', 'ts', 'py']) {
    const sample = example('custom', lang);
    assert.ok(sample.custom);
    assert.equal(sample.input, 'profile.json');
    assert.ok(sample.source.includes('profile.json'));
    assert.doesNotMatch(sample.source, /weak\.json|full\.json|a2261\.json/);
  }
});

test('native scripts use the same compact calibration, channel order and final errors', () => {
  for (const name of ['weak', 'full']) {
    const profile = JSON.parse(readFileSync(new URL(name + '.json', datasets)));
    const channels = [profile.aperture, profile.shear, profile.counts, profile.amplitude].flat();
    const expected = [
      profile.edges.length, profile.aperture.length, profile.velocity_radii.length, profile.sigma, profile.fg,
      ...profile.edges, ...profile.calibration.flat(), ...channels.map(([v]) => v),
      ...channels.map(([, error]) => error), ...profile.velocity_radii,
    ];
    for (const lang of ['c', 'rs', 'jl']) {
      const sample = nativeExample(name, lang, profile);
      assert.deepEqual(sample.numeric.trim().split(/\s+/).map(Number), expected);
      assert.ok(sample.source.includes('"' + sample.input + '"'));
      assert.ok(!sample.source.includes(profile.source));
      if (lang === 'c') assert.ok(sample.source.includes('CMI_MAX_INPUT'));
      assert.equal(nativeExample('a2261', lang, null).numeric, null);
    }
  }
});

test('the selector starts with JavaScript and offers all six languages', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.deepEqual([...html.matchAll(/data-lang="(\w+)"/g)].map(m => m[1]), ['js','ts','py','c','rs','jl']);
  assert.ok(html.includes('aria-pressed="true" data-lang="js"'));
});
