'use client';

import { useState } from 'react';
import { Bot, Check, Copy, Crown, LogOut, QrCode, Sparkles, Users, WifiOff } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { ClientGameView } from '@/shared/types';

interface LobbyViewProps {
  view: ClientGameView;
  onOpenDeckSetup: () => void;
  onAddBot?: () => void;
  onLeave: () => void;
}

export function LobbyView({ view, onOpenDeckSetup, onAddBot, onLeave }: LobbyViewProps) {
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);

  const me = view.players.find((p) => p.id === view.myPlayerId);
  const isHost = Boolean(me?.isHost);
  const canStart = view.players.length >= 3 && view.players.length <= 10;

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/room/${view.roomCode}`
      : `/room/${view.roomCode}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-4 px-4 py-5 pb-28">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-medium tracking-widest text-amber-300/75 uppercase">
            Sảnh Chờ Phòng Chơi
          </p>
          <h1 className="font-display text-3xl font-bold text-amber-50">Ma Sói 1 Đêm</h1>
        </div>
        <button
          type="button"
          onClick={onLeave}
          className="flex min-h-11 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-amber-100/80 transition hover:bg-red-950/50 hover:text-red-200"
        >
          <LogOut className="h-4 w-4" />
          Rời phòng
        </button>
      </div>

      {/* Room Code & Share Card */}
      <div className="gilded-panel rounded-3xl p-5">
        <div className="flex flex-col items-center text-center">
          <span className="text-xs font-medium text-amber-200/70">Mã phòng mời bạn bè</span>
          <div className="mt-1 font-mono text-4xl font-bold tracking-[0.22em] text-amber-300">
            {view.roomCode}
          </div>

          <div className="mt-4 grid w-full grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 text-sm font-semibold text-amber-100 transition hover:bg-amber-500/25"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Đã sao chép!' : 'Sao chép Link'}
            </button>
            <button
              type="button"
              onClick={() => setShowQr((s) => !s)}
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 text-sm font-semibold text-amber-100 transition hover:bg-white/10"
            >
              <QrCode className="h-4 w-4" />
              {showQr ? 'Ẩn Mã QR' : 'Hiện Mã QR'}
            </button>
          </div>

          {showQr && (
            <div className="mt-4 flex flex-col items-center rounded-2xl bg-white p-4 shadow-inner">
              <QRCodeSVG value={inviteUrl} size={184} level="M" />
              <p className="mt-2 text-xs font-medium text-zinc-700">
                Quét bằng camera điện thoại để vào ngay
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Player Roster */}
      <div className="gilded-panel rounded-3xl p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-amber-100">
            <Users className="h-4 w-4 text-amber-300" />
            Người chơi trong phòng ({view.players.length}/10)
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-xs text-amber-200/70">Tối thiểu 3 người</span>
            {isHost && onAddBot && process.env.NODE_ENV !== 'production' && view.players.length < 10 && (
              <button
                type="button"
                onClick={onAddBot}
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-indigo-400/45 bg-indigo-500/20 px-2.5 text-xs font-semibold text-indigo-100 transition hover:bg-indigo-500/30"
              >
                <Bot className="h-3.5 w-3.5" />
                + Bot Test
              </button>
            )}
          </div>
        </div>

        <ul className="space-y-2">
          {view.players.map((p, idx) => (
            <li
              key={p.id}
              className={`flex min-h-12 items-center justify-between rounded-2xl border px-3.5 py-2 ${
                p.id === view.myPlayerId
                  ? 'border-amber-400/45 bg-amber-500/10'
                  : 'border-white/10 bg-black/30'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500/20 text-xs font-bold text-amber-200">
                  {idx + 1}
                </span>
                <span className="font-medium text-amber-50">
                  {p.name}
                  {p.id === view.myPlayerId && (
                    <span className="ml-1.5 text-xs text-amber-300">(Bạn)</span>
                  )}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {p.isBot && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-indigo-400/45 bg-indigo-500/20 px-2 py-0.5 text-[10px] font-semibold text-indigo-200">
                    <Bot className="h-3 w-3" />
                    Bot
                  </span>
                )}
                {p.isHost && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                    <Crown className="h-3 w-3" />
                    Chủ phòng
                  </span>
                )}
                {p.isConnected ? (
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
                ) : (
                  <span
                    title="Mất kết nối tạm thời"
                    className="inline-flex items-center gap-1 text-xs text-red-300"
                  >
                    <WifiOff className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* Bottom Sticky Action */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-300/20 bg-[#09090B]/95 p-4 backdrop-blur-md">
        <div className="mx-auto max-w-lg">
          {isHost ? (
            <button
              type="button"
              disabled={!canStart}
              onClick={onOpenDeckSetup}
              className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-5 text-base font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Sparkles className="h-5 w-5" />
              {canStart
                ? 'Thiết Lập Bộ Bài'
                : `Cần thêm ${Math.max(0, 3 - view.players.length)} người chơi nữa`}
            </button>
          ) : (
            <div className="flex min-h-12 items-center justify-center rounded-2xl border border-amber-300/25 bg-amber-500/10 px-4 text-center text-sm text-amber-100/90">
              Đang chờ Chủ phòng thiết lập bộ bài...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
