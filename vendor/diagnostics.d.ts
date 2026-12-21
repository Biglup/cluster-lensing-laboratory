/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Biglup Labs
 * SPDX-License-Identifier: Apache-2.0
 */
import type { Estimate, MassBands } from './index.js';
export declare const SEEDS: number[];
export declare const DRAWS_PER_CHAIN = 1000;
export declare const TOTAL_DRAWS: number;
export declare const MASS_TOLERANCE = 1e-9;
/** Summarize a column while retaining chain order for the split calculation. */
export declare function summarize(draws: Float64Array, width: number, column: number): Estimate;
/** Pool the retained chains and center each convergence column on its arithmetic mean. */
export declare function sampleCovariance(draws: Float64Array, width: number, bins: number): number[][];
/** Count signs on each original row before sorting marginal mass samples. */
export declare function massBands(radii: number[], draws: Float64Array, width: number, start: number): MassBands;
