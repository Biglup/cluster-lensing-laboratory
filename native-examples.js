/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Angel Castillo
 * SPDX-License-Identifier: Apache-2.0
 */

/** Serialize only numeric fields, in cmi_prepare order. Preserve the calibration flag separately. */
export function compact(profile) {
  const channels = [profile.aperture, profile.shear, profile.counts, profile.amplitude].flat();
  const rows = [
    [profile.edges.length, profile.aperture.length, profile.velocity_radii.length, profile.sigma, profile.fg],
    profile.edges, profile.calibration.flat(), channels.map(pair => pair[0]),
    channels.map(pair => pair[1]), profile.velocity_radii,
  ];
  return rows.map(row => row.join(' ')).join('\n') + '\n';
}

const rustFit = `use cluster_mass_inversion::{FitOptions, prepare_compact};
use std::error::Error;

fn main() -> Result<(), Box<dyn Error>> {
    let text = std::fs::read_to_string("INPUT")?;
    let values = text.split_whitespace()
        .map(str::parse::<f64>)
        .collect::<Result<Vec<_>, _>>()?;
    let profile = prepare_compact(&values, FIXED)?;
    let lens = profile.fit(FitOptions::default())?;
    let joint = profile.fit(FitOptions {
        velocities: true,
        ..Default::default()
    })?;
    let gain = lens.density.last().unwrap().sd
        / joint.density.last().unwrap().sd;
    println!("{gain:.3}");
    Ok(())
}`;

const juliaFit = `using ClusterMassInversion

values = parse.(Float64, split(read("INPUT", String)))
profile = Profile("KIND", "Laboratory profile", FIXED, values)
lens = fit(profile; velocities=false)
joint = fit(profile; velocities=true)
gain = lens.density[end].sd / joint.density[end].sd
println(round(gain; digits=3))`;

const cFit = `#include <cmi/cmi.h>
#include <math.h>
#include <stdio.h>

static double input[CMI_MAX_INPUT];
static double rows[CMI_KEEP * CMI_MAX_ROW];

// Pool the last convergence column using Welford's algorithm.
static double spread(int length, int flags, int width, int column)
{
    const unsigned seeds[] = {19321, 53239, 81929, 114283};
    double mean = 0, ss = 0;
    int count = 0;
    for (int s = 0; s < 4; ++s) {
        if (cmi_sample(input, length, flags, seeds[s], s,
                       24, rows, CMI_KEEP * CMI_MAX_ROW) != CMI_OK)
            return NAN;
        for (int i = 0; i < CMI_KEEP; ++i) {
            double x = rows[i * width + column];
            double delta = x - mean;
            mean += delta / ++count;
            ss += delta * (x - mean);
        }
    }
    return sqrt(ss / (count - 1));
}

int main(void)
{
    FILE *file = fopen("INPUT", "r");
    if (!file) return 1;
    int count = 0, length = 0;
    while (count < CMI_MAX_INPUT &&
           fscanf(file, "%lf", &input[count]) == 1)
        ++count;
    int valid = feof(file) && !ferror(file);
    fclose(file);
    if (!valid || cmi_prepare(input, count, CMI_MAX_INPUT,
                              &length) != CMI_OK) return 2;
    int bins = (int)input[0], apertures = (int)input[1];
    int sites = (int)input[2];
    int channels = apertures + 2*(bins-apertures-1) + sites;
    int width = bins + 7 + bins + sites + channels;
    int flags = CALIBRATION;
    double lens = spread(length, flags, width, bins-1);
    double joint = spread(length, flags | CMI_VELOCITIES,
                          width, bins-1);
    if (!isfinite(lens / joint)) return 3;
    printf("%.3f\\n", lens / joint);
    return 0;
}`;

const rustHalo = `use cluster_mass_inversion::{distances, nfw_kappa, Geometry, Error};

fn main() -> Result<(), Error> {
    let g = distances(0.225, 0.3089)?;
    let radii = [10., 20., 30., 40.].map(|arcsec: f64|
        g.angular_diameter * (arcsec / 3600.).to_radians());
    let sigma = 34.2;
    let k = nfw_kappa(&radii, 17.1, 3.43, Geometry {
        rho_critical: g.rho_critical,
        sigma_critical: sigma,
    })?;
    let mut mass = 0.;
    let mut inner = 0.;
    for (r, mean) in radii.into_iter().zip(k) {
        let area = std::f64::consts::PI * (r*r - inner*inner);
        mass += area * mean * sigma;
        println!("{mass:.6}");
        inner = r;
    }
    Ok(())
}`;

const juliaHalo = `using ClusterMassInversion

g = distances(0.225, 0.3089)
r = g.angular_diameter .* deg2rad.([10,20,30,40] ./ 3600)
k = nfw_kappa(r, 17.1, 3.43;
              rho_critical=g.rho_critical, sigma_critical=34.2)
area = pi .* diff([0.0; r.^2])
mass = cumsum(area .* k .* 34.2)
println(round.(mass; digits=6))`;

const cHalo = `#include <cmi/cmi.h>
#include <math.h>
#include <stdio.h>

int main(void)
{
    cmi_distances_t g;
    if (cmi_distances(0.225, 0.3089, &g) != CMI_OK) return 1;
    double r[4], k[4], mass = 0, inner = 0;
    const double pi = acos(-1.0);
    for (int i = 0; i < 4; ++i)
        r[i] = (i+1)*10.0 * g.angular_diameter * pi / 648000;
    if (cmi_nfw_kappa(r, 4, 17.1, 3.43, g.rho_critical,
                      34.2, k, 4) != CMI_OK) return 2;
    for (int i = 0; i < 4; ++i) {
        mass += pi * (r[i]*r[i] - inner*inner) * k[i] * 34.2;
        printf("%.6f\\n", mass);
        inner = r[i];
    }
    return 0;
}`;

/** Use native release sources for C and the parity checkout for the two new APIs. */
export function nativeExample(dataset, lang, profile) {
  const observed = dataset === 'a2261';
  const stem = observed ? 'apertures' : 'compare';
  const filename = stem + '.' + lang;
  const input = (dataset === 'custom' ? 'profile' : dataset) + '.txt';
  const templates = observed ? { c: cHalo, rs: rustHalo, jl: juliaHalo } : { c: cFit, rs: rustFit, jl: juliaFit };
  const source = templates[lang].replace('"INPUT"', JSON.stringify(input)).replace('KIND', profile?.kind ?? 'synthetic')
    .replace('FIXED', String(Boolean(profile?.fixed))).replace('CALIBRATION', profile?.fixed ? '0' : 'CMI_FREE_CALIBRATION');
  const commands = {
    c: ['cc -std=c11 -O2 -ffp-contract=off -Ilib/include ' + filename + ' lib/src/*.c -lm -o ' + stem, './' + stem],
    rs: ['cp ' + filename + ' bindings/rust/examples/', 'cargo run --manifest-path bindings/rust/Cargo.toml --example ' + stem],
    jl: ['julia --project=bindings/julia bindings/julia/deps/build.jl', 'julia --project=bindings/julia ' + filename],
  };
  const [install, command] = commands[lang];
  const checkout = lang === 'c' ? 'Use the CMI source tree (v0.1.0).' : 'Use the unreleased feature/binding-parity branch of CMI.';
  const setup = checkout + ' Save the script' + (observed ? '' : ' and numeric input') + ' in the repository root.' +
    (dataset === 'custom' ? ' The text file includes your measurements. Keep it private.' : '');
  return { input, filename, install, source, command, observed, setup, native: true,
    numeric: !observed && profile ? compact(profile) : null };
}
