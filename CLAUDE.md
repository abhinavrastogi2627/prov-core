# CLAUDE.md -- prov-core

## Overview

W3C PROV-DM TypeScript library + MCP server for standards-compliant data provenance.

Part of the dataprovenance.app ecosystem. The architecture is described in `docs/README.md`.

## Packages

- `packages/lib` -- `@dataprovenance/prov-core`: TypeScript library implementing the W3C PROV-DM data model, PROV-JSON and PROV-O (JSON-LD, Turtle, N-Triples) serialization, PROV-CONSTRAINTS validation
- `packages/mcp` -- `@dataprovenance/prov-mcp`: MCP server wrapping the library for AI agent use
- `packages/mcp-local-fs` -- `@dataprovenance/prov-mcp-local-fs`: Local filesystem storage adapter MCP server

## Development

```bash
npm install
npm run build
npm test
```

## Architecture

Three-layer design:
1. **Library** (`prov-core`) -- pure TypeScript, no runtime dependencies, implements W3C PROV-DM
2. **MCP Server** (`prov-mcp`) -- thin wrapper exposing library as MCP tools (prov_construct, prov_validate, prov_serialize, prov_lineage)
3. **Storage MCP** (`prov-mcp-local-fs`) -- implements storage contract (prov_store, prov_retrieve, prov_list) for local filesystem

## Storage MCP Contract

The contract every storage MCP server is meant to implement. Only the local filesystem adapter (`prov-mcp-local-fs`) exists today; Swarm, S3 and IPFS adapters are planned to implement the same three tools:
- `prov_store(record, options?) -> reference`
- `prov_retrieve(reference) -> record`
- `prov_list(filter?) -> reference[]`

URI scheme for cross-adapter lineage: `file://` (local-fs, today); `bzz://`, `s3://`, `ipfs://` are reserved for the planned adapters

## Key References

- W3C PROV-DM: https://www.w3.org/TR/prov-dm/
- W3C PROV-JSON: https://www.w3.org/Submission/prov-json/
- W3C PROV-CONSTRAINTS: https://www.w3.org/TR/prov-constraints/
- Python prov lib (reference implementation): https://github.com/trungdong/prov
- Java ProvToolbox: https://github.com/lucmoreau/ProvToolbox
