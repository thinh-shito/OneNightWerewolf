# Ma Sói 1 Đêm (One Night Ultimate Werewolf) — Project Rules

## Core Invariants
1. **100% Vietnamese UI:** Every user-facing label, role name, rule description, toast, chat prompt, and endgame log MUST be in natural Vietnamese.
2. **Server-Authoritative & Anti-Cheat:** The server owns the true deck, center cards, night actions, timers, and vote results. Clients ONLY receive role-projected views (`ClientGameView`) — never transmit other players' cards or center cards before `ENDGAME`.
3. **Role Registry & Asset Layout:**
   - Character art lives in `public/Character/{id}.png` (19 roles); global UI artwork lives in `public/assets/` (`Cover.png` for the app opening cover, `purdah.png` for the interactive card curtain & face-down card back).
   - All character definitions live in `src/shared/roles.registry.ts`. Dropping a new `.png` into `public/Character/` and adding one registry entry must automatically wire up deck setup, rules review, card UI, and night flow without touching core UI code.
4. **Mobile-First One-Handed UX:** Zero horizontal overflow on `360px–430px` viewports; all interactive buttons and cards must have a minimum `44×44px` touch target.
5. **Pure Testable Game Engine:** Keep `src/server/gameEngine.ts` and `src/shared/deckValidation.ts` pure and deterministic (no Socket.io or React imports) so every role and voting edge case is unit-tested with Vitest.

## Project Skills (`.agents/skills/`)
Load the relevant skill before working on its domain:
- `onuw-game-rules` — Official 19-role wake order, `Doppelgänger` matrix, `AuraSeer` tracking, `BodyGuard`/`Hunter`/`Tanner` voting & win resolution.
- `add-werewolf-role` — End-to-end checklist for adding a new character PNG, registry entry, image normalization, and tests.
- `multiplayer-sync-security` — Multi-room isolation, `sessionToken` auto-reconnect, host migration, anti-meta timers, and anti-cheat projection.
- `werewolf-card-ui` — Medieval card visual tokens, `Cormorant Garamond` / `Be Vietnam Pro` typography, WebP asset pipeline, and Framer Motion curtain reveal.
