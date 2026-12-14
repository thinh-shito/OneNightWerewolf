'use client';

import { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  Lock,
  MessageCircle,
  Send,
  Sun,
  Tag,
  Vote,
  X,
} from 'lucide-react';
import { useSyncedCountdown } from '@/hooks/useRoomSocket';
import { getAssetImageUrl, getRoleById } from '@/shared/roles.registry';
import type { ClientGameView } from '@/shared/types';
import { RoleCard } from './RoleCard';
import { RoleDetailModal } from './RoleDetailModal';

interface DayTableProps {
  view: ClientGameView;
  clockOffsetMs: number;
  onToggleEarlyVote: () => void;
  onSendChat: (text: string) => void;
}

export function DayTable({ view, clockOffsetMs, onToggleEarlyVote, onSendChat }: DayTableProps) {
  const secondsLeft = useSyncedCountdown(view.phaseEndsAt, clockOffsetMs);
  const [suspicions, setSuspicions] = useState<Record<string, string>>({});
  const [taggingPlayerId, setTaggingPlayerId] = useState<string | null>(null);
  const [inspectRoleId, setInspectRoleId] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatText, setChatText] = useState('');
  const chatEndRef = useRef<HTMLDivElement>(null);

  const me = view.players.find((p) => p.id === view.myPlayerId);
  const earlyVoteCount = view.players.filter((p) => p.wantsEarlyVote).length;
  const majorityNeeded = Math.floor(view.players.length / 2) + 1;

  const uniqueRoles = useMemo(() => Array.from(new Set(view.selectedDeck)), [view.selectedDeck]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const formattedTime = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText);
    setChatText('');
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  return (
    <div className="day-bg min-h-dvh w-full px-4 py-4 pb-28">
      <div className="mx-auto grid w-full max-w-5xl gap-4 lg:grid-cols-[1fr_320px]">
        {/* Main Left Column */}
        <div className="flex flex-col gap-4">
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

            <div className="flex items-center gap-2">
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

              <button
                type="button"
                onClick={() => setChatOpen(true)}
                className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/5 text-amber-100 lg:hidden"
                aria-label="Mở khung chat"
              >
                <MessageCircle className="h-5 w-5" />
                {view.chat.length > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-zinc-950">
                    {view.chat.length}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Locked Card Reminder */}
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-xs text-amber-100/75">
            <img
              src={getAssetImageUrl('purdah', 480)}
              alt="Bài úp"
              className="h-10 w-8 rounded border border-amber-300/40 object-cover"
            />
            <div className="flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>
                Lá bài trước mặt bạn đã bị <strong>khóa</strong> trong ban ngày. Hãy dùng trí nhớ và
                suy luận!
              </span>
            </div>
          </div>

          {/* Visual Seating Table with Private Suspicion Tags */}
          <div className="gilded-panel rounded-3xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-amber-100">
                <Tag className="h-4 w-4 text-amber-300" />
                Sơ đồ bàn chơi · Ghi chú nghi ngờ riêng
              </h2>
              <span className="text-[11px] text-amber-200/70">Chỉ mình bạn thấy</span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {view.players.map((p) => {
                const suspectedRoleId = suspicions[p.id];
                const suspectedRole = suspectedRoleId ? getRoleById(suspectedRoleId) : null;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setTaggingPlayerId(p.id)}
                    className={`flex min-h-20 flex-col items-start justify-between rounded-2xl border p-3 text-left transition active:scale-[0.98] ${
                      p.id === view.myPlayerId
                        ? 'border-amber-400/50 bg-amber-500/10'
                        : 'border-white/10 bg-black/35 hover:border-amber-300/40'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="truncate text-sm font-semibold text-amber-50">
                        {p.name}
                        {p.id === view.myPlayerId && (
                          <span className="ml-1 text-[11px] text-amber-300">(Bạn)</span>
                        )}
                      </span>
                      {p.wantsEarlyVote && (
                        <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                          Vote
                        </span>
                      )}
                    </div>

                    {suspectedRole ? (
                      <span className="mt-2 inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/20 px-2 py-0.5 text-[11px] font-semibold text-amber-100">
                        Nghi: {suspectedRole.nameVi}
                      </span>
                    ) : (
                      <span className="mt-2 text-[11px] text-amber-100/45">
                        + Gắn ghi chú vai trò
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Deck Reference Strip */}
          <div className="gilded-panel rounded-3xl p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="flex items-center gap-1.5 text-sm font-semibold text-amber-100">
                <BookOpen className="h-4 w-4 text-amber-300" />
                Kho thẻ bài trong ván
              </h2>
              <span className="text-[11px] text-amber-200/70">Chạm để xem chức năng</span>
            </div>
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {uniqueRoles.map((roleId) => (
                <div key={roleId} className="shrink-0">
                  <RoleCard
                    roleId={roleId}
                    size="xs"
                    onClick={() => setInspectRoleId(roleId)}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Desktop Chat Sidebar */}
        <div className="gilded-panel hidden h-[calc(100dvh-110px)] flex-col rounded-3xl p-4 lg:flex">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-amber-100">
            <MessageCircle className="h-4 w-4 text-amber-300" />
            Trò chuyện trong phòng
          </h2>
          <div className="flex-1 space-y-2 overflow-y-auto pr-1">
            {view.chat.length === 0 && (
              <p className="py-8 text-center text-xs text-amber-100/50">
                Chưa có tin nhắn nào. Hãy chia sẻ manh mối của bạn!
              </p>
            )}
            {view.chat.map((msg) => (
              <div
                key={msg.id}
                className={`rounded-2xl px-3 py-2 text-xs ${
                  msg.playerId === view.myPlayerId
                    ? 'ml-6 bg-amber-500/20 text-amber-50'
                    : 'mr-6 bg-white/5 text-amber-100/90'
                }`}
              >
                <p className="font-semibold text-amber-300">{msg.playerName}</p>
                <p className="mt-0.5 leading-relaxed break-words">{msg.text}</p>
              </div>
            ))}
            <div ref={chatEndRef} />
          </div>
          <form onSubmit={handleSend} className="mt-3 flex gap-2">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Nhắn tin thảo luận..."
              className="min-h-11 flex-1 rounded-xl border border-white/15 bg-black/40 px-3 text-sm text-amber-50 placeholder:text-amber-100/40 focus:border-amber-400 focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Gửi tin nhắn"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-400 text-zinc-950"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Bottom Sticky Early Vote CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-amber-300/20 bg-[#09090B]/95 p-4 backdrop-blur-md">
        <div className="mx-auto max-w-5xl">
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

      {/* Mobile Chat Drawer */}
      {chatOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/75 backdrop-blur-sm lg:hidden">
          <div className="gilded-panel flex h-[75dvh] flex-col rounded-t-3xl p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-amber-100">Trò chuyện trong phòng</h2>
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-amber-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto">
              {view.chat.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-2xl px-3 py-2 text-xs ${
                    msg.playerId === view.myPlayerId
                      ? 'ml-6 bg-amber-500/20 text-amber-50'
                      : 'mr-6 bg-white/5 text-amber-100/90'
                  }`}
                >
                  <p className="font-semibold text-amber-300">{msg.playerName}</p>
                  <p className="mt-0.5 break-words">{msg.text}</p>
                </div>
              ))}
            </div>
            <form onSubmit={handleSend} className="mt-3 flex gap-2">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="Nhắn tin thảo luận..."
                className="min-h-12 flex-1 rounded-xl border border-white/15 bg-black/40 px-3 text-sm text-amber-50"
              />
              <button
                type="submit"
                className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400 text-zinc-950"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Private Suspicion Tag Picker Modal */}
      {taggingPlayerId && (
        <div
          onClick={() => setTaggingPlayerId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="gilded-panel w-full max-w-sm rounded-3xl p-5"
          >
            <h3 className="font-display text-xl font-bold text-amber-50">
              Ghi chú cho {view.players.find((p) => p.id === taggingPlayerId)?.name}
            </h3>
            <p className="mt-1 text-xs text-amber-200/70">
              Chọn vai trò bạn nghi ngờ người này đang giữ (chỉ hiển thị trên máy bạn).
            </p>
            <div className="mt-3 grid max-h-64 grid-cols-2 gap-2 overflow-y-auto">
              {uniqueRoles.map((roleId) => {
                const r = getRoleById(roleId);
                return (
                  <button
                    key={roleId}
                    type="button"
                    onClick={() => {
                      setSuspicions((prev) => ({ ...prev, [taggingPlayerId]: roleId }));
                      setTaggingPlayerId(null);
                    }}
                    className="min-h-11 rounded-xl border border-white/15 bg-white/5 px-3 text-left text-xs font-semibold text-amber-100 hover:border-amber-400 hover:bg-amber-500/20"
                  >
                    {r.nameVi}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setSuspicions((prev) => {
                    const next = { ...prev };
                    delete next[taggingPlayerId];
                    return next;
                  });
                  setTaggingPlayerId(null);
                }}
                className="min-h-11 flex-1 rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-amber-100/80"
              >
                Xóa ghi chú
              </button>
              <button
                type="button"
                onClick={() => setTaggingPlayerId(null)}
                className="min-h-11 flex-1 rounded-xl bg-amber-400 text-xs font-bold text-zinc-950"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      <RoleDetailModal roleId={inspectRoleId} onClose={() => setInspectRoleId(null)} />
    </div>
  );
}
