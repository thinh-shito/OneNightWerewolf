---
name: onuw-game-rules
description: >-
  Use when implementing, modifying, debugging, or writing unit tests for One Night Ultimate Werewolf
  game logic, night wake order, Doppelgänger interactions, AuraSeer thumbs-up tracking,
  deck validation constraints, or BodyGuard/Hunter/Tanner voting and win resolution.
---

# One Night Ultimate Werewolf — Rules & Edge-Case Reference

## 1. Deck Setup Constraints (`deckValidation.ts`)
Every valid deck for `N` players (`3 ≤ N ≤ 10`) MUST satisfy all rules:
- **Exact card count:** `totalCards === N + 3` (`N` dealt to players + `3` center cards).
- **At least 1 Werewolf card:** At least one of `Werewolf`, `AlphaWerewolf`, `MysticWolf`, or `DreamWolf`.
- **Mason pairs only:** `Mason` count MUST be `0` or `2` (`stepCopies: 2`).
- **Alpha Werewolf center card:** When `AlphaWerewolf` is in the deck, the engine automatically places a 4th center card (`Center Werewolf`, index `3`) face-down next to the 3 standard center cards. It does NOT count toward `N + 3`.

## 2. Canonical Night Wake Order (Strict Sequence)
Build the night schedule from **all roles in the selected deck** (never from who holds them) so players cannot infer center cards from skipped steps.

| Step | Role(s) | Action / Visibility |
| :--- | :--- | :--- |
| `#1` | `Doppelgänger` | Views 1 other player's card and copies that role. Executes instant actions immediately (see matrix below). |
| `#2` | `Werewolf`, `AlphaWerewolf`, `MysticWolf`, `Doppel-Wolf` | See all other wolves; `DreamWolf` / `Doppel-DreamWolf` stays asleep and shows 👍. **Lone Wolf:** if only 1 wolf wakes AND no `DreamWolf` / `Doppel-DreamWolf` is in play, that wolf may view 1 center card (`0–2`). |
| `#2-B` | `AlphaWerewolf` | Swaps 1 non-wolf player's card with the 4th Center Werewolf card (without viewing). Newly converted player does NOT know and does NOT wake as a wolf. |
| `#2-C` | `MysticWolf` | Views 1 other player's card. |
| `#3` | `Minion` | Sees all original Werewolves (including `DreamWolf` & `Doppel-Wolf` 👍). Does NOT see a player secretly converted by `AlphaWerewolf`. |
| `#4` | `Mason` (+ `Doppel-Mason`) | Sees the other Mason(s) in play. |
| `#5` | `Seer` | Views **1 other player's card** OR **2 center cards** (`0–2`). |
| `#5-B` | `ApprenticeSeer` | Views **1 center card** (`0–2`). |
| `#6` | `Robber` | Swaps own card with 1 other player and views the new card received. |
| `#6-B` | `Witch` | Optional: views **1 center card** (`0–2`). If viewed, **MUST** swap that center card with any player (including self). May skip without viewing. |
| `#7` | `Troublemaker` | Swaps the cards of 2 other players (without viewing). |
| `#7-C` | `AuraSeer` | Sees 👍 on every player who **actually viewed or moved a card** in steps prior to `#7-C`. |
| `#7-C2` | `Doppel-AuraSeer` | Same as `#7-C` (scheduled whenever both `Doppelgänger` and `AuraSeer` are in the deck). |
| `#8` | `Drunk` | **Mandatory:** swaps own card with 1 center card (`0–2`) without viewing. |
| `#9` | `Insomniac` | Views the card currently in front of themselves. |
| `#9a` | `Doppel-Insomniac` | Same as `#9` (scheduled whenever both `Doppelgänger` and `Insomniac` are in the deck). |

