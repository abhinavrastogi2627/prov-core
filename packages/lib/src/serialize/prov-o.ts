/**
 * The PROV-O vocabulary, and how this model maps onto it.
 *
 * Implements: https://www.w3.org/TR/prov-o/
 *
 * PROV-O is the RDF rendering of the same data model PROV-JSON carries, so
 * every RDF format shares this mapping — JSON-LD writes it as node objects,
 * Turtle and N-Triples write it as triples. Keeping it in one place is what
 * stops them describing the same document differently.
 *
 * The mapping was checked against the reference implementation rather than
 * recalled: `prov:label` becomes `rdfs:label`, `prov:location` becomes
 * `prov:atLocation`, and detail that a binary property cannot carry moves into
 * a qualified node.
 */

export const PROV_NS = 'http://www.w3.org/ns/prov#'
export const RDFS_NS = 'http://www.w3.org/2000/01/rdf-schema#'
export const XSD_NS = 'http://www.w3.org/2001/XMLSchema#'

/** Prefixes every document we write needs, whether or not the caller declared them */
export const REQUIRED_PREFIXES: Readonly<Record<string, string>> = {
  prov: PROV_NS,
  rdfs: RDFS_NS,
  xsd: XSD_NS,
}

export const XSD_DATE_TIME = 'xsd:dateTime'

// --- Element attributes ---

/**
 * Model attribute -> PROV-O property.
 *
 * `type` is absent because it becomes rdf:type rather than a property, and is
 * handled separately.
 */
export const ATTRIBUTE_PROPERTIES: Readonly<Record<string, string>> = {
  label: 'rdfs:label',
  location: 'prov:atLocation',
  role: 'prov:hadRole',
  value: 'prov:value',
  startTime: 'prov:startedAtTime',
  endTime: 'prov:endedAtTime',
}

export const ATTRIBUTE_BY_PROPERTY: ReadonlyMap<string, string> = new Map(
  Object.entries(ATTRIBUTE_PROPERTIES).map(([field, property]) => [property, field]),
)

/** Attributes whose values are timestamps, and so carry an xsd:dateTime type */
export const DATE_TIME_PROPERTIES: ReadonlySet<string> = new Set([
  'prov:startedAtTime',
  'prov:endedAtTime',
  'prov:generatedAtTime',
  'prov:invalidatedAtTime',
  'prov:atTime',
])

// --- Classes ---

export const ENTITY_CLASS = 'prov:Entity'
export const ACTIVITY_CLASS = 'prov:Activity'
export const AGENT_CLASS = 'prov:Agent'
export const BUNDLE_CLASS = 'prov:Bundle'

/**
 * PROV-O classes that imply one of the three base classes.
 *
 * A node typed only `prov:SoftwareAgent` is an agent, and a document in the
 * wild says exactly that rather than naming `prov:Agent` as well. Reading one
 * as an entity would put it in the wrong collection and lose the fact.
 */
export const AGENT_SUBCLASSES: ReadonlySet<string> = new Set([
  'prov:Person',
  'prov:Organization',
  'prov:SoftwareAgent',
])

export const ENTITY_SUBCLASSES: ReadonlySet<string> = new Set([
  'prov:Bundle',
  'prov:Collection',
  'prov:EmptyCollection',
  'prov:Plan',
])

// --- Relations ---

/**
 * How one relation is written in RDF.
 *
 * `subject`/`object` name the model fields at each end, so the triple hangs
 * off the right node. `shortcut` is the PROV-O property that carries the
 * relation's time directly on the subject, where PROV-O defines one.
 * `qualifiedProperty`/`qualifiedClass` carry anything a binary property cannot.
 */
export interface RelationTerms {
  /** The model's collection name on ProvDocument */
  collection:
    | 'generations' | 'invalidations' | 'usages' | 'derivations' | 'attributions'
    | 'associations' | 'delegations' | 'communications' | 'memberships'
  property: string
  subject: string
  object: string
  /** PROV-O properties naming the same fact from the other end, read but not written */
  inverseProperties?: string[]
  /** Model field carried directly on the subject, e.g. a generation's time */
  shortcutField?: string
  shortcutProperty?: string
  qualifiedProperty: string
  qualifiedClass: string
  /** Model field -> property inside the qualified node */
  qualifiedFields: Readonly<Record<string, string>>
}

