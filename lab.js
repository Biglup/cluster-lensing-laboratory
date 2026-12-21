/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Angel Castillo
 * SPDX-License-Identifier: Apache-2.0
 */

import { score } from './vendor/index.js';
import { readProfile } from './profile.js';
import { figure, format, percent, plot } from './plot.js';

/** Find a laboratory control. */
const el = id => document.getElementById('lab-' + id);

/**
 * Get a control with the expected DOM interface.
 * @template T
 * @param {string} id
 * @param {new () => T} kind
 */
function control(id, kind) {
  const node = document.querySelector('#lab-' + id);
  if (!(node instanceof kind)) throw new TypeError('Missing laboratory control ' + id);
  return node;
}

document.getElementById('laboratory').innerHTML = `
  <header>
    <span class="eyebrow">Interactive laboratory</span>
    <h2>Reconstruct the mass profile</h2>
    <p>Fit the same cluster twice. Start with lensing alone, then include projected escape velocities. The examples use synthetic measurements, independent of the Hubble image above.</p>
  </header>
  <div class="workbench">
    <div class="controls">
      <label for="lab-profile" class="eyebrow">Measurement set</label>
      <select id="lab-profile">
        <option value="weak">Synthetic · Weak lensing + velocities</option>
        <option value="full">Synthetic · Full set with apertures</option>
        <option value="custom">Import calibrated JSON…</option>
      </select>
      <input hidden type="file" id="lab-file" aria-label="Calibrated profile" accept=".json,application/json">
      <div id="lab-info" hidden>
        <p id="lab-source"></p>
        <p id="lab-dimensions"></p>
      </div>
      <details>
        <summary>Input format and units</summary>
        <p>Supply [value, final standard error] pairs. This implementation assumes independent Gaussian errors. Include projection scatter once in velocity errors, following <a href="https://arxiv.org/html/2505.04694v2#S4.SS4">Section IV.4</a>. The solver uses the errors you supply.</p>
        <p>Use physical radii in Mpc/h, dimensionless shear, counts per arcmin², amplitudes in km/s and aperture masses in 10^14 solar masses/h. Here h is H₀ divided by 100 km/s/Mpc.</p>
        <p>Give calibration bounds for both source efficiencies, unlensed counts and count slope. Set fixed to true to use interval midpoints.</p>
        <a href="./data/weak.json" download>Weak JSON</a> · <a href="./data/full.json" download>Full JSON</a>
      </details>
      <details>
        <summary>How to read the fits</summary>
        <p>The solver runs four Markov chains for each fit and keeps 1,000 draws per chain. Each draw is one possible profile. Split R-hat compares the chains. Values near one are encouraging but cannot guarantee a good fit.</p>
        <p>Compare convergence first. Then check <a href="https://arxiv.org/html/2505.04694v2#S5.F8">precision gain</a> to see where the joint fit narrows the range. Only the weak example has a known input curve for testing accuracy.</p>
        <p>In the joint fit, enclosed mass and potential depth must be positive at the velocity sites. That condition still allows mass to decrease between sites. The spherical mass view checks more radii and retains every draw.</p>
      </details>
      <button id="lab-run" disabled>Run inversion</button>
      <progress hidden id="lab-progress" aria-label="Completed chains" max="8"></progress>
      <p id="lab-status" role="status"></p>
      <div id="lab-results" hidden>
        <h3>Fit checks</h3>
        <p id="lab-score" hidden></p>
        <p id="lab-checks"></p>
        <p id="lab-physical"></p>
        <a id="lab-download" download="cluster-inversion.json">Download results ↓</a>
      </div>
    </div>
    <div id="lab-view" hidden>
      <div id="lab-tabs" role="group" aria-label="Profile views"></div>
      <div class="plot-title">
        <h3 id="lab-title"></h3>
        <span id="lab-unit"></span>
      </div>
      <div id="lab-legend"></div>
      <svg id="lab-plot" role="img"></svg>
      <div class="inspector">
        <label for="lab-radius" id="lab-label"></label>
        <input id="lab-radius" type="range" min="0" step="1">
      </div>
      <div id="lab-readout"></div>
      <p id="lab-note"></p>
      <a id="lab-reference" href="https://arxiv.org/html/2505.04694v2">Read the method</a>
      <details>
        <summary>View numerical table</summary>
        <div class="table-scroll" tabindex="0" role="region" aria-label="Profile values"><table id="lab-table"></table></div>
      </details>
    </div>
  </div>
  <p class="footnote">Computed on this device · Cluster Mass Inversion 0.1.0 · Imported files stay in your browser</p>`;

const selector = control('profile', HTMLSelectElement);
const file = control('file', HTMLInputElement);
const button = control('run', HTMLButtonElement);
const slider = control('radius', HTMLInputElement);
const svg = control('plot', SVGSVGElement);
const status = el('status');
let version = 0;
let worker;
let profile;
let truth;
let result;
let model;
let view;
let positions;

