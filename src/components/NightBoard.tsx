'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, CheckCircle2, Eye, Moon, Sparkles, ThumbsUp } from 'lucide-react';
import { useSyncedCountdown } from '@/hooks/useRoomSocket';
import { getRoleById } from '@/shared/roles.registry';
import type { ClientGameView, NightActionPayload } from '@/shared/types';
import { RoleCard } from './RoleCard';

interface NightBoardProps {
  view: ClientGameView;
  clockOffsetMs: number;
  onAction: (payload: NightActionPayload) => void;
  onDone?: () => void;
}

export function NightBoard({ view, clockOffsetMs, onAction, onDone }: NightBoardProps) {
  const secondsLeft = useSyncedCountdown(view.phaseEndsAt, clockOffsetMs);
  const night = view.night;

  // Selection states (reset whenever step, action type, or result phase changes)
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [selectedCenterIndices, setSelectedCenterIndices] = useState<number[]>([]);
  const [selectedSkip, setSelectedSkip] = useState(false);

  useEffect(() => {
    setSelectedPlayerIds([]);
    setSelectedCenterIndices([]);
    setSelectedSkip(false);
  }, [
    night?.currentStepIndex,
    night?.myActionType,
    night?.myResult?.witchPendingCenterIndex,
    night?.myResult?.completed,
  ]);

  if (!night) return null;

  const { currentStep, schedule, currentStepIndex, isMyTurn, myActionType, myPromptVi, myResult } =
    night;
  const otherPlayers = view.players.filter((p) => p.id !== view.myPlayerId);
  const getPlayerName = (id: string) =>
    id === view.myPlayerId ? 'chính mình' : view.players.find((p) => p.id === id)?.name ?? id;

  const selectSinglePlayer = (id: string) => {
    setSelectedCenterIndices([]);
    setSelectedSkip(false);
    setSelectedPlayerIds((prev) => (prev[0] === id ? [] : [id]));
  };

  const toggleMultiPlayer = (id: string, max: number) => {
    setSelectedPlayerIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= max) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const selectSingleCenter = (idx: number) => {
    setSelectedPlayerIds([]);
    setSelectedSkip(false);
    setSelectedCenterIndices((prev) => (prev[0] === idx ? [] : [idx]));
  };

  const toggleMultiCenter = (idx: number, max: number) => {
    setSelectedPlayerIds([]);
    setSelectedSkip(false);
    setSelectedCenterIndices((prev) => {
      if (prev.includes(idx)) return prev.filter((i) => i !== idx);
      if (prev.length >= max) return [...prev.slice(1), idx];
      return [...prev, idx];
    });
  };

  const renderConfirmButton = (label: string, disabled: boolean, onConfirm: () => void) => (
    <button
      type="button"
      disabled={disabled}
      onClick={onConfirm}
      className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-4 text-sm font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-35"
    >
      <Check className="h-4 w-4 stroke-[2.5]" />
      {label}
    </button>
  );

  const renderRevealedCards = () => {
    if (!myResult) return null;
    const hasPlayers = Boolean(myResult.revealedPlayers?.length);
    const hasCenter = Boolean(myResult.revealedCenter?.length);
    if (!hasPlayers && !hasCenter) return null;

    return (
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        {myResult.revealedPlayers?.map((item) => (
          <div key={`p-${item.playerId}`} className="flex flex-col items-center gap-1.5">
            <span className="text-xs font-semibold text-amber-200">
              {item.playerId === view.myPlayerId ? 'Bài của bạn' : getPlayerName(item.playerId)}
            </span>
            <RoleCard roleId={item.roleId} size="sm" />
          </div>
        ))}
        {myResult.revealedCenter?.map((item) => (
          <div key={`c-${item.centerIndex}`} className="flex flex-col items-center gap-1.5">
            <span className="text-xs font-semibold text-amber-200">
              Giữa bàn #{item.centerIndex + 1}
            </span>
            <RoleCard roleId={item.roleId} size="sm" />
          </div>
        ))}
      </div>
    );
  };

  const renderHighlights = () => {
    if (!myResult?.highlightedPlayers?.length) return null;
    return (
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {myResult.highlightedPlayers.map((h) => (
          <div
            key={h.playerId}
            className="flex items-center gap-2 rounded-2xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2 text-sm font-semibold text-amber-100"
          >
            {(h.kind === 'dream_wolf' || h.kind === 'aura_thumb') && (
              <ThumbsUp className="h-4 w-4 text-amber-300" />
            )}
            <span>{getPlayerName(h.playerId)}</span>
            {h.kind === 'dream_wolf' && (
              <span className="rounded-full bg-red-900/80 px-2 py-0.5 text-[10px] text-red-100">
                Sói Mộng Mơ
              </span>
            )}
          </div>
        ))}
      </div>
    );
  };

  const renderInteractiveControls = () => {
    if (!isMyTurn || !myActionType) return null;
    if (myResult?.completed) {
      return (
        <div className="mt-3 space-y-3 text-center">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
            <CheckCircle2 className="h-4 w-4" />
            Đã hoàn thành lượt
          </div>
          <p className="text-sm leading-relaxed text-amber-100">{myResult.summaryVi}</p>
          {renderHighlights()}
          {renderRevealedCards()}
          {onDone && (
            <button
              type="button"
              disabled={Boolean(myResult.acknowledged)}
              onClick={onDone}
              className="mt-2 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-4 text-sm font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.98] disabled:from-emerald-700 disabled:to-emerald-600 disabled:text-emerald-50"
            >
              <Check className="h-4 w-4 stroke-[2.5]" />
              {myResult.acknowledged
                ? 'Đã xác nhận — Chờ đồng đội...'
                : 'Đã xong — Chuyển lượt kế tiếp'}
            </button>
          )}
        </div>
      );
    }

    const pickedPlayer = selectedPlayerIds[0] ?? null;
    const pickedCenter = selectedCenterIndices[0] ?? null;

    // 1. Doppelgänger initial copy
    if (myActionType === 'doppelganger_copy') {
      return (
        <div className="mt-4 space-y-2">
          <div className="grid grid-cols-2 gap-2.5">
            {otherPlayers.map((p) => {
              const active = pickedPlayer === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectSinglePlayer(p.id)}
                  className={`flex min-h-13 flex-col items-center justify-center rounded-2xl border-2 px-3 py-2 text-sm font-semibold transition active:scale-95 ${
                    active
                      ? 'border-amber-400 bg-amber-500/25 text-amber-50 shadow-[0_0_18px_rgba(251,191,36,0.3)]'
                      : 'border-purple-400/40 bg-purple-950/40 text-purple-100 hover:bg-purple-800/40'
                  }`}
                >
                  <Eye className="mb-1 h-4 w-4 text-purple-300" />
                  {p.name}
                </button>
              );
            })}
          </div>
          {renderConfirmButton(
            pickedPlayer ? `Xác nhận sao chép ${getPlayerName(pickedPlayer)}` : 'Chọn 1 người chơi',
            !pickedPlayer,
            () => pickedPlayer && onAction({ type: 'doppelganger_copy', targetPlayerId: pickedPlayer })
          )}
        </div>
      );
    }

    // 2. Lone Wolf center peek (or optional skip)
    if (myActionType === 'werewolf_pack' && myResult?.isLoneWolf) {
      return (
        <div className="mt-4 space-y-3 text-center">
          <p className="text-sm text-amber-100">{myResult.summaryVi}</p>
          <div className="flex justify-center gap-3">
            {[0, 1, 2].map((idx) => (
              <RoleCard
                key={idx}
                faceDown
                size="xs"
                selected={pickedCenter === idx}
                badgeText={`Lá #${idx + 1}`}
                onClick={() => selectSingleCenter(idx)}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedCenterIndices([]);
              setSelectedSkip((v) => !v);
            }}
            className={`flex min-h-11 w-full items-center justify-center rounded-xl border-2 text-xs font-semibold transition ${
              selectedSkip
                ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                : 'border-white/15 bg-white/5 text-amber-100/80 hover:bg-white/10'
            }`}
          >
            Bỏ qua (không xem bài giữa bàn)
          </button>
          {renderConfirmButton(
            selectedSkip
              ? 'Xác nhận bỏ qua'
              : pickedCenter !== null
              ? `Xác nhận xem lá giữa bàn #${pickedCenter + 1}`
              : 'Chọn 1 lá giữa bàn hoặc Bỏ qua',
            !selectedSkip && pickedCenter === null,
            () => {
              if (selectedSkip) {
                onAction({ type: 'lone_wolf_skip' });
              } else if (pickedCenter !== null) {
                onAction({ type: 'lone_wolf_peek', centerIndex: pickedCenter });
              }
            }
          )}
        </div>
      );
    }

    // 3. Alpha Werewolf swap with 4th center wolf card
    if (myActionType === 'alpha_swap') {
      const eligible = myResult?.eligibleTargetIds ?? otherPlayers.map((p) => p.id);
      const targets = view.players.filter((p) => eligible.includes(p.id));
      return (
        <div className="mt-4 space-y-2">
          {myResult?.summaryVi && (
            <p className="text-center text-xs text-red-200/90">{myResult.summaryVi}</p>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            {targets.map((p) => {
              const active = pickedPlayer === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectSinglePlayer(p.id)}
                  className={`flex min-h-13 items-center justify-center rounded-2xl border-2 px-3 text-sm font-semibold transition active:scale-95 ${
                    active
                      ? 'border-amber-400 bg-amber-500/25 text-amber-50 shadow-[0_0_18px_rgba(251,191,36,0.3)]'
                      : 'border-red-400/40 bg-red-950/45 text-red-100 hover:bg-red-800/50'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
          {renderConfirmButton(
            pickedPlayer
              ? `Xác nhận tráo Sói Trung Tâm cho ${getPlayerName(pickedPlayer)}`
              : 'Chọn 1 người chơi không phải Sói',
            !pickedPlayer,
            () => pickedPlayer && onAction({ type: 'alpha_swap', targetPlayerId: pickedPlayer })
          )}
        </div>
      );
    }

    // 4. Mystic Wolf peek 1 other player
    if (myActionType === 'mystic_peek') {
      return (
        <div className="mt-4 space-y-2">
          <div className="grid grid-cols-2 gap-2.5">
            {otherPlayers.map((p) => {
              const active = pickedPlayer === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectSinglePlayer(p.id)}
                  className={`flex min-h-13 items-center justify-center gap-1.5 rounded-2xl border-2 px-3 text-sm font-semibold transition active:scale-95 ${
                    active
                      ? 'border-amber-400 bg-amber-500/25 text-amber-50 shadow-[0_0_18px_rgba(251,191,36,0.3)]'
                      : 'border-red-400/40 bg-red-950/45 text-red-100 hover:bg-red-800/50'
                  }`}
                >
                  <Eye className="h-4 w-4" />
                  {p.name}
                </button>
              );
            })}
          </div>
          {renderConfirmButton(
            pickedPlayer ? `Xác nhận xem bài ${getPlayerName(pickedPlayer)}` : 'Chọn 1 người chơi',
            !pickedPlayer,
            () => pickedPlayer && onAction({ type: 'mystic_peek', targetPlayerId: pickedPlayer })
          )}
        </div>
      );
    }

    // 5. Seer: 1 player OR 2 center cards (with Confirm button)
    if (myActionType === 'seer_peek') {
      const canConfirmPlayer = Boolean(pickedPlayer);
      const canConfirmCenter = selectedCenterIndices.length === 2;
      const confirmLabel = canConfirmPlayer
        ? `Xác nhận soi bài ${getPlayerName(pickedPlayer!)}`
        : canConfirmCenter
        ? `Xác nhận xem 2 lá giữa bàn (#${selectedCenterIndices[0] + 1}, #${
            selectedCenterIndices[1] + 1
          })`
        : 'Chọn 1 người chơi hoặc 2 lá giữa bàn';

      return (
        <div className="mt-4 space-y-4">
          <div>
            <p className="mb-2 text-center text-xs font-semibold text-emerald-200">
              Cách 1: Chọn xem 1 người chơi
            </p>
            <div className="grid grid-cols-2 gap-2">
              {otherPlayers.map((p) => {
                const active = pickedPlayer === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectSinglePlayer(p.id)}
                    className={`flex min-h-12 items-center justify-center rounded-xl border-2 px-3 text-sm font-semibold transition active:scale-95 ${
                      active
                        ? 'border-amber-400 bg-amber-500/25 text-amber-50 shadow-[0_0_18px_rgba(251,191,36,0.3)]'
                        : 'border-emerald-400/35 bg-emerald-950/45 text-emerald-100 hover:bg-emerald-800/45'
                    }`}
                  >
                    {p.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t border-white/10 pt-3">
            <p className="mb-2 text-center text-xs font-semibold text-amber-200">
              Cách 2: Hoặc chọn 2 lá giữa bàn ({selectedCenterIndices.length}/2)
            </p>
            <div className="flex justify-center gap-3">
              {[0, 1, 2].map((idx) => (
                <RoleCard
                  key={idx}
                  faceDown
                  size="xs"
                  selected={selectedCenterIndices.includes(idx)}
                  badgeText={`Lá #${idx + 1}`}
                  onClick={() => toggleMultiCenter(idx, 2)}
                />
              ))}
            </div>
          </div>

          {renderConfirmButton(confirmLabel, !canConfirmPlayer && !canConfirmCenter, () => {
            if (canConfirmPlayer && pickedPlayer) {
              onAction({ type: 'seer_peek_player', targetPlayerId: pickedPlayer });
            } else if (canConfirmCenter) {
              onAction({
                type: 'seer_peek_center',
                centerIndices: [selectedCenterIndices[0], selectedCenterIndices[1]],
              });
            }
          })}
        </div>
      );
    }

    // 6. Apprentice Seer: 1 center card
    if (myActionType === 'apprentice_seer_peek') {
      return (
        <div className="mt-4 space-y-2">
          <div className="flex justify-center gap-3">
            {[0, 1, 2].map((idx) => (
              <RoleCard
                key={idx}
                faceDown
                size="xs"
                selected={pickedCenter === idx}
                badgeText={`Lá #${idx + 1}`}
                onClick={() => selectSingleCenter(idx)}
              />
            ))}
          </div>
          {renderConfirmButton(
            pickedCenter !== null ? `Xác nhận xem lá giữa bàn #${pickedCenter + 1}` : 'Chọn 1 lá giữa bàn',
            pickedCenter === null,
            () => pickedCenter !== null && onAction({ type: 'apprentice_seer_peek', centerIndex: pickedCenter })
          )}
        </div>
      );
    }

    // 7. Robber: swap with 1 other player
    if (myActionType === 'robber_swap') {
      return (
        <div className="mt-4 space-y-2">
          <div className="grid grid-cols-2 gap-2.5">
            {otherPlayers.map((p) => {
              const active = pickedPlayer === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectSinglePlayer(p.id)}
                  className={`flex min-h-13 items-center justify-center rounded-2xl border-2 px-3 text-sm font-semibold transition active:scale-95 ${
                    active
                      ? 'border-amber-400 bg-amber-500/25 text-amber-50 shadow-[0_0_18px_rgba(251,191,36,0.3)]'
                      : 'border-violet-400/40 bg-violet-950/45 text-violet-100 hover:bg-violet-800/45'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
          {renderConfirmButton(
            pickedPlayer ? `Xác nhận cướp bài ${getPlayerName(pickedPlayer)}` : 'Chọn 1 người chơi để cướp bài',
            !pickedPlayer,
            () => pickedPlayer && onAction({ type: 'robber_swap', targetPlayerId: pickedPlayer })
          )}
        </div>
      );
    }

    // 8. Witch: optional peek -> mandatory swap with any player (including self)
    if (myActionType === 'witch_swap') {
      const hasPendingPeek =
        myResult?.witchPendingCenterIndex !== null &&
        myResult?.witchPendingCenterIndex !== undefined;

      if (hasPendingPeek) {
        return (
          <div className="mt-4 space-y-3">
            <p className="text-center text-sm font-medium text-amber-200">{myResult?.summaryVi}</p>
            {renderRevealedCards()}
            <div className="grid grid-cols-2 gap-2 pt-2">
              {view.players.map((p) => {
                const active = pickedPlayer === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectSinglePlayer(p.id)}
                    className={`flex min-h-12 items-center justify-center rounded-xl border-2 px-3 text-sm font-semibold transition active:scale-95 ${
                      active
                        ? 'border-amber-400 bg-amber-500/25 text-amber-50 shadow-[0_0_18px_rgba(251,191,36,0.3)]'
                        : 'border-violet-400/40 bg-violet-950/50 text-violet-100 hover:bg-violet-800/50'
                    }`}
                  >
                    {p.id === view.myPlayerId ? 'Chính mình' : p.name}
                  </button>
                );
              })}
            </div>
            {renderConfirmButton(
              pickedPlayer ? `Xác nhận đưa cho ${getPlayerName(pickedPlayer)}` : 'Chọn 1 người để tráo bài',
              !pickedPlayer,
              () => pickedPlayer && onAction({ type: 'witch_swap', targetPlayerId: pickedPlayer })
            )}
          </div>
        );
      }

      return (
        <div className="mt-4 space-y-3">
          <div className="flex justify-center gap-3">
            {[0, 1, 2].map((idx) => (
              <RoleCard
                key={idx}
                faceDown
                size="xs"
                selected={pickedCenter === idx}
                badgeText={`Lá #${idx + 1}`}
                onClick={() => selectSingleCenter(idx)}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedCenterIndices([]);
              setSelectedSkip((v) => !v);
            }}
            className={`flex min-h-11 w-full items-center justify-center rounded-xl border-2 text-xs font-semibold transition ${
              selectedSkip
                ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                : 'border-white/15 bg-white/5 text-amber-100/80 hover:bg-white/10'
            }`}
          >
            Bỏ qua (không xem bài)
          </button>
          {renderConfirmButton(
            selectedSkip
              ? 'Xác nhận bỏ qua'
              : pickedCenter !== null
              ? `Xác nhận xem lá giữa bàn #${pickedCenter + 1}`
              : 'Chọn 1 lá giữa bàn hoặc Bỏ qua',
            !selectedSkip && pickedCenter === null,
            () => {
              if (selectedSkip) {
                onAction({ type: 'witch_skip' });
              } else if (pickedCenter !== null) {
                onAction({ type: 'witch_peek', centerIndex: pickedCenter });
              }
            }
          )}
        </div>
      );
    }

    // 9. Troublemaker: select 2 other players
    if (myActionType === 'troublemaker_swap') {
      const ready = selectedPlayerIds.length === 2;
      return (
        <div className="mt-4 space-y-3">
          <p className="text-center text-xs text-violet-200">
            Đã chọn {selectedPlayerIds.length}/2 người chơi khác
          </p>
          <div className="grid grid-cols-2 gap-2">
            {otherPlayers.map((p) => {
              const active = selectedPlayerIds.includes(p.id);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleMultiPlayer(p.id, 2)}
                  className={`flex min-h-12 items-center justify-center rounded-xl border-2 px-3 text-sm font-semibold transition ${
                    active
                      ? 'border-amber-400 bg-amber-500/25 text-amber-50 shadow-[0_0_18px_rgba(251,191,36,0.3)]'
                      : 'border-violet-400/35 bg-violet-950/35 text-violet-100/85'
                  }`}
                >
                  {p.name}
                </button>
              );
            })}
          </div>
          {renderConfirmButton(
            ready
              ? `Xác nhận tráo ${getPlayerName(selectedPlayerIds[0])} ↔ ${getPlayerName(
                  selectedPlayerIds[1]
                )}`
              : 'Chọn đủ 2 người chơi khác',
            !ready,
            () =>
              ready &&
              onAction({
                type: 'troublemaker_swap',
                targetPlayerIds: [selectedPlayerIds[0], selectedPlayerIds[1]],
              })
          )}
        </div>
      );
    }

    // 10. Drunk: mandatory swap with 1 center card
    if (myActionType === 'drunk_swap') {
      return (
        <div className="mt-4 space-y-2">
          <div className="flex justify-center gap-3">
            {[0, 1, 2].map((idx) => (
              <RoleCard
                key={idx}
                faceDown
                size="xs"
                selected={pickedCenter === idx}
                badgeText={`Đổi #${idx + 1}`}
                onClick={() => selectSingleCenter(idx)}
              />
            ))}
          </div>
          {renderConfirmButton(
            pickedCenter !== null ? `Xác nhận đổi lấy lá giữa bàn #${pickedCenter + 1}` : 'Chọn 1 lá giữa bàn',
            pickedCenter === null,
            () => pickedCenter !== null && onAction({ type: 'drunk_swap', centerIndex: pickedCenter })
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <div className="night-bg min-h-dvh w-full px-4 py-5">
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4">
        {/* Top Night Progress & Timer */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-indigo-400/40 bg-indigo-500/20">
              <Moon className="h-5 w-5 text-indigo-200" />
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-indigo-300/80 uppercase">
                Ban Đêm · Bước {currentStepIndex + 1}/{schedule.length}
              </p>
              <h1 className="font-display text-2xl font-bold text-amber-50">
                {currentStep.labelVi}
              </h1>
            </div>
          </div>

          <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-indigo-400/60 bg-indigo-950/80 font-mono text-lg font-bold text-amber-200">
            {secondsLeft}
          </div>
        </div>

        {/* Horizontal Night Timeline */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {schedule.map((step, idx) => {
            const isCurrent = idx === currentStepIndex;
            const isPast = idx < currentStepIndex;
            return (
              <div
                key={step.stepId}
                className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                  isCurrent
                    ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                    : isPast
                    ? 'border-indigo-400/25 bg-indigo-950/40 text-indigo-300/60 line-through'
                    : 'border-white/10 bg-white/[0.03] text-zinc-400'
                }`}
              >
                {step.labelVi}
              </div>
            );
          })}
        </div>

        {/* Main Night Stage */}
        {isMyTurn ? (
          <motion.div
            key={`${currentStep.stepId}-${myActionType}`}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="gilded-panel rounded-3xl border-amber-400/45 p-5"
          >
            <div className="flex flex-col items-center text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-500/20 px-3 py-1 text-xs font-bold text-amber-200">
                <Sparkles className="h-3.5 w-3.5" />
                Đến lượt bạn thức dậy!
              </span>
              {myResult?.doppelgangerCopiedRoleId && (
                <p className="mt-2 text-xs text-purple-200">
                  Vai đã sao chép:{' '}
                  <strong>{getRoleById(myResult.doppelgangerCopiedRoleId).nameVi}</strong>
                </p>
              )}
              <p className="mt-2 text-sm leading-relaxed text-amber-100/90">{myPromptVi}</p>
            </div>

            {renderInteractiveControls()}
          </motion.div>
        ) : (
          <div className="gilded-panel flex flex-col items-center justify-center rounded-3xl px-5 py-12 text-center">
            <motion.div
              animate={{ opacity: [0.45, 1, 0.45], scale: [0.97, 1.03, 0.97] }}
              transition={{ duration: 3.5, repeat: Infinity }}
              className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-indigo-400/35 bg-indigo-950/60"
            >
              <Moon className="h-8 w-8 text-indigo-200" />
            </motion.div>
            <h2 className="font-display text-2xl font-bold text-amber-100">
              Đang gọi {currentStep.labelVi}...
            </h2>
            <p className="mt-2 max-w-xs text-sm text-indigo-200/75">
              Mọi người hãy nhắm mắt và giữ im lặng. Đừng để lộ biểu cảm nhé!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
