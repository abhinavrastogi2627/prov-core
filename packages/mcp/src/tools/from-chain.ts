/**
 * prov_from_chain — Turn the Provenance Toolkit's chain JSON into a PROV document.
 *
 * Takes the output of `swarm-prov-upload chain get <hash> --follow --json`
 * unchanged, the text of the swarm-provenance MCP tool get_provenance_chain
 * when it is complete, or that server's record model as JSON, and
 * returns the lineage as a validated PROV document in any format
 * prov_serialize writes.
 */

import { chainToProvDocument, fromToolkitChain } from '@dataprovenance/prov-core'
import type { ProvFormat } from '@dataprovenance/prov-core'

export interface FromChainInput {
  /** The chain JSON, as text exactly as printed or already parsed, or get_provenance_chain text */
  chain: string | Record<string, unknown> | unknown[]
  /** Format to write (default: prov-json) */
  format?: ProvFormat
  /** Pretty-print (default: true) */
  pretty?: boolean
}

export interface FromChainResult {
  /** The PROV document, in `format` */
  document: string
  format: ProvFormat
  /** Always true: a document that fails validation is refused instead */
  valid: true
  /**
   * What the chain leaves unknown, one sentence each — for example nodes the
   * walk's depth limit stopped at. Empty for a complete chain.
   */
  notes: string[]
  stats: { records: number; entities: number; activities: number; agents: number; derivations: number }
}

export function fromChain(input: FromChainInput): FromChainResult {
  const format = input.format ?? 'prov-json'
  const pretty = input.pretty ?? true

  const { chain, notes } = fromToolkitChain(input.chain)
  const doc = chainToProvDocument(chain)

  const validation = doc.validate()
  if (!validation.valid) {
    const reasons = validation.violations
      .filter((v) => v.severity === 'error')
      .map((v) => `${v.constraint}: ${v.message}`).join('; ')
    throw new Error(`the chain maps to a PROV document that violates PROV-CONSTRAINTS: ${reasons}`)
  }

  return {
    document: doc.serialize(format, pretty),
    format,
    valid: true,
    notes,
    stats: {
      records: chain.records.length,
      entities: doc.entities.size,
      activities: doc.activities.size,
      agents: doc.agents.size,
      derivations: doc.derivations.size,
    },
  }
}
