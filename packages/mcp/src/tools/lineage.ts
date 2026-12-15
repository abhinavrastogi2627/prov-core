/**
 * prov_lineage — Query derivation chains in a PROV document.
 */

import { ProvDocument } from '@dataprovenance/prov-core'
import type { ProvFormat } from '@dataprovenance/prov-core'

export interface LineageInput {
  document: string
  /** Format of the input document (default: prov-json) */
  format?: ProvFormat
  entity: string            // Entity ID to trace from
  direction?: 'ancestors' | 'descendants'  // default: ancestors
  maxDepth?: number         // default: 10
}

export interface LineageResult {
  chain: string[]
  relations: Array<{ from: string; to: string }>
  depth: number
}

export function traceLineage(input: LineageInput): LineageResult {
  const doc = ProvDocument.deserialize(input.document, input.format ?? 'prov-json')
  const direction = input.direction ?? 'ancestors'
  const maxDepth = input.maxDepth ?? 10

  const chain: string[] = [input.entity]
  const relations: Array<{ from: string; to: string }> = []
  const visited = new Set<string>([input.entity])

  if (direction === 'ancestors') {
    // Follow wasDerivedFrom: generatedEntity → usedEntity (backwards)
    let current = [input.entity]
    for (let depth = 0; depth < maxDepth && current.length > 0; depth++) {
      const next: string[] = []
      for (const entityId of current) {
        for (const deriv of doc.derivations.values()) {
          if (deriv.generatedEntity === entityId && !visited.has(deriv.usedEntity)) {
            visited.add(deriv.usedEntity)
            chain.push(deriv.usedEntity)
            relations.push({ from: deriv.generatedEntity, to: deriv.usedEntity })
            next.push(deriv.usedEntity)
          }
        }
      }
      current = next
    }
  } else {
    // Follow wasDerivedFrom: usedEntity → generatedEntity (forwards)
    let current = [input.entity]
    for (let depth = 0; depth < maxDepth && current.length > 0; depth++) {
      const next: string[] = []
      for (const entityId of current) {
        for (const deriv of doc.derivations.values()) {
          if (deriv.usedEntity === entityId && !visited.has(deriv.generatedEntity)) {
            visited.add(deriv.generatedEntity)
            chain.push(deriv.generatedEntity)
            relations.push({ from: deriv.generatedEntity, to: deriv.usedEntity })
            next.push(deriv.generatedEntity)
          }
        }
      }
      current = next
    }
  }

  return {
    chain,
    relations,
    depth: chain.length - 1,
  }
}
