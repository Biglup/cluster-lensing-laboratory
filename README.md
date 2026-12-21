# Cluster Lensing Laboratory

[Open the laboratory](https://cluster-mass-inversion.biglup.io/#laboratory) · [Use the library](https://cluster-mass-inversion.biglup.io/#library)

This site introduces [Cluster Mass Inversion](https://github.com/Biglup/cluster-mass-inversion) (CMI), an open-source C11 library for inferring radial mass profiles from gravitational lensing and galaxy motions.

Explore Abell 2261 through a Hubble image and four published estimates of its projected mass. Compare those estimates with a spherical halo model. For synthetic profiles and complete imported profiles, compare a lensing fit with a joint fit that also uses projected escape amplitudes. CMI runs in the browser, with sampling in a Web Worker. No server processes measurements.

Keiichi Umetsu, Michele Pizzardo, Antonaldo Diaferio and Margaret J. Geller developed CLUMI+. Their [2025 paper in The Astrophysical Journal, 990, 70](https://doi.org/10.3847/1538-4357/aded91) describes the method. Biglup Labs built this independent software implementation and guide. The Hubble image serves as context for the published measurements. This project has no implied endorsement from the researchers or their institutions.

## Deployment

[GitHub Actions](.github/workflows/pages.yml) tests pull requests and pushes to `main`. A successful run on `main` deploys the static files to GitHub Pages. The custom domain `cluster-mass-inversion.biglup.io` is configured in the repository's Pages settings.

## Run locally

Serve the repository over HTTP and open [localhost:8000](http://localhost:8000/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Use a modern browser with ES modules, module workers and WebAssembly. For static hosting, copy the HTML, CSS and JavaScript files alongside `assets/`, `data/`, `vendor/`, `IMAGERY.md` and `LICENSE`. Relative links support deployment under a subdirectory. No package installation or compilation is needed.

Keep the HTTP server running while loading the page or changing profiles. The laboratory loads its module worker when a profile is selected. Once the status reads **Ready**, the loaded profile can run and rerun even if the server disconnects. Cancelling a fit terminates the worker, so another run needs access to the worker files again.

Run the numerical and interface logic tests with Node.js 18 or newer.

```sh
node --test tests/*.mjs
```

## Use the library

Open [Use the library](http://localhost:8000/#library). JavaScript is selected first. Select TypeScript, Python, C, Rust or Julia to switch languages. Changing the laboratory dataset updates the code. After a run, **Get the code for this example** takes you back to the matching comparison.

| Language | Run from | Input |
| --- | --- | --- |
| JavaScript, TypeScript | Node.js 18+ for JavaScript or 22.18+ for native TypeScript, npm package 0.1.0 | JSON |
| Python | Virtual environment with cluster-mass-inversion 0.1.0 | JSON |
| C | CMI repository root with a C11 compiler | Compact text for the fits |
| Rust | CMI development checkout with Cargo 1.85+ and a C11 compiler | Compact text for the fits |
| Julia | CMI development checkout with Julia 1.10+ and a C11 compiler | Compact text for the fits |

The Rust and Julia examples require [this development version of CMI](https://github.com/Biglup/cluster-mass-inversion/tree/71d014e39e2674c299209e914093b556f9e6b154). The v0.1.0 Rust and Julia packages lack these operations. Save the script and any input in the indicated working directory. Run the two displayed commands there.

Compare the last point on the precision plot with the script output. The weak example gives about 1.162, the full example about 1.138. The Abell 2261 scripts instead predict the four aperture masses under the fixed model. The native examples carry its published model parameters and angles directly in the code.

For local imports the JSON scripts use the placeholder `profile.json`. The other languages offer a separate `profile.txt` download containing the numeric measurements in [CMI compact order](https://github.com/Biglup/cluster-mass-inversion/blob/v0.1.0/docs/architecture.md#simple-c-interface). Treat this file as private. The browser generates it on-device. Keep the script and matching numeric file together because the calibration setting travels in the script. The browser also computes diagnostics and spherical mass bands for both synthetic examples.

## Explore observed data from Abell 2261

Open the [local Abell 2261 example](http://localhost:8000/?example=a2261#laboratory) or select **Observed · Abell 2261 (HST)**. Move the slider to mark each angular radius on the [Hubble crop](IMAGERY.md). Its 1,024 pixels span 133.12 arcseconds. The dots and error bars show CLASH strong-lensing estimates of the total projected mass inside circles of radius 10″, 20″, 30″ and 40″. The [measurement file](data/a2261.json) transcribes [Umetsu et al. (2016), Table 1, note d](https://arxiv.org/pdf/1507.04385#page=4). These are estimates from lens models. The browser does not infer mass from the photograph.

Choose **Compare with NFW** to project a spherical Navarro, Frenk and White halo at the central values of the [2025 joint fit, Section VI.2](https://arxiv.org/html/2505.04694v2#S6.SS2). The [calculation](a2261.js) uses M200c = 17.1 × 10¹⁴ solar masses/h and c200c = 3.43. It uses the 2025 geometry (z = 0.225, Ωm = 0.3089) for physical radii. The 2016 table reports z = 0.224. Because h70 = h/0.7, multiplying masses and errors by 0.07 converts 10¹³ solar masses/h70 to 10¹⁴ solar masses/h.

CMI computes mean convergence in the disk and successive rings. Multiply by critical surface density and area, then accumulate outwards. The [tests](tests/observations.mjs) compare all four predictions with [independent cylindrical integration](https://github.com/Biglup/cluster-mass-inversion/blob/main/docs/reference-data.md).

**Residuals** shows (prediction − CLASH estimate) / quoted error. The apertures overlap and contributed to the original fit. This descriptive comparison omits correlations and model uncertainty. It cannot independently validate the fit. The example lacks the shear, counts and escape amplitudes required to rerun the joint analysis.

## Try a fit

1. Pick a synthetic or imported profile and inspect the measured channels. Select a radius on a plot, move the slider with the arrow keys or expand the numerical table.
2. Choose **Run inversion**. Four chains finish for lensing, then four for the joint fit. Cancel stops the worker. Changing profiles discards the prior result.
3. Switch between **Inputs** and **Results** to revisit the last plot in each group. Plots with the same radial grid share the selected radius. Compare the disk and rings at their physical outer edges. A precision gain above one means the joint posterior has a smaller marginal standard deviation. The joint model changes both the dynamical support and the likelihood. The ratio cannot isolate the effect of the velocity residuals alone.
4. Check split R-hat and the frequency of unphysical draws before using the results. Download JSON for the calibrated input, solver version, known reference if available and both fit summaries, including convergence covariance.

### Synthetic example provenance

The [CMI v0.1.0 reference data](https://github.com/Biglup/cluster-mass-inversion/tree/v0.1.0/testdata) supply the three example files below unchanged. The seeds identify noise realizations. The original noise generator is unavailable.

| Profile | Radial measurements | Reference |
| --- | --- | --- |
| [Weak](data/weak.json) | 11 bins, 10 velocities, fixed calibration, seed 94001 | [Known convergence](data/weak-truth.json) for a smooth NFW halo at redshift 0.21 |
| [Full](data/full.json) | 15 bins, 4 apertures, 8 velocities, sampled calibration, seed 2261 | No supplied truth |

Imported profiles never inherit the example truth, even if their source names match.

The [separate validation archive](data/validation.json) records 72 synthetic trials across nine model clusters, each with eight noise realizations. The comparison after the laboratory summarizes those archived fits. It stays fixed when you change the interactive profile. Its aggregate results depend on the simulation design.

### Import calibrated JSON

Use the Weak or Full synthetic profile as a template. The four-aperture example has a separate format. Set `kind` to `synthetic` or `observed` and specify a nonempty `source`. Radii are physical, with h equal to the Hubble constant divided by 100 km/s/Mpc. Supply [value, final standard error] pairs with independent Gaussian errors for all four measurement arrays.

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

### How the interface follows the paper

The references below use [Umetsu et al. (2025), arXiv version 2](https://arxiv.org/html/2505.04694v2). The laboratory runs the radial model on calibrated inputs. It does not perform the authors' image reduction, galaxy selection, caustic extraction or reconstruction of Abell 2261.

| View | Research reference | What the interface represents |
| --- | --- | --- |
| Aperture and shear controls | [II.3](https://arxiv.org/html/2505.04694v2#S2.SS3), [VI](https://arxiv.org/html/2505.04694v2#S6) | The sky overlay converts an angle to a length. The fixed galaxy illustration varies tangential shear without tracing light rays. Neither control modifies the fitted profile. |
| Shear and counts | [Appendix A.1](https://arxiv.org/html/2505.04694v2#A1.SS1) | For edges a and b, plot the annular mean at the area-weighted radius 2(a² + ab + b²) / [3(a + b)]. The table reports both edges. |
| Apertures and velocities | [II.5](https://arxiv.org/html/2505.04694v2#S2.SS5), [III.1](https://arxiv.org/html/2505.04694v2#S3.SS1) | Cumulative projected masses use aperture boundaries. Projected escape amplitudes use the supplied velocity radii. |
| Convergence | [IV.2](https://arxiv.org/html/2505.04694v2#S4.SS2), [IV.6](https://arxiv.org/html/2505.04694v2#S4.SS6) | The first value represents the central disk and subsequent values represent rings. The laboratory labels each parameter by its outer boundary. |
| Precision gain | [Figure 8](https://arxiv.org/html/2505.04694v2#S5.F8) | Lensing posterior SD divided by joint posterior SD, per bin. The joint run also requires positive mass and potential depth at velocity sites. |
| Accuracy | [Equation 40](https://arxiv.org/html/2505.04694v2#S5.E40) | Divide the sum of absolute convergence errors by the sum of input convergences. Only the bundled weak profile has a matching truth vector. |
| Spherical mass | [Equation 25](https://arxiv.org/html/2505.04694v2#S4.E25) | Spherical interpretation of the projected profile. The browser plots pointwise medians and signed mass diagnostics on the combined grid described below. |

The 72-trial study on this site uses independent mock observations. The authors' [simulation study](https://arxiv.org/html/2505.04694v2#S5) uses three projections of a TNG300-1 cluster. The studies have different inputs and should not be interpreted as replications of each other.

### Interpreting the outputs

The discrete annular estimator uses 4,000 retained draws per fit. Convergence is projected mass density divided by the reference critical density. Convergence estimates use biweight centers with median fallback. Bands are pointwise 16th to 84th percentiles. The maximum basic split R-hat over active parameters compares eight half-chains. The 1.01 warning is a screening heuristic. Near-unity values cannot establish adequate mixing or physical validity.

Spherical masses use each joint draw's exterior slope. The independent grid combines velocity sites with edges above the quadrature floor of 1e-8 Mpc/h. The joint model requires positive mass and potential depth at the velocity sites. Negative enclosed masses and decreases between adjacent radii can still occur. The solver flags values below -1e-9 in mass units, preserving all draws and signed values. Grid checks can miss decreases between sites. The median curve alone cannot reveal the fraction of draws with negative shell mass. Connecting lines guide the eye between samples.

## Software and attribution

Original software © 2026 Angel Castillo <angel.castillob@protonmail.com>, [Apache License 2.0](LICENSE). See [imagery and font credits](IMAGERY.md) for third-party assets. The vendored [CMI npm package](https://www.npmjs.com/package/@biglup/cluster-mass-inversion/v/0.1.0) includes the embedded WebAssembly module, [license](vendor/LICENSE) and [notice](vendor/NOTICE). To reproduce the pinned distribution, run from the repository root.

```sh
npm pack @biglup/cluster-mass-inversion@0.1.0
echo "0349dab83558024fcd10abe7f2946877f5ba736f973b7af8940bce4d38bd2bff  biglup-cluster-mass-inversion-0.1.0.tgz" | sha256sum -c - &&
  tar -xzf biglup-cluster-mass-inversion-0.1.0.tgz -C vendor --strip-components=2 package/dist
```
