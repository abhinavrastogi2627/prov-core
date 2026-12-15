/**
 * @dataprovenance/prov-core
 *
 * W3C PROV-DM data model library for TypeScript.
 * Construct, validate, and serialize provenance records.
 *
 * Usage:
 *   import { ProvDocument, Entity, Activity, Agent } from '@dataprovenance/prov-core'
 *
 *   const doc = new ProvDocument()
 *   doc.entity('ex:dataset', { type: 'Dataset' })
 *   doc.activity('ex:training')
 *   doc.wasGeneratedBy('ex:dataset', 'ex:training')
 */

// Model classes
export { ProvDocument } from './model/document.js'
export { Bundle } from './model/bundle.js'
export { Entity, COLLECTION_TYPE, EMPTY_COLLECTION_TYPE } from './model/entity.js'
export { Activity } from './model/activity.js'
export { Agent } from './model/agent.js'

// Model types
export type {
  EntityAttributes,
  ActivityAttributes,
  AgentAttributes,
  Generation,
  Invalidation,
  Usage,
  Derivation,
  Attribution,
  Association,
  Delegation,
  Communication,
  Membership,
  QualifiedGeneration,
  QualifiedUsage,
  QualifiedDerivation,
  QualifiedAssociation,
  QualifiedDelegation,
} from './model/index.js'

// Serialization
export type { ProvFormat, Serializer } from './serialize/index.js'
export { serializeJsonLd, deserializeJsonLd, serializeTurtle, serializeNTriples, toQuads } from './serialize/index.js'
export type { Quad, Term } from './serialize/index.js'
export { PROV_NS, RDFS_NS, XSD_NS } from './serialize/index.js'

// Validation
export type { ConstraintViolation, ValidationResult } from './validate/index.js'
export { validate } from './validate/index.js'

// Mapping
export type { OnChainRecord, ProvenanceChain, UnlistedChild } from './mapping/index.js'
export { toProvDocument, chainToProvDocument, fromProvDocument } from './mapping/index.js'
export type {
  ToolkitChainInput,
  ToolkitChainJson,
  ToolkitChainRecord,
  ToolkitTransformation,
  ToolkitChainResult,
} from './mapping/index.js'
export { fromToolkitChain, isToolkitChainInput, ChainInputError } from './mapping/index.js'
