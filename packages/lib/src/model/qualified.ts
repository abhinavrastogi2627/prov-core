/**
 * W3C PROV Qualified Relations -- detailed forms of relations.
 *
 * Implements: https://www.w3.org/TR/prov-dm/#term-qualified-relations
 *
 * Qualified forms add detail (time, role, plan) to basic relations:
 * - qualifiedGeneration
 * - qualifiedUsage
 * - qualifiedDerivation (Revision, Quotation, PrimarySource)
 * - qualifiedDelegation
 * - qualifiedAssociation
 */

/** Qualified Generation -- adds time, location, and role to generation */
export interface QualifiedGeneration {
  id?: string
  entity: string
  activity?: string
  atTime?: string
  atLocation?: string
  hadRole?: string
  attributes?: Record<string, unknown>
}

/** Qualified Usage -- adds time, location, and role to usage */
export interface QualifiedUsage {
  id?: string
  activity: string
  entity: string
  atTime?: string
  atLocation?: string
  hadRole?: string
  attributes?: Record<string, unknown>
}

/** Qualified Derivation -- adds activity, generation, usage to derivation */
export interface QualifiedDerivation {
  id?: string
  generatedEntity: string
  usedEntity: string
  hadActivity?: string
  hadGeneration?: string
  hadUsage?: string
  type?: 'Revision' | 'Quotation' | 'PrimarySource'
  attributes?: Record<string, unknown>
}

/** Qualified Association -- adds plan and role to association */
export interface QualifiedAssociation {
  id?: string
  activity: string
  agent?: string
  hadPlan?: string
  hadRole?: string
  attributes?: Record<string, unknown>
}

/** Qualified Delegation -- adds activity context to delegation */
export interface QualifiedDelegation {
  id?: string
  delegate: string
  responsible: string
  hadActivity?: string
  hadRole?: string
  attributes?: Record<string, unknown>
}

// TODO: Implement qualified relation types
// - Constructors with validation
// - Conversion from/to simple relation form
// - Serialization support for PROV-JSON
