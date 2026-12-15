'use client';

import { useRef, useState } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { CheckCircle2, ChevronUp, Eye } from 'lucide-react';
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
  const [isPeeking, setIsPeeking] = useState(false);

  const me = view.players.find((p) => p.id === view.myPlayerId);
  const confirmedCount = view.players.filter((p) => p.hasConfirmedCurtain).length;
  const roleId = view.myInitialRoleId;
  const role = roleId ? getRoleById(roleId) : null;

  // Motion-linked reveals: show role description ONLY while curtain is lifted up
  const cardScale = useTransform(y, [-260, 0], [1, 0.96]);
  const promptOpacity = useTransform(y, [-90, 0], [0, 1]);
  const descOpacity = useTransform(y, [-180, -45], [1, 0]);
  const descTranslateY = useTransform(y, [-180, -45], [0, 10]);

  const springCurtainClosed = () => {
    setIsPeeking(false);
    animate(y, 0, {
      type: 'spring',
      stiffness: 340,
      damping: 28,
    });
  };

  const holdOpen = () => {
    setIsPeeking(true);
    const height = containerRef.current?.clientHeight ?? 340;
    animate(y, -height * 0.94, {
      type: 'spring',
      stiffness: 260,
      damping: 26,
    });
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-md flex-col items-center justify-between px-4 py-4">
      {/* Compact Header */}
      <h1 className="font-display text-center text-2xl font-bold text-amber-50 sm:text-3xl">
        Cuộn Màn Chắn Xem Vai
      </h1>

      {/* Center Stage: Pure 3:4 Card + Draggable Purdah Curtain + Reactive Description */}
      <div className="my-2 flex w-full flex-col items-center">
        <div
          ref={containerRef}
          className="relative aspect-[3/4] w-[248px] overflow-hidden rounded-2xl border-2 border-amber-300/50 bg-[#09090B] shadow-[0_20px_55px_rgba(0,0,0,0.85)] sm:w-[272px]"
        >
          {/* Underlying Pure Role Card (artwork unobstructed) */}
          <motion.div style={{ scale: cardScale }} className="h-full w-full">
            {roleId ? (
              <RoleCard
                roleId={roleId}
                size="lg"
                showDescription={false}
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
            dragConstraints={{ top: -360, bottom: 0 }}
            dragElastic={0.05}
            style={{ y, touchAction: 'none' }}
            onDrag={(_, info) => {
              setIsPeeking(info.offset.y < -35);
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

            {/* Compact Gilded Pull Prompt */}
            <motion.div
              style={{ opacity: promptOpacity }}
              className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-center rounded-xl border border-amber-300/45 bg-black/80 px-2.5 py-2 text-center backdrop-blur-md"
            >
              <ChevronUp className="h-4 w-4 animate-bounce text-amber-300" />
              <span className="text-[11px] font-semibold text-amber-100">
                Vuốt lên để xem vai trò
              </span>
            </motion.div>
          </motion.div>
        </div>

        {/* Hold-to-Peek Helper (great for desktop/trackpad) */}
        <button
          type="button"
          onPointerDown={holdOpen}
          onPointerUp={springCurtainClosed}
          onPointerLeave={springCurtainClosed}
          onPointerCancel={springCurtainClosed}
          className="mt-2.5 flex min-h-10 items-center gap-1.5 rounded-xl border border-amber-300/30 bg-white/5 px-3.5 text-xs font-medium text-amber-100/85 transition hover:bg-amber-500/15"
        >
          <Eye className="h-3.5 w-3.5 text-amber-300" />
          Nhấn giữ để hé xem
        </button>

        {/* Reactive Role Description: ONLY visible while curtain is lifted up */}
        <div className="mt-2.5 min-h-[84px] w-full">
          {role && (
            <motion.div
              style={{ opacity: descOpacity, y: descTranslateY }}
              aria-hidden={!isPeeking}
              className="pointer-events-none rounded-2xl border border-amber-400/35 bg-black/70 px-3.5 py-2.5 text-left backdrop-blur-md"
            >
              <p className="text-[11px] font-bold text-amber-300">
                {role.nameVi} — Bạn nên làm gì:
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-amber-50/95">
                {role.descriptionVi}
              </p>
            </motion.div>
          )}
        </div>
      </div>

      {/* Compact Confirmation CTA */}
      <div className="w-full">
        <button
          type="button"
          disabled={Boolean(me?.hasConfirmedCurtain)}
          onClick={onConfirm}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-5 text-sm font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.99] disabled:from-emerald-700 disabled:to-emerald-600 disabled:text-emerald-50"
        >
          <CheckCircle2 className="h-4 w-4" />
          {me?.hasConfirmedCurtain
            ? `Đã xác nhận (${confirmedCount}/${view.players.length}) — Chờ màn đêm...`
            : `Xác nhận đã nhớ vai trò (${confirmedCount}/${view.players.length})`}
        </button>
      </div>
    </div>
  );
}
