'use client';

import { useState } from 'react';
import { Eye } from 'lucide-react';
import type { ClientGameView } from '@/shared/types';

interface VoteScreenProps {
  view: ClientGameView;
  clockOffsetMs?: number;
  onCastVote: (targetPlayerId: string) => void;
  onForceFinishVoting?: () => void;
}

export function VoteScreen({ view, onCastVote, onForceFinishVoting }: VoteScreenProps) {
  const [confirmForce, setConfirmForce] = useState(false);
  const me = view.players.find((p) => p.id === view.myPlayerId);
  const isHost = Boolean(me?.isHost);

  return (
    <div className="moonlit-bg min-h-[calc(100dvh-64px)] w-full px-4 py-4 pb-10">
      <div className="mx-auto flex w-full max-w-md flex-col items-center gap-5 text-center">
        {/* Centered Header */}
        <div className="flex flex-col items-center gap-1.5">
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

            {/* Host-only fallback when someone is AFK / hung */}
            {isHost && onForceFinishVoting && (
              <div className="w-full pt-1">
                {!confirmForce ? (
                  <button
                    type="button"
                    onClick={() => setConfirmForce(true)}
                    className="min-h-11 w-full rounded-2xl border border-amber-300/25 bg-black/40 px-4 text-xs font-semibold text-amber-200/80 transition hover:border-amber-300/50 hover:text-amber-100"
                  >
                    Có người treo máy? Chốt phiếu ngay (bỏ qua người chưa bầu)
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmForce(false)}
                      className="min-h-11 flex-1 rounded-2xl border border-white/15 bg-black/50 px-3 text-xs font-semibold text-amber-100/80"
                    >
                      Chờ thêm
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmForce(false);
                        onForceFinishVoting();
                      }}
                      className="min-h-11 flex-1 rounded-2xl border border-amber-400/60 bg-amber-500/25 px-3 text-xs font-bold text-amber-100"
                    >
                      Xác nhận chốt phiếu
                    </button>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
