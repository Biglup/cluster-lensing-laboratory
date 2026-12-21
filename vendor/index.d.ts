/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Biglup Labs
 * SPDX-License-Identifier: Apache-2.0
 */
/** A measurement and its standard error, or a calibration interval. */
export declare type Pair = [number, number];
/** Calibrated radial data in physical profile units with final measurement errors. */
export interface Profile {
    kind: 'synthetic' | 'observed';
    source: string;
    edges: number[];
    velocity_radii: number[];
    sigma: number;
    fg: number;
    fixed?: boolean;
    calibration: Pair[];
    aperture: Pair[];
    shear: Pair[];
    counts: Pair[];
    amplitude: Pair[];
}
/** Select exact lensing areas in place of the default discrete estimator. */
export interface AnnularOptions {
    exactAnnuli?: boolean;
}
/** Optional restrictions on the dynamical fit. The lensing branch is unchanged. */
export interface FitOptions extends AnnularOptions {
    /** Keep dynamical positivity checks while omitting velocity residuals. */
    physicalOnly?: boolean;
    /** Hold the depletion factor at seven. */
    fixedDepletion?: boolean;
    /** Request signed mass bands on an independent grid in Mpc/h. */
    massRadii?: number[] | Float64Array;
}
/** Marginal location, standard deviation, central interval and unranked split statistic. */
export interface Estimate {
    center: number;
    sd: number;
    lo: number;
    hi: number;
    split: number | null;
}
/** Signed enclosed and adjacent shell masses in 10^14 solar masses/h. */
export interface SphericalMass {
    radii: number[];
    mass: number[];
    shell_mass: number[];
    negative_mass: boolean[];
    drop: boolean[];
}
/** Marginal 16th, 50th and 84th percentiles and fractions of affected joint draws. */
export interface MassBands {
    radii: number[];
    quantiles: [number, number, number][];
    negative_fraction: number[];
    drop_fraction: number[];
    any_negative_fraction: number;
    any_drop_fraction: number;
}
/** Posterior summaries for one choice of likelihood channels. */
export interface Fit {
    density: Estimate[];
    /** Sample covariance of the convergence draws in disk and annulus order. */
    covariance?: number[][];
    mass: Estimate[];
    sphere: Estimate[] | null;
    velocity_diagnostics?: MassBands | null;
    mass_bands?: MassBands | null;
    parameters: number;
    maxSplit: number;
    F: Estimate | null;
    predicted: Estimate[];
}
/** Physical density, enclosed mass and both characteristic radii of a spherical halo. */
export interface NfwProfile {
    density: number;
    enclosed_mass: number;
    radius_200c: number;
    scale_radius: number;
}
/** Critical densities in 1e14 h^2 solar masses per cubic Mpc and 1e14 h solar masses per square Mpc. */
export interface NfwGeometry {
    rhoCritical: number;
    sigmaCritical: number;
}
/** Reconstructed convergence and statistical covariance, with labels for wider parameter matrices. */
export interface Convergence {
    kappa: number[] | Float64Array;
    covariance: number[][];
    names?: string[];
}
/** Independent large-scale structure and intrinsic covariances in convergence squared. */
export interface CovarianceOptions {
    lss: number[][];
    intrinsic: number[][];
}
/** Conditional spherical fit, total covariance and diagnostics in radial order. */
export interface NfwFit {
    mass_200c: number;
    concentration_200c: number;
    radius_200c: number;
    kappa: Float64Array;
    covariance: number[][];
    whitened_residuals: Float64Array;
    chi2: number;
    dof: number;
    active_bounds: Pair;
    evaluations: number;
}
/** Weighted 16th, 50th and 84th percentiles of one halo quantity. */
export declare type NfwInterval = [number, number, number];
/** Marginal intervals, pointwise mass bands and joint probabilities on a log-uniform grid. */
export interface NfwPosterior {
    mass_200c: NfwInterval;
    concentration_200c: NfwInterval;
    radius_200c: NfwInterval;
    mass_500c: NfwInterval;
    radius_500c: NfwInterval;
    enclosed_mass: NfwInterval[];
    projected_mass: NfwInterval[];
    covariance: number[][];
    /** Flattened mass by concentration matrix in row-major order. */
    weights: Float64Array;
    grid_size: number;
    log_normalization: number;
    effective_cells: number;
    peak_fraction: number;
    edge_probability: number[];
}
/** Both distances are in Mpc/h. Critical density is in 1e14 h^2 solar masses per cubic Mpc. */
export interface Distances {
    comoving: number;
    angular_diameter: number;
    rho_critical: number;
}
/** Source moments and critical surface density in 1e14 h solar masses per square Mpc. */
export interface Calibration {
    sigma_critical: number;
    beta_reference: number;
    beta: number;
    beta2: number;
    w: number;
    w2: number;
    fg: number;
}
/** Evaluate flat matter and Lambda geometry at a redshift between 0 and 20000. */
export declare function distances(z: number, omegaM?: number): Promise<Distances>;
/** Average up to 4096 weighted bins including foregrounds. The reference is a finite source plane. */
export declare function calibrate(lens: number, redshifts: number[], weights: number[], omegaM?: number, reference?: number): Promise<Calibration>;
/** Return the final velocity error in km/s, adding 20% of the amplitude if absent. */
export declare function velocityError(amplitude: number, error: number, includesProjection: boolean): number;
/** Return a copy of one forward row, with discrete annular lensing by default. */
export declare function predict(profile: Profile, parameters: number[], velocities?: boolean, options?: AnnularOptions): Promise<Float64Array>;
/** Evaluate signed masses for a full prediction vector, flagging values below -1e-9. */
export declare function sphericalMass(profile: Profile, parameters: number[] | Float64Array, radii: number[] | Float64Array): Promise<SphericalMass>;
/** Fit both likelihoods with the same annular convention. Report each completed chain. */
export declare function fit(profile: Profile, tick?: (done: number) => void, options?: FitOptions): Promise<{
    lens: Fit;
    joint: Fit;
}>;
/** Return relative absolute profile error and fractional uncertainty against independent truth (Eq. 40). */
export declare function score(result: Fit, truth: number[] | Float64Array): Pair;
/** Auto and signed cross spectra for a second population in the leading bins. */
export interface InnerSpectrum {
    innerBins: number;
    innerPower: number[];
    crossPower: number[];
}
/** Integrate far-background convergence spectra for outer angular edges in radians. */
export declare function lssCovariance(theta: number[], ell: number[], power: number[], inner?: InnerSpectrum): Promise<number[][]>;
/** Compute diagonal intrinsic covariance from representative convergence and fractional scatter. */
export declare function intrinsicCovariance(kappa: number[] | Float64Array, fraction: number): Promise<number[][]>;
/** Evaluate a spherical halo at a physical radius in Mpc/h with mass in 1e14 solar masses/h. */
export declare function nfwProfile(radius: number, mass: number, concentration: number, { rhoCritical }: Pick<NfwGeometry, 'rhoCritical'>): Promise<NfwProfile>;
/** Return disk and annular mean convergence for increasing physical outer radii in Mpc/h. */
export declare function nfwKappa(edges: number[], mass: number, concentration: number, { rhoCritical, sigmaCritical }: NfwGeometry): Promise<Float64Array>;
/** Add both supplied scatter terms to the statistical convergence covariance. */
export declare function composeCovariance(result: Fit | Convergence, options: CovarianceOptions): Promise<number[][]>;
/** Fit a bounded spherical halo to at least three bins with fixed positive definite covariance. */
export declare function fitNfw(result: Fit | Convergence, edges: number[], options: NfwGeometry & CovarianceOptions): Promise<NfwFit>;
/** Integrate the fixed-covariance likelihood over log mass and log concentration in fitNfw units. */
export declare function nfwPosterior(result: Fit | Convergence, edges: number[], options: NfwGeometry & CovarianceOptions & {
    gridSize?: number;
}): Promise<NfwPosterior>;
