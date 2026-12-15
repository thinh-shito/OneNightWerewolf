'use client';

import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Info, X } from 'lucide-react';
import { ROLES_REGISTRY } from '@/shared/roles.registry';
import { RoleCard } from './RoleCard';
import { RoleDetailModal } from './RoleDetailModal';

interface DeckRolesPopupButtonProps {
  selectedDeck: string[];
}

export function DeckRolesPopupButton({ selectedDeck }: DeckRolesPopupButtonProps) {
  const [open, setOpen] = useState(false);
  const [inspectRoleId, setInspectRoleId] = useState<string | null>(null);

  const deckCards = useMemo(() => {
    const counts = new Map<string, number>();
    for (const id of selectedDeck) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    const orderIndex = new Map(ROLES_REGISTRY.map((r, i) => [r.id, i]));
    return Array.from(counts.entries()).sort(
      (a, b) => (orderIndex.get(a[0]) ?? 999) - (orderIndex.get(b[0]) ?? 999)
    );
  }, [selectedDeck]);

  const hasTanner = selectedDeck.includes('Tanner');

  if (selectedDeck.length === 0) return null;

  return (
    <>
      {/* Floating Bottom-Right Info Button (positioned cleanly above all sticky CTA bars) */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Xem các vai trò trong ván này"
        className="fixed right-3 bottom-32 z-40 flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-300/45 bg-[#0e0d12]/90 text-amber-200 shadow-xl backdrop-blur-md transition hover:border-amber-300 hover:bg-zinc-900 active:scale-95"
      >
        <Info className="h-5 w-5" />
      </button>

      {/* Bottom Sheet / Modal Showcase */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              onClick={(e) => e.stopPropagation()}
              className="gilded-panel flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl"
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <p className="text-sm font-bold text-amber-50">
                  Các vai xếp theo thứ tự thức dậy
                </p>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Đóng"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-amber-100 hover:bg-white/15"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Scrollable 3-Column Card Grid + Win Rules */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                <div className="grid grid-cols-3 gap-3">
                  {deckCards.map(([roleId, count]) => (
                    <div key={roleId} className="flex flex-col items-center gap-1.5">
                      <RoleCard
                        roleId={roleId}
                        size="sm"
                        onClick={() => setInspectRoleId(roleId)}
                        className="!w-full"
                      />
                      <span className="font-mono text-xs font-bold text-amber-100/90">
                        ×{count}
                      </span>
                    </div>
                  ))}
                </div>

                <p className="mt-3 text-center text-[11px] text-amber-200/65">
                  Chạm vào thẻ bất kỳ để xem chi tiết chức năng
                </p>

                {/* Concise Win Conditions Footer */}
                <div className="mt-4 space-y-2 border-t border-white/10 pt-3.5 text-center text-xs leading-relaxed text-amber-100/85">
                  <p>
                    <strong className="text-sky-400">Phe Dân Làng</strong> thắng khi loại ít nhất 1
                    Ma Sói, hoặc khi không có Ma Sói nào và <strong>không ai bị loại</strong>.
                  </p>
                  <p>
                    <strong className="text-red-400">Phe Ma Sói</strong> thắng khi không có Ma Sói
                    nào bị loại.
                  </p>
                  {hasTanner && (
                    <p>
                      <strong className="text-amber-400">Kẻ Chán Đời</strong> thắng khi chính mình
                      bị loại.
                    </p>
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <RoleDetailModal roleId={inspectRoleId} onClose={() => setInspectRoleId(null)} />
    </>
  );
}
