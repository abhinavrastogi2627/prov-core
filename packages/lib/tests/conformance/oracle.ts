/**
 * Access to the reference PROV implementation, used as an oracle.
 *
 * The point of these tests is that the verdict comes from code we did not
 * write. 167 tests once passed on output the reference implementation rejects
 * outright, because every one of them checked us against ourselves.
 *
 * The oracle needs Python with `prov` and `rdflib` installed. When it is
 * missing the tests skip — but loudly, and never in CI, because a conformance
 * check that quietly does nothing is the very failure it exists to prevent.
 */

import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(here, '../../../..')
const script = resolve(repoRoot, 'scripts/prov-conformance.py')

export interface ConformanceRequest {
  name: string
  /**
   * `json` parses PROV-JSON with the reference implementation, `rdf` parses
   * with rdflib, `prov-rdf` converts and then hands it to the reference
   * implementation, and `compare` reports what differs between two documents.
   */
  format: 'json' | 'rdf' | 'prov-rdf' | 'compare'
  content: string
  /** The document to compare against, for `compare` */
  against?: string
  rdfFormat?: 'json-ld' | 'turtle' | 'nt'
  /**
   * A SPARQL SELECT to run on the parsed graph, for `rdf`, without inference.
   * Its row count comes back as `query_rows`.
   */
  query?: string
}

export interface ConformanceVerdict {
  name: string
  ok: boolean
  error: string | null
  counts: Record<string, number | string[]> | null
}

/** Candidate interpreters, most specific first */
function candidates(): string[] {
  const configured = process.env.PROV_CONFORMANCE_PYTHON
  const venv = resolve(repoRoot, '.conformance-venv/bin/python')
  return [
    ...(configured ? [configured] : []),
    ...(existsSync(venv) ? [venv] : []),
    'python3',
  ]
}

function hasOracleModules(python: string): boolean {
  const probe = spawnSync(python, ['-c', 'import prov, rdflib'], { encoding: 'utf-8' })
  return probe.status === 0
}

let resolved: string | null | undefined

/** The interpreter to run the oracle with, or null if none has the modules */
export function findOracle(): string | null {
  if (resolved !== undefined) return resolved
  resolved = candidates().find(hasOracleModules) ?? null
  return resolved
}

export const SETUP_HINT =
  'The PROV reference implementation is not available, so conformance is unchecked. ' +
  'Install it with:  python3 -m venv .conformance-venv && ' +
  '.conformance-venv/bin/pip install prov==3.3.1 rdflib==7.6.0   ' +
  '(or point PROV_CONFORMANCE_PYTHON at an interpreter that has them). ' +
  'See docs/conformance.md.'

/**
 * Whether these tests may skip.
 *
 * Never in CI. A conformance suite that silently does nothing on the machine
 * that gates merges is worse than not having one, because it reports success.
 */
export function requireOracle(): string {
  const python = findOracle()
  if (python) return python
  if (process.env.CI) {
    throw new Error(`CI requires the conformance oracle. ${SETUP_HINT}`)
  }
  throw new Error(SETUP_HINT)
}

export function askOracle(requests: ConformanceRequest[]): ConformanceVerdict[] {
  const python = requireOracle()
  const result = spawnSync(python, [script], {
    input: JSON.stringify(requests),
    encoding: 'utf-8',
    maxBuffer: 32 * 1024 * 1024,
  })
  if (result.status !== 0) {
    throw new Error(`Conformance script failed:\n${result.stderr || result.stdout}`)
  }
  return JSON.parse(result.stdout) as ConformanceVerdict[]
}

/** Ask the oracle about a single document */
export function askOracleOne(request: ConformanceRequest): ConformanceVerdict {
  return askOracle([request])[0]
}

/** One numeric count from a verdict, failing loudly if it is not there */
export function count(verdict: ConformanceVerdict, key: string): number {
  const value = verdict.counts?.[key]
  if (typeof value !== 'number') {
    throw new Error(
      `verdict "${verdict.name}" has no numeric count "${key}"` +
      (verdict.error ? ` (it errored: ${verdict.error})` : ''),
    )
  }
  return value
}

/** Example statements a comparison reports, for a readable failure */
export function examples(verdict: ConformanceVerdict, key: string): string[] {
  const value = verdict.counts?.[key]
  return Array.isArray(value) ? value : []
}
