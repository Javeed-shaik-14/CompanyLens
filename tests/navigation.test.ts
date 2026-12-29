import { describe, expect, it } from 'vitest'
import { NAV_ITEMS } from '../src/components/common/navigationTypes.ts'

describe('navigation configuration', () => {
  it('defines all five primary sections with unique IDs and non-empty labels', () => {
    expect(NAV_ITEMS.map((item) => item.id)).toEqual([
      'overview',
      'financials',
      'timeline',
      'data-quality',
      'sources',
    ])

    const uniqueIds = new Set(NAV_ITEMS.map((item) => item.id))
    expect(uniqueIds.size).toBe(NAV_ITEMS.length)

    for (const item of NAV_ITEMS) {
      expect(item.label.trim().length).toBeGreaterThan(0)
      expect(item.description.trim().length).toBeGreaterThan(0)
    }
  })
})
