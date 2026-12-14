'use client';

import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Info,
  Minus,
  Moon,
  Play,
  Plus,
  Sparkles,
} from 'lucide-react';
import { getRecommendedDeck, validateDeck } from '@/shared/deckValidation';
import { ROLES_REGISTRY } from '@/shared/roles.registry';
import type { ClientGameView, RoomSettings } from '@/shared/types';
import { RoleCard } from './RoleCard';
import { RoleDetailModal } from './RoleDetailModal';

interface DeckSetupViewProps {
  view: ClientGameView;
  onUpdateDeck: (deck: string[]) => void;
  onUpdateSettings: (patch: Partial<RoomSettings>) => void;
  onStartRules: () => void;
  onBackToLobby: () => void;
}

const DAY_DURATIONS: Array<{ value: RoomSettings['dayDurationSeconds']; label: string }> = [
  { value: 180, label: '3 phút' },
  { value: 300, label: '5 phút' },
  { value: 420, label: '7 phút' },
  { value: 600, label: '10 phút' },
];

const NIGHT_SPEEDS: Array<{ value: RoomSettings['nightStepSeconds']; label: string }> = [
  { value: 10, label: '10s' },
  { value: 15, label: '15s' },
  { value: 20, label: '20s' },
];

export function DeckSetupView({
  view,
  onUpdateDeck,
  onUpdateSettings,
  onStartRules,
  onBackToLobby,
}: DeckSetupViewProps) {
  const [inspectRoleId, setInspectRoleId] = useState<string | null>(null);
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

  const adjustRole = (roleId: string, delta: number) => {
    if (!isHost) return;
    const def = ROLES_REGISTRY.find((r) => r.id === roleId);
    if (!def) return;
    const current = countMap[roleId] ?? 0;
    const nextCount = Math.max(def.minCopies, Math.min(def.maxCopies, current + delta * def.stepCopies));
    if (nextCount === current) return;

    const nextDeck = view.selectedDeck.filter((id) => id !== roleId);
    for (let i = 0; i < nextCount; i++) {
      nextDeck.push(roleId);
    }
    onUpdateDeck(nextDeck);
  };

  const applyPreset = () => {
    if (!isHost) return;
    onUpdateDeck(getRecommendedDeck(view.players.length));
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-4 pb-36">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {isHost && (
            <button
              type="button"
              onClick={onBackToLobby}
              aria-label="Quay lại sảnh"
              className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-amber-100 hover:bg-white/10"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div>
            <p className="text-xs text-amber-300/75">
              Phòng {view.roomCode} · {view.players.length} người chơi
            </p>
            <h1 className="font-display text-2xl font-bold text-amber-50 sm:text-3xl">
              Thiết Lập Bộ Bài
            </h1>
          </div>
        </div>

        {isHost && (
          <button
            type="button"
            onClick={applyPreset}
            className="flex min-h-11 items-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/25 sm:text-sm"
          >
            <Sparkles className="h-4 w-4 text-amber-300" />
            Gợi ý chuẩn ({view.players.length} người)
          </button>
        )}
      </div>

      {/* Timer & Night Speed Settings */}
      <div className="gilded-panel grid gap-3 rounded-2xl p-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-200/85">
            <Clock className="h-3.5 w-3.5" />
            Thời gian thảo luận ban ngày
          </label>
          <div className="grid grid-cols-4 gap-1.5">
            {DAY_DURATIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={!isHost}
                onClick={() => onUpdateSettings({ dayDurationSeconds: opt.value })}
                className={`min-h-11 rounded-xl border text-xs font-semibold transition ${
                  view.settings.dayDurationSeconds === opt.value
                    ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                    : 'border-white/10 bg-black/30 text-amber-100/70 hover:bg-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-200/85">
            <Moon className="h-3.5 w-3.5" />
            Thời lượng mỗi lượt đêm
          </label>
          <div className="grid grid-cols-3 gap-1.5">
            {NIGHT_SPEEDS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                disabled={!isHost}
                onClick={() => onUpdateSettings({ nightStepSeconds: opt.value })}
                className={`min-h-11 rounded-xl border text-xs font-semibold transition ${
                  view.settings.nightStepSeconds === opt.value
                    ? 'border-indigo-400 bg-indigo-500/25 text-indigo-100'
                    : 'border-white/10 bg-black/30 text-amber-100/70 hover:bg-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* AlphaWerewolf 4th Center Card Notice */}
      {validation.hasCenterWolf && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-red-400/40 bg-red-950/45 p-3.5 text-xs leading-relaxed text-red-100">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
          <span>
            Đã chọn <strong>Sói Đầu Đàn</strong>: hệ thống sẽ tự động đặt thêm{' '}
            <strong>1 lá Sói Trung Tâm</strong> úp cạnh 3 lá bài giữa bàn (không tính vào tổng{' '}
            {validation.requiredCards} lá).
          </span>
        </div>
      )}

      {/* Role Picker Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {ROLES_REGISTRY.map((role) => {
          const count = countMap[role.id] ?? 0;
          const isSelected = count > 0;
          return (
            <div
              key={role.id}
              className={`flex flex-col items-center rounded-2xl border p-2.5 transition ${
                isSelected
                  ? 'border-amber-400/60 bg-amber-500/10'
                  : 'border-white/10 bg-white/[0.03]'
              }`}
            >
              <RoleCard
                roleId={role.id}
                size="sm"
                selected={isSelected}
                badgeText={count > 0 ? `×${count}` : undefined}
                onClick={() => setInspectRoleId(role.id)}
              />

              <p className="mt-2 line-clamp-2 min-h-8 text-center text-[11px] leading-snug text-amber-100/75">
                {role.shortRuleVi}
              </p>

              {isHost ? (
                <div className="mt-2 flex w-full items-center justify-between gap-1">
                  <button
                    type="button"
                    disabled={count <= role.minCopies}
                    onClick={() => adjustRole(role.id, -1)}
                    aria-label={`Giảm ${role.nameVi}`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-black/40 text-amber-100 transition hover:bg-white/10 disabled:opacity-30"
                  >
                    <Minus className="h-4 w-4" />
                  </button>
                  <span className="text-sm font-bold text-amber-200">{count}</span>
                  <button
                    type="button"
                    disabled={count >= role.maxCopies}
                    onClick={() => adjustRole(role.id, 1)}
                    aria-label={`Tăng ${role.nameVi}`}
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-amber-400/40 bg-amber-500/20 text-amber-100 transition hover:bg-amber-500/30 disabled:opacity-30"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="mt-2 text-xs font-semibold text-amber-200">
                  {count > 0 ? `Đã chọn ×${count}` : 'Không dùng'}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Sticky Bottom Validation & Start CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-300/25 bg-[#09090B]/95 px-4 py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-bold ${
                  validation.selectedCount === validation.requiredCards
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-amber-500/20 text-amber-200'
                }`}
              >
                {validation.selectedCount} / {validation.requiredCards} lá
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold ${
                  validation.wolfCount >= 1
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-red-500/25 text-red-200'
                }`}
              >
                Sói: {validation.wolfCount}
              </span>
            </div>

            {validation.valid ? (
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                Bộ bài hợp lệ
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-amber-300">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                {validation.issues[0]?.messageVi}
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
              <Play className="h-5 w-5 fill-current" />
              Bắt Đầu Ván Chơi
            </button>
          ) : (
            <div className="flex min-h-11 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-xs text-amber-100/80">
              Đang chờ Chủ phòng hoàn tất bộ bài và bắt đầu...
            </div>
          )}
        </div>
      </div>

      <RoleDetailModal roleId={inspectRoleId} onClose={() => setInspectRoleId(null)} />
    </div>
  );
}
