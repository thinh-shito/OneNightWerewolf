'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type {
  ActionResponse,
  ActiveSessionCheckData,
  ClientGameView,
  ClientToServerEvents,
  JoinRoomResponseData,
  NightActionPayload,
  RoomSettings,
  ServerToClientEvents,
} from '@/shared/types';

type TypedClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface StoredSession {
  roomCode: string;
  playerId: string;
  sessionToken: string;
  playerName?: string;
}

const DEVICE_ID_KEY = 'onuw_device_id';
const ACTIVE_SESSION_KEY = 'onuw_active_session';

export function getOrCreateDeviceId(): string {
  if (typeof window === 'undefined') return '';
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export function getSessionStorageKey(roomCode: string): string {
  return `onuw_session_${roomCode.toUpperCase()}`;
}

export function saveRoomSession(session: StoredSession): void {
  if (typeof window === 'undefined') return;
  const normalized: StoredSession = {
    ...session,
    roomCode: session.roomCode.toUpperCase(),
  };
  localStorage.setItem(getSessionStorageKey(normalized.roomCode), JSON.stringify(normalized));
  localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(normalized));
  if (normalized.playerName) {
    localStorage.setItem('onuw_last_player_name', normalized.playerName);
  }
}

export function loadRoomSession(roomCode: string): StoredSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(getSessionStorageKey(roomCode));
    if (!raw) return null;
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

export function loadActiveSession(): StoredSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

export function clearActiveSession(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(ACTIVE_SESSION_KEY);
}

export function clearRoomSession(roomCode: string): void {
  if (typeof window === 'undefined') return;
  const upper = roomCode.toUpperCase();
  localStorage.removeItem(getSessionStorageKey(upper));
  const active = loadActiveSession();
  if (active && active.roomCode.toUpperCase() === upper) {
    localStorage.removeItem(ACTIVE_SESSION_KEY);
  }
}

export function getLastPlayerName(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('onuw_last_player_name') ?? '';
}

