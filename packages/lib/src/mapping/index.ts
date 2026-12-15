/**
 * Mapping module — DataProvenance contract ↔ W3C PROV conversion.
 */

export type { OnChainRecord, ProvenanceChain, UnlistedChild } from './data-provenance.js'
export { toProvDocument, chainToProvDocument, fromProvDocument } from './data-provenance.js'
export type {
  ToolkitChainInput,
  ToolkitChainJson,
  ToolkitChainRecord,
  ToolkitTransformation,
  ToolkitChainResult,
} from './toolkit-chain.js'
export { fromToolkitChain, isToolkitChainInput, ChainInputError } from './toolkit-chain.js'
