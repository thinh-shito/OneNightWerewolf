'use client';

import { useRef, useState } from 'react';
import { animate, motion, useMotionValue, useTransform } from 'framer-motion';
import { CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { getAssetImageUrl, getRoleById } from '@/shared/roles.registry';
import type { ClientGameView } from '@/shared/types';
import { RoleCard } from './RoleCard';

interface CurtainRevealProps {
  view: ClientGameView;
  onConfirm: () => void;
  onCancelGame?: () => void;
}

export function CurtainReveal({ view, onConfirm, onCancelGame }: CurtainRevealProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const y = useMotionValue(0);
  const [isOpen, setIsOpen] = useState(false);

  const me = view.players.find((p) => p.id === view.myPlayerId);
  const isHost = Boolean(me?.isHost);
  const waitingPlayers = view.players.filter((p) => !p.hasConfirmedCurtain);
  const waitingText =
    waitingPlayers.length === 1
      ? `Đang chờ ${waitingPlayers[0].name}...`
      : waitingPlayers.length > 1
      ? `Đang chờ ${waitingPlayers.length} người chơi...`
      : 'Tất cả đã sẵn sàng!';
  const roleId = view.myInitialRoleId;
  const role = roleId ? getRoleById(roleId) : null;

  if (view.isSpectator) {
    return (
      <div className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-md flex-col items-center justify-center gap-4 px-4 py-6 text-center">
        <div className="aspect-[3/4] w-[220px] overflow-hidden rounded-2xl border-2 border-amber-300/45 shadow-2xl">
          <img
            src={getAssetImageUrl('purdah', 560)}
            alt="Bài bí mật"
            className="h-full w-full object-cover"
          />
        </div>
        <h1 className="font-display text-2xl font-bold text-amber-50">
          Người chơi đang xem vai trò bí mật
        </h1>
        <p className="text-xs text-sky-200/85">Chế độ Thính giả — {waitingText}</p>
      </div>
    );
  }

  const getOpenY = () => -((containerRef.current?.clientHeight ?? 400) - 36);

  // Motion-linked reveals: card gently scales up & description fades in as curtain lifts
  const cardScale = useTransform(y, [-320, 0], [1.04, 0.94]);
  const openPromptOpacity = useTransform(y, [-80, 0], [0, 1]);
  const descOpacity = useTransform(y, [-220, -60], [1, 0]);
  const descTranslateY = useTransform(y, [-220, -60], [0, 10]);

  const snapOpen = () => {
    setIsOpen(true);
    animate(y, getOpenY(), {
      type: 'spring',
      stiffness: 300,
      damping: 28,
    });
  };

  const snapClosed = () => {
    setIsOpen(false);
    animate(y, 0, {
      type: 'spring',
      stiffness: 320,
      damping: 30,
    });
  };

  const handleDragEnd = (
    _: MouseEvent | TouchEvent | PointerEvent,
    info: { offset: { y: number }; velocity: { y: number } }
  ) => {
    const currentY = y.get();
    const openY = getOpenY();

    if (!isOpen) {
      // Closed -> open if swiped up enough or fast upward flick
      if (currentY < openY * 0.25 || info.velocity.y < -250) {
        snapOpen();
      } else {
        snapClosed();
      }
    } else {
      // Open -> close if swiped down enough or fast downward flick
      if (currentY > openY * 0.78 || info.velocity.y > 250) {
        snapClosed();
      } else {
        snapOpen();
      }
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-72px)] w-full max-w-md flex-col items-center justify-between gap-3 px-4 py-3 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
      {/* Compact Header */}
      <h1 className="font-display text-center text-2xl font-bold text-amber-50 sm:text-3xl">
        Cuộn Màn Chắn Xem Vai
      </h1>

      {/* Center Stage: Height-aware 3:4 Card (fits 100% on laptop Chrome) + Swipe/Click Purdah Curtain */}
      <div className="flex w-full flex-col items-center">
        <div
          ref={containerRef}
          className="relative aspect-[3/4] h-[min(48dvh,380px)] max-w-[82vw] overflow-hidden rounded-2xl border-2 border-amber-300/55 bg-[#09090B] shadow-[0_24px_65px_rgba(0,0,0,0.9)]"
        >
          {/* Underlying Pure Role Card (allows downward swipe anywhere when open) */}
          <motion.div
            style={{ scale: cardScale, touchAction: 'none' }}
            onPanEnd={(_, info) => {
              if (isOpen && (info.offset.y > 40 || info.velocity.y > 250)) {
                snapClosed();
              }
            }}
            className="h-full w-full"
          >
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

          {/* Draggable + Clickable Purdah Curtain Overlay */}
          <motion.div
            drag="y"
            dragConstraints={{ top: -430, bottom: 0 }}
            dragElastic={0.05}
            style={{ y, touchAction: 'none' }}
            onDragEnd={handleDragEnd}
            onTap={() => (isOpen ? snapClosed() : snapOpen())}
            className="absolute inset-0 z-30 cursor-grab select-none active:cursor-grabbing"
          >
            <img
              src={getAssetImageUrl('purdah', 560)}
              alt="Màn che lá bài"
              draggable={false}
              className="h-full w-full object-cover"
            />

            {/* Closed Prompt: Swipe Up */}
            <motion.div
              style={{ opacity: openPromptOpacity }}
              className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-center rounded-xl border border-amber-300/45 bg-black/80 px-2.5 py-2 text-center backdrop-blur-md"
            >
              <ChevronUp className="h-4 w-4 animate-bounce text-amber-300" />
              <span className="text-[11px] font-semibold text-amber-100">
                Vuốt lên để mở màn
              </span>
            </motion.div>

            {/* Open Top Grab Bar: Swipe Down */}
            {isOpen && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex h-9 items-center justify-center gap-1 border-t border-amber-300/50 bg-black/85 text-[11px] font-semibold text-amber-200 backdrop-blur-md">
                <ChevronDown className="h-4 w-4" />
                Vuốt xuống để đóng màn
              </div>
            )}
          </motion.div>
        </div>

        {/* Reactive Role Description: ONLY visible when curtain is rolled up */}
        <div className="mt-2.5 min-h-[76px] w-full">
          {role && (
            <motion.div
              style={{ opacity: descOpacity, y: descTranslateY }}
              aria-hidden={!isOpen}
              className={`rounded-2xl border border-amber-400/35 bg-black/70 px-3.5 py-2.5 text-left backdrop-blur-md ${
                isOpen ? 'pointer-events-auto' : 'pointer-events-none'
              }`}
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
      <div className="w-full space-y-1.5">
        <button
          type="button"
          disabled={Boolean(me?.hasConfirmedCurtain)}
          onClick={onConfirm}
          className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 px-5 text-sm font-bold text-zinc-950 shadow-lg shadow-amber-500/20 transition active:scale-[0.99] disabled:from-emerald-700 disabled:to-emerald-600 disabled:text-emerald-50"
        >
          <CheckCircle2 className="h-4 w-4" />
          {me?.hasConfirmedCurtain ? `Đã nhớ vai · ${waitingText}` : 'OK — Đã nhớ vai trò'}
        </button>
        {!me?.hasConfirmedCurtain && waitingPlayers.length > 0 && (
          <p className="text-center text-xs text-amber-200/75">{waitingText}</p>
        )}
        {isHost && onCancelGame && waitingPlayers.length > 0 && (
          <button
            type="button"
            onClick={onCancelGame}
            className="block w-full text-center text-xs font-semibold text-red-300/90 underline underline-offset-4 hover:text-red-200"
          >
            Chờ quá lâu? Hủy trận về Sảnh Chờ
          </button>
        )}
      </div>
    </div>
  );
}
