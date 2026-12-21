# Cluster Lensing Laboratory

Explore a Hubble view of Abell 2261, then fit synthetic radial measurements in a browser. The laboratory compares a lensing fit with a joint fit that also uses projected escape amplitudes. It runs [Cluster Mass Inversion](https://github.com/Biglup/cluster-mass-inversion) (CMI) in a local Web Worker. No server processes measurements.

This independent exploration draws on [Umetsu, Pizzardo, Diaferio and Geller (2025)](https://doi.org/10.3847/1538-4357/aded91). The examples are simulations. The sky image serves as context. Neither the photograph nor an inferred map of Abell 2261 enters the fit. The examples make no claim to reproduce the published results or to carry an institutional endorsement.

## Run locally

Serve the repository over HTTP and open [localhost:8000](http://localhost:8000/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Use a modern browser with ES modules, module workers and WebAssembly. For static hosting, copy the HTML, CSS and JavaScript files alongside `assets/`, `data/`, `vendor/`, `IMAGERY.md` and `LICENSE`. Relative links support deployment under a subdirectory. No package installation or compilation is needed.

Run the numerical and interface logic tests with Node.js 18 or newer.

```sh
node --test tests/*.mjs
```

## Try a fit

1. Pick a profile and inspect the measured channels. Select a radius on a plot, move the slider with the arrow keys or expand the numerical table.
2. Choose **Run inversion**. Four chains finish for lensing, then four for the joint fit. Cancel stops the worker. Changing profiles discards the prior result.
3. Compare the disk and rings at their physical outer edges. A precision gain above one means the joint posterior has a smaller marginal standard deviation. The joint model changes both the dynamical support and the likelihood. The ratio cannot isolate the effect of the velocity residuals alone.
4. Check split R-hat and the frequency of unphysical draws before using the results. Download JSON for the calibrated input, solver version, known reference if available and both fit summaries, including convergence covariance.

### Example provenance

The [CMI v0.1.0 reference data](https://github.com/Biglup/cluster-mass-inversion/tree/v0.1.0/testdata) supply the three example files below unchanged. The seeds identify noise realizations. The original noise generator is unavailable.

| Profile | Radial measurements | Reference |
| --- | --- | --- |
| [Weak](data/weak.json) | 11 bins, 10 velocities, fixed calibration, seed 94001 | [Known convergence](data/weak-truth.json) for a smooth NFW halo at redshift 0.21 |
| [Full](data/full.json) | 15 bins, 4 apertures, 8 velocities, sampled calibration, seed 2261 | No supplied truth |

Imported profiles never inherit the example truth, even if their source names match.

The [separate validation archive](data/validation.json) records 72 synthetic trials across nine model clusters, each with eight noise realizations. The comparison after the laboratory summarizes those archived fits. It stays fixed when you change the interactive profile. Its aggregate results depend on the simulation design.

### Import calibrated JSON

Use either example as a template. Set `kind` to `synthetic` or `observed` and specify a nonempty `source`. Radii are physical, with h equal to the Hubble constant divided by 100 km/s/Mpc. Supply [value, final standard error] pairs with independent Gaussian errors for all four measurement arrays.

| Field | Meaning |
| --- | --- |
| `edges` | 2 to 64 strictly increasing outer edges between 0 and 20 Mpc/h, endpoints excluded |
| `aperture` | Cumulative cylindrical masses at the first S edges, in 10^14 solar masses/h. Use an empty array for no apertures. |
| `shear`, `counts` | Reduced tangential shear and galaxy counts per square arcminute in the remaining weak annuli. Each has K minus S minus one pairs for K edges. |
| `velocity_radii`, `amplitude` | 1 to 32 increasing radii strictly between 2 and 20 Mpc/h and matching velocity pairs in km/s. Include projection scatter once. |
| `sigma`, `fg` | Positive reference critical surface density in 10^14 h solar masses/Mpc² and shear efficiency ratio of at least one |
| `calibration` | Four [low, high] intervals for shear efficiency, magnification efficiency, unlensed count density and count slope |
| `fixed` | Optional boolean. True fixes calibration at interval midpoints. Otherwise calibration is sampled. |

The [CMI input and storage limits](https://github.com/Biglup/cluster-mass-inversion/blob/v0.1.0/docs/architecture.md) also constrain the combined number of bins and velocities. Source calibration and measurement extraction happen upstream.

### Interpreting the outputs

The discrete annular estimator uses 4,000 retained draws per fit. Convergence is projected mass density divided by the reference critical density. The plotted locations are biweight centers with median fallback. Bands are pointwise 16th to 84th percentiles. The maximum basic split R-hat over active parameters compares eight half-chains. The 1.01 warning is a screening heuristic. Near-unity values cannot establish adequate mixing or physical validity.

Spherical masses use each joint draw's exterior slope. The independent grid combines velocity sites with edges above the quadrature floor of 1e-8 Mpc/h. The joint model requires positive mass and potential depth at the velocity sites. Negative enclosed masses and decreases between adjacent radii can still occur. The solver flags values below -1e-9 in mass units, preserving all draws and signed values. Grid checks can miss decreases between sites. The median curve alone cannot reveal the fraction of draws with negative shell mass. Connecting lines guide the eye between samples.

## Software and attribution

Original software © 2026 Angel Castillo <angel.castillob@protonmail.com>, [Apache License 2.0](LICENSE). See [imagery and font credits](IMAGERY.md) for third-party assets. The vendored [CMI npm package](https://www.npmjs.com/package/@biglup/cluster-mass-inversion/v/0.1.0) includes the embedded WebAssembly module, [license](vendor/LICENSE) and [notice](vendor/NOTICE). To reproduce the pinned distribution, run from the repository root.

```sh
npm pack @biglup/cluster-mass-inversion@0.1.0
echo "0349dab83558024fcd10abe7f2946877f5ba736f973b7af8940bce4d38bd2bff  biglup-cluster-mass-inversion-0.1.0.tgz" | sha256sum -c - &&
  tar -xzf biglup-cluster-mass-inversion-0.1.0.tgz -C vendor --strip-components=2 package/dist
```
