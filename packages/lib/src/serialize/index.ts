/**
 * Serialization module — PROV-JSON, and PROV-O as JSON-LD, Turtle or N-Triples.
 */

export type { ProvFormat, Serializer } from './types.js'
export { ProvJsonSerializer, serialize, deserialize } from './prov-json.js'
export type { ProvJsonObject } from './prov-json.js'
export {
  serialize as serializeJsonLd,
  deserialize as deserializeJsonLd,
} from './json-ld.js'
export { serializeTurtle, serializeNTriples, toQuads } from './rdf.js'
export type { Quad, Term } from './rdf.js'
export { PROV_NS, RDFS_NS, XSD_NS } from './prov-o.js'
