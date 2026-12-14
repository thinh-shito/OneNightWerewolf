'use client';

import { useRef, useState } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { CheckCircle2, ChevronUp, Eye, ShieldCheck } from 'lucide-react';
import { getAssetImageUrl, getRoleById } from '@/shared/roles.registry';
import type { ClientGameView } from '@/shared/types';
import { RoleCard } from './RoleCard';

interface CurtainRevealProps {
  view: ClientGameView;
  onConfirm: () => void;
}

export function CurtainReveal({ view, onConfirm }: CurtainRevealProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const y = useMotionValue(0);
  const [hasPeeked, setHasPeeked] = useState(false);

  const me = view.players.find((p) => p.id === view.myPlayerId);
  const confirmedCount = view.players.filter((p) => p.hasConfirmedCurtain).length;
  const roleId = view.myInitialRoleId;
  const role = roleId ? getRoleById(roleId) : null;

  // Reveal card shadow/brightness as curtain lifts up (negative y)
  const cardScale = useTransform(y, [-260, 0], [1, 0.96]);
  const promptOpacity = useTransform(y, [-120, 0], [0, 1]);

  const springCurtainClosed = () => {
    animate(y, 0, {
      type: 'spring',
      stiffness: 340,
      damping: 28,
    });
  };

  const holdOpen = () => {
    setHasPeeked(true);
    const height = containerRef.current?.clientHeight ?? 360;
    animate(y, -height * 0.92, {
      type: 'spring',
      stiffness: 260,
      damping: 26,
    });
  };

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center justify-between px-4 pt-5 pb-6">
      {/* Header */}
      <div className="w-full text-center">
        <p className="text-xs font-medium tracking-widest text-amber-300/75 uppercase">
          Chia Bài Bí Mật
        </p>
        <h1 className="font-display mt-0.5 text-3xl font-bold text-amber-50">
          Cuộn Màn Chắn Xem Vai
        </h1>
        <p className="mt-1 text-xs text-amber-100/75">
          Kéo tấm màn lên để xem lá bài của bạn. Thả tay ra màn sẽ tự đóng kín lại.
        </p>
      </div>

      {/* Interactive 3:4 Card + Draggable Purdah Curtain */}
      <div className="my-4 flex flex-col items-center">
        <div
          ref={containerRef}
          className="relative aspect-[3/4] w-[272px] overflow-hidden rounded-2xl border-2 border-amber-300/50 bg-[#09090B] shadow-[0_20px_60px_rgba(0,0,0,0.85)] sm:w-[300px]"
        >
          {/* Underlying Role Card */}
          <motion.div style={{ scale: cardScale }} className="h-full w-full">
            {roleId ? (
              <RoleCard
                roleId={roleId}
                size="lg"
                showDescription
                className="!w-full !rounded-none !shadow-none"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm text-amber-200/70">
                Đang nhận lá bài...
              </div>
            )}
          </motion.div>

          {/* Draggable Purdah Curtain Overlay */}
          <motion.div
            drag="y"
            dragConstraints={{ top: -380, bottom: 0 }}
            dragElastic={0.06}
            style={{ y, touchAction: 'none' }}
            onDrag={(_, info) => {
              if (info.offset.y < -40) {
                setHasPeeked(true);
              }
            }}
            onDragEnd={springCurtainClosed}
            className="absolute inset-0 z-30 cursor-grab select-none active:cursor-grabbing"
          >
            <img
              src={getAssetImageUrl('purdah', 560)}
              alt="Màn che lá bài"
              draggable={false}
              className="h-full w-full object-cover"
            />

            {/* Gilded Bottom Pull Handle */}
            <motion.div
              style={{ opacity: promptOpacity }}
              className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-center rounded-2xl border border-amber-300/50 bg-black/80 px-3 py-2.5 text-center backdrop-blur-md"
            >
              <ChevronUp className="h-5 w-5 animate-bounce text-amber-300" />
              <span className="text-xs font-semibold text-amber-100">
                Vuốt màn chắn lên để xem vai trò
              </span>
            </motion.div>
          </motion.div>
        </div>

        {/* Desktop / Accessibility Press-and-Hold Fallback */}
        <button
          type="button"
          onPointerDown={holdOpen}
          onPointerUp={springCurtainClosed}
          onPointerLeave={springCurtainClosed}
          onPointerCancel={springCurtainClosed}
          className="mt-3 flex min-h-11 items-center gap-2 rounded-xl border border-amber-300/35 bg-white/5 px-4 text-xs font-semibold text-amber-100/90 transition hover:bg-amber-500/15"
        >
          <Eye className="h-4 w-4 text-amber-300" />
          Nhấn giữ để hé xem nhanh
        </button>

        {hasPeeked && role && (
          <p className="mt-2 text-center text-xs text-emerald-300/90">
            <ShieldCheck className="mr-1 inline h-3.5 w-3.5" />
            Đã xem vai trò — nhớ kỹ kỹ năng trước khi trời tối!
          </p>
        )}
      </div>

      {/* Confirmation CTA + Progress */}
      <div className="w-full space-y-2.5">
        <div className="flex flex-wrap justify-center gap-1.5">
          {view.players.map((p) => (
            <span
              key={p.id}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                p.hasConfirmedCurtain
                  ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-200'
                  : 'border-white/15 bg-white/5 text-amber-100/60'
              }`}
            >
              {p.name}
            </span>
          ))}
        </div>

        <button
          type="button"
          disabled={Boolean(me?.hasConfirmedCurtain)}
          onClick={onConfirm}
          className="flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-5 text-base font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.99] disabled:from-emerald-700 disabled:to-emerald-600 disabled:text-emerald-50"
        >
          <CheckCircle2 className="h-5 w-5" />
          {me?.hasConfirmedCurtain
            ? `Đã xác nhận (${confirmedCount}/${view.players.length}) — Chờ màn đêm...`
            : 'Xác nhận đã nhớ vai trò'}
        </button>
      </div>
    </div>
  );
}
