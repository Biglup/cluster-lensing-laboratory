/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Angel Castillo
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { aperture, radiusAt, stretch } from '../story.js';

test('the sky aperture preserves the CLASH crop scale and the adopted angular distance', () => {
  assert.equal(aperture(66.56).pixels, 512);
  assert.equal(aperture(30).kpc.toFixed(1), '111.9');
  assert.equal(aperture(10).kpc.toFixed(1), '37.3');
});

test('the sky sweep has continuous turnaround at both slider limits', () => {
  assert.equal(radiusAt(0), 6);
  assert.equal(radiusAt(12), 30);
  assert.equal(radiusAt(24), 6);
  for (let i = 0; i < 12; i++) {
    assert(radiusAt(i) < radiusAt(i + 1));
    assert(Math.abs(radiusAt(i) - radiusAt(24 - i)) < 1e-12);
  }
});

test('tangential ellipticity of a circular source equals reduced shear', () => {
  assert.deepEqual(stretch(0), [1, 1]);
  for (const shear of [0.1, 0.3, 0.45]) {
    const [minor, major] = stretch(shear);
    assert(Math.abs((major - minor) / (major + minor) - shear) < 1e-12);
  }
});

test('the interpretation matches the paired scores of all archived synthetic trials', () => {
  const { trials } = JSON.parse(readFileSync(new URL('../data/validation.json', import.meta.url), 'utf8'));
  assert.equal(trials.length, 72);
  assert.equal(trials.filter(({ joint, lensing }) => joint.error < lensing.error).length, 36);
  assert.equal(trials.filter(({ joint, physical }) => joint.error < physical.error).length, 52);
  const gains = trials.map(({ joint, lensing }) => lensing.sigma.at(-1) / joint.sigma.at(-1) - 1);
  assert.equal((100 * gains.reduce((a, b) => a + b) / gains.length).toFixed(2), '6.23');
});

test('the laboratory credits the researchers and separates the software credit', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const [main, footer] = html.split('<footer');
  for (const author of ['Keiichi Umetsu', 'Michele Pizzardo', 'Antonaldo Diaferio', 'Margaret J. Geller']) {
    assert.ok(main.includes(author) && footer.includes(author));
  }
  assert.doesNotMatch(main, /biglup-logo|Biglup Labs/);
  assert.ok(footer.includes('assets/biglup-logo.png'));
  assert.ok(footer.includes('10.3847/1538-4357/aded91'));
  assert.ok(main.includes('href="#library"') && main.includes('id="library"'));
  for (const match of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes('id="' + match[1] + '"'));
});
