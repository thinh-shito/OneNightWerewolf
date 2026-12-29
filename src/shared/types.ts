export type GamePhase =
  | 'LOBBY'
  | 'DECK_SETUP'
  | 'RULES_REVIEW'
  | 'CURTAIN_PEEK'
  | 'NIGHT'
  | 'DAY'
  | 'VOTING'
  | 'ENDGAME';

export type Faction = 'werewolf' | 'village' | 'tanner' | 'doppelganger';

export type CardArchetype =
  | 'werewolf'
  | 'village_wisdom'
  | 'village_trickster'
  | 'tanner'
  | 'doppelganger';

export type NightStepId =
  | '1'
  | '2'
  | '2-B'
  | '2-C'
  | '3'
  | '4'
  | '5'
  | '5-B'
  | '6'
  | '6-B'
  | '7'
  | '7-C'
  | '7-C2'
  | '8'
  | '9'
  | '9a';

export type NightActionType =
  | 'none'
  | 'doppelganger_copy'
  | 'werewolf_pack'
  | 'alpha_swap'
  | 'mystic_peek'
  | 'minion_peek'
  | 'mason_pack'
  | 'seer_peek'
  | 'apprentice_seer_peek'
  | 'robber_swap'
  | 'witch_swap'
  | 'troublemaker_swap'
  | 'aura_seer_peek'
  | 'drunk_swap'
  | 'insomniac_peek';

export interface RoleDefinition {
  id: string; // Matches public/Character/{id}.png
  nameVi: string;
  faction: Faction;
  subArchetype: CardArchetype;
  wakeOrderLabel: string;
  wakeSteps: NightStepId[];
  minCopies: number;
  maxCopies: number;
  stepCopies: number; // Mason = 2, others = 1
  requiresCenterWolf?: boolean;
  isWerewolfCard: boolean;
  wakesWithWolves: boolean;
  raisesThumbForWolves?: boolean;
  doppelgangerInstantAction?: boolean;
  nightActionType: NightActionType;
  descriptionVi: string;
  shortRuleVi: string;
  nightPromptVi?: string;
}

export interface RoomSettings {
  dayDurationSeconds: 180 | 300 | 420 | 600;
  nightStepSeconds: 10 | 15 | 20;
}

export interface PublicPlayer {
  id: string;
  name: string;
  isHost: boolean;
  isBot?: boolean;
  isConnected: boolean;
  isReady: boolean;
  hasConfirmedCurtain: boolean;
  wantsEarlyVote: boolean;
  hasVoted: boolean;
}

export interface PublicSpectator {
  id: string;
  name: string;
  isConnected: boolean;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  createdAt: number;
}

export type NightActionPayload =
  | { type: 'doppelganger_copy'; targetPlayerId: string }
  | { type: 'lone_wolf_peek'; centerIndex: number }
  | { type: 'lone_wolf_skip' }
  | { type: 'alpha_swap'; targetPlayerId: string }
  | { type: 'mystic_peek'; targetPlayerId: string }
  | { type: 'seer_peek_player'; targetPlayerId: string }
  | { type: 'seer_peek_center'; centerIndices: [number, number] }
  | { type: 'apprentice_seer_peek'; centerIndex: number }
  | { type: 'robber_swap'; targetPlayerId: string }
  | { type: 'witch_peek'; centerIndex: number }
  | { type: 'witch_swap'; targetPlayerId: string }
  | { type: 'witch_skip' }
  | { type: 'troublemaker_swap'; targetPlayerIds: [string, string] }
  | { type: 'drunk_swap'; centerIndex: number };

export interface HighlightedPlayerInfo {
  playerId: string;
  kind: 'wolf' | 'dream_wolf' | 'mason' | 'aura_thumb';
}

export interface NightPersonalResult {
  stepId: NightStepId;
  actionType: NightActionType;
  summaryVi: string;
  revealedPlayers?: Array<{ playerId: string; roleId: string }>;
  revealedCenter?: Array<{ centerIndex: number; roleId: string }>;
  highlightedPlayers?: HighlightedPlayerInfo[];
  isLoneWolf?: boolean;
  doppelgangerCopiedRoleId?: string | null;
  doppelgangerFollowUpAction?: NightActionType | null;
  witchPendingCenterIndex?: number | null;
  eligibleTargetIds?: string[];
  completed: boolean;
  acknowledged?: boolean;
}

export interface NightScheduleItem {
  stepId: NightStepId;
  roleId: string;
  labelVi: string;
}

export type NightLogToken =
  | { kind: 'text'; text: string }
  | { kind: 'player'; name: string }
  | { kind: 'card'; roleId: string }
  | { kind: 'center_slots'; revealed: Record<number, string>; totalSlots?: number };

export interface NightLogEntry {
  stepId: NightStepId;
  stepLabelVi: string;
  messageVi: string;
  actorId?: string;
  tokens?: NightLogToken[];
}

