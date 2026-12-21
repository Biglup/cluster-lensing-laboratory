/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Angel Castillo
 * SPDX-License-Identifier: Apache-2.0
 */

import { example } from './examples.js';

const element = id => document.getElementById(id);

/** Highlight fixed example text without interpreting it as markup. */
function display(source) {
  const code = element('script-code');
  code.replaceChildren();
  for (const token of source.split(/("[^"]*"|\b(?:from|import|const|await|let|for|in|as)\b)/g)) {
    if (!token) continue;
    if (token.startsWith('"') || /^[a-z]+$/.test(token)) {
      const span = document.createElement('span');
      span.className = token.startsWith('"') ? 'string' : 'keyword';
      span.textContent = token;
      code.append(span);
    } else {
      code.append(token);
    }
  }
}

/** Keep the guide tied to the current profile without exposing local file metadata. */
export function createGuide() {
  const languages = document.querySelectorAll('#library button[data-lang]');
  const copy = element('copy-code');
  const link = element('script-file');
  const data = element('example-data');
  const output = element('example-output');
  let python = true;
  let dataset;
  let reset;
  let url;

  function render() {
    for (const button of Array.from(languages)) {
      button.setAttribute('aria-pressed', String((button.getAttribute('data-lang') === 'py') === python));
    }
    const { source, install, filename, input, custom, observed } = example(dataset, python);
    const action = python ? 'Use a Python virtual environment.' : 'Use Node.js 18 or newer.';
    const setup = custom ? 'Save your calibrated JSON as profile.json.' : 'Download the data and script to the same folder.';
    element('setup').textContent = action + ' ' + setup;
    element('install').textContent = install;
    element('command').textContent = (python ? 'python3 ' : 'node ') + filename;
    element('recipe-title').textContent = observed ? 'Project the Abell 2261 halo' : 'Compare the two fits';
    element('interpretation').textContent = observed
      ? 'The script prints four projected masses in units of 10^14 solar masses/h. Compare them with the CLASH estimates in the mass comparison plot.'
      : 'The script prints the last point on the precision gain plot. A value above 1 means the joint fit has a smaller standard deviation in the outermost ring.';
    element('halo-intro').hidden = !observed;
    element('fit-intro').hidden = observed;
    data.hidden = custom;
    if (custom) data.removeAttribute('href');
    else data.setAttribute('href', './data/' + input);
    data.textContent = input + ' ↓';
    display(source);
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(new Blob([source + '\n'], { type: 'text/plain' }));
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.textContent = filename + ' ↓';
    copy.textContent = 'Copy code';
  }

  for (const button of Array.from(languages)) {
    button.addEventListener('click', () => {
      python = button.getAttribute('data-lang') === 'py';
      render();
    });
  }
  copy.onclick = async () => {
    const code = element('script-code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      copy.textContent = 'Copied';
    } catch {
      window.getSelection()?.selectAllChildren(code);
      copy.textContent = 'Selected';
    }
    clearTimeout(reset);
    reset = setTimeout(() => { copy.textContent = 'Copy code'; }, 2000);
  };

  return {
    select(name) {
      dataset = name;
      render();
      output.textContent = { weak: 'Expected ratio · 1.162', full: 'Expected ratio · 1.138' }[name] ?? '';
    },
    showResult(result) {
      output.textContent = dataset === 'a2261'
        ? 'Browser masses · ' + result.projected.map(value => value.toFixed(6)).join(', ')
        : 'Browser ratio · ' + (result.lens.density.at(-1).sd / result.joint.density.at(-1).sd).toFixed(3);
    },
  };
}
