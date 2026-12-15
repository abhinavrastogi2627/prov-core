import { describe, it, expect, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { ProvDocument, _resetBlankNodeCounter } from '../../src/model/index.js'

const fixtures = resolve(dirname(fileURLToPath(import.meta.url)), '../fixtures')

beforeEach(() => {
  _resetBlankNodeCounter()
})

function parse(json: string): Record<string, any> {
  return JSON.parse(json)
}

/** The node for one subject in a serialized document */
function nodeFor(json: string, id: string): Record<string, any> {
  const node = parse(json)['@graph'].find((n: any) => n['@id'] === id)
  expect(node, `no node for ${id}`).toBeDefined()
  return node
}

function roundTrip(doc: ProvDocument): ProvDocument {
  return ProvDocument.deserialize(doc.serialize('json-ld'), 'json-ld')
}

function only<T>(relations: ReadonlyMap<string, T>): T {
  expect(relations.size).toBe(1)
  return [...relations.values()][0]
}

describe('JSON-LD', () => {
  describe('document shape', () => {
    it('puts a @context and a flat @graph at the top level', () => {
      const doc = new ProvDocument()
      doc.addPrefix('ex', 'http://example.org/')
      doc.entity('ex:d')

      const parsed = parse(doc.serialize('json-ld'))
      expect(parsed['@context'].ex).toBe('http://example.org/')
      expect(parsed['@context'].prov).toBe('http://www.w3.org/ns/prov#')
      expect(Array.isArray(parsed['@graph'])).toBe(true)
    })

    it('does not make the top level a named graph', () => {
      // An @id or @type beside the top-level @graph turns the whole document
      // into a named graph, and an ordinary parse then sees the wrapper
      // instead of the contents — sixty statements read as three.
      const doc = new ProvDocument()
      doc.entity('ex:d')
      doc.bundle('ex:b').entity('ex:inner')

      const parsed = parse(doc.serialize('json-ld'))
      expect(parsed['@id']).toBeUndefined()
      expect(parsed['@type']).toBeUndefined()
      expect(Object.keys(parsed).sort()).toEqual(['@context', '@graph'])
    })

    it('always declares the prefixes its own output uses', () => {
      const doc = new ProvDocument()
      doc.entity('ex:d', { label: 'x' })

      const context = parse(doc.serialize('json-ld'))['@context']
      expect(context.prov).toBeDefined()
      expect(context.rdfs).toBeDefined()
      expect(context.xsd).toBeDefined()
    })

    it('writes compact JSON when asked', () => {
      const doc = new ProvDocument()
      doc.entity('ex:d')
      expect(doc.serialize('json-ld', false)).not.toContain('\n')
    })
  })

  describe('elements', () => {
    it('types the three kinds with their PROV-O classes', () => {
      const doc = new ProvDocument()
      doc.entity('ex:e')
      doc.activity('ex:a')
      doc.agent('ex:g')

      const json = doc.serialize('json-ld')
      expect(nodeFor(json, 'ex:e')['@type']).toBe('prov:Entity')
      expect(nodeFor(json, 'ex:a')['@type']).toBe('prov:Activity')
      expect(nodeFor(json, 'ex:g')['@type']).toBe('prov:Agent')
    })

    it('maps the PROV-DM attributes onto their PROV-O properties', () => {
      // Checked against the reference implementation, not recalled: a label is
      // rdfs:label in PROV-O, and a location is prov:atLocation.
      const doc = new ProvDocument()
      doc.entity('ex:e', { label: 'A label', location: 'ex:shelf', value: 'v' })

      const node = nodeFor(doc.serialize('json-ld'), 'ex:e')
      expect(node['rdfs:label']).toBe('A label')
      expect(node['prov:atLocation']).toBe('ex:shelf')
      expect(node['prov:value']).toBe('v')
    })

    it('writes activity times as typed literals', () => {
      const doc = new ProvDocument()
      doc.activity('ex:a', { startTime: '2026-08-01T00:00:00Z', endTime: '2026-08-02T00:00:00Z' })

      const node = nodeFor(doc.serialize('json-ld'), 'ex:a')
      expect(node['prov:startedAtTime']).toEqual({ '@value': '2026-08-01T00:00:00Z', '@type': 'xsd:dateTime' })
      expect(node['prov:endedAtTime']).toEqual({ '@value': '2026-08-02T00:00:00Z', '@type': 'xsd:dateTime' })
    })

    it('adds a type that can stand as one to @type', () => {
      const doc = new ProvDocument()
      doc.entity('ex:e', { type: 'ex:Dataset' })
      expect(nodeFor(doc.serialize('json-ld'), 'ex:e')['@type']).toEqual(['prov:Entity', 'ex:Dataset'])
    })

    it('keeps a bare type as a literal rather than emitting malformed RDF', () => {
      // "Dataset" is not an IRI, so it cannot be the object of rdf:type. The
      // reference implementation emits it there anyway; this does not.
      const doc = new ProvDocument()
      doc.entity('ex:e', { type: 'Dataset' })

      const node = nodeFor(doc.serialize('json-ld'), 'ex:e')
      expect(node['@type']).toBe('prov:Entity')
      expect(node['prov:type']).toBe('Dataset')
    })

    it('passes a domain attribute through untouched', () => {
      const doc = new ProvDocument()
      doc.addPrefix('ex', 'http://example.org/')
      doc.entity('ex:e', { 'ex:size': '500GB', 'ex:count': 3 })

      const node = nodeFor(doc.serialize('json-ld'), 'ex:e')
      expect(node['ex:size']).toBe('500GB')
      expect(node['ex:count']).toBe(3)
    })

    it('refuses an attribute name that resolves to nothing', () => {
      const doc = new ProvDocument()
      doc.entity('ex:e', { size: '500GB' })
      expect(() => doc.serialize('json-ld')).toThrow(/"size".*no namespace prefix/s)
    })

    it('accepts bare names once a default namespace is declared', () => {
      const doc = new ProvDocument()
      doc.setDefaultNamespace('http://example.org/')
      doc.entity('d', { size: '500GB' })

      const parsed = parse(doc.serialize('json-ld'))
      expect(parsed['@context']['@vocab']).toBe('http://example.org/')
      expect(nodeFor(doc.serialize('json-ld'), 'd').size).toBe('500GB')
    })
  })

  describe('relations', () => {
    it('writes each relation as its PROV-O property', () => {
      const doc = new ProvDocument()
      doc.wasGeneratedBy('ex:e', 'ex:a')
      doc.used('ex:a', 'ex:in')
      doc.wasDerivedFrom('ex:e', 'ex:in')
      doc.wasAttributedTo('ex:e', 'ex:g')
      doc.wasAssociatedWith('ex:a', 'ex:g')
      doc.actedOnBehalfOf('ex:g', 'ex:boss')
      doc.wasInformedBy('ex:a', 'ex:prior')
      doc.wasInvalidatedBy('ex:e', 'ex:end')
      doc.hadMember('ex:pack', 'ex:e')

      const json = doc.serialize('json-ld')
      const e = nodeFor(json, 'ex:e')
      expect(e['prov:wasGeneratedBy']).toEqual({ '@id': 'ex:a' })
      expect(e['prov:wasDerivedFrom']).toEqual({ '@id': 'ex:in' })
      expect(e['prov:wasAttributedTo']).toEqual({ '@id': 'ex:g' })
      expect(e['prov:wasInvalidatedBy']).toEqual({ '@id': 'ex:end' })

      const a = nodeFor(json, 'ex:a')
      expect(a['prov:used']).toEqual({ '@id': 'ex:in' })
      expect(a['prov:wasAssociatedWith']).toEqual({ '@id': 'ex:g' })
      expect(a['prov:wasInformedBy']).toEqual({ '@id': 'ex:prior' })

      expect(nodeFor(json, 'ex:g')['prov:actedOnBehalfOf']).toEqual({ '@id': 'ex:boss' })
      expect(nodeFor(json, 'ex:pack')['prov:hadMember']).toEqual({ '@id': 'ex:e' })
    })

    it('writes a derivation subtype as its own property', () => {
      const doc = new ProvDocument()
      doc.wasDerivedFrom('ex:v2', 'ex:v1', { type: 'Revision' })
      doc.wasDerivedFrom('ex:q', 'ex:src', { type: 'Quotation' })
      doc.wasDerivedFrom('ex:p', 'ex:orig', { type: 'PrimarySource' })

      const json = doc.serialize('json-ld')
      expect(nodeFor(json, 'ex:v2')['prov:wasRevisionOf']).toEqual({ '@id': 'ex:v1' })
      expect(nodeFor(json, 'ex:q')['prov:wasQuotedFrom']).toEqual({ '@id': 'ex:src' })
      expect(nodeFor(json, 'ex:p')['prov:hadPrimarySource']).toEqual({ '@id': 'ex:orig' })
    })

    it('writes the plain property alongside the subtype', () => {
      // prov:wasRevisionOf is a subproperty of prov:wasDerivedFrom, so a
      // consumer without reasoning sees nothing unless both are stated. The
      // reference implementation reads the subtype alone as no derivation at
      // all — measured, not assumed.
      const doc = new ProvDocument()
      doc.wasDerivedFrom('ex:v2', 'ex:v1', { type: 'Revision' })

      const node = nodeFor(doc.serialize('json-ld'), 'ex:v2')
      expect(node['prov:wasRevisionOf']).toEqual({ '@id': 'ex:v1' })
      expect(node['prov:wasDerivedFrom']).toEqual({ '@id': 'ex:v1' })
    })

    it('reads the pair back as one derivation', () => {
      const doc = new ProvDocument()
      doc.wasDerivedFrom('ex:v2', 'ex:v1', { type: 'Revision' })

      const back = roundTrip(doc)
      expect(back.derivations.size).toBe(1)
      expect(only(back.derivations).type).toBe('Revision')
    })

    it.each([
      ['subtype first', ['prov:wasRevisionOf', 'prov:wasDerivedFrom']],
      ['plain first', ['prov:wasDerivedFrom', 'prov:wasRevisionOf']],
    ])('reads the pair as one derivation whichever order they appear, %s', (_name, order) => {
      const node: Record<string, unknown> = { '@id': 'ex:v2', '@type': 'prov:Entity' }
      for (const property of order) node[property] = { '@id': 'ex:v1' }
      const input = JSON.stringify({
        '@context': { prov: 'http://www.w3.org/ns/prov#' },
        '@graph': [node],
      })

      const doc = ProvDocument.deserialize(input, 'json-ld')
      expect(doc.derivations.size).toBe(1)
      expect(only(doc.derivations).type).toBe('Revision')
    })

    it('keeps a subtype PROV-O does not name, on the statement', () => {
      // It has no property of its own, so it belongs in the qualified node.
      // Putting it on the entity as a type would move it to the wrong subject.
      const doc = new ProvDocument()
      doc.wasDerivedFrom('ex:out', 'ex:in', { type: 'ex:Summarisation' })

      const node = nodeFor(doc.serialize('json-ld'), 'ex:out')
      expect(node['prov:type']).toBeUndefined()
      expect(node['prov:qualifiedDerivation']).toMatchObject({ type: 'ex:Summarisation' })
      expect(only(roundTrip(doc).derivations).type).toBe('ex:Summarisation')
    })

    it('keeps a subtype that comes with other detail', () => {
      const doc = new ProvDocument()
      doc.wasDerivedFrom('ex:v2', 'ex:v1', { type: 'Revision', activity: 'ex:edit' })

      const derivation = only(roundTrip(doc).derivations)
      expect(derivation.type).toBe('Revision')
      expect(derivation.activity).toBe('ex:edit')
    })

    it('carries a generation or invalidation time on the subject', () => {
      const doc = new ProvDocument()
      doc.wasGeneratedBy('ex:e', 'ex:a', { time: '2026-08-01T00:00:00Z' })
      doc.wasInvalidatedBy('ex:e', 'ex:end', { time: '2026-08-09T00:00:00Z' })

      const node = nodeFor(doc.serialize('json-ld'), 'ex:e')
      expect(node['prov:generatedAtTime']).toEqual({ '@value': '2026-08-01T00:00:00Z', '@type': 'xsd:dateTime' })
      expect(node['prov:invalidatedAtTime']).toEqual({ '@value': '2026-08-09T00:00:00Z', '@type': 'xsd:dateTime' })
    })

    it('moves detail a binary property cannot hold into a qualified node', () => {
      const doc = new ProvDocument()
      doc.used('ex:a', 'ex:in', { time: '2026-08-01T06:00:00Z' })
      doc.wasAssociatedWith('ex:a', 'ex:g', { plan: 'ex:sop' })

      const node = nodeFor(doc.serialize('json-ld'), 'ex:a')
      expect(node['prov:qualifiedUsage']).toMatchObject({
        '@type': 'prov:Usage',
        'prov:entity': { '@id': 'ex:in' },
        'prov:atTime': { '@value': '2026-08-01T06:00:00Z', '@type': 'xsd:dateTime' },
      })
      expect(node['prov:qualifiedAssociation']).toMatchObject({
        '@type': 'prov:Association',
        'prov:agent': { '@id': 'ex:g' },
        'prov:hadPlan': { '@id': 'ex:sop' },
      })
    })

    it('does not also write the binary property when a qualified node is written', () => {
      // The qualified form entails the unqualified one, and the reference
      // implementation counts a document asserting both as two statements.
      const doc = new ProvDocument()
      doc.used('ex:a', 'ex:in', { time: '2026-08-01T06:00:00Z' })

      const node = nodeFor(doc.serialize('json-ld'), 'ex:a')
      expect(node['prov:qualifiedUsage']).toBeDefined()
      expect(node['prov:used']).toBeUndefined()
    })
  })

  describe('bundles', () => {
    it('writes a bundle as a nested named graph', () => {
      const doc = new ProvDocument()
      const bundle = doc.bundle('ex:record')
      bundle.entity('ex:inner', { label: 'Inside' })

      const node = nodeFor(doc.serialize('json-ld'), 'ex:record')
      expect(node['@type']).toEqual(['prov:Bundle', 'prov:Entity'])
      expect(node['@graph']).toHaveLength(1)
      expect(node['@graph'][0]['@id']).toBe('ex:inner')
    })

    it('reads a nested named graph back as a bundle', () => {
      const doc = new ProvDocument()
      const bundle = doc.bundle('ex:record')
      bundle.entity('ex:inner', { label: 'Inside' })
      bundle.agent('ex:who')
      bundle.wasAttributedTo('ex:inner', 'ex:who')

      const reloaded = roundTrip(doc).bundles.get('ex:record')
      expect(reloaded).toBeDefined()
      expect(reloaded!.getEntity('ex:inner')!.label).toBe('Inside')
      expect(reloaded!.attributions.size).toBe(1)
    })
  })

  describe('round-trip', () => {
    it('preserves elements, attributes and every relation', () => {
      const doc = new ProvDocument()
      doc.addPrefix('ex', 'http://example.org/')
      doc.entity('ex:clean', { type: 'ex:Dataset', label: 'Clean', 'ex:size': '1GB' })
      doc.entity('ex:raw')
      doc.activity('ex:curation', { startTime: '2026-08-01T00:00:00Z', endTime: '2026-08-02T00:00:00Z' })
      doc.agent('ex:team', { type: 'prov:Organization' })
      doc.wasGeneratedBy('ex:clean', 'ex:curation', { time: '2026-08-01T12:00:00Z' })
      doc.used('ex:curation', 'ex:raw', { time: '2026-08-01T06:00:00Z' })
      doc.wasDerivedFrom('ex:clean', 'ex:raw', { type: 'Revision' })
      doc.wasAttributedTo('ex:clean', 'ex:team')
      doc.wasAssociatedWith('ex:curation', 'ex:team', { plan: 'ex:sop' })
      doc.wasInvalidatedBy('ex:raw', 'ex:curation', { time: '2026-08-02T00:00:00Z' })
      doc.actedOnBehalfOf('ex:team', 'ex:org')
      doc.wasInformedBy('ex:curation', 'ex:intake')
      doc.hadMember('ex:pack', 'ex:clean')

      const back = roundTrip(doc)
      expect(back.entities.size).toBe(doc.entities.size)
      expect(back.activities.size).toBe(doc.activities.size)
      expect(back.agents.size).toBe(doc.agents.size)
      expect(back.generations.size).toBe(1)
      expect(back.usages.size).toBe(1)
      expect(back.derivations.size).toBe(1)
      expect(back.attributions.size).toBe(1)
      expect(back.associations.size).toBe(1)
      expect(back.invalidations.size).toBe(1)
      expect(back.delegations.size).toBe(1)
      expect(back.communications.size).toBe(1)
      expect(back.memberships.size).toBe(1)

      expect(back.getEntity('ex:clean')!.label).toBe('Clean')
      expect(back.getEntity('ex:clean')!.getAttribute('ex:size')).toBe('1GB')
      expect(back.getActivity('ex:curation')!.startTime).toBe('2026-08-01T00:00:00Z')
      expect(only(back.generations).time).toBe('2026-08-01T12:00:00Z')
      expect(only(back.usages).time).toBe('2026-08-01T06:00:00Z')
      expect(only(back.derivations).type).toBe('Revision')
      expect(only(back.associations).plan).toBe('ex:sop')
      expect(only(back.invalidations).time).toBe('2026-08-02T00:00:00Z')
    })

    it('re-serializes to the same document', () => {
      const doc = new ProvDocument()
      doc.addPrefix('ex', 'http://example.org/')
      doc.entity('ex:e', { label: 'x', type: 'ex:T' })
      doc.activity('ex:a', { startTime: '2026-08-01T00:00:00Z' })
      doc.wasGeneratedBy('ex:e', 'ex:a', { time: '2026-08-01T00:00:00Z' })
      doc.used('ex:a', 'ex:in', { time: '2026-08-01T00:00:00Z' })

      const first = doc.serialize('json-ld')
      const second = roundTrip(doc).serialize('json-ld')
      expect(parse(second)).toEqual(parse(first))
    })

    it('carries the prefixes across', () => {
      const doc = new ProvDocument()
      doc.addPrefix('ex', 'http://example.org/')
      doc.addPrefix('foaf', 'http://xmlns.com/foaf/0.1/')

      const back = roundTrip(doc)
      expect(back.namespaces.get('ex')).toBe('http://example.org/')
      expect(back.namespaces.get('foaf')).toBe('http://xmlns.com/foaf/0.1/')
    })

    it('survives the crossing from PROV-JSON', () => {
      const doc = new ProvDocument()
      doc.addPrefix('ex', 'http://example.org/')
      doc.entity('ex:e', { label: 'x' })
      doc.activity('ex:a')
      doc.wasGeneratedBy('ex:e', 'ex:a', { time: '2026-08-01T00:00:00Z' })

      const viaJsonLd = ProvDocument.deserialize(doc.serialize('json-ld'), 'json-ld')
      const viaProvJson = ProvDocument.deserialize(doc.serialize('prov-json'), 'prov-json')

      expect(viaJsonLd.getEntity('ex:e')!.label).toBe(viaProvJson.getEntity('ex:e')!.label)
      expect(only(viaJsonLd.generations).time).toBe(only(viaProvJson.generations).time)
    })
  })

  describe('reading documents written by others', () => {
    it('accepts a relation stated from the far end', () => {
      // prov:generated is the inverse of prov:wasGeneratedBy, and documents in
      // the wild use it.
      const input = JSON.stringify({
        '@context': { prov: 'http://www.w3.org/ns/prov#' },
        '@graph': [
          { '@id': 'ex:a', '@type': 'prov:Activity', 'prov:generated': { '@id': 'ex:e' } },
        ],
      })

      const doc = ProvDocument.deserialize(input, 'json-ld')
      expect(only(doc.generations)).toMatchObject({ entity: 'ex:e', activity: 'ex:a' })
    })

    it('reads a time stated on the entity onto a generation recorded elsewhere', () => {
      // prov:generatedAtTime sits on the entity while prov:generated sits on
      // the activity, so the two have to be matched up across nodes.
      const input = JSON.stringify({
        '@context': { prov: 'http://www.w3.org/ns/prov#', xsd: 'http://www.w3.org/2001/XMLSchema#' },
        '@graph': [
          {
            '@id': 'ex:e',
            '@type': 'prov:Entity',
            'prov:generatedAtTime': { '@value': '2026-08-01T00:00:00Z', '@type': 'xsd:dateTime' },
          },
          { '@id': 'ex:a', '@type': 'prov:Activity', 'prov:generated': { '@id': 'ex:e' } },
        ],
      })

      const doc = ProvDocument.deserialize(input, 'json-ld')
      expect(only(doc.generations).time).toBe('2026-08-01T00:00:00Z')
    })

    it('keeps a time that has no relation to attach to', () => {
      const input = JSON.stringify({
        '@context': { prov: 'http://www.w3.org/ns/prov#', xsd: 'http://www.w3.org/2001/XMLSchema#' },
        '@graph': [
          {
            '@id': 'ex:e',
            '@type': 'prov:Entity',
            'prov:generatedAtTime': { '@value': '2026-08-01T00:00:00Z', '@type': 'xsd:dateTime' },
          },
        ],
      })

      const doc = ProvDocument.deserialize(input, 'json-ld')
      expect(doc.generations.size).toBe(0)
      expect(doc.getEntity('ex:e')!.getAttribute('prov:generatedAtTime')).toEqual({
        '@value': '2026-08-01T00:00:00Z',
        '@type': 'xsd:dateTime',
      })
    })

    it('recognises an agent by its subclass alone', () => {
      // A document says prov:SoftwareAgent and does not bother with prov:Agent.
      const input = JSON.stringify({
        '@context': { prov: 'http://www.w3.org/ns/prov#' },
        '@graph': [{ '@id': 'ex:bot', '@type': ['prov:SoftwareAgent'], 'prov:label': 'Bot' }],
      })

      const doc = ProvDocument.deserialize(input, 'json-ld')
      expect(doc.agents.size).toBe(1)
      expect(doc.getAgent('ex:bot')!.getAttribute('type')).toBe('prov:SoftwareAgent')
    })

    it('reads a relation asserted both ways as one statement', () => {
      const input = JSON.stringify({
        '@context': { prov: 'http://www.w3.org/ns/prov#' },
        '@graph': [
          {
            '@id': 'ex:a',
            '@type': 'prov:Activity',
            'prov:used': { '@id': 'ex:in' },
            'prov:qualifiedUsage': {
              '@type': 'prov:Usage',
              'prov:entity': { '@id': 'ex:in' },
              'prov:atTime': { '@value': '2026-08-01T00:00:00Z', '@type': 'xsd:dateTime' },
            },
          },
        ],
      })

      const doc = ProvDocument.deserialize(input, 'json-ld')
      expect(doc.usages.size).toBe(1)
      expect(only(doc.usages).time).toBe('2026-08-01T00:00:00Z')
    })

    it('does not invent an element for a node that only carries relations', () => {
      const input = JSON.stringify({
        '@context': { prov: 'http://www.w3.org/ns/prov#' },
        '@graph': [{ '@id': 'ex:x', 'prov:wasDerivedFrom': { '@id': 'ex:y' } }],
      })

      const doc = ProvDocument.deserialize(input, 'json-ld')
      expect(doc.entities.size).toBe(0)
      expect(doc.derivations.size).toBe(1)
    })

    it('rejects input that is not JSON, and input that is not an object', () => {
      expect(() => ProvDocument.deserialize('not json', 'json-ld')).toThrow('Invalid JSON')
      expect(() => ProvDocument.deserialize('"a string"', 'json-ld')).toThrow('must be a JSON object')
    })
  })

  describe('the reference documents with a domain vocabulary', () => {
    it.each(['example-today', 'example-target'])('%s round-trips without loss', (name) => {
      const source = readFileSync(resolve(fixtures, `${name}.jsonld`), 'utf-8')
      const doc = ProvDocument.deserialize(source, 'json-ld')

      // Every subject in the source is still described.
      const sourceIds = new Set(
        (JSON.parse(source)['@graph'] as Array<{ '@id': string }>).map(n => n['@id']),
      )
      const known = new Set([
        ...doc.entities.keys(),
        ...doc.activities.keys(),
        ...doc.agents.keys(),
      ])
      expect([...sourceIds].filter(id => !known.has(id))).toEqual([])

      // And the document is stable from our own output onward.
      const first = doc.serialize('json-ld')
      const second = ProvDocument.deserialize(first, 'json-ld').serialize('json-ld')
      expect(JSON.parse(second)).toEqual(JSON.parse(first))
    })

    it('reads the PROV statements out of example-target', () => {
      const source = readFileSync(resolve(fixtures, 'example-target.jsonld'), 'utf-8')
      const doc = ProvDocument.deserialize(source, 'json-ld')

      expect(doc.activities.size).toBe(3)
      expect(doc.agents.size).toBe(2)
      expect(doc.generations.size).toBe(1)
      expect(doc.usages.size).toBe(2)
      expect(doc.derivations.size).toBe(1)
      expect(doc.attributions.size).toBe(1)
      expect(doc.associations.size).toBe(3)
      expect(only(doc.derivations).type).toBe('PrimarySource')
    })

    it('keeps a domain vocabulary the model knows nothing about', () => {
      const source = readFileSync(resolve(fixtures, 'example-today.jsonld'), 'utf-8')
      const note = ProvDocument.deserialize(source, 'json-ld').getEntity('note:reading-0042')

      expect(note).toBeDefined()
      expect(note!.getAttribute('note:noteType')).toBe('observation')
      expect(note!.getAttribute('note:tags')).toContain('hydrology')
      // A nested structure with no @id is a blank node; it survives verbatim.
      expect(note!.getAttribute('odrl:hasPolicy')).toMatchObject({ '@type': 'odrl:Set' })
    })
  })

  describe('format selection', () => {
    it('names the formats it has when asked for one it does not', () => {
      const doc = new ProvDocument()
      expect(() => doc.serialize('prov-n')).toThrow(/Supported: prov-json, json-ld/)
      expect(() => ProvDocument.deserialize('{}', 'prov-xml')).toThrow(/Supported: prov-json, json-ld/)
    })
  })
})
