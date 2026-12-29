'use client';

import { CheckCircle2, Info, Moon, ShieldAlert, Sparkles, Sun, Vote } from 'lucide-react';
import type { ClientGameView } from '@/shared/types';

interface RulesReviewViewProps {
  view: ClientGameView;
  clockOffsetMs?: number;
  onReady: () => void;
  onCancelGame?: () => void;
}

const GAME_STEPS = [
  {
    icon: Sparkles,
    title: '1. Nhận bài & 3 lá bài úp',
    desc: 'Mỗi người nhận bí mật 1 lá bài (vuốt màn chắn để xem). 3 lá dư còn lại được đặt làm bài úp.',
  },
  {
    icon: Moon,
    title: '2. Một đêm duy nhất',
    desc: 'Các vai có kỹ năng lần lượt thức dậy theo đúng thứ tự lá bài để soi hoặc tráo bài. Mọi người còn lại giữ im lặng.',
  },
  {
    icon: Sun,
    title: '3. Trời sáng & Thảo luận',
    desc: 'Không được xem lại bài trước mặt. Cả bàn tranh luận, chia sẻ manh mối (hoặc nói dối) trước khi hết giờ.',
  },
  {
    icon: Vote,
    title: '4. Chỉ tay bỏ phiếu đồng loạt',
    desc: 'Người có nhiều phiếu nhất sẽ bị loại (hòa phiếu cao nhất thì cùng bị loại). Nếu mọi người chỉ vòng tròn — mỗi người chỉ nhận 1 phiếu — thì không ai bị loại!',
  },
];

export function RulesReviewView({ view, onReady, onCancelGame }: RulesReviewViewProps) {
  const me = view.players.find((p) => p.id === view.myPlayerId);
  const isHost = Boolean(me?.isHost);
  const waitingPlayers = view.players.filter((p) => !p.isReady);

  const waitingText =
    waitingPlayers.length === 1
      ? `Đang chờ ${waitingPlayers[0].name}...`
      : waitingPlayers.length > 1
      ? `Đang chờ ${waitingPlayers.length} người chơi...`
      : 'Tất cả đã sẵn sàng!';

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-5 pb-32">
      {/* Header */}
      <div>
        <p className="text-xs font-medium tracking-wider text-amber-300/75 uppercase">
          Phổ cập trước khi chia bài
        </p>
        <h1 className="font-display text-2xl font-bold text-amber-50 sm:text-3xl">
          Luật Chơi Ma Sói 1 Đêm
        </h1>
      </div>

      {/* 4-Step How To Play Walkthrough */}
      <div className="gilded-panel rounded-3xl p-4">
        <h2 className="mb-3 flex items-center gap-2 text-sm font-bold text-amber-200">
          <Info className="h-4 w-4 text-amber-300" />
          Diễn biến 1 ván chơi (4 bước)
        </h2>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {GAME_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="flex items-start gap-2.5 rounded-2xl border border-white/10 bg-black/35 p-3"
              >
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-500/15 text-amber-300">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-amber-100">{step.title}</h3>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-amber-100/75">
                    {step.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Core Golden Rule Callout */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/15 to-amber-900/20 p-4">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
        <p className="text-xs leading-relaxed font-medium text-amber-100 sm:text-sm">
          <strong>Nguyên tắc vàng:</strong> Lá bài của bạn có thể bị tráo trong đêm! Phe thắng thua
          được tính theo{' '}
          <span className="underline decoration-amber-400 underline-offset-4">
            lá bài nằm trước mặt bạn lúc bỏ phiếu
          </span>
          , không phải lá bài nhận lúc đầu.
        </p>
      </div>

      {/* Win Conditions */}
      <div className="grid gap-2.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/35 p-3.5">
          <h2 className="font-display text-lg font-bold text-emerald-200">Phe Dân Làng</h2>
          <p className="mt-1 text-xs leading-relaxed text-emerald-100/80">
            Thắng khi loại được ít nhất 1 Ma Sói — hoặc khi không có Ma Sói nào trên bàn và không ai
            bị loại.
          </p>
        </div>

        <div className="rounded-2xl border border-red-400/30 bg-red-950/35 p-3.5">
          <h2 className="font-display text-lg font-bold text-red-200">Phe Ma Sói</h2>
          <p className="mt-1 text-xs leading-relaxed text-red-100/80">
            Sói &amp; Tay Sai thắng khi có ít nhất 1 Sói trên bàn, không Sói nào bị loại và Kẻ Chán
            Đời không bị loại.
          </p>
        </div>

        <div className="rounded-2xl border border-amber-400/30 bg-amber-950/35 p-3.5">
          <h2 className="font-display text-lg font-bold text-amber-200">Kẻ Chán Đời</h2>
          <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
            Phe thứ 3 độc lập. Chỉ thắng khi chính bản thân bị loại (đồng thắng với Dân Làng nếu bị
            loại cùng Sói).
          </p>
        </div>
      </div>

      <p className="text-center text-xs text-amber-200/70">
        Bấm nút <strong className="text-amber-200">ⓘ</strong> ở góc dưới bên phải bất cứ lúc nào để
        xem các vai trò có trong ván này.
      </p>

      {/* Sticky Ready CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-300/20 bg-[#09090B]/95 px-4 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur-md">
        <div className="mx-auto flex max-w-2xl flex-col gap-1.5">
          {view.isSpectator ? (
            <div className="flex min-h-12 items-center justify-center rounded-2xl border border-sky-400/35 bg-sky-950/40 px-4 text-center text-xs font-semibold text-sky-200">
              Chế độ Thính giả — {waitingText}
            </div>
          ) : (
            <button
              type="button"
              disabled={Boolean(me?.isReady)}
              onClick={onReady}
              className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-5 text-base font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.99] disabled:from-emerald-700 disabled:to-emerald-600 disabled:text-emerald-50"
            >
              <CheckCircle2 className="h-5 w-5" />
              {me?.isReady ? `Đã OK · ${waitingText}` : 'OK — Tôi đã hiểu luật'}
            </button>
          )}
          {!me?.isReady && !view.isSpectator && waitingPlayers.length > 0 && (
            <p className="text-center text-xs text-amber-200/75">{waitingText}</p>
          )}
          {isHost && onCancelGame && waitingPlayers.length > 0 && (
            <button
              type="button"
              onClick={onCancelGame}
              className="mx-auto mt-0.5 text-xs font-semibold text-red-300/90 underline underline-offset-4 hover:text-red-200"
            >
              Chờ quá lâu? Hủy trận về Sảnh Chờ
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
