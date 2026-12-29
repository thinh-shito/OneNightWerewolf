'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { DoorOpen, Eye, PlusCircle, RotateCcw, X } from 'lucide-react';
import {
  clearRoomSession,
  getLastPlayerName,
  loadActiveSession,
  useRoomSocket,
} from '@/hooks/useRoomSocket';
import { getAssetImageUrl } from '@/shared/roles.registry';
import type { ActiveSessionCheckData } from '@/shared/types';

export default function HomePage() {
  const router = useRouter();
  const { connected, createRoom, joinRoom, checkSession } = useRoomSocket();

  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [asSpectator, setAsSpectator] = useState(false);
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [errorVi, setErrorVi] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeRoom, setActiveRoom] = useState<ActiveSessionCheckData | null>(null);

  useEffect(() => {
    const saved = getLastPlayerName();
    if (saved) setPlayerName(saved);
  }, []);

  useEffect(() => {
    if (!connected) return;
    const stored = loadActiveSession();
    if (!stored) return;
    let cancelled = false;
    checkSession(stored.roomCode, stored.sessionToken).then((res) => {
      if (cancelled) return;
      if (res.ok && res.data) {
        setActiveRoom(res.data);
        if (!playerName && res.data.playerName) {
          setPlayerName(res.data.playerName);
        }
      } else {
        clearRoomSession(stored.roomCode);
        setActiveRoom(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [connected, checkSession]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorVi(null);
    if (!playerName.trim()) {
      setErrorVi('Vui lòng nhập tên hiển thị của bạn.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'create') {
        const res = await createRoom(playerName.trim());
        if (res.ok && res.data) {
          router.push(`/room/${res.data.roomCode}`);
        } else {
          setErrorVi(res.errorVi ?? 'Không thể tạo phòng.');
        }
      } else {
        const cleanCode = roomCode.trim().toUpperCase();
        if (cleanCode.length < 4) {
          setErrorVi('Vui lòng nhập Mã phòng hợp lệ.');
          return;
        }
        const res = await joinRoom(cleanCode, playerName.trim(), asSpectator);
        if (res.ok && res.data) {
          router.push(`/room/${res.data.roomCode}`);
        } else {
          setErrorVi(res.errorVi ?? 'Không thể tham gia phòng.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="moonlit-bg flex min-h-dvh w-full flex-col items-center justify-center px-4 py-4">
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-5 md:flex-row md:items-center md:justify-center md:gap-8 lg:gap-10">
        {/* Game Opening Cover Artwork (public/assets/Cover.png) */}
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55 }}
          className="relative aspect-[3/4] w-[min(62vw,236px)] shrink-0 overflow-hidden rounded-3xl border-2 border-amber-300/50 bg-[#09090B] shadow-[0_24px_70px_rgba(0,0,0,0.85)] md:h-[min(68dvh,420px)] md:w-auto"
        >
          <img
            src={getAssetImageUrl('Cover', 900)}
            alt="Bìa game Ma Sói 1 Đêm - One Night Werewolf"
            className="aspect-[3/4] w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/80 to-transparent" />
        </motion.div>

        {/* Create / Join Room Panel */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.1 }}
          className="gilded-panel w-full max-w-md rounded-3xl p-6"
        >
          {/* Active Room Resume Banner */}
          {activeRoom && (
            <div className="mb-4 rounded-2xl border border-emerald-400/45 bg-emerald-950/45 p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
                    Phiên chơi gần nhất vẫn đang hoạt động
                  </p>
                  <p className="mt-0.5 truncate text-sm font-bold text-amber-50">
                    Phòng {activeRoom.roomCode} · {activeRoom.playerName}
                    {activeRoom.isSpectator ? ' (Thính giả)' : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveRoom(null)}
                  aria-label="Đóng thông báo quay lại phòng"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-amber-100/60 hover:bg-white/10 hover:text-amber-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => router.push(`/room/${activeRoom.roomCode}`)}
                className="mt-2.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-bold text-zinc-950 shadow transition active:scale-[0.99]"
              >
                <RotateCcw className="h-4 w-4" />
                Quay Lại Phòng {activeRoom.roomCode} Ngay
              </button>
            </div>
          )}

          {/* Mode Tabs */}
          <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl bg-black/45 p-1.5">
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setErrorVi(null);
              }}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition ${
                mode === 'create'
                  ? 'bg-amber-400 text-zinc-950 shadow'
                  : 'text-amber-100/75 hover:text-amber-50'
              }`}
            >
              <PlusCircle className="h-4 w-4" />
              Tạo Phòng Mới
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('join');
                setErrorVi(null);
              }}
              className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold transition ${
                mode === 'join'
                  ? 'bg-amber-400 text-zinc-950 shadow'
                  : 'text-amber-100/75 hover:text-amber-50'
              }`}
            >
              <DoorOpen className="h-4 w-4" />
              Tham Gia Phòng
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-amber-200/85">
                Tên hiển thị của bạn
              </label>
              <input
                type="text"
                maxLength={24}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Ví dụ: Minh Anh, Quốc Bảo..."
                className="min-h-12 w-full rounded-xl border border-white/15 bg-black/50 px-3.5 text-sm text-amber-50 placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {mode === 'join' && (
              <>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-amber-200/85">
                    Mã phòng (6 ký tự)
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                    placeholder="VD: SOI89A"
                    className="min-h-12 w-full rounded-xl border border-white/15 bg-black/50 px-3.5 font-mono text-base tracking-[0.2em] text-amber-100 uppercase placeholder:tracking-normal placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-black/35 px-3.5 py-2 text-xs font-medium text-amber-100/85">
                  <input
                    type="checkbox"
                    checked={asSpectator}
                    onChange={(e) => setAsSpectator(e.target.checked)}
                    className="h-4 w-4 accent-sky-400"
                  />
                  <Eye className="h-4 w-4 text-sky-300" />
                  <span>Vào làm Thính giả (chỉ xem, không tham gia chơi)</span>
                </label>
              </>
            )}

            {errorVi && (
              <div className="rounded-xl border border-red-400/40 bg-red-950/50 px-3.5 py-2.5 text-xs font-medium text-red-200">
                {errorVi}
              </div>
            )}

            <button
              type="submit"
              disabled={!connected || submitting}
              className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-5 text-base font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.99] disabled:opacity-50"
            >
              {!connected
                ? 'Đang kết nối máy chủ...'
                : submitting
                ? 'Đang xử lý...'
                : mode === 'create'
                ? 'Tạo Phòng & Lấy Mã Mời'
                : asSpectator
                ? 'Vào Xem (Thính Giả)'
                : 'Vào Phòng Chơi'}
            </button>
          </form>
        </motion.div>
      </div>
    </main>
  );
}
