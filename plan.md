# Wessel 3D World Migration Plan

## Goal

Migrate the current Three.js world from component-local raw coordinates toward a data-driven world model that supports new characters, floor plans, furniture variants, new furniture, and configurable behaviors without changing unrelated gameplay code.

## Scope of this phase

This first phase is intentionally low risk and preserves the current visual scene. It introduces shared geometry types and transform helpers, asset/entity metadata, world validation, and separates the refrigerator's local geometry from its world placement. Existing simulation and navigation behavior remain unchanged.

## Design

### Design movement

- **Picture-book construction kit (0.42):** named sockets, visible anchors, and hand-drawn proportions make the world feel assembled from reusable pieces.
- **Quiet architectural blueprint (0.31):** room frames, walls, and navigation are treated as measured source data.
- **Modular toy-box (0.27):** furniture and characters are interchangeable content entities with stable IDs.

Chosen direction: **Picture-book construction kit** with the blueprint's data discipline.

### Core principles

1. Asset-local geometry never contains apartment coordinates.
2. Gameplay references stable entity IDs and semantic sockets, not mesh coordinates.
3. Room and object placement are resolved centrally and validated before rendering.
4. Existing visuals and simulation behavior remain stable during incremental migration.

### Color philosophy

Keep the existing cream, ink, cobalt, coral, and orange palette in this phase. Styling will later move behind a world theme so asset geometry and visual appearance can change independently.

### Layout paradigm

Rooms define frames and boundaries. Entities are placed by anchors or semantic wall/room rules. A resolver converts those definitions to world-space transforms consumed by rendering, interaction, and navigation.

### Signature elements

- Named interaction sockets such as `front`, `handle`, and `stand`.
- Stable entity IDs shared by rendering and gameplay.
- Development diagnostics for invalid room references, placements, and sockets.

### Interaction philosophy

A player interaction targets a meaningful object (`fridge`) and action (`meal`); the controller resolves where the character should stand. Changing a model or room should not change the action API.

### Animation

The rigged FBX supplies the skeleton and motion clips. The Rodin PBR upload supplies matching diffuse, normal, and metallic-roughness maps extracted into small runtime texture assets. Hips translation tracks are removed from Idle and Walk, so CharDriver remains the only source of world travel. Walk playback is calibrated against the authored cycle distance.

The player uses a shared 0.32 m collision radius and a 1.1 m collision height. Short navigation routes test that envelope against furniture blockers while interaction targets remain owned by semantic approach and spot coordinates.

### Typography system

No UI typography changes in this phase. Existing Patrick Hand UI remains unchanged.

### Brand essence

A hand-drawn life simulation whose apartment is assembled from reusable, editable world content. Personality: intimate, playful, resilient.

### Brand voice

No player-facing copy changes in this phase. Future diagnostics remain developer-facing and precise.

### Wordmark & logo

No changes.

### Signature brand color

Cobalt remains the primary world/UI anchor color.

## Architecture

```text
src/world/
  geometry.ts              shared vectors, anchors, transforms, bounds
  assets/types.ts          asset metadata and sockets
  assets/catalog.ts        registered asset definitions
  validation.ts            development/test validation of the resolved world
  layout.ts                current apartment data and compatibility exports
  Furniture.tsx            renderers; gradually becomes thin entity composition
```

The first migrated asset is the refrigerator. Its mesh details are local to `FridgeAsset`; its placement remains owned by the layout/entity definition. The supplied Wessel GLB is the first character asset fixture: its bytes are registered in managed storage and selected through `assets/playerModel.ts`, while the mutable driver root remains owned by the actor runtime. Later furniture and characters will follow the same separation.

### Player asset animation

The supplied `wessel_t-pose.fbx` is a skinned Mixamo-style humanoid with 65 bones. `Idle.fbx` and `StandardWalk.fbx` contain matching animation clips. The renderer loads the three registered assets with `useFBX`, clones the rig with `SkeletonUtils.clone`, and gives each character instance its own `AnimationMixer`. The existing `CharDriver`, root translation, yaw smoothing, floor contact, shadow flags, and prop visibility stay outside the animation layer.

The current clip policy uses `StandardWalk` while the driver pose is `walk` and `Idle` for every other pose. This keeps unsupported actions visually stable instead of applying topology-dependent vertex edits. New clips can be added by registering another matching FBX and extending `PLAYER_ANIMATION_ASSETS` plus `playerAnimationForPose`.

## Required outcomes

- Existing game behavior and scene appearance remain unchanged.
- Shared vector and anchor types exist without duplicating tuple conventions.
- Asset metadata can describe bounds and named interaction sockets.
- Stable entity metadata can link a furniture entity to an asset and room.
- World validation catches invalid room references and non-finite anchors.
- Refrigerator geometry is reusable and no longer owns apartment placement.
- The supplied rigged player assets load from registered stable paths, use the Rodin PBR material source, never leave Wessel in T-pose, and remain compatible with the existing driver and interaction logic.
- Imported root motion is stripped, feet remain grounded by explicit model calibration, walk timing matches the world travel speed, and short routes respect the shared furniture-clearance envelope.
- DOM labels and bubbles use a stable portal and visibility-only updates so Html overlays do not rebuild secondary roots during scene transitions.
- Typecheck, tests, production build, and release workflow pass.
