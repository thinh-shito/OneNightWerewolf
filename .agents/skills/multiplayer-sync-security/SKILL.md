---
name: multiplayer-sync-security
description: >-
  Use when writing or debugging Socket.io handlers, RoomManager, multi-room isolation,
  sessionToken auto-reconnect, host migration, anti-cheat state projection, anti-meta night timers,
  or room garbage collection in One Night Ultimate Werewolf.
---

# Multiplayer Sync, Anti-Cheat & Resilience Standards

## 1. Server-Authoritative Anti-Cheat Contract
**Never broadcast raw `ServerRoom` or secret card maps to clients.** Every outbound state emit MUST pass through `projectRoomForPlayer(room, playerId)` to build a per-socket `ClientGameView`:

| Phase | Allowed Secret Data Per Socket | Strictly Redacted |
| :--- | :--- | :--- |
| `LOBBY` / `DECK_SETUP` / `RULES_REVIEW` | Public roster, selected deck, settings, ready flags | No cards dealt yet |
| `CURTAIN_PEEK` | ONLY `myInitialRole` for that player | All other players' cards, center cards |
| `NIGHT` | ONLY `activeNightPrompt` & `myNightResult` if player is an active actor for `currentStep` | All other actors, other cards, center cards, whether current role is in center |
| `DAY` | Timer, early-vote readiness, chat, active deck list | ALL player cards (including own card — locked during Day!), night log, center cards |
| `VOTING` | Timer, own locked vote target, who has voted (boolean only, not targets) | Vote targets of others, all cards |
| `ENDGAME` | Full reveal: `initialRole → finalRole`, center cards, all votes, deaths, winners, `nightLog` | `sessionToken` of other players |

**Never leak `sessionToken` of any player to any other player.**

## 2. Anti-Meta Night Timing
- Build `nightSchedule` from the **selected deck**, NOT from which roles were dealt to players.
- Every night step runs for a **fixed duration** (e.g., `15s`, `20s` for `Doppelgänger`) even when the role is lying in the center or its holder finishes early.
- Do NOT advance early when an actor submits their action — wait for the step timer to expire so observers cannot deduce center cards or actor presence from turn speed.
- On step timeout, call `resolveStepTimeout(state, stepId)` to auto-complete mandatory actions (`Drunk`, post-peek `Witch`) so disconnected players never freeze the game.

## 3. Multi-Room Isolation & Auto-Reconnect
- **Room Codes:** 6-character uppercase alphanumeric excluding ambiguous characters (`0, O, 1, I, L`), accessible via `/room/[roomCode]`.
- **Session Persistence:** Client stores `{ roomCode, playerId, sessionToken }` in `localStorage` (keyed by room code). On page reload or socket reconnect, emit `room:reconnect` with `sessionToken` to re-bind the new `socket.id` to the existing seat without losing role or phase.
- **Clock Sync:** Send `{ phaseEndsAt, serverNow }` with every phase/step change so clients compute `clockOffset = serverNow - Date.now()` and render drift-free countdowns across mobile sleep/wake cycles.
- **Host Migration:** When Host leaves or stays disconnected beyond grace timeout (15s), automatically promote the earliest-joined connected player and emit a Vietnamese notification.
- **Garbage Collection:** Track `room.lastActivityAt` on every event; a periodic sweeper (every 5 minutes) clears timers and deletes rooms idle for `> 2 hours`.

## 4. Verification
- Audit `tests/roomManager.test.ts` to assert that `JSON.stringify(projectRoomForPlayer(...))` during `CURTAIN_PEEK`, `NIGHT`, `DAY`, and `VOTING` contains zero secret roles belonging to other players or center cards.
- Test disconnect/reconnect mid-night and host disconnect mid-lobby/mid-game.
