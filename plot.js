/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Angel Castillo
 * SPDX-License-Identifier: Apache-2.0
 */

const amber = '#eab568';
const cyan = '#76cbd2';
const paper = '#f1ede3';
const massUnit = '10^14 solar masses/h';

const channels = {
  shear: ['Reduced tangential shear', 'dimensionless', 'Shear measures how strongly background galaxies stretch around the lens.'],
  counts: ['Number density', 'galaxies/arcmin²', 'Magnification changes the number of sources visible per unit of sky.'],
  amplitude: ['Escape amplitude', 'km/s', 'These velocity measurements enter only the joint fit. Their errors already need to include projection scatter.'],
  aperture: ['Projected aperture mass', massUnit, 'Each aperture measures cumulative mass inside a cylinder along the line of sight.'],
};

/** Display significant figures without hiding small but nonzero values. */
export function format(value, digits = 4) {
  return value == null ? 'n/a' : String(Number(value.toPrecision(digits)));
}

/** Preserve single draws out of 4,000 and reserve 100% for a unanimous flag. */
export function percent(fraction) {
  if (fraction == null) return 'n/a';
  const value = format(100 * fraction, 5);
  return fraction < 1 && value === '100' ? 100 * fraction + '%' : value + '%';
}

/** Build the figure, inspector and table from the same unrounded quantities. */
export function figure(profile, result, truth, view) {
  const { edges } = profile;
  if (view === 'mass') {
    const b = result.joint.mass_bands;
    return {
      title: 'Enclosed spherical mass', unit: massUnit, radius: 'Radius', radii: b.radii,
      series: [{ label: 'Joint median', color: cyan, values: b.quantiles.map(([lo, center, hi]) => ({ lo, center, hi })) }],
      fields: ['Negative', 'Drop from prior radius'],
      extra: i => [percent(b.negative_fraction[i]), percent(b.drop_fraction[i - 1])],
      note: 'The band spans the 16th to 84th percentiles. A decrease means negative mass in a shell. Inspect the drop fraction before interpreting the median.',
    };
  }
  if (view === 'gain') {
    const values = result.lens.density.map((bin, i) => ({ center: bin.sd / result.joint.density[i].sd }));
    return {
      title: 'Precision gain', unit: 'SD ratio', radius: 'Outer edge', radii: edges,
      series: [{ label: 'Lensing SD / joint SD', color: amber, values }],
      fields: ['Lensing SD', 'Joint SD'],
      extra: i => [format(result.lens.density[i].sd), format(result.joint.density[i].sd)],
      note: 'Above 1, the joint estimate has less spread. Below 1, it has more. The joint fit adds both escape amplitudes and physical constraints. A narrower interval need not be more accurate.',
    };
  }
  if (view === 'density') {
    const series = [
      { label: 'Lensing', color: amber, values: result.lens.density },
      { label: 'Joint', color: cyan, values: result.joint.density },
    ];
    if (truth) series.push({ label: 'Known input', color: paper, values: truth.map(center => ({ center })) });
    return {
      title: 'Convergence κ', unit: 'dimensionless', radius: 'Outer edge', radii: edges, series,
      fields: ['Inner edge'], extra: i => [format(edges[i - 1] ?? 0)],
      note: 'Each point gives a robust center for one disk or ring. Bands span the 16th to 84th percentiles. ' +
        (truth ? 'Compare the two estimates with the known synthetic profile.' : 'No independent reference curve is supplied for this profile.'),
    };
  }
  const [title, unit, description] = channels[view];
  const velocity = view === 'amplitude';
  const radii = velocity ? profile.velocity_radii :
    view === 'aperture' ? edges.slice(0, profile.aperture.length) : edges.slice(profile.aperture.length + 1);
  const values = profile[view].map(([center, error]) => ({ center, lo: center - error, hi: center + error }));
  return {
    title, unit, radius: velocity ? 'Radius' : 'Outer edge', radii,
    series: [{ label: 'Measured value', color: cyan, values }],
    fields: ['Standard error'], extra: i => [format(profile[view][i][1])],
    note: description + ' Bars show ±1 standard error.',
  };
}

