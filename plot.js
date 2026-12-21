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
  shear: ['Reduced tangential shear', 'dimensionless', 'Reduced shear measures the average tangential distortion of background galaxies.'],
  counts: ['Number density', 'galaxies/arcmin²', 'Magnification changes the number of sources visible per unit of sky.'],
  amplitude: ['Projected escape amplitude', 'km/s', 'The joint fit uses the half-width of the velocity envelope. This is a projected measurement, with projection scatter included in the supplied errors.'],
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

/** Area-weighted radius of an annulus, matching Appendix A.1 and the native forward model. */
function ringRadius(a, b) {
  return (2 / 3) * (a * a + a * b + b * b) / (a + b);
}

/** Compare the same four cumulative apertures in both modes, without fitting their errors. */
export function apertureFigure(profile, comparison, view) {
  const { radii, masses, errors, data } = profile;
  const radius = 'Aperture radius';
  const angle = i => data.apertures[i].arcsec + '″';
  if (view === 'residual') {
    return {
      title: 'Model minus CLASH', unit: 'quoted errors', radius, radii,
      series: [{ label: 'Difference / error', color: cyan, values: comparison.residuals.map(center => ({ center })) }],
      fields: ['Sky radius'], extra: i => [angle(i)],
      note: 'Zero means the projected masses agree. Negative values mean the model falls below the estimate. The apertures overlap and model uncertainty is omitted. These differences are descriptive.',
    };
  }
  const series = [{
    label: 'CLASH estimate', color: cyan,
    values: masses.map((center, i) => ({ center, lo: center - errors[i], hi: center + errors[i] })),
  }];
  if (view === 'comparison') {
    series.push({ label: 'NFW model', color: amber, values: comparison.projected.map(center => ({ center })) });
  }
  return {
    title: 'Projected aperture mass', unit: massUnit, radius, radii, series,
    fields: ['Sky radius', 'Quoted error'], extra: i => [angle(i), format(errors[i])],
    note: 'Each estimate includes all projected mass inside that circle. Bars show the quoted errors.' +
      (view === 'comparison' ? ' The dashed line connects the four predictions of the fixed halo model.' : ''),
  };
}

/** Build the figure, inspector and table from the same unrounded quantities. */
export function figure(profile, result, truth, view) {
  const { edges } = profile;
  if (view === 'mass') {
    const b = result.joint.mass_bands;
    return {
      title: 'Enclosed spherical mass', unit: massUnit, radius: 'Radius', radii: b.radii,
      series: [{ label: 'Joint median', color: cyan, values: b.quantiles.map(([lo, center, hi]) => ({ lo, center, hi })) }],
      fields: ['Negative mass', 'Drop from previous radius'],
      extra: i => [percent(b.negative_fraction[i]), percent(b.drop_fraction[i - 1])],
      note: 'The shaded band spans the 16th to 84th percentiles at each radius. The percentages count individual draws with negative enclosed mass or a decrease since the preceding radius. A decrease implies negative shell mass, which is unphysical.',
    };
  }
  if (view === 'gain') {
    const values = result.lens.density.map((bin, i) => ({ center: bin.sd / result.joint.density[i].sd }));
    return {
      title: 'Precision gain', unit: 'ratio of precisions', radius: 'Outer edge', radii: edges,
      series: [{ label: 'Lensing SD / joint SD', color: amber, values }],
      fields: ['Lensing SD', 'Joint SD'],
      extra: i => [format(result.lens.density[i].sd), format(result.joint.density[i].sd)],
      note: 'Divide the lensing posterior standard deviation (SD) by the joint SD. A ratio of 1.16 means 16% greater precision. A ratio below 1 means less precision. This comparison includes both the velocity measurements and the joint fit’s positivity checks.',
    };
  }
  if (view === 'density') {
    const series = [
      { label: 'Lensing', color: amber, values: result.lens.density },
      { label: 'Joint', color: cyan, values: result.joint.density },
    ];
    if (truth) series.push({ label: 'Known input', color: paper, values: truth.map(center => ({ center })) });
    return {
      title: 'Convergence κ∞', unit: 'dimensionless', radius: 'Outer edge', radii: edges, series,
      fields: ['Inner edge'], extra: i => [format(edges[i - 1] ?? 0)],
      note: 'The first value averages the central disk. Each later value describes a ring. Points mark biweight estimates at the outer edges for display. Bands span the 16th to 84th percentiles. ' +
        (truth ? 'Compare the two estimates with the known synthetic profile.' : 'No independent reference curve is supplied for this profile.'),
    };
  }
  const [title, unit, description] = channels[view];
  const annular = view === 'shear' || view === 'counts';
  const start = profile.aperture.length;
  const radii = annular ? edges.slice(start + 1).map((b, i) => ringRadius(edges[start + i], b)) :
    view === 'aperture' ? edges.slice(0, start) : profile.velocity_radii;
  const values = profile[view].map(([center, error]) => ({ center, lo: center - error, hi: center + error }));
  return {
    title, unit, radius: annular ? 'Ring radius' : view === 'aperture' ? 'Aperture radius' : 'Projected radius', radii,
    series: [{ label: profile.kind === 'synthetic' ? 'Simulated value' : 'Measured value', color: cyan, values }],
    fields: annular ? ['Standard error', 'Inner edge (Mpc/h)', 'Outer edge (Mpc/h)'] : ['Standard error'],
    extra: i => {
      const row = [format(profile[view][i][1])];
      if (annular) row.push(format(edges[start + i]), format(edges[start + i + 1]));
      return row;
    },
    note: description + (annular ? ' Each point sits at the area-weighted radius of its ring.' : '') +
      ' Bars show ±1 standard error.',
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
    if (bands || gain || (view === 'comparison' && color === amber)) {
      parts.push(`<polyline points="${line('center').join(' ')}" fill="none" stroke="${color}" stroke-width="2"
        stroke-dasharray="${color === paper ? '3 5' : color === amber ? '8 4' : 'none'}"/>`);
    }
    values.forEach((v, i) => {
      const px = positions[i];
      const py = y.at(v.center);
      if (!bands && v.hi != null && v.lo != null) {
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
