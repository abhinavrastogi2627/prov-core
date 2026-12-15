/**
 * W3C PROV Agent — something that bears responsibility.
 *
 * Implements: https://www.w3.org/TR/prov-dm/#term-agent
 *
 * An agent takes a role in an activity such that the agent
 * can be assigned some degree of responsibility for the activity.
 * Agents can be people, organizations, or software.
 */

export interface AgentAttributes {
  /** Unique identifier for this agent */
  id: string
  /** Optional human-readable label */
  label?: string
  /** Agent type (prov:type) — e.g. Person, Organization, SoftwareAgent */
  type?: string | string[]
  /** Additional attributes */
  [key: string]: unknown
}

export class Agent {
  readonly id: string
  private _attributes: Map<string, unknown>

  constructor(id: string, attributes?: Omit<AgentAttributes, 'id'>) {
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

  equals(other: Agent): boolean {
    return this.id === other.id
  }
}
