---
name: add-werewolf-role
description: >-
  Use when adding a new character role or card PNG to the One Night Ultimate Werewolf project,
  updating roles.registry.ts, onboarding new Character/ artwork, or extending nightActionType
  without breaking existing deck validation or UI components.
---

# Adding a New Character Role (Role Registry Pattern)

The project uses a centralized **Role Registry Pattern** (`src/shared/roles.registry.ts`) so new roles automatically appear in Deck Setup, Rules Review, Card UI, Day Reference, and Endgame Summary without editing core UI components.

## Step-by-Step Procedure

### 1. Prepare & Verify the Card PNG
- Place the transparent-background `.png` (recommended 3:4 portrait aspect ratio matching existing `1752×2336` assets) into `public/Character/<RoleId>.png`.
- **Unicode Normalization (macOS Trap):** If `<RoleId>` contains diacritics (like `Doppelgänger.png`), ensure the filename is NFC-normalized on disk and avoid accidental NFD mismatches between macOS APFS and Linux ext4.
- Verify alpha transparency and dimensions:
  ```bash
  sips -g pixelWidth -g pixelHeight -g hasAlpha public/Character/<RoleId>.png
  ```
- Do NOT pre-compress manually; `/api/image/Character/[id]` automatically converts and caches alpha-preserving WebP on the fly.

### 2. Register the Role in `src/shared/roles.registry.ts`
Add one `RoleDefinition` entry where `id` matches the `.png` filename (without `.png`):

```ts
{
  id: 'NewRoleId',
  nameVi: 'Tên Tiếng Việt',
  faction: 'village', // 'werewolf' | 'village' | 'tanner' | 'doppelganger'
  subArchetype: 'village_wisdom', // Drives card gradient & border palette
  wakeOrderLabel: '#5-C', // Or 'Không dậy đêm'
  wakeSteps: ['5-C'], // Empty [] if no night wake
  minCopies: 0,
  maxCopies: 1,
  stepCopies: 1, // Set 2 for paired roles like Mason
  isWerewolfCard: false,
  wakesWithWolves: false,
  nightActionType: 'seer_peek', // Reuse existing action type when possible
  descriptionVi: 'Mô tả chi tiết chức năng bằng tiếng Việt dễ hiểu.',
  nightPromptVi: 'Hướng dẫn ngắn gọn hiển thị khi đến lượt ban đêm.',
}
```

### 3. Engine Wiring (Only If Adding a Brand-New Mechanic)
- If the role reuses an existing `nightActionType` (e.g., `none`, `werewolf_pack`, `mason_pack`, `seer_peek`), **zero changes** to `gameEngine.ts` or `NightBoard.tsx` are needed.
- If the role introduces a new mechanic:
  1. Add the new `NightStepId` in canonical order in `src/shared/types.ts` and `NIGHT_STEP_ORDER`.
  2. Handle the action in `applyNightAction()` and `getActiveActorsForStep()` in `src/server/gameEngine.ts`.
  3. Decide whether it counts as card interaction for `AuraSeer` (before `#7-C`) and how `Doppelgänger` copies it (instant in `#1` vs delayed wake vs passive).
  4. Add its interactive controls in `src/components/NightBoard.tsx`.

### 4. Verification Checklist
- Run `npm run typecheck` and `npm run test`.
- Add unit tests in `tests/gameEngine.night.test.ts` (and `tests/gameEngine.vote.test.ts` if it affects voting/winning).
- Verify `/api/image/Character/<RoleId>?w=480` returns `200 OK` with `Content-Type: image/webp` and renders cleanly on `RoleCard`.
