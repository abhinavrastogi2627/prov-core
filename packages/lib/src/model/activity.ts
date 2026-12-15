/**
 * W3C PROV Activity — something that occurs over a period of time.
 *
 * Implements: https://www.w3.org/TR/prov-dm/#term-Activity
 *
 * Activities generate, use, and are influenced by entities.
 * They have optional start and end times.
 */

export interface ActivityAttributes {
  /** Unique identifier for this activity */
  id: string
  /** Optional human-readable label */
  label?: string
  /** Activity type (prov:type) */
  type?: string | string[]
  /** Start time in ISO 8601 format */
  startTime?: string
  /** End time in ISO 8601 format */
  endTime?: string
  /** Additional attributes */
  [key: string]: unknown
}

export class Activity {
  readonly id: string
  private _attributes: Map<string, unknown>

  constructor(id: string, attributes?: Omit<ActivityAttributes, 'id'>) {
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

  get startTime(): string | undefined {
    return this._attributes.get('startTime') as string | undefined
  }

  set startTime(time: string | undefined) {
    if (time !== undefined) {
      this._attributes.set('startTime', time)
    } else {
      this._attributes.delete('startTime')
    }
  }

  get endTime(): string | undefined {
    return this._attributes.get('endTime') as string | undefined
  }

  set endTime(time: string | undefined) {
    if (time !== undefined) {
      this._attributes.set('endTime', time)
    } else {
      this._attributes.delete('endTime')
    }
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

  equals(other: Activity): boolean {
    return this.id === other.id
  }
}