/** Stop a synchronous sampler immediately, including during the first chain. */
function stop(message) {
  worker?.terminate();
  worker = null;
  control('progress', HTMLProgressElement).hidden = true;
  button.textContent = 'Run inversion';
  status.textContent = message;
}

/** Discard derived outputs whenever their input or sampling run changes. */
function clearResults() {
  result = null;
  el('results').hidden = true;
  const download = control('download', HTMLAnchorElement);
  if (download.href) URL.revokeObjectURL(download.href);
  download.removeAttribute('href');
}

/** Check response status before parsing local examples. */
async function load(name) {
  const response = await fetch(new URL(`./data/${name}.json`, import.meta.url));
  if (!response.ok) throw new Error('Cannot load the example. Retry or choose another profile.');
  return response.text();
}

/** Keep only the latest selection, even if a previous read finishes later. */
async function selectProfile() {
  const current = ++version;
  const custom = selector.value === 'custom';
  stop('Reading profile…');
  clearResults();
  file.hidden = !custom;
  button.disabled = true;
  el('view').hidden = true;
  el('info').hidden = true;
  model = profile = truth = null;
  if (custom && !file.files.length) {
    status.textContent = 'Choose a calibrated profile from this device.';
    return;
  }
  try {
    const text = await (custom ? file.files[0].text() : load(selector.value));
    const reference = !custom && selector.value === 'weak' ? JSON.parse(await load('weak-truth')) : null;
    if (current !== version) return;
    profile = readProfile(text);
    truth = reference?.kappa;
    const p = profile;
    el('source').textContent = `${custom ? 'Imported' : 'CMI'} · ${p.kind} · ${p.source}`;
    el('dimensions').textContent = `${p.edges.length} bins · ${p.amplitude.length} velocities · ${p.aperture.length} apertures
Σcrit,∞ = ${format(p.sigma)} × 10^14 h solar masses/Mpc²
fg = ${format(p.fg)} · ${p.fixed ? 'Fixed' : 'Sampled'} calibration`;
    el('info').hidden = false;
    show('shear');
    button.disabled = false;
    status.textContent = 'Ready · 4 chains per fit';
  } catch (error) {
    if (current === version) status.textContent = error.message;
  }
}

/** Display active parameter diagnostics and preserve the full fit for export. */
function complete(output) {
  stop('Complete · 4,000 draws per fit');
  result = output;
  const { lens, joint } = result;
  const accuracy = el('score');
  accuracy.hidden = !truth;
  accuracy.textContent = '';
  if (truth) {
    const [lensError] = score(lens, truth);
    const [jointError] = score(joint, truth);
    accuracy.textContent = `Fractional convergence error is ${lensError.toFixed(4)} for lensing and ${jointError.toFixed(4)} for the joint fit. Lower is closer to the known input. `;
    const link = document.createElement('a');
    link.href = 'https://arxiv.org/html/2505.04694v2#S5.E40';
    link.textContent = 'Equation 40';
    accuracy.append(link);
  }
  const bands = joint.mass_bands;
  const warning = Math.max(lens.maxSplit, joint.maxSplit) > 1.01;
  el('checks').textContent = `Maximum split R-hat is ${lens.maxSplit.toFixed(4)} for lensing and ${joint.maxSplit.toFixed(4)} for the joint fit. ` +
    (warning ? 'Above 1.01, inspect chain mixing before drawing conclusions.' : 'Values near 1 alone cannot establish convergence.');
  el('physical').textContent = `Across resolved bin edges and velocity radii, ${percent(bands.any_negative_fraction)} of joint draws have negative enclosed mass` +
    (bands.radii.length > 1 ? ` and ${percent(bands.any_drop_fraction)} have a mass decrease.` : '. Only one radius is resolved.') +
    ' Flagged draws remain in the fit. The 72 synthetic trials checked for decreases only at velocity radii.';
  el('physical').classList.toggle('warning', bands.any_negative_fraction > 0 || bands.any_drop_fraction > 0);
  const data = { solver: '@biglup/cluster-mass-inversion@0.1.0', profile, truth, ...result };
  control('download', HTMLAnchorElement).href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  el('results').hidden = false;
  show('density');
}

/** Run one pair of fits per worker and ignore messages from cancelled runs. */
function run() {
  if (worker) return stop('Cancelled. Run again when ready.');
  clearResults();
  show('shear');
  button.textContent = 'Cancel';
  status.textContent = 'Starting lensing fit…';
  const progress = control('progress', HTMLProgressElement);
  progress.value = 0;
  progress.hidden = false;
  try {
    const active = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
    worker = active;
    active.onmessage = ({ data }) => {
      if (worker !== active) return;
      if (data.error) return stop(data.error);
      if (data.result) return complete(data.result);
      progress.value = data.done;
      const phase = data.done < 4 ? 'Lensing' : data.done < 8 ? 'Joint fit' : 'Computing mass bands';
      status.textContent = `${phase} · ${data.done} of 8 chains complete`;
    };
    active.onerror = active.onmessageerror = () => {
      if (worker === active) stop('Cannot run the solver. Check WebAssembly and worker support, then retry.');
    };
    active.postMessage(profile);
  } catch (error) {
    stop(error.message);
  }
}

