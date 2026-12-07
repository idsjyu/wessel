import { describe, expect, it } from 'vitest'
import { resolveAnchor } from '../src/world/geometry'
import { assertValidWorld, validateWorld } from '../src/world/validation'
import { deformPlayerModelVertices, isPlayerModelAssetRegistered, PLAYER_MODEL_ASSET, PLAYER_MODEL_URL } from '../src/world/assets/playerModel'

describe('world migration foundations', () => {
  it('resolves local offsets around an anchored entity', () => {
    expect(resolveAnchor({ position: [2, 3], yaw: Math.PI / 2 }, [1, 0])).toEqual([2, 4])
  })

  it('validates the first furniture entity and asset catalog', () => {
    expect(validateWorld()).toEqual([])
    expect(() => assertValidWorld()).not.toThrow()
  })

  it('keeps the supplied player model on its registered stable asset path', () => {
    expect(PLAYER_MODEL_ASSET.source).toBe('assets/models/t_pose_character_v3_slim_neck_round_head.glb')
    expect(PLAYER_MODEL_ASSET.url).toBe(PLAYER_MODEL_URL)
    expect(isPlayerModelAssetRegistered({ assets: { [PLAYER_MODEL_ASSET.source]: { path: PLAYER_MODEL_URL } } })).toBe(true)
  })

  it('relaxes the authored T-pose and responds to the existing shoulder targets', () => {
    const source = new Float32Array([0, 0.22, 0.4])
    const relaxed = new Float32Array(3)
    deformPlayerModelVertices(source, relaxed, { sLx: 0, sLz: 0, sRx: 0, sRz: 0, eL: 0, eR: 0, hLx: 0, hRx: 0, walkPhase: 0 })
    expect(relaxed[1]).toBeLessThan(source[1])
    expect(Math.abs(relaxed[2])).toBeLessThan(Math.abs(source[2]))

    const raised = new Float32Array(3)
    deformPlayerModelVertices(source, raised, { sLx: -2.6, sLz: 0, sRx: 0, sRz: 0, eL: 0, eR: 0, hLx: 0, hRx: 0, walkPhase: 0 })
    expect(raised[1]).toBeGreaterThan(relaxed[1])
  })
})
