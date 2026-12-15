'use client';

import { motion } from 'framer-motion';
import {
  ARCHETYPE_THEMES,
  FACTION_LABELS_VI,
  getAssetImageUrl,
  getRoleById,
  getRoleImageUrl,
} from '@/shared/roles.registry';

export interface RoleCardProps {
  roleId?: string;
  faceDown?: boolean;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  showDescription?: boolean;
  badgeText?: string;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<RoleCardProps['size']>, string> = {
  xs: 'w-20',
  sm: 'w-28',
  md: 'w-44 sm:w-48',
  lg: 'w-64 sm:w-72',
};

export function RoleCard({
  roleId,
  faceDown = false,
  size = 'md',
  showDescription = false,
  badgeText,
  selected = false,
  onClick,
  className = '',
}: RoleCardProps) {
  const role = roleId ? getRoleById(roleId) : null;
  const theme = role ? ARCHETYPE_THEMES[role.subArchetype] : null;
  const imgWidth = size === 'xs' || size === 'sm' ? 240 : size === 'md' ? 480 : 560;

  return (
    <motion.div
      whileTap={onClick ? { scale: 0.97 } : undefined}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={`relative aspect-[3/4] select-none overflow-hidden rounded-2xl transition-shadow ${
        SIZE_CLASSES[size]
      } ${onClick ? 'cursor-pointer' : ''} ${
        selected
          ? 'ring-2 ring-amber-400 shadow-[0_0_24px_rgba(251,191,36,0.45)]'
          : 'shadow-[0_14px_34px_rgba(0,0,0,0.65)]'
      } ${className}`}
    >
      {faceDown || !role || !theme ? (
        <div className="relative h-full w-full overflow-hidden rounded-2xl border border-amber-300/45 bg-[#09090B]">
          <img
            src={getAssetImageUrl('purdah', 480)}
            alt="Mặt lưng lá bài"
            draggable={false}
            className="h-full w-full object-cover"
          />
          {badgeText && (
            <div className="absolute inset-x-2 bottom-2 rounded-lg border border-amber-300/40 bg-black/75 px-2 py-1 text-center text-[11px] font-semibold text-amber-100 backdrop-blur-sm">
              {badgeText}
            </div>
          )}
        </div>
      ) : (
        <div
          className={`relative flex h-full w-full flex-col overflow-hidden rounded-2xl border-2 bg-gradient-to-b ${theme.gradientClass} ${theme.borderClass}`}
        >
          {/* Inner gilded ornamental frame */}
          <div className="pointer-events-none absolute inset-1.5 z-10 rounded-xl border border-amber-200/25" />

          {/* Subtle radial spotlight behind transparent character illustration */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 40%, ${theme.glowColor}, transparent 68%)`,
            }}
          />

          {/* Top badges */}
          <div className="relative z-20 flex items-center justify-between gap-1 px-2.5 pt-2.5">
            <span
              className={`truncate rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide ${theme.badgeClass}`}
            >
              {size === 'xs' ? FACTION_LABELS_VI[role.faction].replace('Phe ', '') : theme.labelVi}
            </span>
            {size !== 'xs' && (
              <span className="shrink-0 rounded-full border border-white/20 bg-black/55 px-2 py-0.5 text-[10px] font-medium text-amber-100/90 backdrop-blur-sm">
                {role.wakeOrderLabel}
              </span>
            )}
          </div>

          {/* Transparent character cutout */}
          <div className="relative z-10 flex flex-1 items-center justify-center px-2 pt-1 pb-6">
            <img
              src={getRoleImageUrl(role.id, imgWidth)}
              alt={role.nameVi}
              draggable={false}
              className="max-h-full max-w-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.75)]"
            />
          </div>

          {/* Bottom velvet scrim with Playfair Display title & full readable ability */}
          <div
            className={`relative z-20 bg-gradient-to-t from-black/95 via-black/88 to-transparent px-3 pt-7 pb-3 text-center ${
              showDescription ? '-mt-16 max-h-[54%] overflow-y-auto' : '-mt-10'
            }`}
          >
            <h3
              className={`font-display font-bold leading-tight text-amber-50 drop-shadow ${
                size === 'lg'
                  ? 'text-2xl sm:text-3xl'
                  : size === 'md'
                  ? 'text-lg sm:text-xl'
                  : size === 'sm'
                  ? 'text-sm'
                  : 'text-xs'
              }`}
            >
              {role.nameVi}
            </h3>
            {showDescription && (
              <div className="mt-1.5 rounded-xl border border-amber-300/25 bg-black/60 p-2 text-left">
                <p className="text-[10px] font-bold tracking-wider text-amber-300 uppercase">
                  Bạn nên làm gì:
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-amber-50/95 sm:text-xs">
                  {role.descriptionVi}
                </p>
              </div>
            )}
            {badgeText && (
              <div className="mt-1 inline-block rounded-md border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                {badgeText}
              </div>
            )}
          </div>
        </div>
      )}
    </motion.div>
  );
}
