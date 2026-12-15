'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Info,
  Moon,
  Play,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { getRecommendedDeck, validateDeck } from '@/shared/deckValidation';
import { ROLES_REGISTRY } from '@/shared/roles.registry';
import type { CardArchetype, ClientGameView, RoleDefinition, RoomSettings } from '@/shared/types';
import { RoleDetailModal } from './RoleDetailModal';

interface DeckSetupViewProps {
  view: ClientGameView;
  onUpdateDeck: (deck: string[]) => void;
  onUpdateSettings: (patch: Partial<RoomSettings>) => void;
  onStartRules: () => void;
  onBackToLobby: () => void;
}

const DAY_DURATIONS: Array<{ value: RoomSettings['dayDurationSeconds']; label: string }> = [
  { value: 180, label: '3p' },
  { value: 300, label: '5p' },
  { value: 420, label: '7p' },
  { value: 600, label: '10p' },
];

const NIGHT_SPEEDS: Array<{ value: RoomSettings['nightStepSeconds']; label: string }> = [
  { value: 10, label: '10s' },
  { value: 15, label: '15s' },
  { value: 20, label: '20s' },
];

const SELECTED_PILL_STYLES: Record<CardArchetype, string> = {
  werewolf: 'bg-red-600/90 border-red-400/70 text-white shadow-md shadow-red-950/50',
  village_wisdom: 'bg-sky-600/90 border-sky-400/70 text-white shadow-md shadow-sky-950/50',
  village_trickster:
    'bg-violet-600/90 border-violet-400/70 text-white shadow-md shadow-violet-950/50',
  tanner: 'bg-amber-500 border-amber-300 text-zinc-950 shadow-md shadow-amber-950/50',
  doppelganger: 'bg-purple-600/90 border-purple-400/70 text-white shadow-md shadow-purple-950/50',
};

