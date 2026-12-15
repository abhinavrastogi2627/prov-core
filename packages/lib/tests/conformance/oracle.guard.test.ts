import { describe, it, expect } from 'vitest'
import { findOracle, SETUP_HINT } from './oracle.js'

/**
 * The conformance tests may skip, but not unnoticed, and never in CI.
 *
 * This test cannot live beside them. `describe.skipIf` skips before any test
 * body runs, so a check inside the skipped block would be unreachable in the
 * one situation it exists for — the oracle being absent. Then a CI run with a
 * broken `pip install` would skip every conformance test and report success,
 * which is the failure the whole conformance suite was written to prevent.
 */
describe('conformance oracle', () => {
  it('is available when CI is gating the merge', () => {
    if (!process.env.CI) {
      // Contributors should not need Python to run the suite.
      return
    }
    expect(findOracle(), `CI requires the conformance oracle. ${SETUP_HINT}`).not.toBeNull()
  })

  it('reports its absence rather than pretending', () => {
    // findOracle returns null rather than throwing or guessing, so the skip is
    // a decision the suite makes visibly.
    const python = findOracle()
    expect(python === null || typeof python === 'string').toBe(true)
  })
})
