'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Eye } from 'lucide-react';
import { CurtainReveal } from '@/components/CurtainReveal';
import { DayTable } from '@/components/DayTable';
import { DeckSetupView } from '@/components/DeckSetupView';
import { EndgameSummary } from '@/components/EndgameSummary';
import { LobbyView } from '@/components/LobbyView';
import { NightBoard } from '@/components/NightBoard';
import { RoleCard } from '@/components/RoleCard';
import { RoleDetailModal } from '@/components/RoleDetailModal';
import { RulesReviewView } from '@/components/RulesReviewView';
import { VoteScreen } from '@/components/VoteScreen';
import { getRecommendedDeck } from '@/shared/deckValidation';
import { ROLES_REGISTRY, getRoleById } from '@/shared/roles.registry';
import type { ClientGameView, NightActionType, RoomSettings } from '@/shared/types';

type PreviewTab =
  | 'CARDS'
  | 'LOBBY'
  | 'DECK_SETUP'
  | 'RULES_REVIEW'
  | 'CURTAIN_PEEK'
  | 'NIGHT'
  | 'DAY'
  | 'VOTING'
  | 'ENDGAME';

const TABS: Array<{ id: PreviewTab; label: string }> = [
  { id: 'CARDS', label: '19 Thẻ Bài' },
  { id: 'LOBBY', label: 'Sảnh Chờ' },
  { id: 'DECK_SETUP', label: 'Chọn Bài' },
  { id: 'RULES_REVIEW', label: 'Xem Luật' },
  { id: 'CURTAIN_PEEK', label: 'Màn Chắn' },
  { id: 'NIGHT', label: 'Ban Đêm' },
  { id: 'DAY', label: 'Ban Ngày' },
  { id: 'VOTING', label: 'Bỏ Phiếu' },
  { id: 'ENDGAME', label: 'Tổng Kết' },
];

const DEMO_PLAYERS = [
  {
    id: 'p1',
    name: 'Minh Anh',
    isHost: true,
    isConnected: true,
    isReady: true,
    hasConfirmedCurtain: false,
    wantsEarlyVote: false,
    hasVoted: false,
  },
  {
    id: 'p2',
    name: 'Quốc Bảo',
    isHost: false,
    isConnected: true,
    isReady: true,
    hasConfirmedCurtain: true,
    wantsEarlyVote: true,
    hasVoted: true,
  },
  {
    id: 'p3',
    name: 'Khánh Linh',
    isHost: false,
    isConnected: true,
    isReady: false,
    hasConfirmedCurtain: true,
    wantsEarlyVote: false,
    hasVoted: true,
  },
  {
    id: 'p4',
    name: 'Gia Huy',
    isHost: false,
    isBot: true,
    isConnected: true,
    isReady: true,
    hasConfirmedCurtain: true,
    wantsEarlyVote: false,
    hasVoted: false,
  },
];