export function DeckSetupView({
  view,
  onUpdateDeck,
  onUpdateSettings,
  onStartRules,
  onBackToLobby,
}: DeckSetupViewProps) {
  const [inspectRoleId, setInspectRoleId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);

  const me = view.players.find((p) => p.id === view.myPlayerId);
  const isHost = Boolean(me?.isHost);

  const validation = useMemo(
    () => validateDeck(view.selectedDeck, view.players.length),
    [view.selectedDeck, view.players.length]
  );

  const countMap = useMemo(() => {
    const map: Record<string, number> = {};
    for (const id of view.selectedDeck) {
      map[id] = (map[id] ?? 0) + 1;
    }
    return map;
  }, [view.selectedDeck]);

  const setRoleCount = (roleId: string, nextCount: number) => {
    if (!isHost) return;
    const nextDeck = view.selectedDeck.filter((id) => id !== roleId);
    for (let i = 0; i < nextCount; i++) {
      nextDeck.push(roleId);
    }
    onUpdateDeck(nextDeck);
  };

  const remainingSlots = Math.max(0, validation.requiredCards - validation.selectedCount);

  const isSlotDisabled = (role: RoleDefinition, isActive: boolean): boolean => {
    if (!isHost) return true;
    if (isActive) return false; // Always allow deselecting an active role
    if (remainingSlots < role.stepCopies) return true; // Hard cap at N + 3 (and 2 slots for Mason)
    // If no werewolf has been picked yet and this pick would fill the last remaining slot(s), only allow Werewolf cards
    if (validation.wolfCount === 0 && !role.isWerewolfCard && remainingSlots <= role.stepCopies) {
      return true;
    }
    return false;
  };

  const handleToggleSlot = (role: RoleDefinition, slotIndex: number) => {
    if (!isHost) return;
    const current = countMap[role.id] ?? 0;

    // Paired roles (e.g., Mason): toggling any slot toggles both copies together (0 <-> 2)
    if (role.stepCopies > 1) {
      if (current > 0) {
        setRoleCount(role.id, 0);
      } else if (!isSlotDisabled(role, false)) {
        setRoleCount(role.id, role.stepCopies);
      }
      return;
    }

    // Single or multi-copy roles: if clicking an active slot, turn it off (decrement); else increment if allowed
    const slotIsActive = slotIndex < current;
    if (slotIsActive) {
      setRoleCount(role.id, Math.max(role.minCopies, current - 1));
    } else if (!isSlotDisabled(role, false)) {
      setRoleCount(role.id, Math.min(role.maxCopies, current + 1));
    }
  };

  const applyPreset = () => {
    if (!isHost) return;
    onUpdateDeck(getRecommendedDeck(view.players.length));
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-3 px-4 py-4 pb-36">
      {/* Compact Centered Header */}
      <div className="text-center">
        <div className="flex items-center justify-between gap-2">
          {isHost ? (
            <button
              type="button"
              onClick={onBackToLobby}
              aria-label="Quay lại sảnh"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-amber-100 hover:bg-white/10"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          ) : (
            <div className="w-10" />
          )}

          <div className="flex items-center gap-1.5">
            {isHost && (
              <button
                type="button"
                onClick={applyPreset}
                className="flex min-h-10 items-center gap-1 rounded-xl border border-amber-400/45 bg-amber-500/15 px-2.5 text-xs font-semibold text-amber-100 hover:bg-amber-500/25"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                Gợi ý ({view.players.length} người)
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSettings((v) => !v)}
              aria-label="Cài đặt thời gian"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border transition ${
                showSettings
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-white/15 bg-white/5 text-amber-100/80 hover:bg-white/10'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
          </div>
        </div>

        <h1 className="font-display mt-2 text-2xl font-bold text-amber-50 sm:text-3xl">
          Chọn các vai trò trong ván
        </h1>
        <p className="mt-0.5 text-xs text-amber-200/75">
          Các vai được sắp xếp theo đúng thứ tự thức dậy
        </p>
      </div>

      {/* Collapsible Timer Settings */}
      {showSettings && (
        <div className="gilded-panel grid grid-cols-2 gap-3 rounded-2xl p-3">
          <div>
            <label className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-amber-200/85">
              <Clock className="h-3.5 w-3.5" />
              Thảo luận
            </label>
            <div className="grid grid-cols-4 gap-1">
              {DAY_DURATIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ dayDurationSeconds: opt.value })}
                  className={`min-h-9 rounded-lg border text-[11px] font-semibold ${
                    view.settings.dayDurationSeconds === opt.value
                      ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                      : 'border-white/10 bg-black/35 text-amber-100/70'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-amber-200/85">
              <Moon className="h-3.5 w-3.5" />
              Mỗi lượt đêm
            </label>
            <div className="grid grid-cols-3 gap-1">
              {NIGHT_SPEEDS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ nightStepSeconds: opt.value })}
                  className={`min-h-9 rounded-lg border text-[11px] font-semibold ${
                    view.settings.nightStepSeconds === opt.value
                      ? 'border-indigo-400 bg-indigo-500/25 text-indigo-100'
                      : 'border-white/10 bg-black/35 text-amber-100/70'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* AlphaWerewolf 4th Center Card Notice */}
      {validation.hasCenterWolf && (
        <div className="flex items-center gap-2 rounded-xl border border-red-400/40 bg-red-950/45 px-3 py-2 text-[11px] text-red-100">
          <Info className="h-4 w-4 shrink-0 text-red-300" />
          <span>
            <strong>Sói Đầu Đàn</strong> tự động thêm <strong>1 lá Sói Trung Tâm</strong> úp giữa
            bàn.
          </span>
        </div>
      )}

      {/* Compact Netgames-Style Stacked Role Toggle Rows */}
      <div className="flex flex-col gap-2">
        {ROLES_REGISTRY.map((role) => {
          const count = countMap[role.id] ?? 0;
          const slots = Array.from({ length: role.maxCopies }, (_, i) => i);

          return (
            <div key={role.id} className="flex items-center gap-1.5">
              <div
                className="grid flex-1 gap-1.5"
                style={{ gridTemplateColumns: `repeat(${role.maxCopies}, minmax(0, 1fr))` }}
              >
                {slots.map((slotIdx) => {
                  const isActive = slotIdx < count;
                  const disabled = isSlotDisabled(role, isActive);
                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleToggleSlot(role, slotIdx)}
                      className={`flex min-h-12 items-center justify-center rounded-xl border px-2 text-sm font-semibold transition active:scale-[0.98] ${
                        isActive
                          ? SELECTED_PILL_STYLES[role.subArchetype]
                          : disabled
                          ? 'cursor-not-allowed border-white/5 bg-zinc-900/60 text-zinc-500 opacity-45'
                          : 'border-white/10 bg-zinc-800/85 text-zinc-200 hover:bg-zinc-700/85'
                      } ${!isHost ? 'cursor-default' : ''}`}
                    >
                      <span className="truncate">{role.nameVi}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setInspectRoleId(role.id)}
                aria-label={`Xem luật ${role.nameVi}`}
                className="flex h-12 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-zinc-900/90 text-amber-200/70 transition hover:border-amber-400/45 hover:text-amber-100"
              >
                <Info className="h-4 w-4" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Sticky Bottom Validation & Start CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-300/25 bg-[#09090B]/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-md flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span
                className={`rounded-full px-2.5 py-0.5 font-bold ${
                  validation.selectedCount === validation.requiredCards
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-amber-500/20 text-amber-200'
                }`}
              >
                {validation.selectedCount}/{validation.requiredCards} lá
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-semibold ${
                  validation.wolfCount >= 1
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-red-500/25 text-red-200'
                }`}
              >
                Sói: {validation.wolfCount}
              </span>
            </div>

            {validation.valid ? (
              <span className="inline-flex items-center gap-1 font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Hợp lệ
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 truncate text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{validation.issues[0]?.messageVi}</span>
              </span>
            )}
          </div>

          {isHost ? (
            <button
              type="button"
              disabled={!validation.valid}
              onClick={onStartRules}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-5 text-base font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Play className="h-4 w-4 fill-current" />
              Bắt Đầu Ván Chơi
            </button>
          ) : (
            <div className="flex min-h-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-xs text-amber-100/80">
              Đang chờ Chủ phòng hoàn tất bộ bài...
            </div>
          )}
        </div>
      </div>

      <RoleDetailModal roleId={inspectRoleId} onClose={() => setInspectRoleId(null)} />
    </div>
  );
}
