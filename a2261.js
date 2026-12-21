/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Biglup Labs
 * SPDX-License-Identifier: Apache-2.0
 */

import { distances, nfwKappa } from './vendor/index.js';

const radiansPerArcsecond = Math.PI / (180 * 3600);
const massConversion = 0.07;

/** Convert CLASH angular apertures and masses into physical Mpc/h and 10^14 solar masses/h. */
export async function prepareApertures(data) {
  const { redshift, omegaM } = data.comparison;
  const geometry = await distances(redshift, omegaM);
  return {
    data,
    rhoCritical: geometry.rho_critical,
    radii: data.apertures.map(row => geometry.angular_diameter * radiansPerArcsecond * row.arcsec),
    masses: data.apertures.map(row => row.mass * massConversion),
    errors: data.apertures.map(row => row.error * massConversion),
  };
}

/** Integrate disk and annular mean convergence into cumulative projected NFW masses. */
export async function compareApertures(profile) {
  const { data, radii, rhoCritical, masses, errors } = profile;
  const { mass200c, concentration200c, sigmaCritical } = data.comparison;
  const convergence = await nfwKappa(radii, mass200c, concentration200c, { rhoCritical, sigmaCritical });
  let total = 0;
  const projected = radii.map((radius, i) => {
    const inner = radii[i - 1] ?? 0;
    total += Math.PI * (radius ** 2 - inner ** 2) * convergence[i] * sigmaCritical;
    return total;
  });
  return {
    projected,
    residuals: projected.map((value, i) => (value - masses[i]) / errors[i]),
    radiusUnit: 'physical Mpc/h',
    massUnit: '10^14 solar masses / h',
    interpretation: 'Fixed projected NFW model using published central values. Residuals divide model minus CLASH by quoted error. These data contributed to the fit. No significance test or new mass fit.',
  };
}
