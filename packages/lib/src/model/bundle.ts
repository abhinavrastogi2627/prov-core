/**
 * W3C PROV Bundle — a named set of provenance statements.
 *
 * Implements: https://www.w3.org/TR/prov-dm/#term-bundle
 *
 * Bundles are used for provenance of provenance.
 * Each bundle has its own namespace and can contain
 * entities, activities, agents, and relations.
 * A bundle is itself an entity.
 *
 * PROV-DM restriction: bundles cannot contain nested bundles.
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

let _bundleBlankCounter = 0

function nextBundleBlankId(): string {
  return `_:b${++_bundleBlankCounter}`
}

export function _resetBundleBlankCounter(): void {
  _bundleBlankCounter = 0
}

export class Bundle {
  readonly id: string

  private _namespaces: Map<string, string> = new Map()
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

  /** Every relation identifier in use, so generated IDs never collide with read-back ones. */
  private _relationIds: Set<string> = new Set()

  constructor(id: string) {
    this.id = id
  }

  /**
   * Claim an identifier for a relation — the bundle-local counterpart of
   * ProvDocument.claimRelationId. Deserialization passes the identifier read
   * from the document; every other caller gets a fresh blank node ID.
   */
  private claimRelationId(explicit?: string): string {
    if (explicit !== undefined) {
      this._relationIds.add(explicit)
      return explicit
    }
    let generated = nextBundleBlankId()
    while (this._relationIds.has(generated)) {
      generated = nextBundleBlankId()
    }
    this._relationIds.add(generated)
    return generated
  }

  // --- Namespace Management ---

  addPrefix(prefix: string, uri: string): void {
    this._namespaces.set(prefix, uri)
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
          if (value !== undefined) existing.setAttribute(key, value)
        }
      }
      return existing
    }
    const entity = new Entity(id, attributes)
    this._entities.set(id, entity)
    return entity
  }

  /** Create or update an entity that groups other entities */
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
          if (value !== undefined) existing.setAttribute(key, value)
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
          if (value !== undefined) existing.setAttribute(key, value)
        }
      }
      return existing
    }
    const agent = new Agent(id, attributes)
    this._agents.set(id, agent)
    return agent
  }

  // --- Relation Methods ---

  wasGeneratedBy(entity: string | Entity, activity: string | Activity, attributes?: Record<string, unknown>, id?: string): Generation {
    const gen: Generation = {
      entity: typeof entity === 'string' ? entity : entity.id,
      activity: typeof activity === 'string' ? activity : activity.id,
      ...attributes,
    }
    this._generations.set(this.claimRelationId(id), gen)
    return gen
  }

  wasInvalidatedBy(entity: string | Entity, activity: string | Activity, attributes?: Record<string, unknown>, id?: string): Invalidation {
    const invalidation: Invalidation = {
      entity: typeof entity === 'string' ? entity : entity.id,
      activity: typeof activity === 'string' ? activity : activity.id,
      ...attributes,
    }
    this._invalidations.set(this.claimRelationId(id), invalidation)
    return invalidation
  }

  used(activity: string | Activity, entity: string | Entity, attributes?: Record<string, unknown>, id?: string): Usage {
    const usage: Usage = {
      activity: typeof activity === 'string' ? activity : activity.id,
      entity: typeof entity === 'string' ? entity : entity.id,
      ...attributes,
    }
    this._usages.set(this.claimRelationId(id), usage)
    return usage
  }

  wasDerivedFrom(generatedEntity: string | Entity, usedEntity: string | Entity, attributes?: Record<string, unknown>, id?: string): Derivation {
    const derivation: Derivation = {
      generatedEntity: typeof generatedEntity === 'string' ? generatedEntity : generatedEntity.id,
      usedEntity: typeof usedEntity === 'string' ? usedEntity : usedEntity.id,
      ...attributes,
    }
    this._derivations.set(this.claimRelationId(id), derivation)
    return derivation
  }

  wasAttributedTo(entity: string | Entity, agent: string | Agent, attributes?: Record<string, unknown>, id?: string): Attribution {
    const attribution: Attribution = {
      entity: typeof entity === 'string' ? entity : entity.id,
      agent: typeof agent === 'string' ? agent : agent.id,
      ...attributes,
    }
    this._attributions.set(this.claimRelationId(id), attribution)
    return attribution
  }

  wasAssociatedWith(activity: string | Activity, agent: string | Agent, attributes?: Record<string, unknown>, id?: string): Association {
    const association: Association = {
      activity: typeof activity === 'string' ? activity : activity.id,
      agent: typeof agent === 'string' ? agent : agent.id,
      ...attributes,
    }
    this._associations.set(this.claimRelationId(id), association)
    return association
  }

  actedOnBehalfOf(delegate: string | Agent, responsible: string | Agent, attributes?: Record<string, unknown>, id?: string): Delegation {
    const delegation: Delegation = {
      delegate: typeof delegate === 'string' ? delegate : delegate.id,
      responsible: typeof responsible === 'string' ? responsible : responsible.id,
      ...attributes,
    }
    this._delegations.set(this.claimRelationId(id), delegation)
    return delegation
  }

  wasInformedBy(informed: string | Activity, informant: string | Activity, attributes?: Record<string, unknown>, id?: string): Communication {
    const communication: Communication = {
      informed: typeof informed === 'string' ? informed : informed.id,
      informant: typeof informant === 'string' ? informant : informant.id,
      ...attributes,
    }
    this._communications.set(this.claimRelationId(id), communication)
    return communication
  }

  hadMember(collection: string | Entity, entity: string | Entity, attributes?: Record<string, unknown>, id?: string): Membership {
    const membership: Membership = {
      collection: typeof collection === 'string' ? collection : collection.id,
      entity: typeof entity === 'string' ? entity : entity.id,
      ...attributes,
    }
    this._memberships.set(this.claimRelationId(id), membership)
    return membership
  }

  // --- Querying ---

  getEntity(id: string): Entity | undefined { return this._entities.get(id) }
  getActivity(id: string): Activity | undefined { return this._activities.get(id) }
  getAgent(id: string): Agent | undefined { return this._agents.get(id) }

  /** The IDs of a collection's members, in the order they were added */
  getMembers(collectionId: string): string[] {
    const members: string[] = []
    for (const membership of this._memberships.values()) {
      if (membership.collection === collectionId) members.push(membership.entity)
    }
    return members
  }

  /** The invalidation of an entity, if it has one */
  getInvalidation(entityId: string): Invalidation | undefined {
    for (const invalidation of this._invalidations.values()) {
      if (invalidation.entity === entityId) return invalidation
    }
    return undefined
  }

  get entities(): ReadonlyMap<string, Entity> { return this._entities }
  get activities(): ReadonlyMap<string, Activity> { return this._activities }
  get agents(): ReadonlyMap<string, Agent> { return this._agents }
  get generations(): ReadonlyMap<string, Generation> { return this._generations }
  get invalidations(): ReadonlyMap<string, Invalidation> { return this._invalidations }
  get usages(): ReadonlyMap<string, Usage> { return this._usages }
  get derivations(): ReadonlyMap<string, Derivation> { return this._derivations }
  get attributions(): ReadonlyMap<string, Attribution> { return this._attributions }
  get associations(): ReadonlyMap<string, Association> { return this._associations }
  get delegations(): ReadonlyMap<string, Delegation> { return this._delegations }
  get communications(): ReadonlyMap<string, Communication> { return this._communications }
  get memberships(): ReadonlyMap<string, Membership> { return this._memberships }
}
