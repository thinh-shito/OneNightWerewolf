'use client';

import { useEffect, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Crosshair,
  RotateCcw,
  ScrollText,
  Shield,
  Skull,
  Trophy,
} from 'lucide-react';
import { NIGHT_STEP_LABELS_VI, NIGHT_STEP_ORDER, getRoleById } from '@/shared/roles.registry';
import type { ClientGameView } from '@/shared/types';
import { RoleCard } from './RoleCard';
import { RoleDetailModal } from './RoleDetailModal';

interface EndgameSummaryProps {
  view: ClientGameView;
  onPlayAgain: () => void;
}

export function EndgameSummary({ view, onPlayAgain }: EndgameSummaryProps) {
  const [showLog, setShowLog] = useState(true);
  const [inspectRoleId, setInspectRoleId] = useState<string | null>(null);
  const endgame = view.endgame;
  const me = view.players.find((p) => p.id === view.myPlayerId);
  const isHost = Boolean(me?.isHost);

  useEffect(() => {
    if (!endgame) return;
    const myReveal = endgame.players.find((p) => p.playerId === view.myPlayerId);
    if (myReveal?.didWin) {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
      });
    }
  }, [endgame, view.myPlayerId]);

  if (!endgame) return null;

  return (
    <div className="moonlit-bg min-h-dvh w-full px-4 py-5 pb-28">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
        {/* Victory Banner */}
        <div className="gilded-panel relative overflow-hidden rounded-3xl border-amber-400/50 p-6 text-center">
          <div className="mx-auto mb-2 flex h-14 w-14 items-center justify-center rounded-full border border-amber-300/60 bg-amber-500/20">
            <Trophy className="h-7 w-7 text-amber-300" />
          </div>
          <p className="text-xs font-semibold tracking-widest text-amber-300/80 uppercase">
            Tổng Kết Ván Đấu
          </p>
          <h1 className="font-display mt-1 text-3xl font-bold text-amber-50 sm:text-4xl">
            {endgame.summaryVi}
          </h1>
          {endgame.doppelgangerCopiedRoleId && (
            <p className="mt-2 text-xs text-purple-200">
              Kẻ Nhân Bản đã sao chép vai:{' '}
              <strong>{getRoleById(endgame.doppelgangerCopiedRoleId).nameVi}</strong>
            </p>
          )}
        </div>

        {/* All Players Reveal Grid (Initial -> Final + Votes) */}
        <div className="grid gap-3 sm:grid-cols-2">
          {endgame.players.map((p) => {
            const swapped = p.initialRoleId !== p.finalRoleId;
            const initDef = getRoleById(p.initialRoleId);
            const finalDef = getRoleById(p.finalRoleId);

            return (
              <div
                key={p.playerId}
                className={`gilded-panel flex flex-col gap-3 rounded-3xl p-4 ${
                  p.isDead ? 'border-red-500/50 bg-red-950/20' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-base font-bold text-amber-50">{p.name}</span>
                      {p.didWin ? (
                        <span className="rounded-full bg-emerald-500/25 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                          THẮNG
                        </span>
                      ) : (
                        <span className="rounded-full bg-zinc-700/60 px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                          THUA
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-amber-200/75">
                      Nhận <strong>{p.votesReceived}</strong> phiếu
                    </p>
                  </div>

                  <div className="flex flex-wrap justify-end gap-1">
                    {p.isDead && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-red-500/25 px-2 py-0.5 text-[11px] font-semibold text-red-200">
                        <Skull className="h-3.5 w-3.5" />
                        Bị loại
                      </span>
                    )}
                    {p.isProtectedByBodyGuard && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/25 px-2 py-0.5 text-[11px] font-semibold text-sky-200">
                        <Shield className="h-3.5 w-3.5" />
                        Miễn tử
                      </span>
                    )}
                    {p.killedByHunter && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/25 px-2 py-0.5 text-[11px] font-semibold text-orange-200">
                        <Crosshair className="h-3.5 w-3.5" />
                        Thợ Săn bắn
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-center gap-2.5">
                  <div className="flex flex-col items-center gap-1">
                    <span className="text-[10px] text-amber-200/70">Đầu ván</span>
                    <RoleCard
                      roleId={p.initialRoleId}
                      size="xs"
                      onClick={() => setInspectRoleId(p.initialRoleId)}
                    />
                    <span className="text-[11px] font-medium text-amber-100/80">
                      {initDef.nameVi}
                    </span>
                  </div>

                  <ArrowRight
                    className={`h-5 w-5 shrink-0 ${
                      swapped ? 'text-amber-400' : 'text-white/25'
                    }`}
                  />

                  <div className="flex flex-col items-center gap-1">
                    <span className="text-[10px] font-semibold text-amber-300">Cuối ván</span>
                    <RoleCard
                      roleId={p.finalRoleId}
                      size="xs"
                      selected={swapped}
                      onClick={() => setInspectRoleId(p.finalRoleId)}
                    />
                    <span className="text-[11px] font-bold text-amber-100">{finalDef.nameVi}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Center Cards Reveal */}
        <div className="gilded-panel rounded-3xl p-4">
          <h2 className="mb-3 text-center text-sm font-semibold text-amber-100">
            Các lá bài úp giữa bàn ({endgame.centerCards.length} lá)
          </h2>
          <div className="flex flex-wrap justify-center gap-3">
            {endgame.centerCards.map((roleId, idx) => (
              <div key={`${roleId}-${idx}`} className="flex flex-col items-center gap-1">
                <span className="text-[11px] text-amber-200/75">
                  {idx === 3 ? 'Sói Trung Tâm' : `Giữa bàn #${idx + 1}`}
                </span>
                <RoleCard
                  roleId={roleId}
                  size="xs"
                  onClick={() => setInspectRoleId(roleId)}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Chronological Night Log (Vertical Card Timeline in Wake Order) */}
        <div className="gilded-panel rounded-3xl p-4">
          <button
            type="button"
            onClick={() => setShowLog((v) => !v)}
            className="flex min-h-11 w-full items-center justify-between text-sm font-semibold text-amber-100"
          >
            <span className="flex items-center gap-2">
              <ScrollText className="h-4 w-4 text-amber-300" />
              Nhật ký diễn biến ban đêm ({endgame.nightLog.length})
            </span>
            {showLog ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {showLog && (
            <ol className="relative mt-3 space-y-3 border-t border-white/10 pt-4">
              {endgame.nightLog.length === 0 ? (
                <li className="text-xs text-amber-100/60">
                  Không có hành động đặc biệt nào diễn ra trong đêm.
                </li>
              ) : (
                [...endgame.nightLog]
                  .sort(
                    (a, b) =>
                      NIGHT_STEP_ORDER.indexOf(a.stepId) - NIGHT_STEP_ORDER.indexOf(b.stepId)
                  )
                  .map((entry, idx, arr) => {
                    const roleId = NIGHT_STEP_LABELS_VI[entry.stepId]?.roleId ?? 'Werewolf';
                    const isLast = idx === arr.length - 1;
                    return (
                      <li key={`${entry.stepId}-${idx}`} className="relative flex items-center gap-3">
                        {/* Vertical connector line */}
                        {!isLast && (
                          <span className="pointer-events-none absolute top-14 left-10 h-[calc(100%-24px)] w-px bg-gradient-to-b from-amber-400/50 to-amber-400/10" />
                        )}

                        <div className="relative z-10 shrink-0">
                          <RoleCard
                            roleId={roleId}
                            size="xs"
                            onClick={() => setInspectRoleId(roleId)}
                          />
                        </div>

                        <div className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-black/40 px-3.5 py-2.5">
                          <p className="font-display text-base font-bold text-amber-200">
                            {entry.stepLabelVi}
                          </p>
                          <p className="mt-0.5 text-xs leading-relaxed text-amber-50/90">
                            {entry.messageVi}
                          </p>
                        </div>
                      </li>
                    );
                  })
              )}
            </ol>
          )}
        </div>
      </div>

      {/* Bottom Sticky Play Again CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-300/20 bg-[#09090B]/95 p-4 backdrop-blur-md">
        <div className="mx-auto max-w-3xl">
          {isHost ? (
            <button
              type="button"
              onClick={onPlayAgain}
              className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-5 text-base font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.99]"
            >
              <RotateCcw className="h-5 w-5" />
              Chơi Tiếp Ván Mới
            </button>
          ) : (
            <div className="flex min-h-12 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-sm text-amber-100/80">
              Đang chờ Chủ phòng bấm &quot;Chơi Tiếp Ván Mới&quot;...
            </div>
          )}
        </div>
      </div>

      <RoleDetailModal roleId={inspectRoleId} onClose={() => setInspectRoleId(null)} />
    </div>
  );
}
