/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Biglup Labs
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { prepareApertures, compareApertures } from '../a2261.js';
import { createNavigation } from '../navigation.js';
import { apertureFigure, plot } from '../plot.js';

const data = JSON.parse(readFileSync(new URL('../data/a2261.json', import.meta.url), 'utf8'));

/** Check against independently integrated values in the CMI reference data guide. */
function matches(actual, expected, tolerance) {
  assert.equal(actual.length, expected.length);
  actual.forEach((value, i) => assert.ok(Math.abs(value - expected[i]) < tolerance, String(value)));
}

test('CLASH Table 1 uses the H70 conversion for measurements and errors', async () => {
  const input = await prepareApertures(data);
  assert.deepEqual(data.apertures.map(a => a.arcsec), [10, 20, 30, 40]);
  matches(input.masses, [.1337, .3353, .5369, .7294], 1e-12);
  matches(input.errors, [.0217, .0483, .0882, .1288], 1e-12);
  matches(input.radii, [.025258, .050517, .075775, .101034], 1e-6);
  const model = apertureFigure(input, null, 'observed');
  assert.equal(model.series.length, 1);
  assert.deepEqual(model.extra(1), ['20″', '0.0483']);
});

test('projected NFW comparison matches independent cylindrical integration', async () => {
  const input = await prepareApertures(data);
  const output = await compareApertures(input);
  matches(output.projected, [.089569, .282757, .538934, .838488], 1e-6);
  matches(output.residuals, [-2.0337, -1.0878, .0231, .8470], 1e-4);
  for (const name of ['observed', 'comparison', 'residual']) {
    const model = apertureFigure(input, output, name);
    const svg = { clientWidth: 282, setAttribute() {} };
    const { positions } = plot(svg, model, name);
    assert.equal(positions.length, 4);
    assert.doesNotMatch(svg.innerHTML, /NaN|undefined|Infinity/);
    assert.equal(model.series.length, name === 'comparison' ? 2 : 1);
  }
});

test('changing modes preserves the plot and cursor for each physical grid', () => {
  const nav = createNavigation(false, true);
  nav.selected.inputs = 'counts';
  nav.selected.results = 'gain';
  nav.remember('counts', 0);
  nav.remember('gain', 4);
  nav.remember('mass', 12);
  assert.equal(nav.indexAt(nav.selected.inputs, 10), 0);
  assert.equal(nav.indexAt('shear', 10), 0);
  assert.equal(nav.indexAt(nav.selected.results, 15), 4);
  assert.equal(nav.indexAt('density', 15), 4);
  assert.equal(nav.indexAt('mass', 23), 12);
  assert.equal(nav.indexAt('amplitude', 8), 4);
  const next = createNavigation(false, false);
  assert.equal(next.indexAt('shear', 10), 5);
  assert.equal(next.selected.inputs, 'shear');
  assert.equal(next.selected.results, 'density');
  assert.ok('aperture' in nav.groups.inputs && !('aperture' in next.groups.inputs));
  const real = createNavigation(true, false);
  assert.deepEqual(Object.keys(real.groups.results), ['comparison', 'residual']);
  real.remember('observed', 3);
  assert.equal(real.indexAt('residual', 4), 3);
});
