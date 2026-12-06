# Wessel migration TODO

## Phase 1 — world foundations and first asset extraction

- [x] Add shared geometry types and transform helpers for world-space and local-space coordinates.
- [x] Add asset metadata with bounds and named interaction sockets.
- [x] Add stable furniture entity metadata that references an asset ID and room ID.
- [x] Add world validation for finite coordinates, known rooms, valid asset references, and socket data.
- [x] Extract the refrigerator into a reusable local-space asset while keeping its current appearance and gameplay placement.
- [x] Preserve current rendering, interaction behavior, navigation, and simulation behavior.
- [x] Run typecheck, all tests, production build, diff checks, and the versioned release workflow.

## Later migration phases

- [ ] Convert all furniture geometry to local-space asset components.
- [ ] Replace raw furniture placement with room-relative and wall-relative anchors.
- [ ] Generate walls, openings, and navigation points from parametric floor plans.
- [ ] Replace hard-coded character targets with semantic interaction sockets.
- [ ] Introduce a character registry and multiple-character runtime state.
- [ ] Extract behaviors into composable, data-driven jobs.
- [ ] Add alternate floor plans, asset variants, and a second character as migration fixtures.
