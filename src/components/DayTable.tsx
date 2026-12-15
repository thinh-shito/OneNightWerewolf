'use client';

import { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, Lock, Sun, Vote } from 'lucide-react';
import { useSyncedCountdown } from '@/hooks/useRoomSocket';
import { ROLES_REGISTRY, getAssetImageUrl } from '@/shared/roles.registry';
import type { ClientGameView } from '@/shared/types';
import { RoleCard } from './RoleCard';
import { RoleDetailModal } from './RoleDetailModal';

interface DayTableProps {
  view: ClientGameView;
  clockOffsetMs: number;
  onToggleEarlyVote: () => void;
}

export function DayTable({ view, clockOffsetMs, onToggleEarlyVote }: DayTableProps) {
  const secondsLeft = useSyncedCountdown(view.phaseEndsAt, clockOffsetMs);
  const [inspectRoleId, setInspectRoleId] = useState<string | null>(null);

  const me = view.players.find((p) => p.id === view.myPlayerId);
  const earlyVoteCount = view.players.filter((p) => p.wantsEarlyVote).length;
  const majorityNeeded = Math.floor(view.players.length / 2) + 1;

  // Group & sort cards in canonical wake order
  const deckCards = useMemo(() => {
    const counts = new Map<string, number>();
    for (const id of view.selectedDeck) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    const orderIndex = new Map(ROLES_REGISTRY.map((r, i) => [r.id, i]));
    return Array.from(counts.entries()).sort(
      (a, b) => (orderIndex.get(a[0]) ?? 999) - (orderIndex.get(b[0]) ?? 999)
    );
  }, [view.selectedDeck]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <div className="day-bg min-h-dvh w-full px-4 py-4 pb-28">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
        {/* Header & Synced Timer */}
        <div className="gilded-panel flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-400/40 bg-amber-500/20">
              <Sun className="h-6 w-6 text-amber-300" />
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-amber-300/80 uppercase">
                Trời Sáng · Thảo Luận
              </p>
              <h1 className="font-display text-2xl font-bold text-amber-50">Truy Tìm Ma Sói</h1>
            </div>
          </div>

          <div
            className={`flex items-center gap-1.5 rounded-2xl border px-3.5 py-2 font-mono text-lg font-bold ${
              secondsLeft <= 30
                ? 'border-red-400/60 bg-red-950/60 text-red-200'
                : 'border-amber-400/40 bg-amber-500/15 text-amber-100'
            }`}
          >
            <Clock className="h-4 w-4" />
            {formattedTime}
          </div>
        </div>

        {/* Locked Card Reminder */}
        <div className="flex items-center gap-3 rounded-2xl border border-amber-300/20 bg-black/45 px-3.5 py-2.5 text-xs text-amber-100/80">
          <img
            src={getAssetImageUrl('purdah', 480)}
            alt="Bài úp"
            className="h-10 w-8 shrink-0 rounded border border-amber-300/40 object-cover"
          />
          <div className="flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>
              Lá bài trước mặt bạn đã bị <strong>khóa</strong> trong ban ngày. Hãy thảo luận trực
              tiếp và suy luận!
            </span>
          </div>
        </div>

        {/* Showcase Grid: Cards in This Match */}
        <div className="gilded-panel rounded-3xl p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold text-amber-100 sm:text-base">
              <BookOpen className="h-4 w-4 text-amber-300" />
              Thẻ bài trong ván ({view.selectedDeck.length} lá)
            </h2>
            <span className="rounded-full border border-amber-300/25 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-200/85">
              Chạm thẻ xem luật
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-4">
            {deckCards.map(([roleId, count]) => (
              <div key={roleId} className="flex flex-col items-center">
                <RoleCard
                  roleId={roleId}
                  size="md"
                  badgeText={count > 1 ? `×${count} lá` : undefined}
                  onClick={() => setInspectRoleId(roleId)}
                  className="!w-full max-w-[180px] transition-transform duration-200 hover:-translate-y-1"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Compact Early-Vote Player Pills */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {view.players.map((p) => (
            <span
              key={p.id}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${
                p.wantsEarlyVote
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/10 bg-white/5 text-amber-100/70'
              }`}
            >
              {p.wantsEarlyVote && <CheckCircle2 className="h-3.5 w-3.5" />}
              {p.name}
            </span>
          ))}
        </div>
      </div>

      {/* Bottom Sticky Early Vote CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-300/20 bg-[#09090B]/95 p-4 backdrop-blur-md">
        <div className="mx-auto max-w-3xl">
          <button
            type="button"
            onClick={onToggleEarlyVote}
            className={`flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl px-5 text-base font-bold transition active:scale-[0.99] ${
              me?.wantsEarlyVote
                ? 'border border-emerald-400/60 bg-emerald-600/30 text-emerald-100'
                : 'bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-zinc-950 shadow-lg shadow-amber-500/20'
            }`}
          >
            <Vote className="h-5 w-5" />
            {me?.wantsEarlyVote
              ? `Đã chọn bỏ phiếu sớm (${earlyVoteCount}/${majorityNeeded} người cần thiết)`
              : `Sẵn sàng bỏ phiếu sớm (${earlyVoteCount}/${majorityNeeded})`}
          </button>
        </div>
      </div>

      <RoleDetailModal roleId={inspectRoleId} onClose={() => setInspectRoleId(null)} />
    </div>
  );
}
