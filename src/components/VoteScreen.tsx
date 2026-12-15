'use client';

import { Clock, Crosshair, Eye } from 'lucide-react';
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
    <div className="moonlit-bg min-h-dvh w-full px-4 py-6 pt-16">
      <div className="mx-auto flex w-full max-w-lg flex-col gap-5">
        {/* Header + Countdown */}
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-semibold tracking-wider text-red-300/85 uppercase">
              Giờ Phán Quyết · {votedCount}/{view.players.length} đã chốt
            </p>
            <h1 className="font-display text-3xl font-bold text-amber-50">Chỉ Tay Bỏ Phiếu</h1>
          </div>
          <div className="flex items-center gap-1.5 rounded-2xl border border-red-400/50 bg-red-950/60 px-4 py-2 font-mono text-xl font-bold text-red-100">
            <Clock className="h-5 w-5" />
            {secondsLeft}s
          </div>
        </div>

        {view.isSpectator ? (
          <div className="gilded-panel flex flex-col items-center justify-center gap-3 rounded-3xl px-5 py-12 text-center">
            <Eye className="h-10 w-10 text-sky-300" />
            <h2 className="font-display text-2xl font-bold text-amber-50">
              Người chơi đang bỏ phiếu...
            </h2>
            <p className="text-sm text-sky-200/80">
              Đã có {votedCount}/{view.players.length} người chốt phiếu. Kết quả sẽ lật mở ngay khi
              hoàn tất!
            </p>
          </div>
        ) : (
          <>
            <p className="text-sm text-amber-100/80">
              Chọn <strong>1 người chơi khác</strong> bạn muốn treo cổ (không được tự vote bản
              thân). Khi tất cả chốt phiếu hoặc hết giờ, kết quả sẽ được công bố ngay!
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
          </>
        )}
      </div>
    </div>
  );
}
