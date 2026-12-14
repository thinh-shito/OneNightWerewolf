'use client';

import { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, Clock, ShieldAlert } from 'lucide-react';
import { useSyncedCountdown } from '@/hooks/useRoomSocket';
import type { ClientGameView } from '@/shared/types';
import { RoleCard } from './RoleCard';
import { RoleDetailModal } from './RoleDetailModal';

interface RulesReviewViewProps {
  view: ClientGameView;
  clockOffsetMs: number;
  onReady: () => void;
}

export function RulesReviewView({ view, clockOffsetMs, onReady }: RulesReviewViewProps) {
  const [inspectRoleId, setInspectRoleId] = useState<string | null>(null);
  const secondsLeft = useSyncedCountdown(view.phaseEndsAt, clockOffsetMs);
  const me = view.players.find((p) => p.id === view.myPlayerId);
  const readyCount = view.players.filter((p) => p.isReady).length;

  const uniqueDeckCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const id of view.selectedDeck) {
      map.set(id, (map.get(id) ?? 0) + 1);
    }
    return Array.from(map.entries());
  }, [view.selectedDeck]);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-5 pb-32">
      {/* Header + Countdown */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium tracking-wider text-amber-300/75 uppercase">
            Chuẩn bị chia bài
          </p>
          <h1 className="font-display text-2xl font-bold text-amber-50 sm:text-3xl">
            Tóm Tắt Luật Chơi
          </h1>
        </div>
        <div className="flex items-center gap-1.5 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-3.5 py-2 text-sm font-bold text-amber-200">
          <Clock className="h-4 w-4" />
          {secondsLeft}s
        </div>
      </div>

      {/* Core Golden Rule Callout */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/15 to-amber-900/20 p-4">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
        <p className="text-sm leading-relaxed font-medium text-amber-100">
          <strong>Nguyên tắc cốt lõi:</strong> Phe thắng thua được tính theo{' '}
          <span className="underline decoration-amber-400 underline-offset-4">
            lá bài nằm trước mặt bạn lúc bỏ phiếu
          </span>
          , không phải lá bài bạn nhận lúc đầu!
        </p>
      </div>

      {/* Win Conditions */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/35 p-3.5">
          <h2 className="font-display text-lg font-bold text-emerald-200">Phe Dân Làng</h2>
          <p className="mt-1 text-xs leading-relaxed text-emerald-100/80">
            Thắng khi treo cổ được ít nhất 1 Ma Sói — hoặc khi không có Ma Sói nào trên tay người
            chơi và không ai bị treo cổ.
          </p>
        </div>

        <div className="rounded-2xl border border-red-400/30 bg-red-950/35 p-3.5">
          <h2 className="font-display text-lg font-bold text-red-200">Phe Ma Sói</h2>
          <p className="mt-1 text-xs leading-relaxed text-red-100/80">
            Ma Sói &amp; Tay Sai thắng khi có ít nhất 1 Ma Sói trên bàn, không có Ma Sói nào chết và
            Kẻ Chán Đời không chết.
          </p>
        </div>

        <div className="rounded-2xl border border-amber-400/30 bg-amber-950/35 p-3.5">
          <h2 className="font-display text-lg font-bold text-amber-200">Kẻ Chán Đời</h2>
          <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
            Phe thứ 3 độc lập. Chỉ thắng khi chính bản thân bị treo cổ (đồng thắng với Dân Làng nếu
            chết cùng Ma Sói).
          </p>
        </div>
      </div>

      {/* Cards in This Game */}
      <div className="gilded-panel rounded-3xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-100">
            <BookOpen className="h-4 w-4 text-amber-300" />
            Thẻ bài trong ván ({view.selectedDeck.length} lá)
          </h2>
          <span className="text-xs text-amber-200/70">Chạm thẻ để xem luật</span>
        </div>

        <div className="flex flex-wrap justify-center gap-2.5">
          {uniqueDeckCounts.map(([roleId, count]) => (
            <RoleCard
              key={roleId}
              roleId={roleId}
              size="xs"
              badgeText={count > 1 ? `×${count}` : undefined}
              onClick={() => setInspectRoleId(roleId)}
            />
          ))}
        </div>
      </div>

      {/* Player Ready Status */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {view.players.map((p) => (
          <span
            key={p.id}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              p.isReady
                ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                : 'border-white/15 bg-white/5 text-amber-100/70'
            }`}
          >
            {p.isReady && <CheckCircle2 className="h-3.5 w-3.5" />}
            {p.name}
          </span>
        ))}
      </div>

      {/* Sticky Ready CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-300/20 bg-[#09090B]/95 p-4 backdrop-blur-md">
        <div className="mx-auto max-w-2xl">
          <button
            type="button"
            disabled={Boolean(me?.isReady)}
            onClick={onReady}
            className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-5 text-base font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.99] disabled:from-emerald-700 disabled:to-emerald-600 disabled:text-emerald-50"
          >
            <CheckCircle2 className="h-5 w-5" />
            {me?.isReady
              ? `Đã sẵn sàng (${readyCount}/${view.players.length}) — Chờ mọi người...`
              : `Tôi đã hiểu luật — Sẵn sàng (${readyCount}/${view.players.length})`}
          </button>
        </div>
      </div>

      <RoleDetailModal roleId={inspectRoleId} onClose={() => setInspectRoleId(null)} />
    </div>
  );
}
