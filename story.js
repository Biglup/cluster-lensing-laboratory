/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Angel Castillo
 * SPDX-License-Identifier: Apache-2.0
 */

const ARCSEC_PER_PIXEL = 0.13;
const KPC_PER_ARCSEC = 3.7287280220240797;

/** Convert an angular radius to image coordinates and physical kpc at z = 0.225. */
export function aperture(arcsec) {
  return { pixels: arcsec / ARCSEC_PER_PIXEL, kpc: arcsec * KPC_PER_ARCSEC };
}

/** Radial and tangential stretches from the inverse local lens Jacobian, omitting isotropic magnification. */
export function stretch(shear) {
  return [1 / (1 + shear), 1 / (1 - shear)];
}

/** Sweep smoothly through a complete range and back every 24 seconds. */
export function radiusAt(seconds) {
  return 18 - 12 * Math.cos(seconds * Math.PI / 12);
}

/** Link the sky overlay, angular control and projected physical scale. */
function sky() {
  const radius = document.querySelector('#radius');
  const motion = document.querySelector('#motion');
  const marker = document.querySelector('#aperture');
  const angle = document.querySelector('#angle');
  const physical = document.querySelector('#physical');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let playing = !reduced.matches;
  let visible = false;
  let frame;
  let previous;
  let seconds = Math.acos((18 - radius.valueAsNumber) / 12) * 12 / Math.PI;

  /** Synchronize the overlay with the slider, which rounds to tenths of an arcsecond. */
  function draw() {
    const value = radius.valueAsNumber;
    const { pixels, kpc } = aperture(value);
    marker.setAttribute('transform', 'scale(' + pixels / 153.846 + ')');
    angle.textContent = value.toFixed(1) + '″';
    physical.textContent = kpc.toFixed(1) + ' kpc';
    radius.setAttribute('aria-valuetext', value.toFixed(1) + ' arcseconds, ' + kpc.toFixed(1) + ' kiloparsecs');
  }

  /** Integrate only visible frame time to avoid jumps when switching tabs. */
  function animate(time) {
    seconds += (time - (previous ?? time)) / 1000;
    previous = time;
    radius.valueAsNumber = radiusAt(seconds);
    draw();
    frame = requestAnimationFrame(animate);
  }

  /** Suspend updates whenever the user pauses or the aperture leaves the viewport. */
  function update() {
    cancelAnimationFrame(frame);
    previous = undefined;
    motion.classList.toggle('running', playing);
    motion.setAttribute('aria-label', (playing ? 'Pause' : 'Play') + ' aperture sweep');
    if (visible && playing && !document.hidden) frame = requestAnimationFrame(animate);
  }

  /** Yield to manual keyboard, touch and pointer control. */
  function pause() {
    playing = false;
    update();
  }

  radius.addEventListener('input', () => {
    pause();
    seconds = Math.acos((18 - radius.valueAsNumber) / 12) * 12 / Math.PI;
    draw();
  });
  radius.addEventListener('pointerdown', pause);
  radius.addEventListener('focus', pause);
  motion.addEventListener('click', () => {
    playing = !playing;
    update();
  });
  reduced.addEventListener('change', pause);
  document.addEventListener('visibilitychange', update);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(document.querySelector('#sky'));
  draw();
  update();
}

/** Distort a fixed population with varied intrinsic ellipticities in local radial coordinates. */
function illustration() {
  const ensemble = document.querySelector('#ensemble');
  const slider = document.querySelector('#shear');
  const strength = document.querySelector('#strength');
  const galaxies = [];
  for (const [ring, count] of [14, 22, 32].entries()) {
    for (let i = 0; i < count; i++) {
      const galaxy = document.createElementNS(ensemble.namespaceURI, 'ellipse');
      galaxy.setAttribute('rx', String(6 + 2 * Math.sin(i * 11)));
      galaxy.setAttribute('ry', String(4 + Math.cos(i * 3)));
      galaxy.setAttribute('opacity', String(0.78 + 0.22 * Math.cos(i * 7)));
      const position = 'rotate(' + (i * 360 / count + 17 * ring) + ') translate(' + (70 + 47 * ring) + ' 0)';
      galaxies.push({ galaxy, position, orientation: i * 137.5 });
      ensemble.append(galaxy);
    }
  }

  /** Apply shear in the tangential frame after each source's intrinsic rotation. */
  function draw() {
    const [radial, tangent] = stretch(slider.valueAsNumber);
    strength.value = slider.valueAsNumber.toFixed(2);
    for (const { galaxy, position, orientation } of galaxies) {
      galaxy.setAttribute('transform', position + ' scale(' + radial + ' ' + tangent + ') rotate(' + orientation + ')');
    }
  }

  slider.addEventListener('input', draw);
  draw();
}

if (typeof document !== 'undefined') {
  sky();
  illustration();
}