export function useSyncedCountdown(phaseEndsAt: number | null, clockOffsetMs: number): number {
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  useEffect(() => {
    if (!phaseEndsAt) {
      setSecondsLeft(0);
      return;
    }
    const tick = () => {
      const serverNowApprox = Date.now() + clockOffsetMs;
      const diff = Math.max(0, Math.ceil((phaseEndsAt - serverNowApprox) / 1000));
      setSecondsLeft(diff);
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [phaseEndsAt, clockOffsetMs]);

  return secondsLeft;
}

export function useRoomSocket(roomCode?: string) {
  const socketRef = useRef<TypedClientSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [view, setView] = useState<ClientGameView | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);
  const [toast, setToast] = useState<{
    id: string;
    messageVi: string;
    tone?: 'info' | 'warning' | 'success';
  } | null>(null);
  const [needsJoin, setNeedsJoin] = useState(false);
  const [reconnecting, setReconnecting] = useState(Boolean(roomCode));
  const [closedReasonVi, setClosedReasonVi] = useState<string | null>(null);

  useEffect(() => {
    const socket: TypedClientSocket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 800,
    });
    socketRef.current = socket;

    const attemptReconnect = () => {
      if (!roomCode) return;
      const stored = loadRoomSession(roomCode);
      const deviceId = getOrCreateDeviceId();
      if (!stored && !deviceId) {
        setReconnecting(false);
        setNeedsJoin(true);
        return;
      }
      setReconnecting(true);
      socket.emit(
        'room:reconnect',
        {
          roomCode: roomCode.toUpperCase(),
          sessionToken: stored?.sessionToken,
          deviceId: deviceId || undefined,
        },
        (res) => {
          setReconnecting(false);
          if (res.ok && res.data) {
            saveRoomSession({
              roomCode: res.data.roomCode,
              playerId: res.data.playerId,
              sessionToken: res.data.sessionToken,
              playerName: res.data.playerName ?? stored?.playerName,
            });
            setNeedsJoin(false);
          } else {
            if (stored) clearRoomSession(roomCode);
            setNeedsJoin(true);
          }
        }
      );
    };

    socket.on('connect', () => {
      setConnected(true);
      attemptReconnect();
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room:state', (nextView) => {
      setClockOffsetMs(nextView.serverNow - Date.now());
      setView(nextView);
      setNeedsJoin(false);
      setReconnecting(false);
    });

    socket.on('room:toast', (nextToast) => {
      setToast(nextToast);
    });

    socket.on('room:closed', ({ reasonVi }) => {
      if (roomCode) clearRoomSession(roomCode);
      setView(null);
      setNeedsJoin(false);
      setReconnecting(false);
      setClosedReasonVi(reasonVi);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [roomCode]);

  // Auto-dismiss toast after 4s
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const showToast = useCallback(
    (messageVi: string, tone: 'info' | 'warning' | 'success' = 'info') => {
      setToast({ id: String(Date.now()), messageVi, tone });
    },
    []
  );

  const createRoom = useCallback(
    (playerName: string): Promise<ActionResponse<JoinRoomResponseData>> =>
      new Promise((resolve) => {
        if (!socketRef.current) {
          resolve({ ok: false, errorVi: 'Chưa kết nối máy chủ.' });
          return;
        }
        const deviceId = getOrCreateDeviceId();
        socketRef.current.emit('room:create', { playerName, deviceId: deviceId || undefined }, (res) => {
          if (res.ok && res.data) {
            saveRoomSession({ ...res.data, playerName: res.data.playerName ?? playerName });
          }
          resolve(res);
        });
      }),
    []
  );

  const joinRoom = useCallback(
    (
      code: string,
      playerName: string,
      asSpectator: boolean = false
    ): Promise<ActionResponse<JoinRoomResponseData>> =>
      new Promise((resolve) => {
        if (!socketRef.current) {
          resolve({ ok: false, errorVi: 'Chưa kết nối máy chủ.' });
          return;
        }
        const cleanCode = code.toUpperCase();
        const stored = loadRoomSession(cleanCode);
        const deviceId = getOrCreateDeviceId();
        socketRef.current.emit(
          'room:join',
          {
            roomCode: cleanCode,
            playerName,
            asSpectator,
            sessionToken: stored?.sessionToken,
            deviceId: deviceId || undefined,
          },
          (res) => {
            if (res.ok && res.data) {
              saveRoomSession({
                ...res.data,
                playerName: res.data.playerName ?? playerName,
              });
              setNeedsJoin(false);
            }
            resolve(res);
          }
        );
      }),
    []
  );

  const checkSession = useCallback(
    (
      code: string,
      sessionToken?: string
    ): Promise<ActionResponse<ActiveSessionCheckData>> =>
      new Promise((resolve) => {
        if (!socketRef.current) {
          resolve({ ok: false });
          return;
        }
        const deviceId = getOrCreateDeviceId();
        socketRef.current.emit(
          'room:check_session',
          {
            roomCode: code.toUpperCase(),
            sessionToken,
            deviceId: deviceId || undefined,
          },
          (res) => resolve(res)
        );
      }),
    []
  );

  const emitSimple = useCallback(
    <E extends keyof ClientToServerEvents>(
      event: E,
      ...args: unknown[]
    ): Promise<ActionResponse> =>
      new Promise((resolve) => {
        if (!socketRef.current) {
          resolve({ ok: false, errorVi: 'Chưa kết nối máy chủ.' });
          return;
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (socketRef.current as any).emit(event, ...args, (res: ActionResponse) => {
          if (!res?.ok && res?.errorVi) {
            showToast(res.errorVi, 'warning');
          }
          resolve(res ?? { ok: true });
        });
      }),
    [showToast]
  );

  const leaveRoom = useCallback(async () => {
    if (roomCode) clearRoomSession(roomCode);
    await emitSimple('room:leave');
  }, [emitSimple, roomCode]);

  const renameSelf = useCallback(
    (newName: string): Promise<ActionResponse<{ playerName: string }>> =>
      new Promise((resolve) => {
        if (!socketRef.current) {
          resolve({ ok: false, errorVi: 'Chưa kết nối máy chủ.' });
          return;
        }
        socketRef.current.emit('room:rename', { newName }, (res) => {
          if (res?.ok && res.data?.playerName) {
            if (roomCode) {
              const stored = loadRoomSession(roomCode);
              if (stored) {
                saveRoomSession({ ...stored, playerName: res.data.playerName });
              } else if (typeof window !== 'undefined') {
                localStorage.setItem('onuw_last_player_name', res.data.playerName);
              }
            }
          } else if (res?.errorVi) {
            showToast(res.errorVi, 'warning');
          }
          resolve(res ?? { ok: false, errorVi: 'Không thể đổi tên.' });
        });
      }),
    [roomCode, showToast]
  );

  const addBot = useCallback(() => emitSimple('room:add_bot'), [emitSimple]);
  const kickMember = useCallback(
    (targetId: string) => emitSimple('room:kick', { targetId }),
    [emitSimple]
  );
  const cancelGame = useCallback(() => emitSimple('room:cancel_game'), [emitSimple]);
  const moveToSpectator = useCallback(
    (targetPlayerId: string) => emitSimple('room:move_to_spectator', { targetPlayerId }),
    [emitSimple]
  );
  const moveToPlayer = useCallback(
    (targetSpectatorId: string) => emitSimple('room:move_to_player', { targetSpectatorId }),
    [emitSimple]
  );
  const openDeckSetup = useCallback(() => emitSimple('room:open_deck_setup'), [emitSimple]);
  const backToLobby = useCallback(() => emitSimple('room:back_to_lobby'), [emitSimple]);
  const updateDeck = useCallback(
    (selectedDeck: string[]) => emitSimple('deck:update', { selectedDeck }),
    [emitSimple]
  );
  const updateSettings = useCallback(
    (patch: Partial<RoomSettings>) => emitSimple('settings:update', patch),
    [emitSimple]
  );
  const startRulesReview = useCallback(() => emitSimple('game:start_rules'), [emitSimple]);
  const markRulesReady = useCallback(() => emitSimple('rules:ready'), [emitSimple]);
  const confirmCurtain = useCallback(() => emitSimple('curtain:confirm'), [emitSimple]);
  const sendNightAction = useCallback(
    (payload: NightActionPayload) => emitSimple('night:action', payload),
    [emitSimple]
  );
  const finishNightStep = useCallback(() => emitSimple('night:done'), [emitSimple]);
  const toggleEarlyVote = useCallback(() => emitSimple('day:toggle_early_vote'), [emitSimple]);
  const sendChat = useCallback(
    (text: string) => emitSimple('chat:send', { text }),
    [emitSimple]
  );
  const castVote = useCallback(
    (targetPlayerId: string) => emitSimple('vote:cast', { targetPlayerId }),
    [emitSimple]
  );
  const forceFinishVoting = useCallback(() => emitSimple('vote:force_finish'), [emitSimple]);
  const playAgain = useCallback(() => emitSimple('game:play_again'), [emitSimple]);

  return {
    connected,
    view,
    clockOffsetMs,
    toast,
    showToast,
    needsJoin,
    reconnecting,
    closedReasonVi,
    createRoom,
    joinRoom,
    checkSession,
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
    sendChat,
    castVote,
    forceFinishVoting,
    playAgain,
  };
}