export default function PreviewPage() {
  const [tab, setTab] = useState<PreviewTab>('CARDS');
  const [inspectRoleId, setInspectRoleId] = useState<string | null>(null);
  const [deck, setDeck] = useState<string[]>(() => getRecommendedDeck(4));
  const [settings, setSettings] = useState<RoomSettings>({
    dayDurationSeconds: 300,
    nightStepSeconds: 15,
  });
  const [curtainRoleId, setCurtainRoleId] = useState<string>('Werewolf');
  const [nightMode, setNightMode] = useState<'active_seer' | 'active_robber' | 'sleep'>('active_seer');
  const [voteTarget, setVoteTarget] = useState<string | null>('p2');
  const [chat, setChat] = useState([
    {
      id: 'c1',
      playerId: 'p2',
      playerName: 'Quốc Bảo',
      text: 'Đêm qua mình là Tiên Tri, soi Khánh Linh thấy là Ma Sói!',
      createdAt: Date.now() - 35_000,
    },
    {
      id: 'c2',
      playerId: 'p3',
      playerName: 'Khánh Linh',
      text: 'Khoan đã! Mình là Kẻ Phá Rối, đã tráo bài Quốc Bảo với Gia Huy nhé!',
      createdAt: Date.now() - 12_000,
    },
  ]);

  const now = useMemo(() => Date.now(), [tab]);

  const baseView: ClientGameView = useMemo(() => {
    const nightActionType: NightActionType | null =
      nightMode === 'active_seer'
        ? 'seer_peek'
        : nightMode === 'active_robber'
        ? 'robber_swap'
        : null;

    return {
      roomCode: 'SOI89A',
      phase: tab === 'CARDS' ? 'LOBBY' : tab,
      myPlayerId: 'p1',
      players: DEMO_PLAYERS,
      selectedDeck: deck,
      settings,
      phaseEndsAt: now + 180_000,
      serverNow: now,
      myInitialRoleId: curtainRoleId,
      night: {
        schedule: [
          { stepId: '1', roleId: 'Doppelgänger', labelVi: '#1 Kẻ Nhân Bản' },
          { stepId: '2', roleId: 'Werewolf', labelVi: '#2 Bầy Ma Sói' },
          { stepId: '5', roleId: 'Seer', labelVi: '#5 Tiên Tri' },
          { stepId: '6', roleId: 'Robber', labelVi: '#6 Đạo Tặc' },
          { stepId: '7', roleId: 'Troublemaker', labelVi: '#7 Kẻ Phá Rối' },
          { stepId: '9', roleId: 'Insomniac', labelVi: '#9 Kẻ Mất Ngủ' },
        ],
        currentStepIndex: nightMode === 'active_robber' ? 3 : 2,
        currentStep:
          nightMode === 'active_robber'
            ? { stepId: '6', roleId: 'Robber', labelVi: '#6 Đạo Tặc' }
            : { stepId: '5', roleId: 'Seer', labelVi: '#5 Tiên Tri' },
        isMyTurn: nightMode !== 'sleep',
        myActionType: nightActionType,
        myPromptVi:
          nightMode === 'active_seer'
            ? getRoleById('Seer').nightPromptVi ?? null
            : nightMode === 'active_robber'
            ? getRoleById('Robber').nightPromptVi ?? null
            : null,
        myResult: null,
        hasCenterWolf: deck.includes('AlphaWerewolf'),
        centerCardCount: deck.includes('AlphaWerewolf') ? 4 : 3,
      },
      chat,
      myVoteTargetId: voteTarget,
      endgame: {
        winningFactions: ['village'],
        summaryVi: 'Phe Dân Làng CHIẾN THẮNG!',
        doppelgangerCopiedRoleId: null,
        centerCards: ['Drunk', 'MysticWolf', 'Villager'],
        players: [
          {
            playerId: 'p1',
            name: 'Minh Anh',
            initialRoleId: 'Robber',
            finalRoleId: 'Seer',
            effectiveFinalRoleId: 'Seer',
            finalFaction: 'village',
            votedForId: 'p2',
            votesReceived: 1,
            isDead: false,
            isProtectedByBodyGuard: false,
            killedByHunter: false,
            didWin: true,
          },
          {
            playerId: 'p2',
            name: 'Quốc Bảo',
            initialRoleId: 'Seer',
            finalRoleId: 'Werewolf',
            effectiveFinalRoleId: 'Werewolf',
            finalFaction: 'werewolf',
            votedForId: 'p3',
            votesReceived: 2,
            isDead: true,
            isProtectedByBodyGuard: false,
            killedByHunter: false,
            didWin: false,
          },
          {
            playerId: 'p3',
            name: 'Khánh Linh',
            initialRoleId: 'Troublemaker',
            finalRoleId: 'Troublemaker',
            effectiveFinalRoleId: 'Troublemaker',
            finalFaction: 'village',
            votedForId: 'p2',
            votesReceived: 1,
            isDead: false,
            isProtectedByBodyGuard: true,
            killedByHunter: false,
            didWin: true,
          },
          {
            playerId: 'p4',
            name: 'Gia Huy',
            initialRoleId: 'Werewolf',
            finalRoleId: 'BodyGuard',
            effectiveFinalRoleId: 'BodyGuard',
            finalFaction: 'village',
            votedForId: 'p3',
            votesReceived: 0,
            isDead: false,
            isProtectedByBodyGuard: false,
            killedByHunter: false,
            didWin: true,
          },
        ],
        nightLog: [
          {
            stepId: '2',
            stepLabelVi: '#2 Bầy Ma Sói',
            messageVi: 'Gia Huy (Sói cô độc) xem lá giữa bàn #1 (Bợm Nhậu).',
          },
          {
            stepId: '5',
            stepLabelVi: '#5 Tiên Tri',
            messageVi: 'Quốc Bảo (Tiên Tri) soi bài của Gia Huy (Ma Sói).',
          },
          {
            stepId: '6',
            stepLabelVi: '#6 Đạo Tặc',
            messageVi: 'Minh Anh (Đạo Tặc) tráo bài với Quốc Bảo và nhận được lá Tiên Tri.',
          },
          {
            stepId: '7',
            stepLabelVi: '#7 Kẻ Phá Rối',
            messageVi: 'Khánh Linh (Kẻ Phá Rối) tráo bài giữa Quốc Bảo và Gia Huy.',
          },
        ],
      },
    };
  }, [chat, curtainRoleId, deck, nightMode, now, settings, tab, voteTarget]);

  return (
    <div className="moonlit-bg min-h-dvh w-full">
      {/* Sticky Preview Switcher Bar */}
      <header className="sticky top-0 z-40 border-b border-amber-300/25 bg-[#09090B]/95 px-3 py-2.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Link
                href="/"
                className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 text-xs font-semibold text-amber-100 hover:bg-white/10"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Trang chủ
              </Link>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                <Eye className="h-4 w-4" />
                Xem Trước Giao Diện (UI Showcase)
              </span>
            </div>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`min-h-9 shrink-0 rounded-xl px-3 text-xs font-semibold transition ${
                  tab === t.id
                    ? 'bg-amber-400 text-zinc-950 shadow'
                    : 'border border-white/10 bg-white/5 text-amber-100/80 hover:bg-white/10'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Tab Content */}
      {tab === 'CARDS' && (
        <div className="mx-auto max-w-5xl px-4 py-6">
          <p className="mb-4 text-center text-xs text-amber-200/75">
            Chạm vào bất kỳ lá bài nào để mở xem chi tiết nhân vật. Gồm 19 lá nhân vật + mặt lưng{' '}
            <code>purdah.png</code>.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <RoleCard faceDown size="md" badgeText="Mặt lưng (purdah.png)" />
            {ROLES_REGISTRY.map((role) => (
              <RoleCard
                key={role.id}
                roleId={role.id}
                size="md"
                onClick={() => setInspectRoleId(role.id)}
              />
            ))}
          </div>
          <RoleDetailModal roleId={inspectRoleId} onClose={() => setInspectRoleId(null)} />
        </div>
      )}

      {tab === 'LOBBY' && (
        <LobbyView
          view={baseView}
          onOpenDeckSetup={() => setTab('DECK_SETUP')}
          onAddBot={() => {}}
          onLeave={() => {}}
        />
      )}

      {tab === 'DECK_SETUP' && (
        <DeckSetupView
          view={baseView}
          onUpdateDeck={setDeck}
          onUpdateSettings={(patch) => setSettings((s) => ({ ...s, ...patch }))}
          onStartRules={() => setTab('RULES_REVIEW')}
          onBackToLobby={() => setTab('LOBBY')}
        />
      )}

      {tab === 'RULES_REVIEW' && (
        <RulesReviewView view={baseView} clockOffsetMs={0} onReady={() => setTab('CURTAIN_PEEK')} />
      )}

      {tab === 'CURTAIN_PEEK' && (
        <div>
          <div className="mx-auto mt-3 flex max-w-md items-center justify-center gap-2 px-4">
            <label className="text-xs font-semibold text-amber-200">Thử vai dưới màn:</label>
            <select
              value={curtainRoleId}
              onChange={(e) => setCurtainRoleId(e.target.value)}
              className="min-h-10 rounded-xl border border-amber-400/40 bg-zinc-900 px-3 text-xs font-semibold text-amber-100"
            >
              {ROLES_REGISTRY.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nameVi} ({r.id})
                </option>
              ))}
            </select>
          </div>
          <CurtainReveal view={baseView} onConfirm={() => setTab('NIGHT')} />
        </div>
      )}

      {tab === 'NIGHT' && (
        <div>
          <div className="flex justify-center gap-2 bg-[#06070f] px-4 pt-3">
            {[
              { id: 'active_seer', label: 'Lượt Tiên Tri' },
              { id: 'active_robber', label: 'Lượt Đạo Tặc' },
              { id: 'sleep', label: 'Màn hình đang ngủ' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setNightMode(m.id as typeof nightMode)}
                className={`min-h-9 rounded-xl px-3 text-xs font-semibold ${
                  nightMode === m.id
                    ? 'bg-indigo-400 text-zinc-950'
                    : 'border border-white/15 bg-white/5 text-indigo-100'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
          <NightBoard view={baseView} clockOffsetMs={0} onAction={() => {}} />
        </div>
      )}

      {tab === 'DAY' && (
        <DayTable
          view={baseView}
          clockOffsetMs={0}
          onToggleEarlyVote={() => setTab('VOTING')}
          onSendChat={(text) =>
            setChat((prev) => [
              ...prev,
              {
                id: String(Date.now()),
                playerId: 'p1',
                playerName: 'Minh Anh',
                text,
                createdAt: Date.now(),
              },
            ])
          }
        />
      )}

      {tab === 'VOTING' && (
        <VoteScreen view={baseView} clockOffsetMs={0} onCastVote={setVoteTarget} />
      )}

      {tab === 'ENDGAME' && (
        <EndgameSummary view={baseView} onPlayAgain={() => setTab('DECK_SETUP')} />
      )}
    </div>
  );
}
