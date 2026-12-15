'use client';

import { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { Crosshair, LogOut, RotateCcw, Shield } from 'lucide-react';
import {
  ARCHETYPE_THEMES,
  NIGHT_STEP_LABELS_VI,
  NIGHT_STEP_ORDER,
  ROLES_BY_ID,
  getRoleById,
  getRoleImageUrl,
} from '@/shared/roles.registry';
import type { ClientGameView, EndgamePlayerReveal, NightLogToken } from '@/shared/types';
import { RoleCard } from './RoleCard';
import { RoleDetailModal } from './RoleDetailModal';

interface EndgameSummaryProps {
  view: ClientGameView;
  onPlayAgain: () => void;
  onLeave?: () => void;
}

/** Compact 3:4 mini role tile used inline inside the Vote List & Event Log */
function MiniRoleTile({
  roleId,
  onClick,
}: {
  roleId: string;
  onClick: (id: string) => void;
}) {
  const role = getRoleById(roleId);
  const theme = ARCHETYPE_THEMES[role.subArchetype];
  return (
    <button
      type="button"
      onClick={() => onClick(roleId)}
      title={role.nameVi}
      className={`relative flex h-[54px] w-[40px] shrink-0 flex-col items-center justify-between overflow-hidden rounded-lg border bg-gradient-to-b p-0.5 shadow-md transition active:scale-95 ${theme.gradientClass} ${theme.borderClass}`}
    >
      <img
        src={getRoleImageUrl(role.id, 240)}
        alt={role.nameVi}
        className="h-[36px] w-full object-contain drop-shadow"
      />
      <span className="w-full truncate rounded-b bg-black/75 px-0.5 text-center text-[8px] leading-tight font-bold text-amber-100">
        {role.nameVi}
      </span>
    </button>
  );
}

function EmptyCenterSlot() {
  return (
    <div
      aria-label="Lá giữa bàn chưa xem"
      className="h-[54px] w-[40px] shrink-0 rounded-lg border border-white/15 bg-zinc-800/85 shadow-inner"
    />
  );
}

export function EndgameSummary({ view, onPlayAgain, onLeave }: EndgameSummaryProps) {
  const [inspectRoleId, setInspectRoleId] = useState<string | null>(null);
  const endgame = view.endgame;
  const me = view.players.find((p) => p.id === view.myPlayerId);
  const isHost = Boolean(me?.isHost);

  const myReveal = useMemo(
    () => endgame?.players.find((p) => p.playerId === view.myPlayerId) ?? null,
    [endgame, view.myPlayerId]
  );

  useEffect(() => {
    if (myReveal?.didWin) {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 },
      });
    }
  }, [myReveal?.didWin]);

  const votedList = useMemo(() => {
    if (!endgame) return [];
    const withVotes = endgame.players.filter((p) => p.votesReceived > 0 || p.isDead);
    const list = withVotes.length > 0 ? withVotes : endgame.players;
    return [...list].sort((a, b) => b.votesReceived - a.votesReceived);
  }, [endgame]);

  const sortedNightLog = useMemo(() => {
    if (!endgame) return [];
    return [...endgame.nightLog].sort(
      (a, b) => NIGHT_STEP_ORDER.indexOf(a.stepId) - NIGHT_STEP_ORDER.indexOf(b.stepId)
    );
  }, [endgame]);

  if (!endgame) return null;

  const anyDead = endgame.players.some((p) => p.isDead);
  const wolfTeam = endgame.players.filter((p) => p.finalFaction === 'werewolf');
  const villageTeam = endgame.players.filter((p) => p.finalFaction === 'village');
  const tannerTeam = endgame.players.filter((p) => p.finalFaction === 'tanner');

  const wolvesOnTable = endgame.players.filter(
    (p) => ROLES_BY_ID[p.effectiveFinalRoleId]?.isWerewolfCard
  );
  const deadWolves = wolvesOnTable.filter((p) => p.isDead);
  const tannerWon = endgame.winningFactions.includes('tanner');
  const villageWon = endgame.winningFactions.includes('village');
  const wolfWon = endgame.winningFactions.includes('werewolf');

  const wolfReasonVi = wolfWon
    ? wolvesOnTable.length === 0
      ? 'vì không có Ma Sói trên bàn và Dân Làng đã loại nhầm người.'
      : 'vì không có Ma Sói nào bị loại.'
    : deadWolves.length > 0
    ? 'vì một Ma Sói đã bị loại.'
    : tannerWon
    ? 'vì Kẻ Chán Đời đã bị loại.'
    : 'vì không ai bị loại khi không có Ma Sói.';

  const villageReasonVi = villageWon
    ? deadWolves.length > 0
      ? 'vì một Ma Sói đã bị loại.'
      : !anyDead
      ? 'vì không có Ma Sói trên bàn và không ai bị loại.'
      : 'vì Tay Sai đã bị loại.'
    : wolvesOnTable.length > 0
    ? 'vì không loại được Ma Sói nào.'
    : 'vì đã loại nhầm người khi không có Ma Sói trên bàn.';

  const tannerReasonVi = tannerWon
    ? 'vì Kẻ Chán Đời đã bị loại.'
    : 'vì Kẻ Chán Đời vẫn an toàn.';

  const renderToken = (token: NightLogToken, idx: number) => {
    if (token.kind === 'card') {
      return <MiniRoleTile key={idx} roleId={token.roleId} onClick={setInspectRoleId} />;
    }
    if (token.kind === 'player') {
      return (
        <span key={idx} className="text-sm font-bold text-amber-50">
          {token.name}
        </span>
      );
    }
    if (token.kind === 'text') {
      return (
        <span key={idx} className="text-xs font-medium text-amber-100/80">
          {token.text}
        </span>
      );
    }
    if (token.kind === 'center_slots') {
      const total = token.totalSlots ?? 3;
      return (
        <div key={idx} className="inline-flex items-center gap-1">
          {Array.from({ length: total }).map((_, slotIdx) => {
            const revealedId = token.revealed[slotIdx];
            return revealedId ? (
              <MiniRoleTile key={slotIdx} roleId={revealedId} onClick={setInspectRoleId} />
            ) : (
              <EmptyCenterSlot key={slotIdx} />
            );
          })}
        </div>
      );
    }
    return null;
  };

  const renderTeamBlock = (
    title: string,
    reason: string,
    members: EndgamePlayerReveal[],
    accentClass: string,
    nameClass: string
  ) => {
    if (members.length === 0) return null;
    return (
      <section className="border-t border-white/10 pt-6 text-center">
        <h2 className={`font-display text-3xl font-bold ${accentClass}`}>{title}</h2>
        <p className="mt-1 text-sm text-amber-100/85">{reason}</p>
        <div className="mt-4 flex flex-wrap justify-center gap-4">
          {members.map((p) => (
            <div key={p.playerId} className="flex flex-col items-center gap-1.5">
              <RoleCard
                roleId={p.finalRoleId}
                size="sm"
                badgeText={p.isDead ? 'Bị loại' : undefined}
                onClick={() => setInspectRoleId(p.finalRoleId)}
              />
              <span className={`text-sm font-semibold ${nameClass}`}>
                {p.name}
                {p.playerId === view.myPlayerId ? ' (Bạn)' : ''}
              </span>
            </div>
          ))}
        </div>
      </section>
    );
  };

  return (
    <div className="moonlit-bg min-h-dvh w-full px-4 py-4 pb-44">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6">
        {/* 1. Personal Outcome Headline + Compact Vote List */}
        <section className="text-center">
          {view.isSpectator || !myReveal ? (
            <h1 className="font-display text-3xl font-bold text-amber-200 sm:text-4xl">
              {endgame.summaryVi}
            </h1>
          ) : (
            <h1
              className={`font-display text-4xl font-bold ${
                myReveal.didWin ? 'text-sky-400' : 'text-red-400'
              }`}
            >
              {myReveal.didWin ? 'Bạn đã thắng!' : 'Bạn đã thua!'}
            </h1>
          )}

          <div className="mt-4 border-t border-white/10 pt-4">
            <p className="mb-3 text-sm text-amber-100/85">
              {anyDead
                ? 'Người nhận nhiều phiếu nhất đã bị loại.'
                : 'Không ai bị loại trong ván này.'}
            </p>

            <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] divide-y divide-white/10">
              {votedList.map((p) => (
                <div
                  key={p.playerId}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                >
                  <MiniRoleTile roleId={p.finalRoleId} onClick={setInspectRoleId} />

                  <div className="flex min-w-0 flex-1 items-center justify-center gap-1.5">
                    <span className="truncate text-base font-semibold text-amber-50">
                      {p.name}
                    </span>
                    {p.isProtectedByBodyGuard && (
                      <Shield className="h-4 w-4 shrink-0 text-sky-400" aria-label="Miễn tử" />
                    )}
                    {p.killedByHunter && (
                      <Crosshair
                        className="h-4 w-4 shrink-0 text-orange-400"
                        aria-label="Thợ Săn bắn"
                      />
                    )}
                  </div>

                  <span
                    className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-2 font-mono text-sm font-bold ${
                      p.isDead ? 'bg-red-500 text-white' : 'bg-zinc-700 text-zinc-200'
                    }`}
                  >
                    {p.votesReceived}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 2. Your Final Identity */}
        {myReveal && !view.isSpectator && (
          <section className="flex flex-col items-center border-t border-white/10 pt-5 text-center">
            <p className="mb-3 text-sm font-medium text-amber-100/85">
              Vai trò cuối cùng của bạn là
            </p>
            <RoleCard
              roleId={myReveal.finalRoleId}
              size="md"
              onClick={() => setInspectRoleId(myReveal.finalRoleId)}
            />
            {myReveal.initialRoleId !== myReveal.finalRoleId && (
              <p className="mt-2 text-xs text-amber-300/85">
                (Đầu ván: {getRoleById(myReveal.initialRoleId).nameVi})
              </p>
            )}
          </section>
        )}

        {/* 3. Team Breakdown Sections */}
        {renderTeamBlock(
          wolfWon ? 'Phe Ma Sói đã thắng' : 'Phe Ma Sói đã thua',
          wolfReasonVi,
          wolfTeam,
          'text-red-400',
          'text-red-300'
        )}

        {renderTeamBlock(
          villageWon ? 'Phe Dân Làng đã thắng' : 'Phe Dân Làng đã thua',
          villageReasonVi,
          villageTeam,
          'text-sky-400',
          'text-sky-200'
        )}

        {renderTeamBlock(
          tannerWon ? 'Kẻ Chán Đời đã thắng' : 'Kẻ Chán Đời đã thua',
          tannerReasonVi,
          tannerTeam,
          'text-amber-400',
          'text-amber-300'
        )}

        {/* 4. Center Cards */}
        <section className="border-t border-white/10 pt-6 text-center">
          <p className="mb-3 text-xs font-semibold tracking-wider text-amber-200/75 uppercase">
            Bài úp giữa bàn
          </p>
          <div className="flex justify-center gap-2.5">
            {endgame.centerCards.map((roleId, idx) => (
              <div key={`${roleId}-${idx}`} className="flex flex-col items-center gap-1">
                <RoleCard
                  roleId={roleId}
                  size="sm"
                  className="!w-24 sm:!w-28"
                  onClick={() => setInspectRoleId(roleId)}
                />
                {idx === 3 && (
                  <span className="text-[10px] font-semibold text-red-300">Sói Trung Tâm</span>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* 5. Event Log (Inline Visual Rows) */}
        <section className="border-t border-white/10 pt-6">
          <h2 className="font-display mb-4 text-center text-3xl font-bold text-amber-50">
            Nhật ký ban đêm
          </h2>

          {sortedNightLog.length === 0 ? (
            <p className="text-center text-xs text-amber-100/60">
              Không có hành động đặc biệt nào trong đêm.
            </p>
          ) : (
            <ul className="space-y-3">
              {sortedNightLog.map((entry, idx) => {
                const fallbackRoleId = NIGHT_STEP_LABELS_VI[entry.stepId]?.roleId ?? 'Werewolf';
                return (
                  <li key={`${entry.stepId}-${idx}`} className="flex flex-wrap items-center gap-2">
                    {entry.tokens ? (
                      entry.tokens.map((tok, tIdx) => renderToken(tok, tIdx))
                    ) : (
                      <>
                        <MiniRoleTile roleId={fallbackRoleId} onClick={setInspectRoleId} />
                        <span className="text-xs text-amber-100/90">{entry.messageVi}</span>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      {/* Bottom Sticky Actions (Play Again + Leave Room) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-300/20 bg-[#09090B]/95 px-3.5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur-md">
        <div className="mx-auto flex max-w-md flex-col gap-2">
          {isHost ? (
            <button
              type="button"
              onClick={onPlayAgain}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-5 text-base font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.99]"
            >
              <RotateCcw className="h-4 w-4" />
              Chơi Tiếp Ván Mới
            </button>
          ) : (
            <div className="flex min-h-11 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-xs text-amber-100/80">
              Đang chờ Chủ phòng bấm &quot;Chơi Tiếp Ván Mới&quot;...
            </div>
          )}

          {onLeave && (
            <button
              type="button"
              onClick={onLeave}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-red-600/90 px-5 text-base font-bold text-white transition hover:bg-red-500 active:scale-[0.99]"
            >
              <LogOut className="h-4 w-4" />
              Rời Phòng
            </button>
          )}
        </div>
      </div>

      <RoleDetailModal roleId={inspectRoleId} onClose={() => setInspectRoleId(null)} />
    </div>
  );
}
