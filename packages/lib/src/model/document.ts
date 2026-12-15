/**
 * W3C PROV Document — the top-level container for provenance statements.
 *
 * A ProvDocument holds entities, activities, agents, relations,
 * and optionally bundles. It is the primary API surface.
 *
 * Usage:
 *   const doc = new ProvDocument()
 *   doc.addPrefix('ex', 'http://example.org/')
 *   doc.entity('ex:dataset', { type: 'Dataset' })
 *   doc.activity('ex:training')
 *   doc.wasGeneratedBy('ex:dataset', 'ex:training')
 */

import { Entity, addType, COLLECTION_TYPE, EMPTY_COLLECTION_TYPE } from './entity.js'
import type { EntityAttributes } from './entity.js'
import { Activity } from './activity.js'
import type { ActivityAttributes } from './activity.js'
import { Agent } from './agent.js'
import type { AgentAttributes } from './agent.js'
import type {
  Generation,
  Invalidation,
  Usage,
  Derivation,
  Attribution,
  Association,
  Delegation,
  Communication,
  Membership,
} from './relations.js'
import { Bundle } from './bundle.js'
import { serialize as serializeProvJson, deserialize as deserializeProvJson } from '../serialize/prov-json.js'
import { serialize as serializeJsonLd, deserialize as deserializeJsonLd } from '../serialize/json-ld.js'
import { serializeTurtle, serializeNTriples } from '../serialize/rdf.js'
import type { ProvFormat } from '../serialize/types.js'
import { validate as validateConstraints } from '../validate/constraints.js'
import type { ValidationResult } from '../validate/constraints.js'

/** Formats serialize() can write */
const WRITABLE_FORMATS: readonly ProvFormat[] = ['prov-json', 'json-ld', 'turtle', 'n-triples']

/** Formats deserialize() can read */
const READABLE_FORMATS: readonly ProvFormat[] = ['prov-json', 'json-ld']

function unsupportedFormat(format: string, supported: readonly string[]): string {
  return `Unsupported format: ${format}. Supported: ${supported.join(', ')}.`
}

/** Internal counter for generating unique blank node IDs */
let _blankNodeCounter = 0

function nextBlankId(): string {
  return `_:id${++_blankNodeCounter}`
}

/**
 * Reset the blank node counter (for testing only).
 */
export function _resetBlankNodeCounter(): void {
  _blankNodeCounter = 0
}

export class ProvDocument {
  private _namespaces: Map<string, string> = new Map()
  private _defaultNamespace?: string

  private _entities: Map<string, Entity> = new Map()
  private _activities: Map<string, Activity> = new Map()
  private _agents: Map<string, Agent> = new Map()

  private _generations: Map<string, Generation> = new Map()
  private _invalidations: Map<string, Invalidation> = new Map()
  private _usages: Map<string, Usage> = new Map()
  private _derivations: Map<string, Derivation> = new Map()
  private _attributions: Map<string, Attribution> = new Map()
  private _associations: Map<string, Association> = new Map()
  private _delegations: Map<string, Delegation> = new Map()
  private _communications: Map<string, Communication> = new Map()
  private _memberships: Map<string, Membership> = new Map()

  private _bundles: Map<string, Bundle> = new Map()

  /** Every relation identifier in use, so generated IDs never collide with read-back ones. */
  private _relationIds: Set<string> = new Set()

  /**
   * Claim an identifier for a relation.
   *
   * Deserialization passes the identifier read from the document, so
   * references between relations (prov:generation, prov:usage) keep pointing
   * at the same statement. Every other caller gets a fresh blank node ID.
   */
  private claimRelationId(explicit?: string): string {
    if (explicit !== undefined) {
      this._relationIds.add(explicit)
      return explicit
    }
    let id = nextBlankId()
    while (this._relationIds.has(id)) {
      id = nextBlankId()
    }
    this._relationIds.add(id)
    return id
  }

  // --- Namespace Management ---

  addPrefix(prefix: string, uri: string): void {
    this._namespaces.set(prefix, uri)
  }

  setDefaultNamespace(uri: string): void {
    this._defaultNamespace = uri
  }

  get defaultNamespace(): string | undefined {
    return this._defaultNamespace
  }

  get namespaces(): Map<string, string> {
    return new Map(this._namespaces)
  }

  // --- Element Creation ---

  entity(id: string, attributes?: Omit<EntityAttributes, 'id'>): Entity {
    const existing = this._entities.get(id)
    if (existing) {
      if (attributes) {
        for (const [key, value] of Object.entries(attributes)) {
          if (value !== undefined) {
            existing.setAttribute(key, value)
          }
        }
      }
      return existing
    }
    const entity = new Entity(id, attributes)
    this._entities.set(id, entity)
    return entity
  }

