/**
 * prov_validate — Check a PROV-JSON document against PROV-CONSTRAINTS.
 */

import { ProvDocument } from '@dataprovenance/prov-core'
import type { ProvFormat } from '@dataprovenance/prov-core'
import type { ValidationResult } from '@dataprovenance/prov-core'

export interface ValidateInput {
  document: string
  /** Format of the input document (default: prov-json) */
  format?: ProvFormat
}

export function validateDocument(input: ValidateInput): ValidationResult {
  const doc = ProvDocument.deserialize(input.document, input.format ?? 'prov-json')
  return doc.validate()
}
