/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Angel Castillo
 * SPDX-License-Identifier: Apache-2.0
 */

/** @typedef {import('./vendor/index.js').Profile} Profile */

/** Check one physical grid before deriving bin labels or requesting mass bands. */
function checkGrid(radii, field, lower, min, max) {
  if (!Array.isArray(radii) || radii.length < min || radii.length > max ||
      radii.some((r, i) => !Number.isFinite(r) || r <= (i ? radii[i - 1] : lower) || r >= 20)) {
    throw new RangeError(`Use ${min} to ${max} increasing ${field} above ${lower} and below 20 Mpc/h.`);
  }
}

/** Require final positive errors and ordered calibration limits in profile units. */
function checkPairs(pairs, name, size) {
  if (!Array.isArray(pairs) || pairs.length !== size) {
    throw new RangeError(`Expected ${size} pairs in ${name}.`);
  }
  pairs.forEach((pair, i) => {
    const label = `${name} pair ${i + 1}`;
    if (!Array.isArray(pair) || pair.length !== 2 || !pair.every(Number.isFinite)) {
      throw new TypeError(`Use two finite numbers for ${label}.`);
    }
    const [a, b] = pair;
    if (name === 'calibration') {
      if (a >= b || (i < 3 && a <= 0) || (i < 2 && b > 1)) {
        throw new RangeError(`Check ${label}. Use increasing limits, positive efficiencies up to 1 and positive counts.`);
      }
    } else if (b <= 0) {
      throw new RangeError(`Supply a positive standard error for ${label}.`);
    }
  });
}

/**
 * Check provenance, units and the coupled storage limit for the two fits.
 * @returns {Profile}
 */
export function readProfile(text) {
  let p;
  try {
    p = JSON.parse(text);
  } catch {
    throw new SyntaxError('Invalid JSON. Check quotes, commas and brackets in your profile.');
  }
  if (!p || !['synthetic', 'observed'].includes(p.kind) || typeof p.source !== 'string' || !p.source.trim()) {
    throw new TypeError('Supply a source and set kind to "synthetic" or "observed".');
  }
  const keys = ['source', 'kind', 'fixed', 'fg', 'sigma', 'calibration', 'edges', 'velocity_radii',
    'aperture', 'counts', 'shear', 'amplitude'];
  const extra = Object.keys(p).find(key => !keys.includes(key));
  if (extra !== undefined) throw new TypeError(`Remove the unsupported profile field "${extra}".`);
  if ('fixed' in p && typeof p.fixed !== 'boolean') throw new TypeError('Use true or false for fixed.');
  if (!Number.isFinite(p.sigma) || p.sigma <= 0 || !Number.isFinite(p.fg) || p.fg < 1) {
    throw new RangeError('Set sigma to a positive number and fg to at least 1.');
  }
  checkGrid(p.edges, 'edges', 0, 2, 64);
  checkGrid(p.velocity_radii, 'velocity radii', 2, 1, 32);
  const bins = p.edges.length;
  const velocities = p.velocity_radii.length;
  if (!Array.isArray(p.aperture) || p.aperture.length > bins - 2) {
    throw new RangeError('Supply an aperture array leaving at least two edges for weak lensing.');
  }
  const weak = bins - p.aperture.length - 1;
  checkPairs(p.aperture, 'aperture', p.aperture.length);
  checkPairs(p.shear, 'shear', weak);
  checkPairs(p.counts, 'counts', weak);
  checkPairs(p.amplitude, 'amplitude', velocities);
  checkPairs(p.calibration, 'calibration', 4);
  const measurements = p.aperture.length + 2 * weak + velocities;
  if (13 + bins + 2 * measurements + 2 * velocities * (bins + 101) > 8192) {
    throw new RangeError('Reduce the number of bins or velocities to fit the solver storage limit.');
  }
  return p;
}

/** Include all measured velocity sites and all edges resolved by the spherical integral. */
export function massGrid(profile) {
  const radii = [...profile.edges, ...profile.velocity_radii].filter(r => r > 1e-8);
  return [...new Set(radii)].sort((a, b) => a - b);
}