/** Keep at most a handful of evenly spaced labels in scaled coordinates. */
function axis(values, low, high, log, count) {
  const transform = log ? Math.log10 : Number;
  let a = transform(Math.min(...values));
  let b = transform(Math.max(...values));
  if (a === b) {
    a -= 0.5;
    b += 0.5;
  }
  const step = (b - a) / count;
  const ticks = Array.from({ length: count + 1 }, (_, i) => {
    const v = a + step * i;
    return log ? 10 ** v : Math.abs(v) < step * 1e-7 ? 0 : v;
  });
  return { ticks, at: value => low + (high - low) * (transform(value) - a) / (b - a) };
}

/** Render data in physical radius order. Connecting segments are guides between sampled sites. */
export function plot(svg, model, view) {
  const { radii, series } = model;
  const width = Math.max(250, svg.clientWidth);
  const height = width < 520 ? 270 : 340;
  const gain = view === 'gain';
  const bands = view === 'mass' || view === 'density';
  const yValues = series.flatMap(s => s.values.flatMap(v => [v.lo ?? v.center, v.center, v.hi ?? v.center]));
  if (gain) yValues.push(1);
  const logX = radii.at(-1) / radii[0] > 4;
  const logY = view === 'density' && Math.min(...yValues) > 0;
  if (!logY && !gain) yValues.push(0);
  const left = 65;
  const right = width - 29;
  const bottom = height - 52;
  const x = axis(radii, left, right, logX, Math.min(radii.length - 1 || 1, Math.floor((right - left) / 80)));
  const y = axis(yValues, bottom, 16, logY, 5);
  const label = model.radius + ' (Mpc/h)' + (logX ? ' · log' : '');
  const parts = [`<text x="${(left + right) / 2}" y="${height - 4}">${label}</text>`];
  for (const t of y.ticks) {
    parts.push(`<path class="grid" d="M${left} ${y.at(t)}H${right}"/>
      <text x="${left - 12}" y="${y.at(t) + 4}" style="text-anchor:end">${format(t, 3)}</text>`);
  }
  for (const t of radii.length > 1 ? x.ticks : radii) {
    parts.push(`<path class="grid" d="M${x.at(t)} 16V${bottom}"/>
      <text x="${x.at(t)}" y="${bottom + 20}">${format(t, 3)}</text>`);
  }
  if (gain || Math.min(...yValues) < 0) {
    parts.push(`<path stroke="${paper}" stroke-dasharray="5 5" d="M${left} ${y.at(gain ? 1 : 0)}H${right}"/>`);
  }
  const positions = radii.map(x.at);
  for (const { values, color } of series) {
    const line = key => values.map((v, i) => `${positions[i]},${y.at(v[key])}`);
    if (bands && values[0].lo != null) {
      const points = [...line('lo'), ...line('hi').reverse()];
      parts.push(`<polygon points="${points.join(' ')}" fill="${color}" fill-opacity=".16"/>`);
    }
    if (bands || gain) {
      parts.push(`<polyline points="${line('center').join(' ')}" fill="none" stroke="${color}" stroke-width="2"
        stroke-dasharray="${color === paper ? '3 5' : color === amber ? '8 4' : 'none'}"/>`);
    }
    values.forEach((v, i) => {
      const px = positions[i];
      const py = y.at(v.center);
      if (!bands && !gain) {
        parts.push(`<path stroke="${color}" stroke-width="1.6" d="M${px} ${y.at(v.hi)}V${y.at(v.lo)}
          M${px - 5} ${y.at(v.hi)}h10 M${px - 5} ${y.at(v.lo)}h10"/>`);
      }
      if (color !== paper) parts.push(`<circle cx="${px}" cy="${py}" r="3.5" fill="${color}" stroke="#070c14"/>`);
    });
  }
  parts.push(`<path class="cursor" d="M0 7V${bottom + 5}" stroke="${paper}" opacity=".8"/>`);
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  svg.setAttribute('aria-label', model.title + ', ' + model.unit + ' by ' + label);
  svg.innerHTML = parts.join('');
  return { positions, logY };
}
