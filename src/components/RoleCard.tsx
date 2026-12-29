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
  showFactionBadge?: boolean;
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
  showFactionBadge = false,
  badgeText,
  selected = false,
  onClick,
  className = '',
}: RoleCardProps) {
  const role = roleId ? getRoleById(roleId) : null;
  const theme = role ? ARCHETYPE_THEMES[role.subArchetype] : null;
  const imgWidth = size === 'xs' || size === 'sm' ? 240 : size === 'md' ? 480 : 720;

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
          {/* Subtle radial backlight spotlight behind character */}
          <div
            className="pointer-events-none absolute inset-0 z-0"
            style={{
              background: `radial-gradient(circle at 50% 42%, ${theme.glowColor}, transparent 65%)`,
            }}
          />

          {/* Inner gilded ornamental frame expanded close to card edges */}
          <div className="pointer-events-none absolute inset-1 z-10 rounded-[14px] border border-amber-200/30 shadow-[inset_0_0_24px_rgba(0,0,0,0.45)]" />

          {/* Top-right count/status badge (e.g. ×2) */}
          {badgeText && (
            <div className="pointer-events-none absolute top-2 right-2 z-30 rounded-full border border-amber-300/65 bg-black/80 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-200 shadow-md backdrop-blur-sm">
              {badgeText}
            </div>
          )}

          {/* Optional top faction badge (hidden by default so cards cleanly show character + name) */}
          {showFactionBadge && (
            <div className="pointer-events-none absolute inset-x-0 top-1.5 z-30 flex items-center justify-center px-2">
              <span
                className={`truncate rounded-full border px-2.5 py-0.5 text-[10px] font-semibold tracking-wide backdrop-blur-sm ${theme.badgeClass}`}
              >
                {size === 'xs'
                  ? FACTION_LABELS_VI[role.faction].replace('Phe ', '')
                  : theme.labelVi}
              </span>
            </div>
          )}

          {/* Transparent character cutout — min-h-0 ensures tall artwork never pushes the bottom title out */}
          <div
            className={`relative z-20 flex min-h-0 flex-1 items-center justify-center ${
              size === 'lg'
                ? showFactionBadge
                  ? 'px-2 pt-7 pb-12'
                  : 'px-2 pt-3 pb-12'
                : size === 'md'
                ? showFactionBadge
                  ? 'px-1.5 pt-6 pb-10'
                  : 'px-1.5 pt-2.5 pb-10'
                : showFactionBadge
                ? 'px-1.5 pt-6 pb-8'
                : 'px-1.5 pt-2 pb-8'
            }`}
          >
            {/* Grounded soft aura behind character silhouette */}
            <div
              className="pointer-events-none absolute h-3/4 w-3/4 rounded-full blur-2xl opacity-55"
              style={{ background: theme.glowColor }}
            />
            <motion.img
              src={getRoleImageUrl(role.id, imgWidth)}
              alt={role.nameVi}
              draggable={false}
              animate={
                size === 'lg'
                  ? { y: [0, -3, 0] }
                  : undefined
              }
              transition={
                size === 'lg'
                  ? { duration: 4.2, repeat: Infinity, ease: 'easeInOut' }
                  : undefined
              }
              className={`relative z-20 max-h-full max-w-full object-contain drop-shadow-[0_18px_22px_rgba(0,0,0,0.92)] drop-shadow-[0_0_12px_rgba(255,232,175,0.18)] ${
                size === 'lg'
                  ? 'scale-[1.12]'
                  : size === 'md'
                  ? 'scale-[1.08]'
                  : 'scale-[1.04]'
              }`}
            />
          </div>

          {/* Bottom velvet scrim pinned inside card — character name is always visible */}
          <div
            className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/95 via-black/82 to-transparent px-2.5 pt-7 pb-2 text-center ${
              showDescription ? 'max-h-[56%] overflow-y-auto' : ''
            }`}
          >
            <h3
              className={`font-display font-bold leading-tight text-amber-50 drop-shadow ${
                size === 'lg'
                  ? 'text-2xl sm:text-3xl'
                  : size === 'md'
                  ? 'text-base sm:text-lg'
                  : size === 'sm'
                  ? 'text-xs sm:text-sm'
                  : 'text-[11px]'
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
          </div>
        </div>
      )}
    </motion.div>
  );
}
