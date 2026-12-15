/**
 * W3C PROV Entity — a physical, digital, or conceptual thing.
 *
 * Implements: https://www.w3.org/TR/prov-dm/#term-entity
 *
 * An entity is a thing with some fixed aspects; it may be real or imaginary.
 * Entities include datasets, documents, models, files, web pages, etc.
 */

export interface EntityAttributes {
  /** Unique identifier for this entity */
  id: string
  /** Optional human-readable label */
  label?: string
  /** Entity type (prov:type) */
  type?: string | string[]
  /** Location where entity exists */
  location?: string
  /** Additional attributes */
  [key: string]: unknown
}

/**
 * prov:type values that mark an entity as a collection.
 *
 * A collection is an entity that groups other entities; an empty collection is
 * a collection with no members, and is a kind of collection.
 *
 * Implements: https://www.w3.org/TR/prov-dm/#term-collection
 */
export const COLLECTION_TYPE = 'prov:Collection'
export const EMPTY_COLLECTION_TYPE = 'prov:EmptyCollection'

export class Entity {
  readonly id: string
  private _attributes: Map<string, unknown>

  constructor(id: string, attributes?: Omit<EntityAttributes, 'id'>) {
    this.id = id
    this._attributes = new Map()
    if (attributes) {
      for (const [key, value] of Object.entries(attributes)) {
        if (value !== undefined) {
          this._attributes.set(key, value)
        }
      }
    }
  }

  get label(): string | undefined {
    return this._attributes.get('label') as string | undefined
  }

  get type(): string | string[] | undefined {
    return this._attributes.get('type') as string | string[] | undefined
  }

  get location(): string | undefined {
    return this._attributes.get('location') as string | undefined
  }

  getAttribute(key: string): unknown {
    return this._attributes.get(key)
  }

  setAttribute(key: string, value: unknown): void {
    this._attributes.set(key, value)
  }

  hasAttribute(key: string): boolean {
    return this._attributes.has(key)
  }

  get attributes(): Record<string, unknown> {
    const result: Record<string, unknown> = {}
    for (const [key, value] of this._attributes) {
      result[key] = value
    }
    return result
  }

  /**
   * Whether the entity carries the given prov:type.
   *
   * Accepts the qualified `prov:type` key and the bare `type` key, and a
   * single value or a list, since documents in the wild use all four shapes.
   */
  hasType(type: string): boolean {
    for (const key of ['prov:type', 'type']) {
      const value = this._attributes.get(key)
      if (Array.isArray(value) ? value.includes(type) : value === type) return true
    }
    return false
  }

  /** Whether the entity is a collection — either kind */
  get isCollection(): boolean {
    return this.hasType(COLLECTION_TYPE) || this.hasType(EMPTY_COLLECTION_TYPE)
  }

  equals(other: Entity): boolean {
    return this.id === other.id
  }
}

/**
 * Give an entity a prov:type without dropping one it already has.
 *
 * Marking something as a collection must not silently discard a domain type
 * the caller set, so the two are held as a list.
 */
export function addType(entity: Entity, type: string): Entity {
  if (entity.hasType(type)) return entity
  // The model spells this `type`; serializers give it its prov: name.
  const existing = entity.getAttribute('type')
  if (existing === undefined) {
    entity.setAttribute('type', type)
  } else {
    entity.setAttribute('type', [...(Array.isArray(existing) ? existing : [existing]), type])
  }
  return entity
}
