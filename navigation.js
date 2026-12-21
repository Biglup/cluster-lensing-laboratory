/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Biglup Labs
 * SPDX-License-Identifier: Apache-2.0
 */

/** Keep one cursor per physical grid, including the shared disk and ring grid. */
function gridFor(view) {
  if (view === 'shear' || view === 'counts') return 'rings';
  if (view === 'density' || view === 'gain') return 'density';
  if (['observed', 'comparison', 'residual'].includes(view)) return 'observed';
  return view;
}

/** Remember the last plot in each mode for the lifetime of a single dataset. */
export function createNavigation(observed, hasApertures) {
  const inputs = observed ? { observed: 'CLASH apertures' } : {
    shear: 'Shear', counts: 'Counts', amplitude: 'Velocities',
    ...(hasApertures ? { aperture: 'Apertures' } : {}),
  };
  const results = observed ? { comparison: 'Mass comparison', residual: 'Residuals' } :
    { density: 'Convergence', gain: 'Precision gain', mass: 'Spherical mass' };
  const selected = { inputs: Object.keys(inputs)[0], results: Object.keys(results)[0] };
  const cursors = new Map();
  return {
    groups: { inputs, results },
    selected,
    /** Store the index last inspected on a given grid. */
    remember(view, index) {
      cursors.set(gridFor(view), index);
    },
    /** Start new grids near the middle without losing an explicit zero. */
    indexAt(view, length) {
      return cursors.get(gridFor(view)) ?? Math.floor(length / 2);
    },
  };
}
