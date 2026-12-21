/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Angel Castillo
 * SPDX-License-Identifier: Apache-2.0
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { massGrid, readProfile } from '../profile.js';
import { fit, score } from '../vendor/index.js';
import { figure, format, percent, plot } from '../plot.js';

/** Load an unmodified numerical case. */
function data(name) {
  return readFileSync(new URL(`../data/${name}.json`, import.meta.url), 'utf8');
}

const weak = readProfile(data('weak'));
const truth = JSON.parse(data('weak-truth'));

test('the weak reference belongs to the same synthetic disk and rings', () => {
  for (const key of ['source', 'kind', 'edges', 'sigma']) assert.deepEqual(weak[key], truth[key]);
  assert.equal(truth.kappa.length, weak.edges.length);
});

test('malformed profiles fail before sampling', () => {
  assert.throws(() => readProfile('{'), /Invalid JSON/);
  for (const [fields, message] of [
    [{ kind: 'test' }, /source/],
    [{ truth: true }, /unsupported/],
    [{ fixed: 1 }, /fixed/],
    [{ sigma: 0 }, /sigma/],
    [{ fg: 0.99 }, /fg/],
    [{ edges: [1, 1] }, /increasing/],
    [{ velocity_radii: [2] }, /radii/],
    [{ shear: [] }, /shear/],
    [{ calibration: [[1, 1], ...weak.calibration.slice(1)] }, /calibration/],
    [{ counts: [null, ...weak.counts.slice(1)] }, /finite/],
    [{ amplitude: [[1, 0], ...weak.amplitude.slice(1)] }, /standard error/],
  ]) {
    assert.throws(() => readProfile(JSON.stringify({ ...weak, ...fields })), message);
  }
});

test('independent deprojection grid merges shared radii and observes the quadrature cutoff', () => {
  assert.deepEqual(massGrid({ edges: [1e-8, 1, 3, 6], velocity_radii: [2.5, 3] }), [1, 2.5, 3, 6]);
});

test('physical checks distinguish a single draw from none or all', () => {
  assert.equal(percent(undefined), 'n/a');
  assert.equal(percent(0), '0%');
  assert.equal(percent(1 / 4000), '0.025%');
  assert.equal(percent(3999 / 4000), '99.975%');
  assert.notEqual(percent(1 - Number.EPSILON), '100%');
  assert.equal(percent(1), '100%');
});

for (const name of ['weak', 'full']) {
  test(`WASM returns both ${name} fits and signed mass diagnostics`, async () => {
    const profile = readProfile(data(name));
    const progress = [];
    const massRadii = massGrid(profile);
    const { lens, joint } = await fit(profile, n => progress.push(n), { massRadii });
    assert.deepEqual(progress, [1, 2, 3, 4, 5, 6, 7, 8]);
    const bands = joint.mass_bands;
    const output = { lens, joint };
    for (const view of ['density', 'mass', 'gain', 'counts', 'shear', 'amplitude']) {
      const reference = name === 'weak' ? truth.kappa : null;
      const model = figure(profile, output, reference, view);
      if (view === 'density') assert.equal(model.series.length, reference ? 3 : 2);
      if (view === 'gain') {
        model.series[0].values.forEach(({ center }, i) => {
          assert.equal(center, lens.density[i].sd / joint.density[i].sd);
        });
      }
      if (view === 'mass') {
        assert.deepEqual(model.radii, massRadii);
        assert.deepEqual(model.series[0].values.map(v => v.center), bands.quantiles.map(row => row[1]));
      }
      const svg = { clientWidth: 288, setAttribute() {} };
      const { positions } = plot(svg, model, view);
      assert.ok(positions.every((x, i) => i === 0 || x > positions[i - 1]));
      assert.doesNotMatch(svg.innerHTML, /NaN|Infinity|undefined/);
    }
    assert.deepEqual(bands.radii, massRadii);
    assert.equal(bands.drop_fraction.length, massRadii.length - 1);
    assert.ok(bands.quantiles.every(([lo, mid, hi]) => lo <= mid && mid <= hi));
    for (const branch of [lens, joint]) {
      assert.ok(Number.isFinite(branch.maxSplit));
      assert.equal(branch.density.length, profile.edges.length);
      assert.ok(branch.density.every(bin => bin.lo <= bin.hi && bin.sd > 0));
    }
    if (name === 'weak') {
      for (const [branch, error, uncertainty] of [[lens, 0.343094, 0.288708], [joint, 0.334259, 0.286271]]) {
        const [actual, spread] = score(branch, truth.kappa);
        assert.ok(Math.abs(error - actual) < 0.015);
        assert.ok(Math.abs(uncertainty - spread) < 0.015);
      }
    }
  });
}

test('ring observables use area-weighted radii after the central apertures', () => {
  for (const profile of [weak, readProfile(data('full'))]) {
    for (const view of ['shear', 'counts']) {
      const rings = figure(profile, null, null, view);
      assert.equal(rings.radii.length, profile[view].length);
      rings.radii.forEach((radius, i) => {
        const start = i + profile.aperture.length;
        const [a, b] = profile.edges.slice(start, start + 2);
        const mean = 2 * (b ** 3 - a ** 3) / (3 * (b ** 2 - a ** 2));
        assert.ok(radius > a && radius < b);
        assert.ok(Math.abs(radius - mean) < 1e-12);
        assert.deepEqual(rings.extra(i).slice(1), [format(a), format(b)]);
      });
    }
  }
});

test('cumulative apertures and escape amplitudes retain their own measurement radii', () => {
  const full = readProfile(data('full'));
  assert.deepEqual(figure(full, null, null, 'aperture').radii, full.edges.slice(0, 4));
  assert.deepEqual(figure(full, null, null, 'amplitude').radii, full.velocity_radii);
});

test('dense grids respect the combined solver limit', () => {
  const edges = Array.from({ length: 64 }, (_, i) => (i + 1) / 10);
  const shear = edges.slice(1).map(() => [1, 0.1]);
  const velocity_radii = edges.slice(0, 32).map(r => r + 2);
  const amplitude = velocity_radii.map(() => [600, 130]);
  const input = { ...weak, edges, shear, counts: shear, velocity_radii, amplitude };
  assert.throws(() => readProfile(JSON.stringify(input)), /storage/);
});
