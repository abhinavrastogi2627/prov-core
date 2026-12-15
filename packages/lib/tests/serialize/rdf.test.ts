import { describe, it, expect, beforeEach } from 'vitest'
import { ProvDocument, _resetBlankNodeCounter } from '../../src/model/index.js'
import { toQuads, _resetRdfBlankCounter } from '../../src/serialize/rdf.js'

beforeEach(() => {
  _resetBlankNodeCounter()
  _resetRdfBlankCounter()
})

const RDF_TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type'
const PROV = 'http://www.w3.org/ns/prov#'
const EX = 'http://example.org/'

function withPrefix(): ProvDocument {
  const doc = new ProvDocument()
  doc.addPrefix('ex', EX)
  return doc
}

/** The quads of a document as comparable tuples */
function tuples(doc: ProvDocument): string[] {
  return toQuads(doc).map(q => {
    const term = (t: { kind: string; value: string; datatype?: string }) =>
      t.kind === 'literal' ? `"${t.value}"${t.datatype ? `^^${t.datatype}` : ''}` : t.value
    return `${term(q.subject)} ${term(q.predicate)} ${term(q.object)}`
  })
}

describe('RDF output', () => {
  describe('quads', () => {
    it('expands a prefixed name the document declares', () => {
      const doc = withPrefix()
      doc.entity('ex:d')

      expect(tuples(doc)).toEqual([`${EX}d ${RDF_TYPE} ${PROV}Entity`])
    })

    it('keeps an undeclared prefixed name as it stands', () => {
      // ex:d is a syntactically valid IRI, and a JSON-LD reader treats it as
      // one, so the three formats agree about what the document says.
      const doc = new ProvDocument()
      doc.entity('ex:d')

      expect(tuples(doc)).toEqual([`ex:d ${RDF_TYPE} ${PROV}Entity`])
    })

    it('types literals by their JavaScript type', () => {
      const doc = withPrefix()
      doc.entity('ex:d', { 'ex:count': 42, 'ex:ratio': 1.5, 'ex:ok': true, 'ex:name': 'x' })

      const quads = toQuads(doc).filter(q => q.object.kind === 'literal')
      const byPredicate = Object.fromEntries(
        quads.map(q => [q.predicate.value, q.object.kind === 'literal' ? q.object.datatype : undefined]),
      )
      expect(byPredicate[`${EX}count`]).toBe('http://www.w3.org/2001/XMLSchema#integer')
      expect(byPredicate[`${EX}ratio`]).toBe('http://www.w3.org/2001/XMLSchema#double')
      expect(byPredicate[`${EX}ok`]).toBe('http://www.w3.org/2001/XMLSchema#boolean')
      expect(byPredicate[`${EX}name`]).toBeUndefined()
    })

    it('carries a time as an xsd:dateTime', () => {
      const doc = withPrefix()
      doc.activity('ex:a', { startTime: '2026-08-01T00:00:00Z' })

      const quad = toQuads(doc).find(q => q.predicate.value === `${PROV}startedAtTime`)
      expect(quad!.object).toEqual({
        kind: 'literal',
        value: '2026-08-01T00:00:00Z',
        datatype: 'http://www.w3.org/2001/XMLSchema#dateTime',
        language: undefined,
      })
    })

    it('makes a qualified relation its own subject', () => {
      const doc = withPrefix()
      doc.used('ex:a', 'ex:in', { time: '2026-08-01T00:00:00Z' })

      const qualified = toQuads(doc).find(q => q.predicate.value === `${PROV}qualifiedUsage`)
      expect(qualified!.object.kind).toBe('blank')
      const usageQuads = toQuads(doc).filter(q => q.subject.kind === 'blank')
      expect(usageQuads.map(q => q.predicate.value)).toContain(`${PROV}atTime`)
    })

    it('puts a bundle content in that bundle graph, and the bundle itself outside', () => {
      const doc = withPrefix()
      doc.bundle('ex:record').entity('ex:inner')

      const quads = toQuads(doc)
      const bundleType = quads.find(q => q.object.value === `${PROV}Bundle`)
      const inner = quads.find(q => q.subject.value === `${EX}inner`)
      expect(bundleType!.graph).toBeUndefined()
      expect(inner!.graph!.value).toBe(`${EX}record`)
    })
  })

  describe('turtle', () => {
    it('declares only the prefixes it uses', () => {
      const doc = withPrefix()
      doc.addPrefix('unused', 'http://unused.example/')
      doc.entity('ex:d')

      const turtle = doc.serialize('turtle')
      expect(turtle).toContain('@prefix ex: <http://example.org/> .')
      expect(turtle).toContain('@prefix prov:')
      expect(turtle).not.toContain('unused')
    })

    it('writes rdf:type as a, and shares a repeated predicate', () => {
      const doc = withPrefix()
      doc.entity('ex:d', { type: 'ex:Dataset' })

      expect(doc.serialize('turtle')).toContain('a prov:Entity, ex:Dataset')
    })

    it('groups statements under their subject', () => {
      const doc = withPrefix()
      doc.entity('ex:d', { label: 'x' })
      doc.wasDerivedFrom('ex:d', 'ex:src')

      const turtle = doc.serialize('turtle')
      expect(turtle).toMatch(/ex:d\n {4}a prov:Entity ;\n/)
      expect(turtle.match(/^ex:d$/gm)).toHaveLength(1)
    })

    it('escapes quotes and newlines in a literal', () => {
      const doc = withPrefix()
      doc.entity('ex:d', { label: 'a "quote"\nand a newline' })

      expect(doc.serialize('turtle')).toContain('"a \\"quote\\"\\nand a newline"')
    })

    it('writes an empty document as nothing but a trailing newline', () => {
      expect(new ProvDocument().serialize('turtle')).toBe('\n')
    })
  })

  describe('n-triples', () => {
    it('writes one statement per line with full IRIs', () => {
      const doc = withPrefix()
      doc.entity('ex:d', { label: 'x' })

      const lines = doc.serialize('n-triples').trimEnd().split('\n')
      expect(lines).toHaveLength(2)
      for (const line of lines) {
        expect(line.startsWith(`<${EX}d> <`)).toBe(true)
        expect(line.endsWith(' .')).toBe(true)
      }
    })

    it('never uses a prefix', () => {
      const doc = withPrefix()
      doc.entity('ex:d', { type: 'ex:Dataset' })

      expect(doc.serialize('n-triples')).not.toContain('ex:')
      expect(doc.serialize('n-triples')).not.toContain('@prefix')
    })

    it('writes a typed literal with its datatype IRI in full', () => {
      const doc = withPrefix()
      doc.activity('ex:a', { startTime: '2026-08-01T00:00:00Z' })

      expect(doc.serialize('n-triples')).toContain(
        '"2026-08-01T00:00:00Z"^^<http://www.w3.org/2001/XMLSchema#dateTime>',
      )
    })

    it('is empty for an empty document', () => {
      expect(new ProvDocument().serialize('n-triples')).toBe('')
    })

    it('flattens a bundle, since the syntax cannot express a named graph', () => {
      // Every statement survives; which bundle it came from does not. JSON-LD
      // keeps that, and the docs say so.
      const doc = withPrefix()
      doc.bundle('ex:record').entity('ex:inner', { label: 'Inside' })

      const output = doc.serialize('n-triples')
      expect(output).toContain(`<${EX}inner>`)
      expect(output).toContain('"Inside"')
    })
  })

  describe('the three RDF formats agree', () => {
    it('produce the same statements', () => {
      const doc = withPrefix()
      doc.entity('ex:clean', { type: 'ex:Dataset', label: 'Clean' })
      doc.activity('ex:run', { startTime: '2026-08-01T00:00:00Z' })
      doc.wasGeneratedBy('ex:clean', 'ex:run', { time: '2026-08-01T01:00:00Z' })
      doc.used('ex:run', 'ex:raw', { time: '2026-08-01T00:30:00Z' })

      // Line counts are a weak proxy; the conformance suite checks real graph
      // isomorphism with rdflib. This catches a format losing statements.
      const nTriples = doc.serialize('n-triples').trimEnd().split('\n').length
      const quads = toQuads(doc).length
      expect(nTriples).toBe(quads)
    })
  })

  describe('format selection', () => {
    it('offers turtle and n-triples for writing', () => {
      const doc = new ProvDocument()
      expect(() => doc.serialize('prov-n')).toThrow(
        /Supported: prov-json, json-ld, turtle, n-triples/,
      )
    })

    it('does not offer them for reading, since they are write-only', () => {
      expect(() => ProvDocument.deserialize('', 'turtle')).toThrow(
        /Supported: prov-json, json-ld\./,
      )
      expect(() => ProvDocument.deserialize('', 'n-triples')).toThrow(
        /Supported: prov-json, json-ld\./,
      )
    })
  })
})
