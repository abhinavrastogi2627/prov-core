/**
 * prov_list — List stored PROV records with optional filtering.
 */

import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { StoreMetadata } from './store.js'

export interface ListInput {
  after?: string   // ISO date — records created after
  before?: string  // ISO date — records created before
  limit?: number   // Max results (default: 100)
}

export interface ListEntry {
  reference: string
  id: string
  created: string
  size: number
}

export interface ListResult {
  references: ListEntry[]
  total: number
  hasMore: boolean
}

export async function list(baseDir: string, input: ListInput = {}): Promise<ListResult> {
  const provDir = join(baseDir, 'provenance')
  const limit = input.limit ?? 100

  let entries: ListEntry[] = []

  // Scan for record directories
  let dirs: string[]
  try {
    dirs = await readdir(provDir)
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
      return { references: [], total: 0, hasMore: false }
    }
    throw err
  }

  for (const dir of dirs) {
    const metadataPath = join(provDir, dir, 'metadata.json')
    const recordPath = join(provDir, dir, 'record.prov.json')

    let metadata: StoreMetadata
    try {
      metadata = JSON.parse(await readFile(metadataPath, 'utf-8'))
    } catch {
      continue // Skip directories without valid metadata
    }

    // Apply date filters
    if (input.after) {
      const afterTime = Date.parse(input.after)
      if (!isNaN(afterTime) && Date.parse(metadata.created) < afterTime) continue
    }
    if (input.before) {
      const beforeTime = Date.parse(input.before)
      if (!isNaN(beforeTime) && Date.parse(metadata.created) > beforeTime) continue
    }

    entries.push({
      reference: `file://${recordPath}`,
      id: metadata.id,
      created: metadata.created,
      size: metadata.size,
    })
  }

  // Sort by creation date descending (newest first)
  entries.sort((a, b) => Date.parse(b.created) - Date.parse(a.created))

  const total = entries.length
  const hasMore = total > limit
  if (hasMore) {
    entries = entries.slice(0, limit)
  }

  return { references: entries, total, hasMore }
}
