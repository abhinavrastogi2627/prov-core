/**
 * prov_store — Save a PROV-JSON record to local filesystem.
 */

import { createHash } from 'node:crypto'
import { mkdir, writeFile, access } from 'node:fs/promises'
import { join } from 'node:path'

export interface StoreInput {
  record: string      // PROV-JSON string
  id?: string         // Custom ID (default: content-hash)
  overwrite?: boolean // Allow overwrite (default: false)
}

export interface StoreResult {
  reference: string
  id: string
  created: string
}

export interface StoreMetadata {
  id: string
  created: string
  size: number
}

function generateId(content: string): string {
  return createHash('sha256').update(content).digest('hex').slice(0, 16)
}

export async function store(baseDir: string, input: StoreInput): Promise<StoreResult> {
  // Validate it's parseable JSON
  try {
    JSON.parse(input.record)
  } catch {
    throw new Error('Input is not valid JSON')
  }

  const id = input.id || generateId(input.record)
  const recordDir = join(baseDir, 'provenance', id)
  const recordPath = join(recordDir, 'record.prov.json')
  const metadataPath = join(recordDir, 'metadata.json')

  // Check for existing record
  if (!input.overwrite) {
    try {
      await access(recordPath)
      throw new Error(`Record "${id}" already exists. Set overwrite=true to replace.`)
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw err
      }
    }
  }

  // Create directory
  await mkdir(recordDir, { recursive: true })

  // Write record
  await writeFile(recordPath, input.record, 'utf-8')

  // Write metadata
  const now = new Date().toISOString()
  const metadata: StoreMetadata = {
    id,
    created: now,
    size: Buffer.byteLength(input.record, 'utf-8'),
  }
  await writeFile(metadataPath, JSON.stringify(metadata, null, 2), 'utf-8')

  return {
    reference: `file://${recordPath}`,
    id,
    created: now,
  }
}
