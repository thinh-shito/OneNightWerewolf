'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { DoorOpen, PlusCircle, Sparkles } from 'lucide-react';
import { getLastPlayerName, useRoomSocket } from '@/hooks/useRoomSocket';
import { getAssetImageUrl } from '@/shared/roles.registry';

export default function HomePage() {
  const router = useRouter();
  const { connected, createRoom, joinRoom } = useRoomSocket();

  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [errorVi, setErrorVi] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const saved = getLastPlayerName();
    if (saved) setPlayerName(saved);
  }, []);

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
        const res = await joinRoom(cleanCode, playerName.trim());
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
    <main className="moonlit-bg flex min-h-dvh w-full flex-col items-center justify-center px-4 py-6">
      <div className="mx-auto flex w-full max-w-4xl flex-col items-center gap-6 lg:flex-row lg:items-center lg:justify-center lg:gap-10">
        {/* Game Opening Cover Artwork (public/assets/Cover.png) */}
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55 }}
          className="relative w-full max-w-[280px] shrink-0 overflow-hidden rounded-3xl border-2 border-amber-300/50 bg-[#09090B] shadow-[0_24px_70px_rgba(0,0,0,0.85)] sm:max-w-[320px] lg:max-w-[350px]"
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
          <div className="mb-5 text-center lg:text-left">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/15 px-3 py-1 text-[11px] font-semibold text-amber-200">
              <Sparkles className="h-3.5 w-3.5" />
              19 Vai Trò · Đồng Bộ Thời Gian Thực
            </span>
            <h1 className="font-display mt-2 text-4xl font-bold text-amber-50">
              Ma Sói 1 Đêm
            </h1>
            <p className="mt-1 text-sm text-amber-100/75">
              Mỗi người một thiết bị, 1 đêm duy nhất để suy luận và lật mặt Ma Sói.
            </p>
          </div>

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
                : 'Vào Phòng Chơi'}
            </button>
          </form>
        </motion.div>
      </div>
    </main>
  );
}
