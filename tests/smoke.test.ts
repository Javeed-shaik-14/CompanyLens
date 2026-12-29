import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT_DATASET_PATH = resolve(process.cwd(), 'filings.json')
const PUBLIC_DATASET_PATH = resolve(process.cwd(), 'public/data/filings.json')

interface RawFixture {
  company: string
  filings: unknown[]
}

function sha256(content: Buffer): string {
  return createHash('sha256').update(content).digest('hex').toUpperCase()
}

describe('Phase 2 smoke checks', () => {
  it('runs in a working Vitest Node environment', () => {
    expect(1 + 1).toBe(2)
    expect(typeof process.versions.node).toBe('string')
  })

  it('reads and parses the original filings.json dataset', () => {
    const raw = readFileSync(ROOT_DATASET_PATH, 'utf-8')
    const parsed = JSON.parse(raw) as RawFixture

    expect(typeof parsed.company).toBe('string')
    expect(Array.isArray(parsed.filings)).toBe(true)
  })

  it('verifies the supplied fixture contains exactly 19 raw filings', () => {
    const raw = readFileSync(ROOT_DATASET_PATH, 'utf-8')
    const parsed = JSON.parse(raw) as RawFixture

    expect(parsed.filings).toHaveLength(19)
  })

  it('confirms public/data/filings.json matches the original source file', () => {
    const originalBytes = readFileSync(ROOT_DATASET_PATH)
    const copiedBytes = readFileSync(PUBLIC_DATASET_PATH)

    expect(copiedBytes.equals(originalBytes)).toBe(true)
    expect(sha256(copiedBytes)).toBe(sha256(originalBytes))
  })
})
