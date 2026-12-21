/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Angel Castillo
 * SPDX-License-Identifier: Apache-2.0
 */

import { createGuide } from './guide.js';
import { score } from './vendor/index.js';
import { readProfile } from './profile.js';
import { compareApertures, prepareApertures } from './a2261.js';
import { createNavigation } from './navigation.js';
import { apertureFigure, figure, format, percent, plot } from './plot.js';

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
    <span class="eyebrow">Cluster Lensing Laboratory</span>
    <h2>Explore the mass profile</h2>
    <p>Compare fits with and without projected escape velocities on synthetic data, or explore published Hubble measurements of <button id="lab-observe">Abell 2261</button>.</p>
  </header>
  <div class="workbench">
    <div class="controls">
      <label for="lab-profile" class="eyebrow">Measurement set</label>
      <select id="lab-profile">
        <option value="weak">Synthetic · Weak lensing + velocities</option>
        <option value="full">Synthetic · Full set with apertures</option>
        <option value="a2261">Observed · Abell 2261 (HST)</option>
        <option value="custom">Import calibrated JSON…</option>
      </select>
      <input hidden type="file" id="lab-file" aria-label="Calibrated profile" accept=".json,application/json">
      <div id="lab-info" hidden>
        <p id="lab-source"></p>
        <p id="lab-dimensions"></p>
      </div>
      <div id="lab-observations" hidden>
        <p>Move the plot slider to see each aperture on the Hubble image. The masses come from CLASH strong-lensing models. This dataset lacks the shear, counts and escape amplitudes needed for a joint fit.</p>
        <details>
          <summary>About the comparison</summary>
          <p>We project a spherical Navarro, Frenk and White (NFW) halo using the central values in <a href="https://arxiv.org/html/2505.04694v2#S6.SS2">Umetsu et al. (2025), Section VI.2</a>. M200c is 17.1 × 10^14 solar masses/h and c200c is 3.43.</p>
          <p>The 2016 table lists z = 0.224. We use z = 0.225 and the 2025 cosmology for physical radii. Masses and errors are multiplied by 0.07 to convert from 10^13 solar masses/h70 to 10^14 solar masses/h.</p>
          <a href="./data/a2261.json" download>Download measurements</a>
        </details>
      </div>
      <details id="lab-format">
        <summary>Input format and units</summary>
        <p>Supply [value, final standard error] pairs. This implementation assumes independent Gaussian errors. Include projection scatter once in velocity errors, following <a href="https://arxiv.org/html/2505.04694v2#S4.SS4">Section IV.4</a>. The solver uses the errors you supply.</p>
        <p>Use physical radii in Mpc/h, dimensionless shear, counts per arcmin², amplitudes in km/s and aperture masses in 10^14 solar masses/h. Here h is H₀ divided by 100 km/s/Mpc.</p>
        <p>Give calibration bounds for both source efficiencies, unlensed counts and count slope. Set fixed to true to use interval midpoints.</p>
        <a href="./data/weak.json" download>Weak JSON</a> · <a href="./data/full.json" download>Full JSON</a>
      </details>
      <details id="lab-guide">
        <summary>How to read the fits</summary>
        <p>The solver runs four Markov chains for each fit and keeps 1,000 draws per chain. Each draw is one possible profile. Split R-hat compares the chains. Values near one are encouraging but cannot guarantee a good fit.</p>
        <p>Compare convergence first. Then check <a href="https://arxiv.org/html/2505.04694v2#S5.F8">precision gain</a> to see where the joint fit narrows the range. Only the weak example has a known input curve for testing accuracy.</p>
        <p>In the joint fit, enclosed mass and potential depth must be positive at the velocity sites. That condition still allows mass to decrease between sites. The spherical mass view checks more radii and retains every draw.</p>
      </details>
      <button id="lab-run" disabled>Run inversion</button>
      <progress hidden id="lab-progress" aria-label="Completed chains" max="8"></progress>
      <p id="lab-status" role="status"></p>
    </div>
    <div id="lab-view" hidden>
      <div class="plot-navigation">
        <div id="lab-modes" role="group" aria-label="Plot data">
          <button data-mode="inputs" aria-pressed="true">Inputs</button>
          <button data-mode="results" id="lab-output" disabled aria-pressed="false">Results</button>
        </div>
        <span id="lab-hint"></span>
      </div>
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
      <div class="sample">
        <figure id="lab-field" hidden>
          <svg viewBox="-66.56 -66.56 133.12 133.12" aria-hidden="true">
            <image href="./assets/abell-2261.webp" x="-66.56" y="-66.56" width="133.12" height="133.12"/>
            <circle id="lab-circle" fill="none" stroke="currentColor" stroke-width="1.5" vector-effect="non-scaling-stroke"/>
          </svg>
          <figcaption id="lab-scale"></figcaption>
        </figure>
        <div id="lab-readout"></div>
      </div>
      <p id="lab-note"></p>
      <a id="lab-reference" href="https://arxiv.org/html/2505.04694v2">Read the method</a>
      <details>
        <summary>View numerical table</summary>
        <div class="table-scroll" tabindex="0" role="region" aria-label="Profile values"><table id="lab-table"></table></div>
      </details>
    </div>
    <div class="controls" id="lab-results" hidden>
      <h3 id="lab-summary">Fit checks</h3>
      <p id="lab-score" hidden></p>
      <p id="lab-checks"></p>
      <p id="lab-physical"></p>
      <a id="lab-download" download="cluster-inversion.json">Download results ↓</a>
      <p><a href="#example">Get the code for this example ↑</a></p>
    </div>
  </div>
  <p class="footnote">Computed on this device · <a href="#library">Cluster Mass Inversion 0.1.0</a> · Imported files stay in your browser</p>`;

const selector = control('profile', HTMLSelectElement);
const file = control('file', HTMLInputElement);
const button = control('run', HTMLButtonElement);
const slider = control('radius', HTMLInputElement);
const svg = control('plot', SVGSVGElement);
const status = el('status');
let version = 0;
/** @type {Worker | null} */
let worker = null;
let running = false;
let profile;
let truth;
let result;
let model;
let view;
let positions;
let navigation;
let observed = false;
const guide = createGuide();
const resultsButton = control('output', HTMLButtonElement);

/** Set up stable plot controls only when the dataset changes. */
function prepareViews() {
  navigation = createNavigation(observed, !observed && profile.aperture.length > 0);
  const tabs = el('tabs');
  tabs.replaceChildren();
  for (const [mode, plots] of Object.entries(navigation.groups)) {
    for (const [key, title] of Object.entries(plots)) {
      const tab = document.createElement('button');
      tab.dataset.mode = mode;
      tab.dataset.view = key;
      tab.textContent = title;
      tabs.append(tab);
    }
  }
  show(navigation.selected.inputs);
}

/** Keep a successful worker available for reruns. Cancel and profile changes terminate it. */
function stop(message, reuse = false) {
  running = false;
  if (!reuse) {
    worker?.terminate();
    worker = null;
  }
  control('progress', HTMLProgressElement).hidden = true;
  button.textContent = observed ? 'Compare with NFW' : 'Run inversion';
  el('hint').textContent = observed ? 'Compare with NFW to see results' : 'Run inversion to see results';
  status.textContent = message;
}

/** Discard derived outputs whenever their input or sampling run changes. */
function clearResults() {
  result = null;
  guide.select(selector.value, observed ? null : profile);
  resultsButton.disabled = true;
  el('hint').hidden = false;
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
  observed = selector.value === 'a2261';
  el('format').hidden = observed;
  el('guide').hidden = observed;
  el('observations').hidden = !observed;
  el('field').hidden = !observed;
  stop('Reading profile…');
  model = profile = truth = null;
  clearResults();
  file.hidden = !custom;
  button.disabled = true;
  el('view').hidden = true;
  el('info').hidden = true;
  if (custom && !file.files.length) {
    status.textContent = 'Choose a calibrated profile from this device.';
    return;
  }
  try {
    const text = await (custom ? file.files[0].text() : load(selector.value));
    if (current !== version) return;
    if (observed) {
      const apertures = await prepareApertures(JSON.parse(text));
      if (current !== version) return;
      profile = apertures;
      el('source').textContent = 'Abell 2261 · CLASH / Hubble';
      el('dimensions').textContent = '4 projected masses · 10″ to 40″';
      el('info').hidden = false;
      prepareViews();
      button.disabled = false;
      status.textContent = 'Ready · Fixed halo comparison';
      return;
    }
    const reference = !custom && selector.value === 'weak' ? JSON.parse(await load('weak-truth')) : null;
    if (current !== version) return;
    profile = readProfile(text);
    guide.select(selector.value, profile);
    truth = reference?.kappa;
    const p = profile;
    el('source').textContent = `${custom ? 'Imported' : 'CMI'} · ${p.kind} · ${p.source}`;
    el('dimensions').textContent = `${p.edges.length} bins · ${p.amplitude.length} velocities · ${p.aperture.length} apertures