## 3. `Doppelgänger` Resolution Matrix
Track `initialRole` (immutable, determines wake-up) separately from `currentCard` (physical card on table) and `doppelgangerCopiedRole`:
- **Instant in `#1`:** `AlphaWerewolf`, `MysticWolf`, `Seer`, `ApprenticeSeer`, `Robber`, `Witch`, `Troublemaker`, `Drunk`, `Minion` (immediately sees original wolves).
- **Wakes later:** `Werewolf` / `AlphaWerewolf` / `MysticWolf` → wakes at `#2` with wolves; `Mason` → wakes at `#4`; `AuraSeer` → wakes at `#7-C2`; `Insomniac` → wakes at `#9a`.
- **Passive / Voting:** `DreamWolf` (sleeps, shows 👍 at `#2` & `#3`), `Villager`, `Hunter`, `BodyGuard`, `Tanner`.
- **If the physical `Doppelgänger` card is moved** (by `Robber`, `Witch`, `Troublemaker`, `Drunk`, `AlphaWerewolf`): whoever holds the `Doppelgänger` card at voting inherits `doppelgangerCopiedRole`'s team and voting abilities (`Hunter`, `BodyGuard`, `Tanner`). Viewers (`Seer`, `Robber`, `MysticWolf`, `Insomniac`) only see `Doppelgänger`, not what was copied.

## 4. `AuraSeer` Interaction Rules (`#7-C`)
Record `playerId` in `cardInteractedPlayerIds` ONLY when the player **actually views or moves a card** before `#7-C`:
- **YES:** `Doppelgänger` (when viewing), Lone Wolf (ONLY if they actually peeked a center card), `AlphaWerewolf` (when swapping), `MysticWolf` (when viewing), `Seer`, `ApprenticeSeer`, `Robber`, `Witch` (ONLY if they viewed & swapped — NOT if skipped), `Troublemaker`.
- **NO:** Normal Werewolf pack wake-up without peeking center, `DreamWolf`, `Minion`, `Mason`, `Drunk` (`#8`, after `#7-C`), `Insomniac` (`#9`, after `#7-C`), `Villager`, `Hunter`, `BodyGuard`, `Tanner`.

## 5. Voting & Winner Resolution (`resolveVotesAndWinners`)
Always evaluate voting abilities and team allegiance using each player's **final physical card** (resolving `Doppelgänger` → `doppelgangerCopiedRole`):
1. **Tally votes:** Players cannot vote for themselves. Count votes received per player.
2. **`BodyGuard` protection:** Every player whose final role is `BodyGuard` grants death immunity to the player they voted for.
3. **Determine vote deaths:** Filter out `BodyGuard`-protected players. Find `maxVotes` among remaining players:
   - If `maxVotes >= 2`: ALL non-protected players tied at `maxVotes` die.
   - If `maxVotes < 2` (e.g., everyone got 1 vote, or only protected players got ≥2): NO ONE dies from the vote.
4. **`Hunter` retaliation (iterative):** If any dead player has final role `Hunter`, their vote target also dies (even with 1 vote) UNLESS that target is protected by `BodyGuard`. Repeat until no new Hunter deaths trigger.
5. **Determine winning factions:**
   - **Tanner (`tanner`):** Wins if at least 1 final `Tanner` died.
   - **Village (`village`):** Wins if:
     - At least 1 final Werewolf (`Werewolf`, `AlphaWerewolf`, `MysticWolf`, `DreamWolf`) died, **OR**
     - Zero Werewolves are on players' hands AND no one died, **OR**
     - Zero Werewolves are on players' hands AND `Minion` is on a player's hand AND `Minion` died.
   - **Werewolf (`werewolf` — Wolves & `Minion`):** Wins if:
     - At least 1 Werewolf is on players' hands AND zero Werewolves died AND zero Tanners died, **OR**
     - Zero Werewolves are on players' hands AND `Minion` is on a player's hand AND `Minion` survived AND at least 1 non-Tanner died.
   - *Co-win note:* If both a Werewolf and `Tanner` die, **both Village and Tanner win**.

## Common Mistakes to Avoid
- Treating `DreamWolf` as absent for Lone Wolf — if 1 waking wolf sees `DreamWolf`'s 👍, they are NOT a lone wolf.
- Letting `AlphaWerewolf`'s converted victim wake at `#2` or appear to `Minion` at `#3` — they must remain unaware.
- Evaluating `BodyGuard`, `Hunter`, or `Tanner` using `initialRole` instead of `finalRole`.