  /**
   * Create or update an entity that groups other entities.
   *
   * A collection is an ordinary entity typed prov:Collection, so everything
   * that can be said about an entity — who made it, when, from what — can be
   * said about the collection as a whole. Use `hadMember` to name what is in
   * it.
   */
  collection(id: string, attributes?: Omit<EntityAttributes, 'id'>): Entity {
    return addType(this.entity(id, attributes), COLLECTION_TYPE)
  }

  /** Create or update a collection known to have no members */
  emptyCollection(id: string, attributes?: Omit<EntityAttributes, 'id'>): Entity {
    return addType(this.entity(id, attributes), EMPTY_COLLECTION_TYPE)
  }

  activity(id: string, attributes?: Omit<ActivityAttributes, 'id'>): Activity {
    const existing = this._activities.get(id)
    if (existing) {
      if (attributes) {
        for (const [key, value] of Object.entries(attributes)) {
          if (value !== undefined) {
            existing.setAttribute(key, value)
          }
        }
      }
      return existing
    }
    const activity = new Activity(id, attributes)
    this._activities.set(id, activity)
    return activity
  }

  agent(id: string, attributes?: Omit<AgentAttributes, 'id'>): Agent {
    const existing = this._agents.get(id)
    if (existing) {
      if (attributes) {
        for (const [key, value] of Object.entries(attributes)) {
          if (value !== undefined) {
            existing.setAttribute(key, value)
          }
        }
      }
      return existing
    }
    const agent = new Agent(id, attributes)
    this._agents.set(id, agent)
    return agent
  }

  // --- Relation Methods ---

  wasGeneratedBy(
    entity: string | Entity,
    activity: string | Activity,
    attributes?: Record<string, unknown>,
    id?: string,
  ): Generation {
    const entityId = typeof entity === 'string' ? entity : entity.id
    const activityId = typeof activity === 'string' ? activity : activity.id
    const gen: Generation = {
      entity: entityId,
      activity: activityId,
      ...attributes,
    }
    this._generations.set(this.claimRelationId(id), gen)
    return gen
  }

  /**
   * Record that an entity was invalidated by an activity — it was destroyed,
   * ceased, expired, or was withdrawn.
   *
   * Pass the moment it stopped being valid as `time`.
   */
  wasInvalidatedBy(
    entity: string | Entity,
    activity: string | Activity,
    attributes?: Record<string, unknown>,
    id?: string,
  ): Invalidation {
    const entityId = typeof entity === 'string' ? entity : entity.id
    const activityId = typeof activity === 'string' ? activity : activity.id
    const invalidation: Invalidation = {
      entity: entityId,
      activity: activityId,
      ...attributes,
    }
    this._invalidations.set(this.claimRelationId(id), invalidation)
    return invalidation
  }

  used(
    activity: string | Activity,
    entity: string | Entity,
    attributes?: Record<string, unknown>,
    id?: string,
  ): Usage {
    const activityId = typeof activity === 'string' ? activity : activity.id
    const entityId = typeof entity === 'string' ? entity : entity.id
    const usage: Usage = {
      activity: activityId,
      entity: entityId,
      ...attributes,
    }
    this._usages.set(this.claimRelationId(id), usage)
    return usage
  }

  wasDerivedFrom(
    generatedEntity: string | Entity,
    usedEntity: string | Entity,
    attributes?: Record<string, unknown>,
    id?: string,
  ): Derivation {
    const genId = typeof generatedEntity === 'string' ? generatedEntity : generatedEntity.id
    const usedId = typeof usedEntity === 'string' ? usedEntity : usedEntity.id
    const derivation: Derivation = {
      generatedEntity: genId,
      usedEntity: usedId,
      ...attributes,
    }
    this._derivations.set(this.claimRelationId(id), derivation)
    return derivation
  }

  wasAttributedTo(
    entity: string | Entity,
    agent: string | Agent,
    attributes?: Record<string, unknown>,
    id?: string,
  ): Attribution {
    const entityId = typeof entity === 'string' ? entity : entity.id
    const agentId = typeof agent === 'string' ? agent : agent.id
    const attribution: Attribution = {
      entity: entityId,
      agent: agentId,
      ...attributes,
    }
    this._attributions.set(this.claimRelationId(id), attribution)
    return attribution
  }

  wasAssociatedWith(
    activity: string | Activity,
    agent: string | Agent,
    attributes?: Record<string, unknown>,
    id?: string,
  ): Association {
    const activityId = typeof activity === 'string' ? activity : activity.id
    const agentId = typeof agent === 'string' ? agent : agent.id
    const association: Association = {
      activity: activityId,
      agent: agentId,
      ...attributes,
    }
    this._associations.set(this.claimRelationId(id), association)
    return association
  }

