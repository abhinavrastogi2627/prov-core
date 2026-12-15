#!/usr/bin/env node
/**
 * Local Filesystem Storage MCP Server
 *
 * Implements the Storage MCP Contract for local filesystem.
 * For development, testing, offline field work.
 *
 * Tools:
 * - prov_store: Save PROV-JSON, return file:// reference
 * - prov_retrieve: Load PROV-JSON by file:// reference
 * - prov_list: List stored records with filtering
 *
 * Configuration:
 *   PROV_STORE_DIR env var sets base directory (default: ~/.prov-store)
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { store } from './tools/store.js'
import { retrieve } from './tools/retrieve.js'
import { list } from './tools/list.js'

const baseDir = process.env.PROV_STORE_DIR || join(homedir(), '.prov-store')

const server = new McpServer({
  name: 'prov-local-fs',
  version: '0.1.0',
})

// --- prov_store ---
server.tool(
  'prov_store',
  'Store a PROV-JSON record on the local filesystem. Returns a file:// reference for later retrieval.',
  {
    record: z.string().describe('PROV-JSON document string to store'),
    id: z.string().optional().describe('Custom identifier (default: content-hash of record)'),
    overwrite: z.boolean().optional().describe('Allow overwriting existing record (default: false)'),
  },
  async (args) => {
    try {
      const result = await store(baseDir, args)
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      }
    } catch (err) {
      return {
        content: [{ type: 'text', text: `Error: ${(err as Error).message}` }],
        isError: true,
      }
    }
  },
)

// --- prov_retrieve ---
server.tool(
  'prov_retrieve',
  'Retrieve a PROV-JSON record by its file:// reference. Returns the record and metadata.',
  {
    reference: z.string().describe('file:// URI returned by prov_store'),
  },
  async (args) => {
    try {
      const result = await retrieve(baseDir, args)
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      }
    } catch (err) {
      return {
        content: [{ type: 'text', text: `Error: ${(err as Error).message}` }],
        isError: true,
      }
    }
  },
)

// --- prov_list ---
server.tool(
  'prov_list',
  'List stored PROV records with optional filtering by date range. Returns references sorted by creation date (newest first).',
  {
    after: z.string().optional().describe('ISO date — only records created after this date'),
    before: z.string().optional().describe('ISO date — only records created before this date'),
    limit: z.number().optional().describe('Maximum results to return (default: 100)'),
  },
  async (args) => {
    try {
      const result = await list(baseDir, args)
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      }
    } catch (err) {
      return {
        content: [{ type: 'text', text: `Error: ${(err as Error).message}` }],
        isError: true,
      }
    }
  },
)

// --- Start server ---
async function main() {
  await mkdir(join(baseDir, 'provenance'), { recursive: true })
  const transport = new StdioServerTransport()
  await server.connect(transport)
}

main().catch(console.error)
