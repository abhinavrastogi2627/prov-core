/**
 * PROV-DM attribute names, and the rule for when a name resolves.
 *
 * Implements: https://www.w3.org/TR/prov-dm/#term-attribute
 *
 * This table lives in the model rather than in a serializer because both the
 * serializer and the validator have to agree about it. They disagreed before:
 * the serializer emitted a bare `label` that the reference implementation
 * rejects, and `validate()` called the same document valid.
 */

/** Model field name -> qualified PROV name, for the attributes PROV-DM defines on elements */
export const ELEMENT_FIELDS = {
  type: 'prov:type',
  label: 'prov:label',
  location: 'prov:location',
  role: 'prov:role',
  value: 'prov:value',
  startTime: 'prov:startTime',
  endTime: 'prov:endTime',
} as const

/** Qualified PROV name -> model field name */
export const ELEMENT_FIELD_BY_PROV_NAME: ReadonlyMap<string, string> = new Map(
  Object.entries(ELEMENT_FIELDS).map(([field, provName]) => [provName, field]),
)

/** Whether a key is one of the PROV-DM attributes the model exposes as a typed field */
export function isProvAttribute(key: string): key is keyof typeof ELEMENT_FIELDS {
  return key in ELEMENT_FIELDS
}

/**
 * Whether an attribute name means anything once written out.
 *
 * PROV-JSON allows unprefixed attribute names, but they bind to the default
 * namespace. Without one declared, a bare name resolves to nothing: the
 * reference implementation refuses the document, and a lenient reader gets an
 * attribute with no meaning attached.
 */
export function resolvesAsAttributeName(key: string, hasDefaultNamespace: boolean): boolean {
  return isProvAttribute(key) || key.includes(':') || hasDefaultNamespace
}

/** The advice given when a name does not resolve — shared so both messages match */
export function unresolvableNameAdvice(key: string): string {
  return (
    `attribute "${key}" has no namespace prefix, and the document declares no default ` +
    `namespace, so the name resolves to nothing and the standard PROV toolchain will ` +
    `reject the document. Either give it a prefix (e.g. "ex:${key}", with ` +
    `addPrefix("ex", ...)), or call setDefaultNamespace(...) to say what bare names mean.`
  )
}
