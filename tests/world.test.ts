import { describe, expect, it } from 'vitest'
import { resolveAnchor } from '../src/world/geometry'
import { assertValidWorld, validateWorld } from '../src/world/validation'
import { isPlayerModelAssetRegistered, PLAYER_ANIMATION_ASSETS, PLAYER_MODEL_ASSET, PLAYER_MODEL_URL, playerAnimationForPose } from '../src/world/assets/playerModel'

describe('world migration foundations', () => {
  it('resolves local offsets around an anchored entity', () => {
    expect(resolveAnchor({ position: [2, 3], yaw: Math.PI / 2 }, [1, 0])).toEqual([2, 4])
  })

  it('validates the first furniture entity and asset catalog', () => {
    expect(validateWorld()).toEqual([])
    expect(() => assertValidWorld()).not.toThrow()
  })

  it('keeps the supplied player model on its registered stable asset path', () => {
    expect(PLAYER_MODEL_ASSET.source).toBe('assets/models/wessel_t-pose.fbx')
    expect(PLAYER_MODEL_ASSET.url).toBe(PLAYER_MODEL_URL)
    expect(PLAYER_MODEL_ASSET.scale).toBeGreaterThan(0)
    expect(PLAYER_MODEL_ASSET.scale).toBeLessThan(0.02)
    expect(isPlayerModelAssetRegistered({ assets: {
      [PLAYER_MODEL_ASSET.source]: { path: PLAYER_MODEL_URL },
      [PLAYER_ANIMATION_ASSETS.idle.source]: { path: PLAYER_ANIMATION_ASSETS.idle.url },
      [PLAYER_ANIMATION_ASSETS.walk.source]: { path: PLAYER_ANIMATION_ASSETS.walk.url },
    } })).toBe(true)
  })

  it('selects the supplied walk clip only while the driver is walking', () => {
    expect(playerAnimationForPose('stand')).toBe('idle')
    expect(playerAnimationForPose('sitEat')).toBe('idle')
    expect(playerAnimationForPose('walk')).toBe('walk')
  })
})
