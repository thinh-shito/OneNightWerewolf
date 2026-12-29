'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Eye, Loader2, WifiOff } from 'lucide-react';
import { CurtainReveal } from '@/components/CurtainReveal';
import { DayTable } from '@/components/DayTable';
import { DeckRolesPopupButton } from '@/components/DeckRolesPopupButton';
import { DeckSetupView } from '@/components/DeckSetupView';
import { EndgameSummary } from '@/components/EndgameSummary';
import { ImagePreloader } from '@/components/ImagePreloader';
import { LobbyView } from '@/components/LobbyView';
import { NightBoard } from '@/components/NightBoard';
import { RoomRosterButton } from '@/components/RoomRosterButton';
import { RulesReviewView } from '@/components/RulesReviewView';
import { VoteScreen } from '@/components/VoteScreen';
import { getLastPlayerName, useRoomSocket } from '@/hooks/useRoomSocket';

export default function RoomPage({ params }: { params: Promise<{ roomCode: string }> }) {
  const { roomCode } = use(params);
  const normalizedCode = roomCode.toUpperCase();
  const router = useRouter();

  const {
    connected,
    view,
    clockOffsetMs,
    toast,
    needsJoin,
    reconnecting,
    closedReasonVi,
    joinRoom,
    leaveRoom,
    renameSelf,
    kickMember,
    addBot,
    cancelGame,
    moveToSpectator,
    moveToPlayer,
    openDeckSetup,
    backToLobby,
    updateDeck,
    updateSettings,
    startRulesReview,
    markRulesReady,
    confirmCurtain,
    sendNightAction,
    finishNightStep,
    toggleEarlyVote,
    castVote,
    forceFinishVoting,
    playAgain,
  } = useRoomSocket(normalizedCode);

  const [joinName, setJoinName] = useState('');
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    const saved = getLastPlayerName();
    if (saved) setJoinName(saved);
  }, []);

  const handleQuickJoin = async (asSpectator: boolean) => {
    setJoinError(null);
    if (!joinName.trim()) {
      setJoinError('Vui lòng nhập tên hiển thị của bạn.');
      return;
    }
    setJoining(true);
    try {
      const res = await joinRoom(normalizedCode, joinName.trim(), asSpectator);
      if (!res.ok) {
        setJoinError(res.errorVi ?? 'Không thể tham gia phòng.');
      }
    } finally {
      setJoining(false);
    }
  };

  const handleLeave = async () => {
    await leaveRoom();
    router.push('/');
  };

  return (
    <div className="moonlit-bg relative min-h-dvh w-full">
      {/* Global Connection Warning */}
      {!connected && (
        <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-center gap-2 bg-red-900/95 px-4 py-2 text-xs font-semibold text-red-100">
          <WifiOff className="h-3.5 w-3.5" />
          Đang kết nối lại máy chủ...
        </div>
      )}

      {/* Global Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            className="pointer-events-none fixed inset-x-4 top-4 z-50 mx-auto max-w-md"
          >
            <div
              className={`rounded-2xl border px-4 py-3 text-center text-xs font-semibold shadow-2xl backdrop-blur-md ${
                toast.tone === 'warning'
                  ? 'border-amber-400/60 bg-amber-950/90 text-amber-100'
                  : toast.tone === 'success'
                  ? 'border-emerald-400/60 bg-emerald-950/90 text-emerald-100'
                  : 'border-white/20 bg-zinc-900/95 text-amber-50'
              }`}
            >
              {toast.messageVi}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Kicked / Room Closed Screen */}
      {closedReasonVi && !view && (
        <div className="flex min-h-dvh items-center justify-center px-4 py-8">
          <div className="gilded-panel w-full max-w-sm rounded-3xl p-6 text-center">
            <h1 className="font-display text-2xl font-bold text-amber-50">Đã rời khỏi phòng</h1>
            <p className="mt-2 text-sm text-amber-100/85">{closedReasonVi}</p>
            <button
              type="button"
              onClick={() => router.push('/')}
              className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-sm font-bold text-zinc-950"
            >
              <ArrowLeft className="h-4 w-4" />
              Về trang chủ
            </button>
          </div>
        </div>
      )}

      {/* Reconnecting State */}
      {reconnecting && !view && (
        <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-amber-300" />
          <p className="text-sm text-amber-100/80">Đang khôi phục phiên phòng {normalizedCode}...</p>
        </div>
      )}

      {/* Direct Invite Link Join Form */}
      {!reconnecting && needsJoin && !view && (
        <div className="flex min-h-dvh items-center justify-center px-4 py-8">
          <div className="gilded-panel w-full max-w-sm rounded-3xl p-6">
            <button
              type="button"
              onClick={() => router.push('/')}
              className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-amber-200/80 hover:text-amber-100"
            >
              <ArrowLeft className="h-4 w-4" />
              Về trang chủ
            </button>

            <p className="text-xs font-semibold tracking-wider text-amber-300/80 uppercase">
              Lời mời vào phòng
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold text-amber-50">
              Phòng {normalizedCode}
            </h1>
            <p className="mt-1 text-xs text-amber-100/75">
              Nhập tên hiển thị của bạn để tham gia bàn chơi cùng bạn bè.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleQuickJoin(false);
              }}
              className="mt-4 space-y-3"
            >
              <input
                type="text"
                maxLength={24}
                value={joinName}
                onChange={(e) => setJoinName(e.target.value)}
                placeholder="Tên hiển thị của bạn..."
                className="min-h-12 w-full rounded-xl border border-white/15 bg-black/50 px-3.5 text-sm text-amber-50 focus:border-amber-400 focus:outline-none"
              />
              {joinError && (
                <p className="rounded-xl border border-red-400/40 bg-red-950/50 px-3 py-2 text-xs text-red-200">
                  {joinError}
                </p>
              )}
              <button
                type="submit"
                disabled={!connected || joining}
                className="flex min-h-12 w-full items-center justify-center rounded-2xl bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-sm font-bold text-zinc-950 disabled:opacity-50"
              >
                {joining ? 'Đang vào phòng...' : 'Tham Gia Chơi'}
              </button>
              <button
                type="button"
                disabled={!connected || joining}
                onClick={() => handleQuickJoin(true)}
                className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-2xl border border-sky-400/40 bg-sky-950/40 text-xs font-semibold text-sky-200 transition hover:bg-sky-900/50 disabled:opacity-50"
              >
                <Eye className="h-4 w-4" />
                Vào làm Thính giả (Chỉ xem)
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Active Phase Router */}
      {view && (
        <div className="pt-16">
          <ImagePreloader selectedDeck={view.selectedDeck} />
          <RoomRosterButton
            view={view}
            onCancelGame={cancelGame}
            onMoveToSpectator={moveToSpectator}
            onMoveToPlayer={moveToPlayer}
            onKick={kickMember}
            onLeave={handleLeave}
          />
          {view.phase !== 'LOBBY' && view.phase !== 'DECK_SETUP' && (
            <DeckRolesPopupButton selectedDeck={view.selectedDeck} />
          )}

          {view.isSpectator && (
            <div className="fixed top-3 right-3 z-40 inline-flex items-center gap-1.5 rounded-full border border-sky-400/45 bg-sky-950/85 px-3 py-1.5 text-[11px] font-semibold text-sky-200 backdrop-blur-md">
              <Eye className="h-3.5 w-3.5" />
              Thính giả
            </div>
          )}

          {view.phase === 'LOBBY' && (
            <LobbyView
              view={view}
              onOpenDeckSetup={openDeckSetup}
              onRename={renameSelf}
              onKick={kickMember}
              onAddBot={addBot}
              onMoveToSpectator={moveToSpectator}
              onMoveToPlayer={moveToPlayer}
              onLeave={handleLeave}
            />
          )}
          {view.phase === 'DECK_SETUP' && (
            <DeckSetupView
              view={view}
              onUpdateDeck={updateDeck}
              onUpdateSettings={updateSettings}
              onStartRules={startRulesReview}
              onBackToLobby={backToLobby}
            />
          )}
          {view.phase === 'RULES_REVIEW' && (
            <RulesReviewView
              view={view}
              clockOffsetMs={clockOffsetMs}
              onReady={markRulesReady}
              onCancelGame={cancelGame}
            />
          )}
          {view.phase === 'CURTAIN_PEEK' && (
            <CurtainReveal view={view} onConfirm={confirmCurtain} onCancelGame={cancelGame} />
          )}
          {view.phase === 'NIGHT' && (
            <NightBoard
              view={view}
              clockOffsetMs={clockOffsetMs}
              onAction={sendNightAction}
              onDone={finishNightStep}
            />
          )}
          {view.phase === 'DAY' && (
            <DayTable
              view={view}
              clockOffsetMs={clockOffsetMs}
              onToggleEarlyVote={toggleEarlyVote}
            />
          )}
          {view.phase === 'VOTING' && (
            <VoteScreen
              view={view}
              clockOffsetMs={clockOffsetMs}
              onCastVote={castVote}
              onForceFinishVoting={forceFinishVoting}
            />
          )}
          {view.phase === 'ENDGAME' && (
            <EndgameSummary view={view} onPlayAgain={playAgain} onLeave={handleLeave} />
          )}
        </div>
      )}
    </div>
  );
}
