#!/usr/bin/env python3
"""
Check PROV documents against the reference implementation.

This is the oracle for the conformance tests: an implementation we did not
write, deciding whether our output is acceptable. Reads a JSON array of
documents on stdin, writes a JSON array of verdicts on stdout.

Each input item:
  {"name": str, "format": "json", "content": str}
      - parse PROV-JSON with the reference implementation
  {"name": str, "format": "rdf", "content": str, "rdfFormat": ..., "query": str?}
      - parse RDF with rdflib; with a SPARQL SELECT in "query", also report
        how many rows it returns on the default graph (counts.query_rows)
  {"name": str, "format": "prov-rdf", "content": str, "rdfFormat": ...}
      - parse RDF, convert to Turtle, and hand it to the reference implementation
  {"name": str, "format": "compare", "content": str, "against": str, "rdfFormat": ...}
      - report which statements differ between two RDF documents

Each verdict:    {"name": str, "ok": bool, "error": str|null, "counts": {...}}

Requires the `prov` package (PyPI). See docs/conformance.md.
"""
import json
import sys


def check_prov_json(content):
    from prov.model import ProvDocument

    doc = ProvDocument.deserialize(content=content, format='json')
    counts = {'entity': 0, 'activity': 0, 'agent': 0, 'derivation': 0, 'total': 0}
    for record in doc.get_records():
        counts['total'] += 1
        name = record.get_type().localpart
        if name == 'Entity':
            counts['entity'] += 1
        elif name == 'Activity':
            counts['activity'] += 1
        elif name == 'Agent':
            counts['agent'] += 1
        elif name == 'Derivation':
            counts['derivation'] += 1
    for bundle in doc.bundles:
        for record in bundle.get_records():
            counts['total'] += 1
    return counts


def check_rdf(content, rdf_format, query=None):
    from rdflib import Dataset, Graph

    parse_as = {'json-ld': 'json-ld', 'turtle': 'turtle', 'nt': 'nt'}[rdf_format]

    # A dataset, so statements inside named graphs (bundles) are counted too.
    dataset = Dataset()
    dataset.parse(data=content, format=parse_as)
    quads = list(dataset.quads())

    # What a plain, single-graph parse sees. This is the number that collapses
    # when a document wraps everything in a top-level named graph, and it is
    # the reason that mistake is worth a test of its own.
    plain = Graph()
    plain.parse(data=content, format=parse_as)

    counts = {
        'triples': len(quads),
        'subjects': len({s for s, _, _, _ in quads}),
        'contexts': len(list(dataset.graphs())),
        'default_graph_triples': len(plain),
    }
    # A query runs without inference, as a plain SPARQL consumer would: the
    # point is to see what such a consumer finds, not what is entailed.
    if query is not None:
        counts['query_rows'] = len(list(plain.query(query)))
    return counts


def check_prov_rdf(content, rdf_format):
    """Does the reference implementation accept this RDF, once parsed?

    It reads Turtle, so anything rdflib can parse reaches it after one
    conversion. This is what "accepted by the prov reference implementation
    after conversion" means.
    """
    from rdflib import Dataset
    from prov.model import ProvDocument

    dataset = Dataset()
    dataset.parse(data=content, format=rdf_format)
    document = ProvDocument.deserialize(
        content=dataset.serialize(format='turtle'), format='rdf', rdf_format='turtle'
    )

    counts = {'total': 0}
    for record in document.get_records():
        counts['total'] += 1
        name = record.get_type().localpart
        counts[name] = counts.get(name, 0) + 1
    return counts


PROV_NS = 'http://www.w3.org/ns/prov#'

# Properties naming the same fact from the other end. A document may state
# either; comparing two documents has to see past the difference.
INVERSE_PROPERTIES = {
    PROV_NS + 'generated': PROV_NS + 'wasGeneratedBy',
    PROV_NS + 'invalidated': PROV_NS + 'wasInvalidatedBy',
}


def ground_triples(content, rdf_format):
    """Statements with no blank node in them.

    Blank node labels are invented afresh on every parse, so a triple
    containing one cannot be compared across documents by identity. What is
    left is every statement about a named subject, which is what "without
    loss" is really asking about.
    """
    from rdflib import Dataset, BNode, URIRef

    dataset = Dataset()
    dataset.parse(data=content, format=rdf_format)

    triples = set()
    for s, p, o, _ in dataset.quads():
        # str(p), because rdflib's URIRef overrides __hash__ and so never
        # matches a plain string key.
        inverse = INVERSE_PROPERTIES.get(str(p))
        if inverse is not None:
            s, p, o = o, URIRef(inverse), s
        if any(isinstance(term, BNode) for term in (s, p, o)):
            continue
        triples.add((str(s), str(p), str(o)))
    return triples


def check_compare(content, against, rdf_format):
    ours = ground_triples(content, rdf_format)
    theirs = ground_triples(against, rdf_format)
    lost = sorted(' '.join(t) for t in theirs - ours)
    added = sorted(' '.join(t) for t in ours - theirs)
    return {
        'lost': len(lost),
        'added': len(added),
        'source_triples': len(theirs),
        'our_triples': len(ours),
        'lost_examples': lost[:5],
        'added_examples': added[:5],
    }


def main():
    requests = json.load(sys.stdin)
    verdicts = []
    for request in requests:
        try:
            kind = request['format']
            rdf_format = request.get('rdfFormat', 'json-ld')
            if kind == 'json':
                counts = check_prov_json(request['content'])
            elif kind == 'prov-rdf':
                counts = check_prov_rdf(request['content'], rdf_format)
            elif kind == 'compare':
                counts = check_compare(request['content'], request['against'], rdf_format)
            else:
                counts = check_rdf(request['content'], rdf_format, request.get('query'))
            verdicts.append({'name': request['name'], 'ok': True, 'error': None, 'counts': counts})
        except Exception as exc:  # noqa: BLE001 — the verdict is the point, not the traceback
            verdicts.append({
                'name': request['name'],
                'ok': False,
                'error': f'{type(exc).__name__}: {exc}',
                'counts': None,
            })
    json.dump(verdicts, sys.stdout)


if __name__ == '__main__':
    main()
