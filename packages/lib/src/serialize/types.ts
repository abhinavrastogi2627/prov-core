/**
 * Serializer interface -- all serialization formats implement this.
 *
 * Designed to be extended for PROV-N, PROV-O (RDF), PROV-XML.
 * PROV-JSON is implemented first.
 */

/**
 * PROV serialization formats.
 *
 * `prov-json` and `json-ld` are implemented, both read and write. The rest are
 * named so the type does not have to change when they arrive; asking for one
 * today reports which formats are actually available.
 */
export type ProvFormat = 'prov-json' | 'json-ld' | 'turtle' | 'n-triples' | 'prov-n' | 'prov-xml'

/** Interface that all PROV serializers must implement */
export interface Serializer {
  /** The format this serializer handles */
  format: ProvFormat
  /** Serialize a ProvDocument to string */
  serialize(doc: unknown): string
  /** Deserialize a string to ProvDocument */
  deserialize(input: string): unknown
}

// TODO: Implement serializer registry
// - register(serializer: Serializer): void
// - get(format: ProvFormat): Serializer
// - Available formats: listFormats(): ProvFormat[]
// - Default format: PROV-JSON
