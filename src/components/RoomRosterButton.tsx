'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Ban,
  Bot,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Eye,
  LogOut,
  UserPlus,
  Users,
  UserX,
  WifiOff,
  X,
} from 'lucide-react';
import type { ClientGameView } from '@/shared/types';

interface RoomRosterButtonProps {
  view: ClientGameView;
  onCancelGame?: () => void;
  onMoveToSpectator?: (targetPlayerId: string) => void;
  onMoveToPlayer?: (targetSpectatorId: string) => void;
  onKick?: (targetId: string) => void;
  onLeave: () => void;
}

export function RoomRosterButton({
  view,
  onCancelGame,
  onMoveToSpectator,
  onMoveToPlayer,
  onKick,
  onLeave,
}: RoomRosterButtonProps) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const me = view.players.find((p) => p.id === view.myPlayerId);
  const isHost = Boolean(me?.isHost);
  const canSwitchSeats = view.phase === 'LOBBY' || view.phase === 'DECK_SETUP';
  const isInActiveMatch =
    view.phase !== 'LOBBY' && view.phase !== 'DECK_SETUP' && view.phase !== 'ENDGAME';

  const inviteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/room/${view.roomCode}`
      : `/room/${view.roomCode}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const getStatusLabel = (p: ClientGameView['players'][number]) => {
    if (view.phase === 'RULES_REVIEW' && p.isReady) return 'Sẵn sàng';
    if (view.phase === 'CURTAIN_PEEK' && p.hasConfirmedCurtain) return 'Đã nhớ vai';
    if (view.phase === 'DAY' && p.wantsEarlyVote) return 'Bỏ phiếu sớm';
    return null;
  };

  return (
    <>
      {/* Floating Top-Left Compact Button */}
      <button
        type="button"
        onClick={() => {
          setConfirmLeave(false);
          setConfirmCancel(false);
          setOpen(true);
        }}
        aria-label="Mở danh sách phòng"
        className="fixed top-3 left-3 z-40 flex min-h-11 items-center gap-2 rounded-2xl border border-amber-300/35 bg-[#0e0d12]/90 px-3 text-xs font-semibold text-amber-100 shadow-lg backdrop-blur-md transition hover:border-amber-300/70 hover:bg-zinc-900 active:scale-95"
      >
        <Users className="h-4 w-4 text-amber-300" />
        <span>{view.players.length}</span>
        {view.spectators.length > 0 && (
          <span className="inline-flex items-center gap-1 border-l border-white/15 pl-2 text-sky-300">
            <Eye className="h-3.5 w-3.5" />
            {view.spectators.length}
          </span>
        )}
      </button>

      {/* Left Slide-Over Popup */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 flex bg-black/75 backdrop-blur-sm"
          >
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              className="gilded-panel flex h-full w-full max-w-[320px] flex-col rounded-r-3xl border-l-0 p-4"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div>
                  <p className="text-[11px] font-semibold tracking-wider text-amber-300/75 uppercase">
                    Phòng {view.roomCode}
                  </p>
                  <h2 className="font-display text-xl font-bold text-amber-50">
                    Thành viên phòng
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Đóng"
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/5 text-amber-100 hover:bg-white/15"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Quick Copy Link */}
              <button
                type="button"
                onClick={handleCopy}
                className="mt-3 flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 text-xs font-semibold text-amber-100 hover:bg-amber-500/25"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? 'Đã sao chép link mời!' : 'Sao chép link mời bạn bè'}
              </button>

              {/* Scrollable Lists */}
              <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
                {/* Players */}
                <div>
                  <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-amber-200/85">
                    <Users className="h-3.5 w-3.5 text-amber-300" />
                    Người chơi ({view.players.length}/10)
                  </h3>
                  <ul className="space-y-1.5">
                    {view.players.map((p) => {
                      const status = getStatusLabel(p);
                      return (
                        <li
                          key={p.id}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                            p.id === view.myPlayerId
                              ? 'border-amber-400/45 bg-amber-500/10'
                              : 'border-white/10 bg-black/35'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate font-semibold text-amber-50">
                                {p.name}
                              </span>
                              {p.id === view.myPlayerId && (
                                <span className="text-[10px] text-amber-300">(Bạn)</span>
                              )}
                              {p.isHost && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
                              {p.isBot && <Bot className="h-3.5 w-3.5 shrink-0 text-indigo-300" />}
                            </div>
                            {status && (
                              <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-medium text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" />
                                {status}
                              </span>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {canSwitchSeats &&
                              onMoveToSpectator &&
                              view.players.length > 1 &&
                              (isHost || p.id === view.myPlayerId) && (
                                <button
                                  type="button"
                                  onClick={() => onMoveToSpectator(p.id)}
                                  title="Đưa ra ghế Thính giả"
                                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-950/50 px-1.5 text-[10px] font-semibold text-sky-200 hover:bg-sky-900/60"
                                >
                                  <Eye className="h-3 w-3" />
                                </button>
                              )}
                            {canSwitchSeats && isHost && onKick && p.id !== view.myPlayerId && (
                              <button
                                type="button"
                                onClick={() => onKick(p.id)}
                                title="Mời ra khỏi phòng"
                                aria-label={`Mời ${p.name} ra khỏi phòng`}
                                className="inline-flex h-7 items-center justify-center rounded-lg border border-red-400/35 bg-red-950/50 px-1.5 text-red-200 hover:bg-red-900/60"
                              >
                                <UserX className="h-3 w-3" />
                              </button>
                            )}
                            {p.isConnected ? (
                              <span className="h-2 w-2 rounded-full bg-emerald-400" />
                            ) : (
                              <WifiOff className="h-3.5 w-3.5 text-red-400" />
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Spectators */}
                <div>
                  <h3 className="mb-2 flex items-center gap-1.5 text-xs font-bold text-sky-200/85">
                    <Eye className="h-3.5 w-3.5 text-sky-300" />
                    Thính giả ({view.spectators.length})
                  </h3>
                  {view.spectators.length === 0 ? (
                    <p className="rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-[11px] text-amber-100/50">
                      Chưa có thính giả nào trong phòng.
                    </p>
                  ) : (
                    <ul className="space-y-1.5">
                      {view.spectators.map((s) => (
                        <li
                          key={s.id}
                          className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                            s.id === view.myPlayerId
                              ? 'border-sky-400/45 bg-sky-500/15'
                              : 'border-white/10 bg-black/30'
                          }`}
                        >
                          <span className="truncate font-medium text-sky-100">
                            {s.name}
                            {s.id === view.myPlayerId && (
                              <span className="ml-1 text-[10px] text-sky-300">(Bạn)</span>
                            )}
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {canSwitchSeats &&
                              onMoveToPlayer &&
                              view.players.length < 10 &&
                              (isHost || s.id === view.myPlayerId) && (
                                <button
                                  type="button"
                                  onClick={() => onMoveToPlayer(s.id)}
                                  title="Vào lại bàn chơi"
                                  className="inline-flex h-7 items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-950/50 px-1.5 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-900/60"
                                >
                                  <UserPlus className="h-3 w-3" />
                                </button>
                              )}
                            {canSwitchSeats && isHost && onKick && s.id !== view.myPlayerId && (
                              <button
                                type="button"
                                onClick={() => onKick(s.id)}
                                title="Mời ra khỏi phòng"
                                aria-label={`Mời ${s.name} ra khỏi phòng`}
                                className="inline-flex h-7 items-center justify-center rounded-lg border border-red-400/35 bg-red-950/50 px-1.5 text-red-200 hover:bg-red-900/60"
                              >
                                <UserX className="h-3 w-3" />
                              </button>
                            )}
                            {s.isConnected ? (
                              <span className="h-2 w-2 rounded-full bg-sky-400" />
                            ) : (
                              <WifiOff className="h-3.5 w-3.5 text-red-400" />
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Host Cancel Match + Leave Room Footer */}
              <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
                {isHost && isInActiveMatch && onCancelGame && (
                  !confirmCancel ? (
                    <button
                      type="button"
                      onClick={() => setConfirmCancel(true)}
                      className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-amber-400/45 bg-amber-950/50 px-3 text-xs font-bold text-amber-200 transition hover:bg-amber-900/60"
                    >
                      <Ban className="h-4 w-4" />
                      Hủy trận về Sảnh Chờ
                    </button>
                  ) : (
                    <div className="space-y-2 rounded-xl border border-amber-400/50 bg-amber-950/70 p-2.5 text-center">
                      <p className="text-[11px] font-medium text-amber-100">
                        Hủy ván này và đưa cả phòng về Sảnh Chờ?
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmCancel(false)}
                          className="min-h-9 rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-amber-100"
                        >
                          Tiếp tục
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmCancel(false);
                            setOpen(false);
                            onCancelGame();
                          }}
                          className="min-h-9 rounded-lg bg-amber-400 text-xs font-bold text-zinc-950"
                        >
                          Xác nhận hủy
                        </button>
                      </div>
                    </div>
                  )
                )}

                {!confirmLeave ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (isInActiveMatch && !view.isSpectator) {
                        setConfirmLeave(true);
                      } else {
                        setOpen(false);
                        onLeave();
                      }
                    }}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-red-400/40 bg-red-950/45 px-3 text-xs font-bold text-red-200 transition hover:bg-red-900/55"
                  >
                    <LogOut className="h-4 w-4" />
                    Rời phòng
                  </button>
                ) : (
                  <div className="space-y-2 rounded-xl border border-red-400/45 bg-red-950/60 p-2.5 text-center">
                    <p className="text-[11px] font-medium text-red-100">
                      Ván đấu đang diễn ra. Bạn chắc chắn muốn rời phòng?
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmLeave(false)}
                        className="min-h-10 rounded-lg border border-white/15 bg-white/5 text-xs font-semibold text-amber-100"
                      >
                        Ở lại
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onLeave();
                        }}
                        className="min-h-10 rounded-lg bg-red-500 text-xs font-bold text-white"
                      >
                        Xác nhận rời
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
