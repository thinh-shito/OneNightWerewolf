---
name: werewolf-card-ui
description: >-
  Use when designing or editing UI components, RoleCard, CurtainReveal, NightBoard, DayTable,
  VoteScreen, EndgameSummary, Tailwind styles, typography, or responsive mobile layouts
  for Ma Sói 1 Đêm.
---

# Vietnamese Medieval Card UI & Mobile-First UX System

## 1. Typography & Language
- **100% Vietnamese:** Every label, badge, tooltip, button, modal, and error message must be written in natural, idiomatic Vietnamese.
- **Card Titles & Headings:** `Cormorant Garamond` (bold serif, Vietnamese diacritics supported via `next/font/google`).
- **Body, Abilities & Controls:** `Be Vietnam Pro` (crisp legibility on small mobile screens).

## 2. Visual Assets & Card Tokens (`RoleCard.tsx`, `Cover`, `CurtainReveal`)
All artwork shares a cohesive **3:4 (`1752×2336`) antique ivory-gold lace & medieval woodcut** aesthetic on deep obsidian (`#09090B`), served as cached alpha-preserving WebP via `/api/image/[group]/[id]?w=...`:

- **App Opening Cover (`public/assets/Cover.png`):** Served via `/api/image/assets/Cover?w=900`. Displayed prominently on the landing/splash screen (`/`) above or behind the **Tạo Phòng Mới** / **Tham Gia Phòng** controls, setting the gothic moonlit atmosphere immediately when opening the app.
- **Card Curtain & Face-Down Back (`public/assets/purdah.png`):** Served via `/api/image/assets/purdah?w=560`. Used for:
  1. The **interactive vertical-drag veil** in `CurtainReveal.tsx` before each player peeks at their role card.
  2. The **uniform face-down card back** in `RoleCard.tsx` (center cards, unrevealed cards, locked Day card) so hidden cards give zero visual hints.
- **Character Illustrations (`public/Character/{id}.png`):** Served via `/api/image/Character/${encodeURIComponent(role.id)}?w=560` (transparent PNG cutouts layered over archetype gradients).

| Archetype | Roles | Background Gradient | Border / Accent |
| :--- | :--- | :--- | :--- |
| `werewolf` | `Werewolf`, `AlphaWerewolf`, `MysticWolf`, `DreamWolf`, `Minion` | `#450A0A` → `#7F1D1D` (crimson wine) | Burnished bronze-red gold |
| `village_wisdom` | `Seer`, `ApprenticeSeer`, `AuraSeer`, `Mason`, `BodyGuard`, `Hunter`, `Insomniac`, `Villager` | `#064E3B` → `#1E3A8A` (emerald to royal blue) | Warm cream gold |
| `village_trickster` | `Robber`, `Witch`, `Troublemaker`, `Drunk` | `#312E81` → `#4C1D95` (indigo to royal violet) | Luminous silver-violet |
| `tanner` | `Tanner` | `#78350F` → `#451A03` (burnt amber / earthy brown) | Aged copper |
| `doppelganger` | `Doppelgänger` | `#374151` → `#581C87` (misty silver to smoky purple) | Ethereal pale silver |

- **Card Back:** Uses `public/assets/purdah.png` (`/api/image/assets/purdah?w=480`) framed cleanly in a 3:4 rounded card border so face-down cards give zero visual hints.
- **Card Front:** Outer gilded frame + inner hairline border + subtle radial spotlight behind the transparent character PNG + grounded drop-shadow + bottom velvet scrim holding the `Cormorant Garamond` title, faction badge, wake order pill, and Vietnamese ability text.

## 3. Interactive Curtain Peek (`CurtainReveal.tsx`)
- Renders the full-bleed `public/assets/purdah.png` (`/api/image/assets/purdah?w=560`) curtain directly over the player's face-up `RoleCard` inside a clipped 3:4 frame.
- Uses Framer Motion vertical drag (`drag="y"`, `dragConstraints={{ top: -cardHeight, bottom: 0 }}`, `dragElastic={0.08}`) with a gilded bottom pull-tab prompt (*"Vuốt màn chắn lên để xem vai trò"*).
- Must set `touch-action: none` on the curtain surface so mobile browsers do not hijack vertical swipes for page scrolling or pull-to-refresh.
- On release (`onDragEnd` / pointer up), spring smoothly back to `y = 0` so `purdah.png` covers the card again and bystanders cannot peek.
- Include a press-and-hold fallback button for desktop trackpad accessibility.

## 4. Mobile-First Ergonomics (`360px–430px`)
- **Zero horizontal overflow:** Never allow wide tables or fixed-pixel grids to overflow `360px`.
- **Minimum touch target:** Every button, card tap target, seat selector, and vote button MUST be at least `44×44px` (`min-h-11 min-w-11`).
- **One-handed reach:** Keep primary CTAs (*Xác nhận*, *Sẵn sàng*, *Chốt phiếu*) anchored cleanly in the thumb-friendly lower viewport area with safe-area bottom padding.
- **Day Discussion Table (`DayTable.tsx`):** Keep personal suspicion tags strictly local to the client; lock own-card peek completely during Day.