export const RELATIONS: readonly RelationTerms[] = [
  {
    collection: 'generations',
    property: 'prov:wasGeneratedBy',
    subject: 'entity',
    object: 'activity',
    inverseProperties: ['prov:generated'],
    shortcutField: 'time',
    shortcutProperty: 'prov:generatedAtTime',
    qualifiedProperty: 'prov:qualifiedGeneration',
    qualifiedClass: 'prov:Generation',
    qualifiedFields: { activity: 'prov:activity', time: 'prov:atTime' },
  },
  {
    collection: 'invalidations',
    property: 'prov:wasInvalidatedBy',
    subject: 'entity',
    object: 'activity',
    inverseProperties: ['prov:invalidated'],
    shortcutField: 'time',
    shortcutProperty: 'prov:invalidatedAtTime',
    qualifiedProperty: 'prov:qualifiedInvalidation',
    qualifiedClass: 'prov:Invalidation',
    qualifiedFields: { activity: 'prov:activity', time: 'prov:atTime' },
  },
  {
    collection: 'usages',
    property: 'prov:used',
    subject: 'activity',
    object: 'entity',
    qualifiedProperty: 'prov:qualifiedUsage',
    qualifiedClass: 'prov:Usage',
    qualifiedFields: { entity: 'prov:entity', time: 'prov:atTime' },
  },
  {
    collection: 'derivations',
    property: 'prov:wasDerivedFrom',
    subject: 'generatedEntity',
    object: 'usedEntity',
    qualifiedProperty: 'prov:qualifiedDerivation',
    qualifiedClass: 'prov:Derivation',
    qualifiedFields: {
      usedEntity: 'prov:entity',
      activity: 'prov:hadActivity',
      generation: 'prov:hadGeneration',
      usage: 'prov:hadUsage',
    },
  },
  {
    collection: 'attributions',
    property: 'prov:wasAttributedTo',
    subject: 'entity',
    object: 'agent',
    qualifiedProperty: 'prov:qualifiedAttribution',
    qualifiedClass: 'prov:Attribution',
    qualifiedFields: { agent: 'prov:agent' },
  },
  {
    collection: 'associations',
    property: 'prov:wasAssociatedWith',
    subject: 'activity',
    object: 'agent',
    qualifiedProperty: 'prov:qualifiedAssociation',
    qualifiedClass: 'prov:Association',
    qualifiedFields: { agent: 'prov:agent', plan: 'prov:hadPlan' },
  },
  {
    collection: 'delegations',
    property: 'prov:actedOnBehalfOf',
    subject: 'delegate',
    object: 'responsible',
    qualifiedProperty: 'prov:qualifiedDelegation',
    qualifiedClass: 'prov:Delegation',
    qualifiedFields: { responsible: 'prov:agent', activity: 'prov:hadActivity' },
  },
  {
    collection: 'communications',
    property: 'prov:wasInformedBy',
    subject: 'informed',
    object: 'informant',
    qualifiedProperty: 'prov:qualifiedCommunication',
    qualifiedClass: 'prov:Communication',
    qualifiedFields: { informant: 'prov:activity' },
  },
  {
    collection: 'memberships',
    property: 'prov:hadMember',
    subject: 'collection',
    object: 'entity',
    // PROV-O has no qualified form for membership; detail on one is kept as
    // attributes on the binary statement's reified node.
    qualifiedProperty: 'prov:qualifiedMembership',
    qualifiedClass: 'prov:Membership',
    qualifiedFields: { entity: 'prov:entity' },
  },
]

/**
 * Derivation subtypes have properties of their own in PROV-O, rather than
 * being a type on the derivation.
 */
export const DERIVATION_SUBTYPE_PROPERTIES: Readonly<Record<string, string>> = {
  Revision: 'prov:wasRevisionOf',
  Quotation: 'prov:wasQuotedFrom',
  PrimarySource: 'prov:hadPrimarySource',
}

export const DERIVATION_SUBTYPE_BY_PROPERTY: ReadonlyMap<string, string> = new Map(
  Object.entries(DERIVATION_SUBTYPE_PROPERTIES).map(([subtype, property]) => [property, subtype]),
)

/** Whether a value can stand as an RDF type — a term or IRI, not a bare word */
export function isTypeReference(value: unknown): value is string {
  return typeof value === 'string' && value.includes(':')
}
