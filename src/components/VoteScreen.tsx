'use client';

import { Clock, Eye } from 'lucide-react';
import { useSyncedCountdown } from '@/hooks/useRoomSocket';
import type { ClientGameView } from '@/shared/types';

interface VoteScreenProps {
  view: ClientGameView;
  clockOffsetMs: number;
  onCastVote: (targetPlayerId: string) => void;
}

export function VoteScreen({ view, clockOffsetMs, onCastVote }: VoteScreenProps) {
  const secondsLeft = useSyncedCountdown(view.phaseEndsAt, clockOffsetMs);

  return (
    <div className="moonlit-bg min-h-[calc(100dvh-64px)] w-full px-4 py-4 pb-10">
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5 text-center">
        {/* Centered Header + Countdown */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-red-400/45 bg-red-950/60 px-3 py-1 font-mono text-xs font-bold text-red-200">
            <Clock className="h-3.5 w-3.5" />
            {secondsLeft}s
          </div>
          <h1 className="font-display mt-1 text-4xl font-bold text-amber-50">
            Ngừng thảo luận!
          </h1>
          <p className="text-sm text-amber-100/85">
            {view.isSpectator
              ? 'Người chơi đang bỏ phiếu quyết định...'
              : 'Chọn 1 người để bỏ phiếu loại ngay bây giờ'}
          </p>
        </div>

        {view.isSpectator ? (
          <div className="gilded-panel flex w-full flex-col items-center justify-center gap-3 rounded-3xl px-5 py-12 text-center">
            <Eye className="h-10 w-10 text-sky-300" />
            <p className="text-sm text-sky-200/85">
              Kết quả sẽ tự động lật mở ngay khi tất cả hoàn tất bỏ phiếu!
            </p>
          </div>
        ) : (
          <>
            {/* Single-Column Stacked Player List (handles long names cleanly) */}
            <div className="w-full overflow-hidden rounded-2xl border border-white/15 bg-zinc-900/90 divide-y divide-white/10 shadow-xl">
              {view.players.map((p) => {
                const isSelf = p.id === view.myPlayerId;
                const isSelected = view.myVoteTargetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={isSelf}
                    onClick={() => onCastVote(p.id)}
                    className={`flex min-h-13 w-full items-center justify-center px-4 text-base font-semibold transition ${
                      isSelf
                        ? 'cursor-not-allowed bg-white/10 text-zinc-400'
                        : isSelected
                        ? 'bg-sky-600/85 text-white shadow-inner'
                        : 'bg-transparent text-amber-50 hover:bg-white/10 active:bg-white/15'
                    }`}
                  >
                    <span className="truncate">{p.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Concise Voting Rules & Tie Tip */}
            <div className="space-y-2.5 px-2 text-sm leading-relaxed text-amber-100/80">
              <p>
                Bạn <strong className="text-amber-50">bắt buộc</strong> phải bỏ phiếu cho người
                khác (không được tự chọn mình).
              </p>
              <p>Để không ai bị loại, mỗi người chỉ được nhận đúng 1 phiếu.</p>
              <p className="text-xs text-amber-200/70">
                Mẹo: Mọi người cùng bỏ phiếu cho người nằm ngay dưới tên mình trong danh sách.
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
