/**
 * prov_construct — Build PROV documents from structured input.
 */

import { ProvDocument } from '@dataprovenance/prov-core'

export interface ConstructInput {
  namespaces?: Record<string, string>
  /**
   * Namespace that unprefixed attribute names belong to. Without it, an
   * attribute like `size` resolves to nothing and the document is refused.
   */
  defaultNamespace?: string
  entities?: Array<{ id: string; [key: string]: unknown }>
  activities?: Array<{ id: string; startTime?: string; endTime?: string; [key: string]: unknown }>
  agents?: Array<{ id: string; [key: string]: unknown }>
  /**
   * Relations between elements. Beyond the endpoints each relation type
   * requires, any further key is kept on the relation — `time` on a generation
   * or usage, `plan` on an association, `type` on a derivation, or a
   * domain-specific attribute of your own.
   */
  relations?: Array<{
    type: 'wasGeneratedBy' | 'wasInvalidatedBy' | 'used' | 'wasDerivedFrom' | 'wasAttributedTo' | 'wasAssociatedWith' | 'actedOnBehalfOf' | 'wasInformedBy' | 'hadMember'
    [key: string]: unknown
  }>
  validate?: boolean
}

export interface ConstructResult {
  document: string  // PROV-JSON
  valid?: boolean
  violations?: Array<{ constraint: string; message: string }>
  stats: { entities: number; activities: number; agents: number; relations: number }
}

export function construct(input: ConstructInput): ConstructResult {
  const doc = new ProvDocument()

  // Namespaces
  if (input.defaultNamespace) {
    doc.setDefaultNamespace(input.defaultNamespace)
  }
  if (input.namespaces) {
    for (const [prefix, uri] of Object.entries(input.namespaces)) {
      doc.addPrefix(prefix, uri)
    }
  }

  // Entities
  if (input.entities) {
    for (const { id, ...attrs } of input.entities) {
      doc.entity(id, attrs)
    }
  }

  // Activities
  if (input.activities) {
    for (const { id, ...attrs } of input.activities) {
      doc.activity(id, attrs)
    }
  }

  // Agents
  if (input.agents) {
    for (const { id, ...attrs } of input.agents) {
      doc.agent(id, attrs)
    }
  }

  // Relations
  let relationCount = 0
  const errors: string[] = []
  if (input.relations) {
    for (let i = 0; i < input.relations.length; i++) {
      const rel = input.relations[i]
      const { type, ...rest } = rel
      try {
        switch (type) {
          case 'wasGeneratedBy': {
            const { entity, activity, ...attrs } = rest as { entity?: string; activity?: string } & Record<string, unknown>
            if (!entity || !activity) throw new Error('wasGeneratedBy requires "entity" and "activity"')
            doc.wasGeneratedBy(entity, activity, attrs)
            relationCount++
            break
          }
          case 'wasInvalidatedBy': {
            const { entity, activity, ...attrs } = rest as { entity?: string; activity?: string } & Record<string, unknown>
            if (!entity || !activity) throw new Error('wasInvalidatedBy requires "entity" and "activity"')
            doc.wasInvalidatedBy(entity, activity, attrs)
            relationCount++
            break
          }
          case 'used': {
            const { activity, entity, ...attrs } = rest as { activity?: string; entity?: string } & Record<string, unknown>
            if (!activity || !entity) throw new Error('used requires "activity" and "entity"')
            doc.used(activity, entity, attrs)
            relationCount++
            break
          }
          case 'wasDerivedFrom': {
            const { generatedEntity, usedEntity, from, to, subtype, ...attrs } = rest as {
              generatedEntity?: string
              usedEntity?: string
              from?: string
              to?: string
              subtype?: string
            } & Record<string, unknown>
            const gen = generatedEntity ?? from
            const used = usedEntity ?? to
            if (!gen || !used) throw new Error('wasDerivedFrom requires "generatedEntity"/"from" and "usedEntity"/"to"')
            // "type" names the relation itself here, so the derivation subtype
            // (Revision, Quotation, PrimarySource) arrives as "subtype".
            if (subtype !== undefined) attrs.type = subtype
            doc.wasDerivedFrom(gen, used, attrs)
            relationCount++
            break
          }
          case 'wasAttributedTo': {
            const { entity, agent, ...attrs } = rest as { entity?: string; agent?: string } & Record<string, unknown>
            if (!entity || !agent) throw new Error('wasAttributedTo requires "entity" and "agent"')
            doc.wasAttributedTo(entity, agent, attrs)
            relationCount++
            break
          }
          case 'wasAssociatedWith': {
            const { activity, agent, ...attrs } = rest as { activity?: string; agent?: string } & Record<string, unknown>
            if (!activity || !agent) throw new Error('wasAssociatedWith requires "activity" and "agent"')
            doc.wasAssociatedWith(activity, agent, attrs)
            relationCount++
            break
          }
          case 'actedOnBehalfOf': {
            const { delegate, responsible, ...attrs } = rest as { delegate?: string; responsible?: string } & Record<string, unknown>
            if (!delegate || !responsible) throw new Error('actedOnBehalfOf requires "delegate" and "responsible"')
            doc.actedOnBehalfOf(delegate, responsible, attrs)
            relationCount++
            break
          }
          case 'hadMember': {
            const { collection, entity, ...attrs } = rest as { collection?: string; entity?: string } & Record<string, unknown>
            if (!collection || !entity) throw new Error('hadMember requires "collection" and "entity"')
            doc.hadMember(collection, entity, attrs)
            relationCount++
            break
          }
          case 'wasInformedBy': {
            const { informed, informant, ...attrs } = rest as { informed?: string; informant?: string } & Record<string, unknown>
            if (!informed || !informant) throw new Error('wasInformedBy requires "informed" and "informant"')
            doc.wasInformedBy(informed, informant, attrs)
            relationCount++
            break
          }
        }
      } catch (err) {
        errors.push(`relations[${i}]: ${(err as Error).message}`)
      }
    }
  }

  if (errors.length > 0) {
    throw new Error(`Invalid relations:\n${errors.join('\n')}`)
  }

  const result: ConstructResult = {
    document: doc.serialize('prov-json'),
    stats: {
      entities: doc.entities.size,
      activities: doc.activities.size,
      agents: doc.agents.size,
      relations: relationCount,
    },
  }

  // Optional validation
  if (input.validate) {
    const validation = doc.validate()
    result.valid = validation.valid
    if (!validation.valid) {
      result.violations = validation.violations.map(v => ({
        constraint: v.constraint,
        message: v.message,
      }))
    }
  }

  return result
}
