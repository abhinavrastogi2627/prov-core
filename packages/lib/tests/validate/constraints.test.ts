import { describe, it, expect, beforeEach } from 'vitest'
import { ProvDocument, _resetBlankNodeCounter } from '../../src/model/index.js'

beforeEach(() => {
  _resetBlankNodeCounter()
})

describe('PROV-CONSTRAINTS Validator', () => {
  describe('valid documents', () => {
    it('validates empty document', () => {
      const doc = new ProvDocument()
      const result = doc.validate()
      expect(result.valid).toBe(true)
      expect(result.violations).toEqual([])
    })

    it('validates simple valid document', () => {
      const doc = new ProvDocument()
      doc.entity('ex:data')
      doc.activity('ex:process')
      doc.agent('ex:user')
      doc.wasGeneratedBy('ex:data', 'ex:process')
      doc.wasAssociatedWith('ex:process', 'ex:user')
      const result = doc.validate()
      expect(result.valid).toBe(true)
      expect(result.violations).toEqual([])
    })

    it('validates complex ML training lineage', () => {
      const doc = new ProvDocument()
      doc.entity('ex:raw', { type: 'Dataset' })
      doc.entity('ex:curated', { type: 'Dataset' })
      doc.entity('ex:model', { type: 'Model' })
      doc.activity('ex:curation', {
        startTime: '2026-05-01T00:00:00Z',
        endTime: '2026-05-10T00:00:00Z',
      })
      doc.activity('ex:training', {
        startTime: '2026-05-15T00:00:00Z',
        endTime: '2026-05-20T00:00:00Z',
      })
      doc.agent('ex:team', { type: 'Organization' })
      doc.wasGeneratedBy('ex:curated', 'ex:curation')
      doc.wasGeneratedBy('ex:model', 'ex:training')
      doc.used('ex:curation', 'ex:raw')
      doc.used('ex:training', 'ex:curated')
      doc.wasDerivedFrom('ex:curated', 'ex:raw')
      doc.wasDerivedFrom('ex:model', 'ex:curated')
      doc.wasAssociatedWith('ex:curation', 'ex:team')

      const result = doc.validate()
      expect(result.valid).toBe(true)
      expect(result.violations).toEqual([])
    })

    it('allows entity to also be an agent (not disjoint)', () => {
      const doc = new ProvDocument()
      doc.entity('ex:software', { type: 'SoftwareAgent' })
      doc.agent('ex:software', { type: 'SoftwareAgent' })
      const result = doc.validate()
      expect(result.valid).toBe(true)
    })

    it('allows activity to also be an agent', () => {
      const doc = new ProvDocument()
      doc.activity('ex:daemon')
      doc.agent('ex:daemon')
      const result = doc.validate()
      expect(result.valid).toBe(true)
    })

    it('returns stats about checked elements', () => {
      const doc = new ProvDocument()
      doc.entity('ex:e1')
      doc.entity('ex:e2')
      doc.activity('ex:a1')
      doc.agent('ex:ag1')
      doc.wasGeneratedBy('ex:e1', 'ex:a1')
      doc.used('ex:a1', 'ex:e2')
      doc.wasDerivedFrom('ex:e1', 'ex:e2')

      const result = doc.validate()
      expect(result.stats).toEqual({
        entities: 2,
        activities: 1,
        agents: 1,
        relations: 3,
      })
    })
  })

  describe('type constraints (Section 6.1)', () => {
    it('detects entity-activity type conflict', () => {
      const doc = new ProvDocument()
      doc.entity('ex:thing', { type: 'Dataset' })
      doc.activity('ex:thing', { startTime: '2026-01-01T00:00:00Z' })

      const result = doc.validate()
      expect(result.valid).toBe(false)
      expect(result.violations).toHaveLength(1)
      expect(result.violations[0].constraint).toBe('type-disjointness')
      expect(result.violations[0].section).toBe('6.1')
      expect(result.violations[0].severity).toBe('error')
      expect(result.violations[0].elements).toContain('ex:thing')
    })

    it('detects multiple type conflicts', () => {
      const doc = new ProvDocument()
      doc.entity('ex:a')
      doc.activity('ex:a')
      doc.entity('ex:b')
      doc.activity('ex:b')

      const result = doc.validate()
      expect(result.valid).toBe(false)
      expect(result.violations).toHaveLength(2)
    })
  })

  describe('ordering constraints (Section 6.3)', () => {
    it('detects activity with startTime after endTime', () => {
      const doc = new ProvDocument()
      doc.activity('ex:process', {
        startTime: '2026-05-20T00:00:00Z',
        endTime: '2026-05-15T00:00:00Z',
      })

      const result = doc.validate()
      expect(result.valid).toBe(false)
      expect(result.violations).toHaveLength(1)
      expect(result.violations[0].constraint).toBe('activity-ordering')
      expect(result.violations[0].section).toBe('6.3')
      expect(result.violations[0].elements).toContain('ex:process')
    })

    it('accepts activity with equal start and end times', () => {
      const doc = new ProvDocument()
      doc.activity('ex:instant', {
        startTime: '2026-05-15T12:00:00Z',
        endTime: '2026-05-15T12:00:00Z',
      })
      const result = doc.validate()
      expect(result.valid).toBe(true)
    })

    it('skips ordering check when times are missing', () => {
      const doc = new ProvDocument()
      doc.activity('ex:process')
      doc.activity('ex:another', { startTime: '2026-01-01T00:00:00Z' })
      const result = doc.validate()
      expect(result.valid).toBe(true)
    })

    it('detects generation before activity start', () => {
      const doc = new ProvDocument()
      doc.entity('ex:output')
      doc.activity('ex:process', {
        startTime: '2026-05-15T10:00:00Z',
        endTime: '2026-05-15T12:00:00Z',
      })
      doc.wasGeneratedBy('ex:output', 'ex:process', {
        time: '2026-05-15T09:00:00Z',
      })

      const result = doc.validate()
      expect(result.valid).toBe(false)
      expect(result.violations[0].constraint).toBe('generation-within-activity')
      expect(result.violations[0].elements).toContain('ex:output')
      expect(result.violations[0].elements).toContain('ex:process')
    })

    it('detects generation after activity end', () => {
      const doc = new ProvDocument()
      doc.entity('ex:output')
      doc.activity('ex:process', {
        startTime: '2026-05-15T10:00:00Z',
        endTime: '2026-05-15T12:00:00Z',
      })
      doc.wasGeneratedBy('ex:output', 'ex:process', {
        time: '2026-05-15T13:00:00Z',
      })

      const result = doc.validate()
      expect(result.valid).toBe(false)
      expect(result.violations[0].constraint).toBe('generation-within-activity')
    })

    it('detects usage before activity start', () => {
      const doc = new ProvDocument()
      doc.entity('ex:input')
      doc.activity('ex:process', {
        startTime: '2026-05-15T10:00:00Z',
        endTime: '2026-05-15T12:00:00Z',
      })
      doc.used('ex:process', 'ex:input', {
        time: '2026-05-15T09:00:00Z',
      })

      const result = doc.validate()
      expect(result.valid).toBe(false)
      expect(result.violations[0].constraint).toBe('usage-within-activity')
    })

    it('detects usage after activity end', () => {
      const doc = new ProvDocument()
      doc.entity('ex:input')
      doc.activity('ex:process', {
        startTime: '2026-05-15T10:00:00Z',
        endTime: '2026-05-15T12:00:00Z',
      })
      doc.used('ex:process', 'ex:input', {
        time: '2026-05-15T13:00:00Z',
      })

      const result = doc.validate()
      expect(result.valid).toBe(false)
      expect(result.violations[0].constraint).toBe('usage-within-activity')
    })

    it('accepts generation/usage within activity interval', () => {
      const doc = new ProvDocument()
      doc.entity('ex:input')
      doc.entity('ex:output')
      doc.activity('ex:process', {
        startTime: '2026-05-15T10:00:00Z',
        endTime: '2026-05-15T12:00:00Z',
      })
      doc.used('ex:process', 'ex:input', { time: '2026-05-15T10:30:00Z' })
      doc.wasGeneratedBy('ex:output', 'ex:process', { time: '2026-05-15T11:30:00Z' })

      const result = doc.validate()
      expect(result.valid).toBe(true)
    })

    it('skips time checks when activity has no times', () => {
      const doc = new ProvDocument()
      doc.entity('ex:output')
      doc.activity('ex:process')
      doc.wasGeneratedBy('ex:output', 'ex:process', {
        time: '2026-05-15T09:00:00Z',
      })

      const result = doc.validate()
      expect(result.valid).toBe(true)
    })
  })

  describe('impossibility constraints (Section 6.4)', () => {
    it('detects direct self-derivation cycle', () => {
      const doc = new ProvDocument()
      doc.entity('ex:a')
      doc.wasDerivedFrom('ex:a', 'ex:a')

      const result = doc.validate()
      expect(result.valid).toBe(false)
      expect(result.violations.some(v => v.constraint === 'derivation-cycle')).toBe(true)
    })

    it('detects indirect derivation cycle (A → B → A)', () => {
      const doc = new ProvDocument()
      doc.entity('ex:a')
      doc.entity('ex:b')
      doc.wasDerivedFrom('ex:a', 'ex:b')
      doc.wasDerivedFrom('ex:b', 'ex:a')

      const result = doc.validate()
      expect(result.valid).toBe(false)
      const cycleViolation = result.violations.find(v => v.constraint === 'derivation-cycle')!
      expect(cycleViolation).toBeDefined()
      expect(cycleViolation.elements).toContain('ex:a')
      expect(cycleViolation.elements).toContain('ex:b')
    })

    it('detects long derivation cycle (A → B → C → A)', () => {
      const doc = new ProvDocument()
      doc.entity('ex:a')
      doc.entity('ex:b')
      doc.entity('ex:c')
      doc.wasDerivedFrom('ex:a', 'ex:b')
      doc.wasDerivedFrom('ex:b', 'ex:c')
      doc.wasDerivedFrom('ex:c', 'ex:a')

      const result = doc.validate()
      expect(result.valid).toBe(false)
      expect(result.violations.some(v => v.constraint === 'derivation-cycle')).toBe(true)
    })

    it('accepts valid derivation chain (no cycle)', () => {
      const doc = new ProvDocument()
      doc.entity('ex:a')
      doc.entity('ex:b')
      doc.entity('ex:c')
      doc.wasDerivedFrom('ex:a', 'ex:b')
      doc.wasDerivedFrom('ex:b', 'ex:c')

      const result = doc.validate()
      expect(result.valid).toBe(true)
    })

    it('accepts diamond derivation (not a cycle)', () => {
      const doc = new ProvDocument()
      doc.entity('ex:a')
      doc.entity('ex:b')
      doc.entity('ex:c')
      doc.entity('ex:d')
      doc.wasDerivedFrom('ex:a', 'ex:b')
      doc.wasDerivedFrom('ex:a', 'ex:c')
      doc.wasDerivedFrom('ex:b', 'ex:d')
      doc.wasDerivedFrom('ex:c', 'ex:d')

      const result = doc.validate()
      expect(result.valid).toBe(true)
    })
  })

  describe('multiple constraint violations', () => {
    it('reports all violations at once', () => {
      const doc = new ProvDocument()
      // Type conflict
      doc.entity('ex:conflict')
      doc.activity('ex:conflict', {
        startTime: '2026-05-20T00:00:00Z',
        endTime: '2026-05-15T00:00:00Z', // also ordering violation
      })
      // Derivation cycle
      doc.entity('ex:a')
      doc.entity('ex:b')
      doc.wasDerivedFrom('ex:a', 'ex:b')
      doc.wasDerivedFrom('ex:b', 'ex:a')

      const result = doc.validate()
      expect(result.valid).toBe(false)
      // Should have type + ordering + cycle violations
      expect(result.violations.length).toBeGreaterThanOrEqual(3)
      const types = result.violations.map(v => v.constraint)
      expect(types).toContain('type-disjointness')
      expect(types).toContain('activity-ordering')
      expect(types).toContain('derivation-cycle')
    })
  })

  describe('collection constraints', () => {
    it('accepts a collection with members', () => {
      const doc = new ProvDocument()
      doc.collection('ex:pack')
      doc.entity('ex:item')
      doc.hadMember('ex:pack', 'ex:item')

      const result = doc.validate()
      expect(result.valid).toBe(true)
      expect(result.violations).toEqual([])
    })

    it('accepts an empty collection with no members', () => {
      const doc = new ProvDocument()
      doc.emptyCollection('ex:nothing')

      expect(doc.validate().valid).toBe(true)
    })

    it('rejects a member of an empty collection', () => {
      const doc = new ProvDocument()
      doc.emptyCollection('ex:nothing')
      doc.hadMember('ex:nothing', 'ex:item')

      const result = doc.validate()
      expect(result.valid).toBe(false)
      const violation = result.violations.find(v => v.constraint === 'empty-collection-membership')
      expect(violation).toBeDefined()
      expect(violation!.section).toBe('6.4')
      expect(violation!.elements).toEqual(['ex:nothing', 'ex:item'])
    })

    it('counts memberships in the relation stats', () => {
      const doc = new ProvDocument()
      doc.hadMember('ex:pack', 'ex:a')
      doc.hadMember('ex:pack', 'ex:b')

      expect(doc.validate().stats.relations).toBe(2)
    })

    it('does not object to a membership whose collection is undeclared', () => {
      // PROV infers that the collection side of hadMember is a collection;
      // leaving the type off is not an error.
      const doc = new ProvDocument()
      doc.hadMember('ex:pack', 'ex:item')

      expect(doc.validate().valid).toBe(true)
    })
  })

  describe('invalidation constraints', () => {
    it('accepts an entity generated, used, then invalidated in order', () => {
      const doc = new ProvDocument()
      doc.entity('ex:claim')
      doc.activity('ex:assert', { startTime: '2026-08-01T00:00:00Z', endTime: '2026-08-01T01:00:00Z' })
      doc.activity('ex:read', { startTime: '2026-08-02T00:00:00Z', endTime: '2026-08-02T01:00:00Z' })
      doc.activity('ex:retract', { startTime: '2026-08-03T00:00:00Z', endTime: '2026-08-03T01:00:00Z' })
      doc.wasGeneratedBy('ex:claim', 'ex:assert', { time: '2026-08-01T00:30:00Z' })
      doc.used('ex:read', 'ex:claim', { time: '2026-08-02T00:30:00Z' })
      doc.wasInvalidatedBy('ex:claim', 'ex:retract', { time: '2026-08-03T00:30:00Z' })

      const result = doc.validate()
      expect(result.valid).toBe(true)
      expect(result.violations).toEqual([])
    })

    it('counts invalidations in the relation stats', () => {
      const doc = new ProvDocument()
      doc.wasInvalidatedBy('ex:claim', 'ex:retract')

      expect(doc.validate().stats.relations).toBe(1)
    })

    it('rejects an invalidation before the start of its activity', () => {
      const doc = new ProvDocument()
      doc.activity('ex:retract', { startTime: '2026-08-03T00:00:00Z', endTime: '2026-08-03T01:00:00Z' })
      doc.wasInvalidatedBy('ex:claim', 'ex:retract', { time: '2026-08-02T00:00:00Z' })

      const result = doc.validate()
      expect(result.valid).toBe(false)
      expect(result.violations.map(v => v.constraint)).toContain('invalidation-within-activity')
    })

    it('rejects an invalidation after the end of its activity', () => {
      const doc = new ProvDocument()
      doc.activity('ex:retract', { startTime: '2026-08-03T00:00:00Z', endTime: '2026-08-03T01:00:00Z' })
      doc.wasInvalidatedBy('ex:claim', 'ex:retract', { time: '2026-08-04T00:00:00Z' })

      const result = doc.validate()
      expect(result.valid).toBe(false)
      expect(result.violations.map(v => v.constraint)).toContain('invalidation-within-activity')
    })

    it('rejects an entity invalidated before it was generated', () => {
      const doc = new ProvDocument()
      doc.wasGeneratedBy('ex:claim', 'ex:assert', { time: '2026-08-03T00:00:00Z' })
      doc.wasInvalidatedBy('ex:claim', 'ex:retract', { time: '2026-08-01T00:00:00Z' })

      const result = doc.validate()
      expect(result.valid).toBe(false)
      const violation = result.violations.find(v => v.constraint === 'generation-precedes-invalidation')
      expect(violation).toBeDefined()
      expect(violation!.section).toBe('6.3')
      expect(violation!.elements).toContain('ex:claim')
    })

    it('rejects an entity used after it was invalidated', () => {
      const doc = new ProvDocument()
      doc.wasInvalidatedBy('ex:claim', 'ex:retract', { time: '2026-08-01T00:00:00Z' })
      doc.used('ex:later-run', 'ex:claim', { time: '2026-08-05T00:00:00Z' })

      const result = doc.validate()
      expect(result.valid).toBe(false)
      const violation = result.violations.find(v => v.constraint === 'usage-precedes-invalidation')
      expect(violation).toBeDefined()
      expect(violation!.elements).toContain('ex:later-run')
    })

    it('rejects the same entity invalidated twice by one activity', () => {
      const doc = new ProvDocument()
      doc.wasInvalidatedBy('ex:claim', 'ex:retract', { time: '2026-08-01T00:00:00Z' })
      doc.wasInvalidatedBy('ex:claim', 'ex:retract', { time: '2026-08-02T00:00:00Z' })

      const result = doc.validate()
      expect(result.valid).toBe(false)
      const violation = result.violations.find(v => v.constraint === 'unique-invalidation')
      expect(violation).toBeDefined()
      expect(violation!.section).toBe('6.2')
    })

    it('accepts distinct entities invalidated by the same activity', () => {
      const doc = new ProvDocument()
      doc.wasInvalidatedBy('ex:claim-a', 'ex:retract')
      doc.wasInvalidatedBy('ex:claim-b', 'ex:retract')

      expect(doc.validate().valid).toBe(true)
    })

    it('skips ordering checks when times are not recorded', () => {
      // PROV's inferred event ordering is not computed — only explicit times
      // are compared, so an untimed document raises nothing.
      const doc = new ProvDocument()
      doc.wasGeneratedBy('ex:claim', 'ex:assert')
      doc.wasInvalidatedBy('ex:claim', 'ex:retract')
      doc.used('ex:later-run', 'ex:claim')

      expect(doc.validate().valid).toBe(true)
    })
  })
})
