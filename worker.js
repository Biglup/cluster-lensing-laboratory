/**
 * @author Angel Castillo <angel.castillob@protonmail.com>
 * Copyright 2026 Angel Castillo
 * SPDX-License-Identifier: Apache-2.0
 */

import { fit } from './vendor/index.js';
import { massGrid } from './profile.js';

/** Report completed chains and preserve the signed deprojection at each resolved site. */
self.onmessage = async ({ data }) => {
  try {
    const report = done => self.postMessage({ done });
    const result = await fit(data, report, { massRadii: massGrid(data) });
    self.postMessage({ result });
  } catch (error) {
    self.postMessage({ error: `Fit failed. ${error.message}. Check the measurement errors and calibration limits.` });
  }
};
