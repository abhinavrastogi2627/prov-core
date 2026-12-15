/**
 * prov_serialize — Convert PROV documents between formats.
 */

import { ProvDocument } from '@dataprovenance/prov-core'
import type { ProvFormat } from '@dataprovenance/prov-core'

export interface SerializeInput {
  document: string
  /** Format of the input document (default: prov-json) */
  inputFormat?: ProvFormat
  /** Format to convert to (default: prov-json) */
  format?: ProvFormat
  /** Pretty-print (default: true) */
  pretty?: boolean
}

export interface SerializeResult {
  output: string
  format: ProvFormat
}

export function serializeDocument(input: SerializeInput): SerializeResult {
  const format = input.format ?? 'prov-json'
  const pretty = input.pretty ?? true

  const doc = ProvDocument.deserialize(input.document, input.inputFormat ?? 'prov-json')
  const output = doc.serialize(format, pretty)

  return { output, format }
}
