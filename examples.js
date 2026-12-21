/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Angel Castillo
 * SPDX-License-Identifier: Apache-2.0
 */

/** Use fixed local names. Never embed a visitor's file name or measurements in code. */
export function example(dataset, lang) {
  const python = lang === 'py';
  const ts = lang === 'ts';
  const observed = dataset === 'a2261';
  const custom = dataset === 'custom';
  const input = ({ weak: 'weak.json', full: 'full.json', a2261: 'a2261.json', custom: 'profile.json' })[dataset];
  const filename = (observed ? 'apertures' : 'compare') + (python ? '.py' : ts ? '.mts' : '.mjs');
  const install = python ? 'python3 -m pip install cluster-mass-inversion==0.1.0'
    : 'npm install @biglup/cluster-mass-inversion@0.1.0';
  let source = observed ? projection(python) : precision(input, python);
  if (ts) {
    source = observed ? source.replace('const { apertures, comparison: p } = JSON.parse(text);',
      'type Halo = { redshift: number; omegaM: number;\n  mass200c: number; concentration200c: number;\n  sigmaCritical: number };\nconst { apertures, comparison: p }: {\n  apertures: { arcsec: number }[]; comparison: Halo;\n} = JSON.parse(text);')
      : source.replace('import { fit }', 'import { fit, type Profile }')
        .replace('const { lens, joint } = await fit(JSON.parse(text));',
          'const profile: Profile = JSON.parse(text);\nconst { lens, joint } = await fit(profile);')
        .replaceAll('.at(-1).sd', '.at(-1)!.sd');
  }
  const runtime = python ? 'Use a Python virtual environment.' : ts ? 'Use Node.js 22.18+ with native TypeScript support.' : 'Use Node.js 18 or newer.';
  const setup = runtime + (custom ? ' Save your calibrated JSON as profile.json.' : ' Download the data and script to the same folder.');
  const command = (python ? 'python3 ' : 'node ') + filename;
  return { input, filename, install, source, custom, observed, setup, command };
}

/** Report the same outermost ratio shown by the precision gain plot. */
function precision(input, python) {
  if (python) return `from cmi import fit, load

profile = load("${input}")
lens = fit(profile, velocities=False)
joint = fit(profile)

gain = lens["sigma"][-1] / joint["sigma"][-1]
print(f"{gain:.3f}")`;

  return `import { readFile } from "node:fs/promises";
import { fit } from "@biglup/cluster-mass-inversion";

const text = await readFile("${input}", "utf8");
const { lens, joint } = await fit(JSON.parse(text));

const gain = lens.density.at(-1).sd /
             joint.density.at(-1).sd;
console.log(gain.toFixed(3));`;
}

/** Project the fixed halo and sum the mass inside each successive aperture. */
function projection(python) {
  if (python) return `import numpy as np
from cmi import load
from cmi.cosmology import distances
from cmi.halo import nfw_kappa

data = load("a2261.json")
p = data["comparison"]
g = distances(p["redshift"], p["omegaM"])
sky = [a["arcsec"] for a in data["apertures"]]
r = g["angular_diameter"] * np.deg2rad(sky) / 3600
k = nfw_kappa(
    r, p["mass200c"], p["concentration200c"],
    rho_critical=g["rho_critical"],
    sigma_critical=p["sigmaCritical"],
)
area = np.pi * np.diff(r**2, prepend=0)
mass = np.cumsum(area * k * p["sigmaCritical"])
print(mass.round(6))`;

  return `import { readFile } from "node:fs/promises";
import { distances, nfwKappa }
  from "@biglup/cluster-mass-inversion";

const text = await readFile("a2261.json", "utf8");
const { apertures, comparison: p } = JSON.parse(text);
const g = await distances(p.redshift, p.omegaM);
const scale = g.angular_diameter * Math.PI / 648000;
const r = apertures.map(a => a.arcsec * scale);
const k = await nfwKappa(
  r, p.mass200c, p.concentration200c, {
    rhoCritical: g.rho_critical,
    sigmaCritical: p.sigmaCritical
  }
);
let mass = 0;
r.forEach((radius, i) => {
  const inner = r[i - 1] ?? 0;
  const area = Math.PI * (radius**2 - inner**2);
  mass += area * k[i] * p.sigmaCritical;
  console.log(mass.toFixed(6));
});`;
}