Σcrit,∞ = ${format(p.sigma)} × 10^14 h solar masses/Mpc²
fg = ${format(p.fg)} · ${p.fixed ? 'Fixed' : 'Sampled'} calibration`;
    el('info').hidden = false;
    prepareViews();
    button.disabled = false;
    status.textContent = 'Loading solver…';
    startWorker();
  } catch (error) {
    if (current === version) status.textContent = error.message;
  }
}

/** Display active parameter diagnostics and preserve the full fit for export. */
function complete(output) {
  stop('Complete · 4,000 draws per fit', true);
  result = output;
  const { lens, joint } = result;
  el('summary').textContent = 'Fit checks';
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
  offerResults(data, 'cluster-inversion.json');
}

/** Enable results only after computation succeeds for the current data. */
function offerResults(data, filename) {
  const download = control('download', HTMLAnchorElement);
  download.download = filename;
  download.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
  el('results').hidden = false;
  guide.showResult(result);
  resultsButton.disabled = false;
  el('hint').hidden = true;
  show(navigation.selected.results);
}

/** Compare the published parameters with the CLASH measurements, without refitting. */
async function runComparison() {
  const current = version;
  button.disabled = true;
  status.textContent = 'Projecting the NFW halo…';
  try {
    const comparison = await compareApertures(profile);
    if (current !== version) return;
    result = comparison;
    el('summary').textContent = 'Reading the comparison';
    el('score').hidden = true;
    const closest = comparison.residuals.reduce((best, value, index) =>
      Math.abs(value) < Math.abs(comparison.residuals[best]) ? index : best, 0);
    const angle = profile.data.apertures[closest].arcsec;
    el('checks').textContent = `The closest match is at ${angle}″. The model predicts ${format(comparison.projected[closest])} and CLASH gives ${format(profile.masses[closest])} ± ${format(profile.errors[closest])}, in units of 10^14 solar masses/h.`;
    el('physical').textContent = 'These apertures contributed to the published fit. This comparison cannot independently validate it.';
    el('physical').classList.remove('warning');
    status.textContent = 'Complete · Four apertures';
    offerResults({ solver: '@biglup/cluster-mass-inversion@0.1.0', profile, comparison }, 'abell-2261-comparison.json');
  } catch (error) {
    if (current === version) status.textContent = error.message;
  } finally {
    if (current === version) button.disabled = false;
  }
}

/** Load the module graph alongside the profile, before the user starts a fit. */
function startWorker() {
  if (typeof Worker === 'undefined') throw new Error('This browser does not provide Web Workers.');
  const active = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker = active;
  let ready = false;
  active.onmessage = ({ data }) => {
    if (worker !== active) return;
    if (data.ready) {
      ready = true;
      if (!running) status.textContent = 'Ready · 4 chains per fit';
      return;
    }
    if (!running) return;
    if (data.error) return stop(data.error);
    if (data.result) return complete(data.result);
    control('progress', HTMLProgressElement).value = data.done;
    const phase = data.done < 4 ? 'Lensing' : data.done < 8 ? 'Joint fit' : 'Computing mass bands';
    status.textContent = `${phase} · ${data.done} of 8 chains complete`;
  };
  active.onerror = event => {
    if (worker !== active) return;
    if (ready) return stop(event.message || 'Solver stopped unexpectedly. Retry the fit.');
    const detail = event.message || `Check that ${location.origin} is still serving the laboratory, then retry.`;
    stop('Could not load worker.js or its dependencies. ' + detail);
  };
  active.onmessageerror = () => {
    if (worker === active) stop('The browser could not read the solver response. Retry the fit.');
  };
  return active;
}

/** A message sent during module loading is queued until the worker is ready. */
function run() {
  if (running) return stop('Cancelled. Run again when ready.');
  clearResults();
  if (view !== navigation.selected.inputs) show(navigation.selected.inputs);
  if (observed) return runComparison();
  el('hint').textContent = 'Computing results…';
  button.textContent = 'Cancel';
  status.textContent = 'Starting lensing fit…';
  const progress = control('progress', HTMLProgressElement);
  progress.value = 0;
  progress.hidden = false;
  try {
    running = true;
    const active = worker ?? startWorker();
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
  navigation.remember(view, i);
  if (observed) {
    // The 1024 pixel crop spans 133.12 arcseconds. SVG units are arcseconds.
    const angle = profile.data.apertures[i].arcsec;
    el('circle').setAttribute('r', String(angle));
    el('scale').textContent = `Hubble · ${angle}″ radius`;
  }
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
  comparison: ['S6.SS2', 'Section VI.2'],
  residual: ['S6.SS2', 'Section VI.2'],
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
  const mode = next in navigation.groups.inputs ? 'inputs' : 'results';
  if (mode === 'results' && !result) return;
  navigation.selected[mode] = next;
  view = next;
  model = observed ? apertureFigure(profile, result, view) : figure(profile, result, truth, view);
  el('view').hidden = false;
  const moveFocus = el('tabs').contains(document.activeElement);
  for (const item of el('modes').querySelectorAll('button')) {
    item.setAttribute('aria-pressed', String(item.dataset.mode === mode));
  }
  for (const tab of el('tabs').querySelectorAll('button')) {
    tab.hidden = tab.dataset.mode !== mode;
    tab.setAttribute('aria-pressed', String(tab.dataset.view === view));
    if (moveFocus && tab.dataset.view === view) tab.focus({ preventScroll: true });
  }
  el('title').textContent = model.title;
  el('legend').dataset.view = view;
  el('legend').innerHTML = model.series.map(s => `<span style="color:${s.color}">${s.label}</span>`).join('');
  el('note').textContent = model.note;
  const reference = control('reference', HTMLAnchorElement);
  if (view === 'observed') {
    reference.href = profile.data.table;
    reference.textContent = 'Umetsu et al. (2016), Table 1';
  } else {
    const [anchor, citation] = references[view];
    reference.href = 'https://arxiv.org/html/2505.04694v2#' + anchor;
    reference.textContent = 'Umetsu et al. (2025), ' + citation;
  }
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
  slider.valueAsNumber = navigation.indexAt(view, model.radii.length);
  draw();
}

selector.onchange = selectProfile;
file.onchange = selectProfile;
button.onclick = run;
slider.oninput = () => inspect(Number(slider.value));
el('observe').onclick = () => {
  if (!observed) {
    selector.value = 'a2261';
    selectProfile();
  }
  selector.focus({ preventScroll: true });
  selector.scrollIntoView({ block: 'center' });
};

for (const group of [el('modes'), el('tabs')]) {
  group.onclick = event => {
    if (!(event.target instanceof HTMLButtonElement)) return;
    const { mode, view: plotName } = event.target.dataset;
    const next = plotName ?? navigation.selected[mode];
    if (next && next !== view) show(next);
  };
  group.onkeydown = event => {
    const items = Array.from(group.querySelectorAll('button')).filter(item => !item.hidden && !item.disabled);
    const index = items.findIndex(item => item === event.target);
    if (index < 0) return;
    const keys = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: items.length - 1 };
    if (!(event.key in keys)) return;
    event.preventDefault();
    const next = items[(keys[event.key] + items.length) % items.length];
    next.focus({ preventScroll: true });
    next.click();
  };
}
svg.onpointermove = svg.onpointerdown = event => {
  const x = event.clientX - svg.getBoundingClientRect().left;
  inspect(positions.reduce((best, px, i) => Math.abs(x - px) < Math.abs(x - positions[best]) ? i : best, 0));
};
new ResizeObserver(draw).observe(svg);
if (new URLSearchParams(location.search).get('example') === 'a2261') selector.value = 'a2261';
selectProfile();
