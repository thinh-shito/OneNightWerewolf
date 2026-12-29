'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { ARCHETYPE_THEMES, FACTION_LABELS_VI, getRoleById } from '@/shared/roles.registry';
import { RoleCard } from './RoleCard';

interface RoleDetailModalProps {
  roleId: string | null;
  onClose: () => void;
}

export function RoleDetailModal({ roleId, onClose }: RoleDetailModalProps) {
  const role = roleId ? getRoleById(roleId) : null;
  const theme = role ? ARCHETYPE_THEMES[role.subArchetype] : null;

  return (
    <AnimatePresence>
      {role && theme && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            className="gilded-panel relative max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-3xl p-5"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="absolute top-3 right-3 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-amber-200/20 bg-black/50 text-amber-100 transition hover:bg-amber-500/20"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="flex flex-col items-center">
              <RoleCard roleId={role.id} size="lg" showFactionBadge />
              <div className="mt-4 w-full space-y-2.5 text-center">
                <h2 className="font-display text-2xl font-bold text-amber-50">{role.nameVi}</h2>
                <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                  <span
                    className={`rounded-full border px-3 py-1 font-semibold ${theme.badgeClass}`}
                  >
                    {FACTION_LABELS_VI[role.faction]}
                  </span>
                  {role.stepCopies === 2 && (
                    <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 text-emerald-200">
                      Bắt buộc cặp 2 lá
                    </span>
                  )}
                  {role.requiresCenterWolf && (
                    <span className="rounded-full border border-red-400/35 bg-red-500/15 px-3 py-1 text-red-200">
                      +1 Sói Trung Tâm
                    </span>
                  )}
                </div>
                <div className="space-y-2 rounded-2xl border border-white/10 bg-black/45 p-3.5 text-left">
                  <p className="text-[11px] font-bold tracking-wider text-amber-300 uppercase">
                    Vai này cần làm gì?
                  </p>
                  <p className="text-sm leading-relaxed text-amber-50/95">{role.descriptionVi}</p>
                  {role.nightPromptVi && (
                    <div className="rounded-xl border border-indigo-400/30 bg-indigo-950/45 px-3 py-2 text-xs text-indigo-100">
                      <strong className="text-indigo-200">Khi đến lượt ban đêm:</strong>{' '}
                      {role.nightPromptVi}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
