'use client';

import { CheckCircle2, Clock, Crosshair } from 'lucide-react';
import { useSyncedCountdown } from '@/hooks/useRoomSocket';
import type { ClientGameView } from '@/shared/types';

interface VoteScreenProps {
  view: ClientGameView;
  clockOffsetMs: number;
  onCastVote: (targetPlayerId: string) => void;
}

export function VoteScreen({ view, clockOffsetMs, onCastVote }: VoteScreenProps) {
  const secondsLeft = useSyncedCountdown(view.phaseEndsAt, clockOffsetMs);
  const votedCount = view.players.filter((p) => p.hasVoted).length;
  const targets = view.players.filter((p) => p.id !== view.myPlayerId);

  return (
    <div className="moonlit-bg min-h-dvh w-full px-4 py-6">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-5">
        {/* Header + Countdown */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wider text-red-300/85 uppercase">
              Giờ Phán Quyết
            </p>
            <h1 className="font-display text-3xl font-bold text-amber-50">Chỉ Tay Bỏ Phiếu</h1>
          </div>
          <div className="flex items-center gap-1.5 rounded-2xl border border-red-400/50 bg-red-950/60 px-4 py-2 font-mono text-xl font-bold text-red-100">
            <Clock className="h-5 w-5" />
            {secondsLeft}s
          </div>
        </div>

        <p className="text-sm text-amber-100/80">
          Chọn <strong>1 người chơi khác</strong> bạn muốn treo cổ (không được tự vote bản thân).
          Khi tất cả chốt phiếu hoặc hết giờ, kết quả sẽ được công bố ngay!
        </p>

        {/* Target Grid */}
        <div className="grid grid-cols-2 gap-3">
          {targets.map((p) => {
            const isSelected = view.myVoteTargetId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onCastVote(p.id)}
                className={`flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border-2 px-3 py-4 text-center transition active:scale-95 ${
                  isSelected
                    ? 'border-red-400 bg-red-900/45 text-amber-50 shadow-[0_0_24px_rgba(248,113,113,0.4)]'
                    : 'border-white/15 bg-black/40 text-amber-100 hover:border-amber-400/50 hover:bg-white/5'
                }`}
              >
                <Crosshair
                  className={`h-5 w-5 ${isSelected ? 'text-red-300' : 'text-amber-300/60'}`}
                />
                <span className="text-base font-bold">{p.name}</span>
                {isSelected && (
                  <span className="rounded-full bg-red-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-red-100">
                    Đang chọn
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Live Voting Progress */}
        <div className="gilded-panel rounded-3xl p-4">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-amber-200">
            <span>Trạng thái chốt phiếu</span>
            <span>
              {votedCount}/{view.players.length} người
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {view.players.map((p) => (
              <span
                key={p.id}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs ${
                  p.hasVoted
                    ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                    : 'border-white/10 bg-white/5 text-amber-100/60'
                }`}
              >
                {p.hasVoted && <CheckCircle2 className="h-3.5 w-3.5" />}
                {p.name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