  actedOnBehalfOf(
    delegate: string | Agent,
    responsible: string | Agent,
    attributes?: Record<string, unknown>,
    id?: string,
  ): Delegation {
    const delegateId = typeof delegate === 'string' ? delegate : delegate.id
    const responsibleId = typeof responsible === 'string' ? responsible : responsible.id
    const delegation: Delegation = {
      delegate: delegateId,
      responsible: responsibleId,
      ...attributes,
    }
    this._delegations.set(this.claimRelationId(id), delegation)
    return delegation
  }

  wasInformedBy(
    informed: string | Activity,
    informant: string | Activity,
    attributes?: Record<string, unknown>,
    id?: string,
  ): Communication {
    const informedId = typeof informed === 'string' ? informed : informed.id
    const informantId = typeof informant === 'string' ? informant : informant.id
    const communication: Communication = {
      informed: informedId,
      informant: informantId,
      ...attributes,
    }
    this._communications.set(this.claimRelationId(id), communication)
    return communication
  }

  /** Record that a collection had an entity as one of its members */
  hadMember(
    collection: string | Entity,
    entity: string | Entity,
    attributes?: Record<string, unknown>,
    id?: string,
  ): Membership {
    const collectionId = typeof collection === 'string' ? collection : collection.id
    const entityId = typeof entity === 'string' ? entity : entity.id
    const membership: Membership = {
      collection: collectionId,
      entity: entityId,
      ...attributes,
    }
    this._memberships.set(this.claimRelationId(id), membership)
    return membership
  }

  // --- Bundle Management ---

  bundle(id: string): Bundle {
    const existing = this._bundles.get(id)
    if (existing) return existing
    const b = new Bundle(id)
    this._bundles.set(id, b)
    return b
  }

  // --- Querying ---

  getEntity(id: string): Entity | undefined {
    return this._entities.get(id)
  }

  getActivity(id: string): Activity | undefined {
    return this._activities.get(id)
  }

  getAgent(id: string): Agent | undefined {
    return this._agents.get(id)
  }

  /** The IDs of a collection's members, in the order they were added */
  getMembers(collectionId: string): string[] {
    const members: string[] = []
    for (const membership of this._memberships.values()) {
      if (membership.collection === collectionId) members.push(membership.entity)
    }
    return members
  }

  /**
   * The invalidation of an entity, if it has one — the answer to "was this
   * withdrawn, and when?". An entity with no invalidation is still valid.
   */
  getInvalidation(entityId: string): Invalidation | undefined {
    for (const invalidation of this._invalidations.values()) {
      if (invalidation.entity === entityId) return invalidation
    }
    return undefined
  }

  get entities(): ReadonlyMap<string, Entity> {
    return this._entities
  }

  get activities(): ReadonlyMap<string, Activity> {
    return this._activities
  }

  get agents(): ReadonlyMap<string, Agent> {
    return this._agents
  }

  get generations(): ReadonlyMap<string, Generation> {
    return this._generations
  }

  get invalidations(): ReadonlyMap<string, Invalidation> {
    return this._invalidations
  }

  get usages(): ReadonlyMap<string, Usage> {
    return this._usages
  }

  get derivations(): ReadonlyMap<string, Derivation> {
    return this._derivations
  }

  get attributions(): ReadonlyMap<string, Attribution> {
    return this._attributions
  }

  get associations(): ReadonlyMap<string, Association> {
    return this._associations
  }

  get delegations(): ReadonlyMap<string, Delegation> {
    return this._delegations
  }

  get communications(): ReadonlyMap<string, Communication> {
    return this._communications
  }

  get memberships(): ReadonlyMap<string, Membership> {
    return this._memberships
  }

  get bundles(): ReadonlyMap<string, Bundle> {
    return this._bundles
  }

  // --- Validation ---

  validate(): ValidationResult {
    return validateConstraints(this)
  }

  // --- Serialization ---

  serialize(format: ProvFormat = 'prov-json', pretty = true): string {
    switch (format) {
      case 'prov-json': return serializeProvJson(this, pretty)
      case 'json-ld': return serializeJsonLd(this, pretty)
      case 'turtle': return serializeTurtle(this)
      case 'n-triples': return serializeNTriples(this)
      default: throw new Error(unsupportedFormat(format, WRITABLE_FORMATS))
    }
  }

  static deserialize(input: string, format: ProvFormat = 'prov-json'): ProvDocument {
    switch (format) {
      case 'prov-json': return deserializeProvJson(input)
      case 'json-ld': return deserializeJsonLd(input)
      default: throw new Error(unsupportedFormat(format, READABLE_FORMATS))
    }
  }
}