export interface EndgamePlayerReveal {
  playerId: string;
  name: string;
  initialRoleId: string;
  finalRoleId: string;
  effectiveFinalRoleId: string;
  finalFaction: Faction;
  votedForId: string | null;
  votesReceived: number;
  isDead: boolean;
  isProtectedByBodyGuard: boolean;
  killedByHunter: boolean;
  didWin: boolean;
}

export interface EndgameResult {
  winningFactions: Faction[];
  players: EndgamePlayerReveal[];
  centerCards: string[];
  nightLog: NightLogEntry[];
  summaryVi: string;
  doppelgangerCopiedRoleId: string | null;
}

export interface ClientNightView {
  schedule: NightScheduleItem[];
  currentStepIndex: number;
  currentStep: NightScheduleItem;
  isMyTurn: boolean;
  myActionType: NightActionType | null;
  myPromptVi: string | null;
  myResult: NightPersonalResult | null;
  hasCenterWolf: boolean;
  centerCardCount: number;
}

export interface ClientGameView {
  roomCode: string;
  phase: GamePhase;
  myPlayerId: string;
  isSpectator: boolean;
  players: PublicPlayer[];
  spectators: PublicSpectator[];
  selectedDeck: string[];
  settings: RoomSettings;
  phaseEndsAt: number | null;
  serverNow: number;
  myInitialRoleId: string | null; // ONLY populated during CURTAIN_PEEK
  night: ClientNightView | null;
  chat: ChatMessage[];
  myVoteTargetId: string | null;
  endgame: EndgameResult | null;
  toast?: { id: string; messageVi: string; tone?: 'info' | 'warning' | 'success' } | null;
}

export interface ActionResponse<T = undefined> {
  ok: boolean;
  errorVi?: string;
  data?: T;
}

export interface JoinRoomResponseData {
  roomCode: string;
  playerId: string;
  sessionToken: string;
  playerName?: string;
  isSpectator?: boolean;
  reclaimed?: boolean;
}

export interface ActiveSessionCheckData {
  roomCode: string;
  playerName: string;
  phase: GamePhase;
  isSpectator: boolean;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: { playerName: string; deviceId?: string },
    cb: (res: ActionResponse<JoinRoomResponseData>) => void
  ) => void;
  'room:join': (
    payload: {
      roomCode: string;
      playerName: string;
      asSpectator?: boolean;
      sessionToken?: string;
      deviceId?: string;
    },
    cb: (res: ActionResponse<JoinRoomResponseData>) => void
  ) => void;
  'room:reconnect': (
    payload: { roomCode: string; sessionToken?: string; deviceId?: string },
    cb: (res: ActionResponse<JoinRoomResponseData>) => void
  ) => void;
  'room:check_session': (
    payload: { roomCode: string; sessionToken?: string; deviceId?: string },
    cb: (res: ActionResponse<ActiveSessionCheckData>) => void
  ) => void;
  'room:leave': (cb?: (res: ActionResponse) => void) => void;
  'room:rename': (
    payload: { newName: string },
    cb?: (res: ActionResponse<{ playerName: string }>) => void
  ) => void;
  'room:kick': (
    payload: { targetId: string },
    cb?: (res: ActionResponse) => void
  ) => void;
  'room:add_bot': (cb?: (res: ActionResponse) => void) => void;
  'room:cancel_game': (cb?: (res: ActionResponse) => void) => void;
  'room:move_to_spectator': (
    payload: { targetPlayerId: string },
    cb?: (res: ActionResponse) => void
  ) => void;
  'room:move_to_player': (
    payload: { targetSpectatorId: string },
    cb?: (res: ActionResponse) => void
  ) => void;
  'room:open_deck_setup': (cb?: (res: ActionResponse) => void) => void;
  'room:back_to_lobby': (cb?: (res: ActionResponse) => void) => void;
  'deck:update': (
    payload: { selectedDeck: string[] },
    cb?: (res: ActionResponse) => void
  ) => void;
  'settings:update': (
    payload: Partial<RoomSettings>,
    cb?: (res: ActionResponse) => void
  ) => void;
  'game:start_rules': (cb?: (res: ActionResponse) => void) => void;
  'rules:ready': (cb?: (res: ActionResponse) => void) => void;
  'curtain:confirm': (cb?: (res: ActionResponse) => void) => void;
  'night:action': (
    payload: NightActionPayload,
    cb?: (res: ActionResponse) => void
  ) => void;
  'night:done': (cb?: (res: ActionResponse) => void) => void;
  'day:toggle_early_vote': (cb?: (res: ActionResponse) => void) => void;
  'chat:send': (
    payload: { text: string },
    cb?: (res: ActionResponse) => void
  ) => void;
  'vote:cast': (
    payload: { targetPlayerId: string },
    cb?: (res: ActionResponse) => void
  ) => void;
  'vote:force_finish': (cb?: (res: ActionResponse) => void) => void;
  'game:play_again': (cb?: (res: ActionResponse) => void) => void;
}

export interface ServerToClientEvents {
  'room:state': (view: ClientGameView) => void;
  'room:toast': (toast: { id: string; messageVi: string; tone?: 'info' | 'warning' | 'success' }) => void;
  'room:closed': (payload: { reasonVi: string }) => void;
}
