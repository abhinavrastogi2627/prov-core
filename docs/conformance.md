# Conformance testing

## Why there is an oracle

The test suite once had 167 passing tests while the serializer emitted
documents the reference PROV implementation rejects outright. That was
not a coverage problem. Every test compared the library against itself, and
`serialize` and `deserialize` were wrong in the same direction, so they agreed.

The fix for that class of bug is a verdict from code we did not write.

## The oracle

[`prov`](https://pypi.org/project/prov/) — the reference Python implementation —
and [`rdflib`](https://pypi.org/project/rdflib/) for the RDF formats. Documents
we produce are handed to them, and the build fails if they refuse.

```bash
python3 -m venv .conformance-venv
.conformance-venv/bin/pip install prov==3.3.1 rdflib==7.6.0
npm test
```

CI installs the same versions (`.github/workflows/ci.yml`), so a new upstream release cannot change the result on its own. When you move to newer versions, change all three places together: `ci.yml`, this page, and the setup hint in `packages/lib/tests/conformance/oracle.ts`.

The harness finds an interpreter in this order:

1. `PROV_CONFORMANCE_PYTHON`, if set
2. `.conformance-venv/bin/python`, if it exists
3. `python3`

## Skipping is deliberate, and loud

Without the oracle the conformance tests skip, and print a warning saying so.
Contributors should not need Python to run the suite.

They **cannot** skip when `CI` is set — they fail instead. A conformance check
that quietly does nothing on the machine that gates merges is worse than not
having one, because it reports success. CI installs the oracle (see
`.github/workflows/ci.yml`).

## What is checked

- Every construct the serializer can emit is accepted by the reference
  implementation: typed fields, all nine relations, invalidation, collections,
  bundles, custom attributes, and the default namespace.
- Counts survive the crossing — entities, activities, agents and derivations
  arrive in the same number.
- `serialize → reference implementation reads it → deserialize → serialize`
  is stable. The oracle in the middle is the point.
- The RDF formats parse under `rdflib`, and Turtle, N-Triples and JSON-LD of
  the same document carry the same statements.
- A plain single-graph parse of our JSON-LD sees every triple — with a second
  test that wraps the same document in a top-level named graph to show the
  count really does collapse, so the first is not measuring nothing.
- The Provenance Toolkit's chain JSON (`chain get --follow --json`, as the CLI
  prints it) comes out as PROV-JSON, JSON-LD and Turtle the reference
  implementation reads, with the chain's counts. A plain SPARQL
  `?a prov:wasDerivedFrom ?b`, run without inference, finds every edge — with
  a negative control that strips the plain statements and finds none.

There is also a test asserting the oracle **rejects** a document with a bare
`label` — the exact shape of that bug. If that test ever passes, the oracle has
stopped discriminating and everything above it proves nothing.

## Adding a fixture

Add it to `fixtures()` in
`packages/lib/tests/conformance/prov-json.conformance.test.ts`. Anything
constructible through the public API belongs there; the cost of one more
fixture is a few milliseconds.

