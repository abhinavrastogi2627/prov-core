import { describe, it, expect, beforeEach } from 'vitest'
import { ProvDocument, _resetBlankNodeCounter } from '../../src/model/index.js'

beforeEach(() => {
  _resetBlankNodeCounter()
})

describe('ProvDocument', () => {
  it('creates an empty document', () => {
    const doc = new ProvDocument()
    expect(doc.entities.size).toBe(0)
    expect(doc.activities.size).toBe(0)
    expect(doc.agents.size).toBe(0)
  })

  it('adds an entity with attributes', () => {
    const doc = new ProvDocument()
    const e = doc.entity('ex:dataset', { type: 'Dataset', label: 'My Dataset' })
    expect(e.id).toBe('ex:dataset')
    expect(e.type).toBe('Dataset')
    expect(e.label).toBe('My Dataset')
    expect(doc.entities.size).toBe(1)
    expect(doc.getEntity('ex:dataset')).toBe(e)
  })

  it('merges attributes when entity added twice', () => {
    const doc = new ProvDocument()
    doc.entity('ex:dataset', { type: 'Dataset' })
    doc.entity('ex:dataset', { label: 'Updated' })
    expect(doc.entities.size).toBe(1)
    const e = doc.getEntity('ex:dataset')!
    expect(e.type).toBe('Dataset')
    expect(e.label).toBe('Updated')
  })

  it('adds an activity with start/end times', () => {
    const doc = new ProvDocument()
    const a = doc.activity('ex:training', {
      startTime: '2026-05-15T00:00:00Z',
      endTime: '2026-05-20T12:00:00Z',
    })
    expect(a.id).toBe('ex:training')
    expect(a.startTime).toBe('2026-05-15T00:00:00Z')
    expect(a.endTime).toBe('2026-05-20T12:00:00Z')
    expect(doc.activities.size).toBe(1)
  })

  it('adds an agent', () => {
    const doc = new ProvDocument()
    const ag = doc.agent('ex:researcher', { type: 'Person' })
    expect(ag.id).toBe('ex:researcher')
    expect(ag.type).toBe('Person')
    expect(doc.agents.size).toBe(1)
  })

  it('records wasGeneratedBy relation', () => {
    const doc = new ProvDocument()
    const e = doc.entity('ex:report')
    const a = doc.activity('ex:analysis')
    const gen = doc.wasGeneratedBy(e, a)
    expect(gen.entity).toBe('ex:report')
    expect(gen.activity).toBe('ex:analysis')
    expect(doc.generations.size).toBe(1)
  })

  it('records used relation', () => {
    const doc = new ProvDocument()
    const a = doc.activity('ex:training')
    const e = doc.entity('ex:dataset')
    const usage = doc.used(a, e)
    expect(usage.activity).toBe('ex:training')
    expect(usage.entity).toBe('ex:dataset')
    expect(doc.usages.size).toBe(1)
  })

  it('records wasDerivedFrom relation', () => {
    const doc = new ProvDocument()
    const summary = doc.entity('ex:summary')
    const paper = doc.entity('ex:paper')
    const deriv = doc.wasDerivedFrom(summary, paper)
    expect(deriv.generatedEntity).toBe('ex:summary')
    expect(deriv.usedEntity).toBe('ex:paper')
    expect(doc.derivations.size).toBe(1)
  })

  it('records wasAttributedTo relation', () => {
    const doc = new ProvDocument()
    const e = doc.entity('ex:model')
    const ag = doc.agent('ex:lab')
    const attr = doc.wasAttributedTo(e, ag)
    expect(attr.entity).toBe('ex:model')
    expect(attr.agent).toBe('ex:lab')
    expect(doc.attributions.size).toBe(1)
  })

  it('records wasAssociatedWith relation', () => {
    const doc = new ProvDocument()
    const a = doc.activity('ex:training')
    const ag = doc.agent('ex:researcher')
    const assoc = doc.wasAssociatedWith(a, ag)
    expect(assoc.activity).toBe('ex:training')
    expect(assoc.agent).toBe('ex:researcher')
    expect(doc.associations.size).toBe(1)
  })

  it('records actedOnBehalfOf relation', () => {
    const doc = new ProvDocument()
    const contractor = doc.agent('ex:contractor')
    const org = doc.agent('ex:org')
    const deleg = doc.actedOnBehalfOf(contractor, org)
    expect(deleg.delegate).toBe('ex:contractor')
    expect(deleg.responsible).toBe('ex:org')
    expect(doc.delegations.size).toBe(1)
  })

  it('records wasInformedBy relation', () => {
    const doc = new ProvDocument()
    const review = doc.activity('ex:review')
    const audit = doc.activity('ex:audit')
    const comm = doc.wasInformedBy(review, audit)
    expect(comm.informed).toBe('ex:review')
    expect(comm.informant).toBe('ex:audit')
    expect(doc.communications.size).toBe(1)
  })

  it('accepts string IDs for relations', () => {
    const doc = new ProvDocument()
    doc.wasGeneratedBy('ex:report', 'ex:analysis')
    expect(doc.generations.size).toBe(1)
    const gen = [...doc.generations.values()][0]
    expect(gen.entity).toBe('ex:report')
    expect(gen.activity).toBe('ex:analysis')
  })

  it('creates a bundle', () => {
    const doc = new ProvDocument()
    const b = doc.bundle('ex:bundle1')
    expect(b.id).toBe('ex:bundle1')
    expect(doc.bundles.size).toBe(1)

    b.entity('ex:data', { type: 'Dataset' })
    b.activity('ex:process')
    b.wasGeneratedBy('ex:data', 'ex:process')

    expect(b.entities.size).toBe(1)
    expect(b.activities.size).toBe(1)
    expect(b.generations.size).toBe(1)
  })

  it('returns same bundle when created twice', () => {
    const doc = new ProvDocument()
    const b1 = doc.bundle('ex:bundle1')
    const b2 = doc.bundle('ex:bundle1')
    expect(b1).toBe(b2)
  })

  it('manages namespaces and prefixes', () => {
    const doc = new ProvDocument()
    doc.addPrefix('ex', 'http://example.org/')
    doc.addPrefix('prov', 'http://www.w3.org/ns/prov#')
    doc.setDefaultNamespace('http://default.example.org/')

    expect(doc.namespaces.get('ex')).toBe('http://example.org/')
    expect(doc.namespaces.get('prov')).toBe('http://www.w3.org/ns/prov#')
    expect(doc.defaultNamespace).toBe('http://default.example.org/')
  })

  it('builds a complex ML training lineage', () => {
    const doc = new ProvDocument()
    doc.addPrefix('ex', 'http://example.org/')

    // Entities
    const rawData = doc.entity('ex:raw-dataset', { type: 'Dataset', source: 'CommonCrawl' })
    const curated = doc.entity('ex:curated-dataset', { type: 'Dataset' })
    const model = doc.entity('ex:fine-tuned-model', { type: 'Model', framework: 'PyTorch' })

    // Activities
    const curation = doc.activity('ex:data-curation', {
      startTime: '2026-05-01T09:00:00Z',
      endTime: '2026-05-10T18:00:00Z',
    })
    const training = doc.activity('ex:training-run', {
      startTime: '2026-05-15T00:00:00Z',
      endTime: '2026-05-20T12:00:00Z',
    })

    // Agents
    const team = doc.agent('ex:ml-team', { type: 'Organization' })
    const provider = doc.agent('ex:commoncrawl', { type: 'Organization' })

    // Relations
    doc.wasGeneratedBy(curated, curation)
    doc.wasGeneratedBy(model, training)
    doc.used(curation, rawData)
    doc.used(training, curated)
    doc.wasDerivedFrom(curated, rawData)
    doc.wasDerivedFrom(model, curated)
    doc.wasAttributedTo(rawData, provider)
    doc.wasAssociatedWith(curation, team)
    doc.wasAssociatedWith(training, team)

    // Verify
    expect(doc.entities.size).toBe(3)
    expect(doc.activities.size).toBe(2)
    expect(doc.agents.size).toBe(2)
    expect(doc.generations.size).toBe(2)
    expect(doc.usages.size).toBe(2)
    expect(doc.derivations.size).toBe(2)
    expect(doc.attributions.size).toBe(1)
    expect(doc.associations.size).toBe(2)
  })

  describe('collections', () => {
    it('creates a collection as an entity typed prov:Collection', () => {
      const doc = new ProvDocument()
      const pack = doc.collection('ex:pack', { label: 'Release 3' })

      expect(doc.entities.size).toBe(1)
      expect(pack.getAttribute('type')).toBe('prov:Collection')
      expect(pack.getAttribute('label')).toBe('Release 3')
      expect(pack.isCollection).toBe(true)
    })

    it('creates an empty collection', () => {
      const doc = new ProvDocument()
      const empty = doc.emptyCollection('ex:nothing')

      expect(empty.getAttribute('type')).toBe('prov:EmptyCollection')
      expect(empty.isCollection).toBe(true)
    })

    it('names the members of a collection, in order', () => {
      const doc = new ProvDocument()
      doc.collection('ex:pack')
      doc.entity('ex:a')
      doc.entity('ex:b')
      doc.hadMember('ex:pack', 'ex:a')
      doc.hadMember('ex:pack', 'ex:b')

      expect(doc.memberships.size).toBe(2)
      expect(doc.getMembers('ex:pack')).toEqual(['ex:a', 'ex:b'])
      expect(doc.getMembers('ex:other')).toEqual([])
    })

    it('accepts element instances as well as IDs', () => {
      const doc = new ProvDocument()
      const pack = doc.collection('ex:pack')
      const item = doc.entity('ex:item')
      const membership = doc.hadMember(pack, item)

      expect(membership.collection).toBe('ex:pack')
      expect(membership.entity).toBe('ex:item')
    })

    it('describes who assembled a collection and out of what', () => {
      // The question the collection exists to make askable: the container as a
      // thing in its own right, with its own provenance.
      const doc = new ProvDocument()
      doc.collection('ex:pack')
      doc.activity('ex:export', { endTime: '2026-08-21T12:00:00Z' })
      doc.agent('ex:curator')
      doc.hadMember('ex:pack', 'ex:memory-1')
      doc.hadMember('ex:pack', 'ex:memory-2')
      doc.wasGeneratedBy('ex:pack', 'ex:export', { time: '2026-08-21T12:00:00Z' })
      doc.wasAttributedTo('ex:pack', 'ex:curator')

      expect(doc.getMembers('ex:pack')).toEqual(['ex:memory-1', 'ex:memory-2'])
      expect([...doc.generations.values()][0].entity).toBe('ex:pack')
      expect([...doc.attributions.values()][0].agent).toBe('ex:curator')
    })

    it('lets a collection be a member of another collection', () => {
      const doc = new ProvDocument()
      doc.collection('ex:outer')
      doc.collection('ex:inner')
      doc.hadMember('ex:outer', 'ex:inner')
      doc.hadMember('ex:inner', 'ex:leaf')

      expect(doc.getMembers('ex:outer')).toEqual(['ex:inner'])
      expect(doc.getMembers('ex:inner')).toEqual(['ex:leaf'])
    })

    it('keeps a domain type the caller already set', () => {
      const doc = new ProvDocument()
      const pack = doc.collection('ex:pack', { 'type': 'ex:MemoryPack' })

      expect(pack.getAttribute('type')).toEqual(['ex:MemoryPack', 'prov:Collection'])
      expect(pack.isCollection).toBe(true)
    })

    it('marks an entity that already exists as a collection', () => {
      const doc = new ProvDocument()
      doc.entity('ex:pack', { 'type': 'ex:MemoryPack' })
      doc.collection('ex:pack')

      expect(doc.getEntity('ex:pack')!.getAttribute('type')).toEqual(['ex:MemoryPack', 'prov:Collection'])
    })

    it('does not add the collection type twice', () => {
      const doc = new ProvDocument()
      doc.collection('ex:pack')
      doc.collection('ex:pack', { label: 'Release 3' })

      const pack = doc.getEntity('ex:pack')!
      expect(pack.getAttribute('type')).toBe('prov:Collection')
      expect(pack.getAttribute('label')).toBe('Release 3')
    })

    it('recognises a prov:type given as a list', () => {
      const doc = new ProvDocument()
      const pack = doc.entity('ex:pack', { 'prov:type': ['ex:Pack', 'prov:Collection'] })

      expect(pack.hasType('prov:Collection')).toBe(true)
      expect(pack.hasType('ex:Pack')).toBe(true)
      expect(pack.hasType('prov:EmptyCollection')).toBe(false)
      expect(pack.isCollection).toBe(true)
    })

    it('does not treat an ordinary entity as a collection', () => {
      const doc = new ProvDocument()
      expect(doc.entity('ex:plain', { 'prov:type': 'Dataset' }).isCollection).toBe(false)
      expect(doc.entity('ex:bare').isCollection).toBe(false)
    })

    it('records memberships inside a bundle', () => {
      const doc = new ProvDocument()
      const bundle = doc.bundle('ex:record')
      bundle.collection('ex:pack')
      bundle.hadMember('ex:pack', 'ex:item')

      expect(bundle.memberships.size).toBe(1)
      expect(bundle.getMembers('ex:pack')).toEqual(['ex:item'])
      expect(bundle.getEntity('ex:pack')!.isCollection).toBe(true)
    })
  })

  describe('invalidation', () => {
    it('records that an entity was invalidated by an activity', () => {
      const doc = new ProvDocument()
      doc.entity('ex:claim')
      doc.activity('ex:retraction')
      const invalidation = doc.wasInvalidatedBy('ex:claim', 'ex:retraction', {
        time: '2026-08-21T12:00:00Z',
      })

      expect(doc.invalidations.size).toBe(1)
      expect(invalidation.entity).toBe('ex:claim')
      expect(invalidation.activity).toBe('ex:retraction')
      expect(invalidation.time).toBe('2026-08-21T12:00:00Z')
    })

    it('accepts element instances as well as IDs', () => {
      const doc = new ProvDocument()
      const claim = doc.entity('ex:claim')
      const retraction = doc.activity('ex:retraction')
      const invalidation = doc.wasInvalidatedBy(claim, retraction)

      expect(invalidation.entity).toBe('ex:claim')
      expect(invalidation.activity).toBe('ex:retraction')
    })

    it('tells a withdrawn entity from one that was never invalidated', () => {
      const doc = new ProvDocument()
      doc.entity('ex:withdrawn')
      doc.entity('ex:current')
      doc.wasInvalidatedBy('ex:withdrawn', 'ex:retraction', { time: '2026-08-21T12:00:00Z' })

      expect(doc.getInvalidation('ex:withdrawn')?.time).toBe('2026-08-21T12:00:00Z')
      expect(doc.getInvalidation('ex:current')).toBeUndefined()
      expect(doc.getInvalidation('ex:never-mentioned')).toBeUndefined()
    })

    it('keeps an invalidated entity in the document', () => {
      // A withdrawn record still has to be readable — that is the point of
      // recording the invalidation rather than deleting the statement.
      const doc = new ProvDocument()
      doc.entity('ex:claim', { 'prov:type': 'Assertion' })
      doc.wasInvalidatedBy('ex:claim', 'ex:retraction')

      expect(doc.getEntity('ex:claim')!.getAttribute('prov:type')).toBe('Assertion')
    })

    it('records invalidations inside a bundle', () => {
      const doc = new ProvDocument()
      const bundle = doc.bundle('ex:record')
      bundle.entity('ex:claim')
      bundle.wasInvalidatedBy('ex:claim', 'ex:retraction', { time: '2026-08-21T12:00:00Z' })

      expect(bundle.invalidations.size).toBe(1)
      expect(bundle.getInvalidation('ex:claim')?.time).toBe('2026-08-21T12:00:00Z')
    })
  })
})