/** Format a point estimate with its marginal bounds or measurement error interval. */
function valueAt({ values }, i) {
  const { center, lo, hi } = values[i];
  return format(center) + (lo == null ? '' : ` [${format(lo)}, ${format(hi)}]`);
}

/** Synchronize the cursor, keyboard control and selected row. */
function inspect(i) {
  slider.valueAsNumber = i;
  const label = `${model.radius} ${format(model.radii[i])} Mpc/h`;
  el('label').textContent = label;
  svg.querySelector('.cursor').setAttribute('transform', `translate(${positions[i]} 0)`);
  const readings = model.series.map(s => valueAt(s, i)).concat(model.extra(i));
  const labels = model.series.map(s => s.label).concat(model.fields);
  el('readout').innerHTML = readings.map((v, j) => `<div><span>${labels[j]}</span>${v}</div>`).join('');
  slider.setAttribute('aria-valuetext', label + ', ' + readings.map((v, j) => labels[j] + ' ' + v).join(', '));
  control('table', HTMLTableElement).querySelector('.selected')?.classList.remove('selected');
  control('table', HTMLTableElement).rows[i + 1].classList.add('selected');
}

/** Reflow the axes and tick spacing at the available reading width. */
function draw() {
  if (!model) return;
  const chart = plot(svg, model, view);
  positions = chart.positions;
  el('unit').textContent = model.unit + (chart.logY ? ' · log' : '');
  inspect(Number(slider.value));
}

const references = {
  shear: ['S2.SS3', 'Section II.3'],
  counts: ['S2.SS4', 'Section II.4'],
  aperture: ['S2.SS5', 'Section II.5'],
  amplitude: ['S3.SS1', 'Section III.1'],
  density: ['S4.SS2', 'Section IV.2'],
  gain: ['S5.F8', 'Figure 8'],
  mass: ['S4.E25', 'Equation 25'],
};

/** Choose a measurement or posterior quantity, keeping related bins aligned. */
function show(next) {
  const indexed = ['gain', 'density'];
  const preserve = indexed.includes(view) && indexed.includes(next);
  view = next;
  model = figure(profile, result, truth, view);
  el('view').hidden = false;
  const inputs = { shear: 'Shear', counts: 'Counts', amplitude: 'Velocities' };
  if (profile.aperture.length) Object.assign(inputs, { aperture: 'Apertures' });
  const outputs = { density: 'Convergence', gain: 'Precision gain', mass: 'Spherical mass' };
  const tabs = result && view in outputs ? { ...outputs, shear: 'Inputs' } : result ? { ...inputs, density: 'Results' } : inputs;
  el('tabs').innerHTML = Object.entries(tabs).map(([key, name]) =>
    `<button data-view="${key}" aria-pressed="${view === key}">${name}</button>`).join('');
  el('title').textContent = model.title;
  el('legend').innerHTML = model.series.map(s => `<span style="color:${s.color}">${s.label}</span>`).join('');
  el('note').textContent = model.note;
  const [anchor, citation] = references[view];
  const reference = control('reference', HTMLAnchorElement);
  reference.href = 'https://arxiv.org/html/2505.04694v2#' + anchor;
  reference.textContent = 'Umetsu et al. (2025), ' + citation;
  const headings = [model.radius + ' (Mpc/h)', ...model.series.map(s => s.label), ...model.fields];
  const rows = model.radii.map((r, i) => {
    const cells = [...model.series.map(s => valueAt(s, i)), ...model.extra(i)];
    return `<tr><th scope="row">${format(r)}</th>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;
  });
  control('table', HTMLTableElement).innerHTML = `<caption>${model.title} (${model.unit})</caption>
    <thead><tr>${headings.map(h => `<th scope="col">${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.join('')}</tbody>`;
  slider.max = String(model.radii.length - 1);
  slider.disabled = model.radii.length === 1;
  if (!preserve) slider.valueAsNumber = Math.floor(model.radii.length / 2);
  draw();
}

selector.onchange = selectProfile;
file.onchange = selectProfile;
button.onclick = run;
slider.oninput = () => inspect(Number(slider.value));
el('tabs').onclick = event => {
  if (!(event.target instanceof HTMLButtonElement)) return;
  const next = event.target.dataset.view;
  if (!next) return;
  show(next);
  for (const tab of el('tabs').querySelectorAll('button')) {
    if (tab.dataset.view === next) tab.focus({ preventScroll: true });
  }
};
svg.onpointermove = svg.onpointerdown = event => {
  const x = event.clientX - svg.getBoundingClientRect().left;
  inspect(positions.reduce((best, px, i) => Math.abs(x - px) < Math.abs(x - positions[best]) ? i : best, 0));
};
new ResizeObserver(draw).observe(svg);
selectProfile();
