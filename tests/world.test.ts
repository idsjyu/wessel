import { describe, expect, it } from 'vitest'
import { resolveAnchor } from '../src/world/geometry'
import { assertValidWorld, validateWorld } from '../src/world/validation'

describe('world migration foundations', () => {
  it('resolves local offsets around an anchored entity', () => {
    expect(resolveAnchor({ position: [2, 3], yaw: Math.PI / 2 }, [1, 0])).toEqual([2, 4])
  })

  it('validates the first furniture entity and asset catalog', () => {
    expect(validateWorld()).toEqual([])
    expect(() => assertValidWorld()).not.toThrow()
  })
})
