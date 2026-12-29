import crypto from 'crypto';
import { getRecommendedDeck, validateDeck } from '../shared/deckValidation';
import { getRoleById } from '../shared/roles.registry';
import type {
  ChatMessage,
  ClientGameView,
  ClientNightView,
  EndgameResult,
  GamePhase,
  NightActionPayload,
  PublicPlayer,
  PublicSpectator,
  RoomSettings,
} from '../shared/types';
import {
  type EngineGameState,
  acknowledgeNightStep,
  applyNightAction,
  castVote,
  dealGame,
  getActionTypeForStep,
  getActiveActorsForStep,
  prepareNightStep,
  resolveStepTimeout,
  resolveVotesAndWinners,
  stepResultKey,
} from './gameEngine';

export interface ServerPlayer {
  id: string;
  name: string;
  sessionToken: string;
  deviceId?: string;
  socketId: string | null;
  isBot?: boolean;
  isConnected: boolean;
  joinedAt: number;
  isReady: boolean;
  hasConfirmedCurtain: boolean;
  wantsEarlyVote: boolean;
  disconnectTimer?: ReturnType<typeof setTimeout>;
}

export interface ServerSpectator {
  id: string;
  name: string;
  sessionToken: string;
  deviceId?: string;
  socketId: string | null;
  isConnected: boolean;
  joinedAt: number;
}

export interface ServerRoom {
  roomCode: string;
  phase: GamePhase;
  hostPlayerId: string;
  players: ServerPlayer[];
  spectators: ServerSpectator[];
  selectedDeck: string[];
  settings: RoomSettings;
  phaseEndsAt: number | null;
  game: EngineGameState | null;
  endgame: EndgameResult | null;
  chat: ChatMessage[];
  lastActivityAt: number;
  phaseTimer?: ReturnType<typeof setTimeout>;
}

const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_IDLE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
export const RULES_REVIEW_SECONDS = 45;
export const VOTING_SECONDS = 20;
export const HOST_MIGRATION_GRACE_MS = 15_000;

export class RoomManager {
  private rooms = new Map<string, ServerRoom>();
  private socketIndex = new Map<
    string,
    { roomCode: string; playerId: string; isSpectator: boolean }
  >();

  getRoom(roomCode: string): ServerRoom | undefined {
    return this.rooms.get(roomCode.toUpperCase());
  }

  getAllRooms(): ServerRoom[] {
    return Array.from(this.rooms.values());
  }

  getSocketSession(
    socketId: string
  ): { roomCode: string; playerId: string; isSpectator: boolean } | undefined {
    return this.socketIndex.get(socketId);
  }

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = '';
      for (let i = 0; i < 6; i++) {
        code += ROOM_CODE_ALPHABET[crypto.randomInt(ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error('Could not generate unique room code');
  }

  touch(room: ServerRoom, now: number = Date.now()): void {
    room.lastActivityAt = now;
  }

  createRoom(
    playerName: string,
    socketId: string | null,
    now: number = Date.now(),
    deviceId?: string
  ): { room: ServerRoom; player: ServerPlayer } {
    const cleanName = playerName.trim().slice(0, 24);
    if (!cleanName) {
      throw new Error('Vui lòng nhập tên hiển thị.');
    }

    const roomCode = this.generateRoomCode();
    const player: ServerPlayer = {
      id: crypto.randomUUID(),
      name: cleanName,
      sessionToken: crypto.randomUUID(),
      deviceId,
      socketId,
      isConnected: true,
      joinedAt: now,
      isReady: false,
      hasConfirmedCurtain: false,
      wantsEarlyVote: false,
    };

    const room: ServerRoom = {
      roomCode,
      phase: 'LOBBY',
      hostPlayerId: player.id,
      players: [player],
      spectators: [],
      selectedDeck: getRecommendedDeck(3),
      settings: {
        dayDurationSeconds: 300,
        nightStepSeconds: 15,
      },
      phaseEndsAt: null,
      game: null,
      endgame: null,
      chat: [],
      lastActivityAt: now,
    };

    this.rooms.set(roomCode, room);
    if (socketId) {
      this.socketIndex.set(socketId, { roomCode, playerId: player.id, isSpectator: false });
    }

    return { room, player };
  }

  private bindPlayerSocket(
    room: ServerRoom,
    player: ServerPlayer,
    socketId: string | null,
    now: number,
    deviceId?: string
  ): void {
    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = undefined;
    }
    if (player.socketId) {
      this.socketIndex.delete(player.socketId);
    }
    player.socketId = socketId;
    player.isConnected = true;
    if (deviceId) {
      player.deviceId = deviceId;
    }
    this.touch(room, now);
    if (socketId) {
      this.socketIndex.set(socketId, {
        roomCode: room.roomCode,
        playerId: player.id,
        isSpectator: false,
      });
    }
  }

  private bindSpectatorSocket(
    room: ServerRoom,
    spectator: ServerSpectator,
    socketId: string | null,
    now: number,
    deviceId?: string
  ): void {
    if (spectator.socketId) {
      this.socketIndex.delete(spectator.socketId);
    }
    spectator.socketId = socketId;
    spectator.isConnected = true;
    if (deviceId) {
      spectator.deviceId = deviceId;
    }
    this.touch(room, now);
    if (socketId) {
      this.socketIndex.set(socketId, {
        roomCode: room.roomCode,
        playerId: spectator.id,
        isSpectator: true,
      });
    }
  }

  joinRoom(
    roomCode: string,
    playerName: string,
    socketId: string | null,
    now: number = Date.now(),
    asSpectator: boolean = false,
    identity?: { sessionToken?: string; deviceId?: string }
  ): {
    ok: boolean;
    errorVi?: string;
    room?: ServerRoom;
    player?: ServerPlayer;
    spectator?: ServerSpectator;
    reclaimed?: boolean;
  } {
    const room = this.getRoom(roomCode);
    if (!room) {
      return { ok: false, errorVi: 'Không tìm thấy phòng với mã này.' };
    }

    const cleanName = playerName.trim().slice(0, 24);
    if (!cleanName) {
      return { ok: false, errorVi: 'Vui lòng nhập tên hiển thị.' };
    }

    const lowerName = cleanName.toLowerCase();
    const sessionToken = identity?.sessionToken;
    const deviceId = identity?.deviceId;

    // 1. Reclaim existing seat if:
    //    - matching sessionToken, OR
    //    - matching deviceId (same name or disconnected), OR
    //    - exact same name for a currently disconnected human seat (e.g. Zalo/Messenger -> Safari/Chrome)
    const existingPlayer =
      (sessionToken ? room.players.find((p) => p.sessionToken === sessionToken) : undefined) ??
      (deviceId
        ? room.players.find(
            (p) =>
              p.deviceId === deviceId &&
              (p.name.toLowerCase() === lowerName || !p.isConnected)
          )
        : undefined) ??
      room.players.find((p) => !p.isBot && !p.isConnected && p.name.toLowerCase() === lowerName);

    if (existingPlayer) {
      this.bindPlayerSocket(room, existingPlayer, socketId, now, deviceId);
      return { ok: true, room, player: existingPlayer, reclaimed: true };
    }

    const existingSpectator =
      (sessionToken ? room.spectators.find((s) => s.sessionToken === sessionToken) : undefined) ??
      (deviceId
        ? room.spectators.find(
            (s) =>
              s.deviceId === deviceId &&
              (s.name.toLowerCase() === lowerName || !s.isConnected)
          )
        : undefined) ??
      room.spectators.find((s) => !s.isConnected && s.name.toLowerCase() === lowerName);

    if (existingSpectator) {
      this.bindSpectatorSocket(room, existingSpectator, socketId, now, deviceId);
      return { ok: true, room, spectator: existingSpectator, reclaimed: true };
    }

    const duplicate =
      room.players.some((p) => p.name.toLowerCase() === lowerName) ||
      room.spectators.some((s) => s.name.toLowerCase() === lowerName);
    if (duplicate) {
      return { ok: false, errorVi: 'Tên này đã có người dùng trong phòng, hãy chọn tên khác.' };
    }

    if (asSpectator) {
      const spectator: ServerSpectator = {
        id: crypto.randomUUID(),
        name: cleanName,
        sessionToken: crypto.randomUUID(),
        deviceId,
        socketId,
        isConnected: true,
        joinedAt: now,
      };
      room.spectators.push(spectator);
      this.touch(room, now);
      if (socketId) {
        this.socketIndex.set(socketId, {
          roomCode: room.roomCode,
          playerId: spectator.id,
          isSpectator: true,
        });
      }
      return { ok: true, room, spectator };
    }

    if (room.phase !== 'LOBBY' && room.phase !== 'DECK_SETUP') {
      return {
        ok: false,
        errorVi: 'Phòng đang trong ván đấu — bạn có thể chọn vào làm Thính giả để theo dõi!',
      };
    }
    if (room.players.length >= 10) {
      return {
        ok: false,
        errorVi: 'Phòng đã đủ 10 người chơi — bạn có thể vào làm Thính giả để theo dõi!',
      };
    }

    const player: ServerPlayer = {
      id: crypto.randomUUID(),
      name: cleanName,
      sessionToken: crypto.randomUUID(),
      deviceId,
      socketId,
      isConnected: true,
      joinedAt: now,
      isReady: false,
      hasConfirmedCurtain: false,
      wantsEarlyVote: false,
    };

    room.players.push(player);
    // Keep recommended deck aligned while in lobby
    if (room.phase === 'LOBBY' && room.players.length >= 3) {
      room.selectedDeck = getRecommendedDeck(room.players.length);
    }
    this.touch(room, now);
    if (socketId) {
      this.socketIndex.set(socketId, {
        roomCode: room.roomCode,
        playerId: player.id,
        isSpectator: false,
      });
    }

    return { ok: true, room, player };
  }

  checkSession(
    roomCode: string,
    sessionToken?: string,
    deviceId?: string
  ): {
    ok: boolean;
    room?: ServerRoom;
    player?: ServerPlayer;
    spectator?: ServerSpectator;
  } {
    const room = this.getRoom(roomCode);
    if (!room) return { ok: false };

    if (sessionToken) {
      const player = room.players.find((p) => p.sessionToken === sessionToken);
      if (player) return { ok: true, room, player };
      const spectator = room.spectators.find((s) => s.sessionToken === sessionToken);
      if (spectator) return { ok: true, room, spectator };
    }

    if (deviceId) {
      const matchingPlayers = room.players.filter((p) => p.deviceId === deviceId);
      const matchingSpecs = room.spectators.filter((s) => s.deviceId === deviceId);
      if (matchingPlayers.length + matchingSpecs.length === 1) {
        if (matchingPlayers[0]) return { ok: true, room, player: matchingPlayers[0] };
        if (matchingSpecs[0]) return { ok: true, room, spectator: matchingSpecs[0] };
      }
    }

    return { ok: false };
  }

  reconnectPlayer(
    roomCode: string,
    sessionToken: string | undefined,
    socketId: string | null,
    now: number = Date.now(),
    deviceId?: string
  ): {
    ok: boolean;
    errorVi?: string;
    room?: ServerRoom;
    player?: ServerPlayer;
    spectator?: ServerSpectator;
  } {
    const room = this.getRoom(roomCode);
    if (!room) {
      return { ok: false, errorVi: 'Phòng không còn tồn tại.' };
    }

    const found = this.checkSession(roomCode, sessionToken, deviceId);
    if (found.ok && found.player) {
      this.bindPlayerSocket(room, found.player, socketId, now, deviceId);
      return { ok: true, room, player: found.player };
    }
    if (found.ok && found.spectator) {
      this.bindSpectatorSocket(room, found.spectator, socketId, now, deviceId);
      return { ok: true, room, spectator: found.spectator };
    }

    return { ok: false, errorVi: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' };
  }

  markDisconnected(
    socketId: string,
    onHostMigrated?: (room: ServerRoom, newHost: ServerPlayer) => void,
    graceMs: number = HOST_MIGRATION_GRACE_MS
  ): { room?: ServerRoom; player?: ServerPlayer; spectator?: ServerSpectator } {
    const session = this.socketIndex.get(socketId);
    if (!session) return {};
    this.socketIndex.delete(socketId);

    const room = this.getRoom(session.roomCode);
    if (!room) return {};

    if (session.isSpectator) {
      const spec = room.spectators.find((s) => s.id === session.playerId);
      if (!spec || spec.socketId !== socketId) return {};
      spec.socketId = null;
      spec.isConnected = false;
      return { room, spectator: spec };
    }

    const player = room.players.find((p) => p.id === session.playerId);
    if (!player) return {};

    // Ignore stale socket disconnect if player already reconnected on a newer socket
    if (player.socketId !== socketId) return {};

    player.socketId = null;
    player.isConnected = false;

    if (room.hostPlayerId === player.id) {
      if (player.disconnectTimer) clearTimeout(player.disconnectTimer);
      player.disconnectTimer = setTimeout(() => {
        if (!player.isConnected && room.hostPlayerId === player.id) {
          const newHost = this.migrateHost(room);
          if (newHost && onHostMigrated) {
            onHostMigrated(room, newHost);
          }
        }
      }, graceMs);
    }

    return { room, player };
  }

  leaveRoom(
    roomCode: string,
    playerId: string
  ): {
    room?: ServerRoom;
    closed?: boolean;
    newHost?: ServerPlayer | null;
    leavingName?: string;
    wasSpectator?: boolean;
  } {
    const room = this.getRoom(roomCode);
    if (!room) return {};

    const specIdx = room.spectators.findIndex((s) => s.id === playerId);
    if (specIdx !== -1) {
      const [removedSpec] = room.spectators.splice(specIdx, 1);
      if (removedSpec.socketId) this.socketIndex.delete(removedSpec.socketId);
      this.touch(room);
      return { room, closed: false, leavingName: removedSpec.name, wasSpectator: true };
    }

    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return {};

    const [removed] = room.players.splice(idx, 1);
    if (removed.disconnectTimer) clearTimeout(removed.disconnectTimer);
    if (removed.socketId) this.socketIndex.delete(removed.socketId);

    if (room.players.length === 0) {
      this.deleteRoom(room.roomCode);
      return { closed: true, leavingName: removed.name, wasSpectator: false };
    }

    let newHost: ServerPlayer | null = null;
    if (room.hostPlayerId === removed.id) {
      newHost = this.migrateHost(room);
    }

    this.touch(room);
    return { room, closed: false, newHost, leavingName: removed.name, wasSpectator: false };
  }

  migrateHost(room: ServerRoom): ServerPlayer | null {
    const candidate =
      room.players
        .filter((p) => p.isConnected && p.id !== room.hostPlayerId)
        .sort((a, b) => a.joinedAt - b.joinedAt)[0] ??
      room.players
        .filter((p) => p.id !== room.hostPlayerId)
        .sort((a, b) => a.joinedAt - b.joinedAt)[0];

    if (!candidate) return null;
    room.hostPlayerId = candidate.id;
    this.touch(room);
    return candidate;
  }

  deleteRoom(roomCode: string): void {
    const room = this.rooms.get(roomCode);
    if (!room) return;
    if (room.phaseTimer) clearTimeout(room.phaseTimer);
    for (const p of room.players) {
      if (p.disconnectTimer) clearTimeout(p.disconnectTimer);
      if (p.socketId) this.socketIndex.delete(p.socketId);
    }
    for (const s of room.spectators) {
      if (s.socketId) this.socketIndex.delete(s.socketId);
    }
    this.rooms.delete(roomCode);
  }

  sweepInactiveRooms(now: number = Date.now()): string[] {
    const deleted: string[] = [];
    for (const [code, room] of this.rooms.entries()) {
      if (now - room.lastActivityAt > ROOM_IDLE_TTL_MS) {
        this.deleteRoom(code);
        deleted.push(code);
      }
    }
    return deleted;
  }

  // --- Phase Transitions ---

  renameMember(
    room: ServerRoom,
    actorId: string,
    newName: string
  ): { ok: boolean; errorVi?: string; oldName?: string; newName?: string } {
    if (room.phase !== 'LOBBY') {
      return { ok: false, errorVi: 'Chỉ có thể đổi tên khi đang ở Sảnh Chờ.' };
    }
    const cleanName = newName.trim().slice(0, 24);
    if (!cleanName) {
      return { ok: false, errorVi: 'Tên hiển thị không được để trống.' };
    }

    const member =
      room.players.find((p) => p.id === actorId) ??
      room.spectators.find((s) => s.id === actorId);
    if (!member) {
      return { ok: false, errorVi: 'Không tìm thấy thành viên trong phòng.' };
    }

    if (member.name === cleanName) {
      return { ok: true, oldName: member.name, newName: cleanName };
    }

    const lower = cleanName.toLowerCase();
    const duplicate =
      room.players.some((p) => p.id !== actorId && p.name.toLowerCase() === lower) ||
      room.spectators.some((s) => s.id !== actorId && s.name.toLowerCase() === lower);
    if (duplicate) {
      return { ok: false, errorVi: 'Tên này đã có người dùng trong phòng, hãy chọn tên khác.' };
    }

    const oldName = member.name;
    member.name = cleanName;
    this.touch(room);
    return { ok: true, oldName, newName: cleanName };
  }

  kickMember(
    room: ServerRoom,
    actorId: string,
    targetId: string
  ): {
    ok: boolean;
    errorVi?: string;
    kickedName?: string;
    targetSocketId?: string | null;
    wasSpectator?: boolean;
  } {
    if (room.hostPlayerId !== actorId) {
      return { ok: false, errorVi: 'Chỉ Chủ phòng mới có quyền mời người khác ra khỏi phòng.' };
    }
    if (actorId === targetId) {
      return { ok: false, errorVi: 'Bạn không thể tự mời chính mình ra khỏi phòng.' };
    }
    if (room.phase !== 'LOBBY' && room.phase !== 'DECK_SETUP') {
      return {
        ok: false,
        errorVi: 'Chỉ có thể mời thành viên ra khi chưa bắt đầu ván (ở Sảnh Chờ hoặc Chọn Vai Trò).',
      };
    }

    const specIdx = room.spectators.findIndex((s) => s.id === targetId);
    if (specIdx !== -1) {
      const [spec] = room.spectators.splice(specIdx, 1);
      if (spec.socketId) this.socketIndex.delete(spec.socketId);
      this.touch(room);
      return {
        ok: true,
        kickedName: spec.name,
        targetSocketId: spec.socketId,
        wasSpectator: true,
      };
    }

    const playerIdx = room.players.findIndex((p) => p.id === targetId);
    if (playerIdx === -1) {
      return { ok: false, errorVi: 'Không tìm thấy thành viên này trong phòng.' };
    }

    const [player] = room.players.splice(playerIdx, 1);
    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = undefined;
    }
    if (player.socketId) this.socketIndex.delete(player.socketId);

    if (room.players.length < 3 && room.phase === 'DECK_SETUP') {
      room.phase = 'LOBBY';
    } else if (room.players.length >= 3) {
      const check = validateDeck(room.selectedDeck, room.players.length);
      if (!check.valid) {
        room.selectedDeck = getRecommendedDeck(room.players.length);
      }
    }

    this.touch(room);
    return {
      ok: true,
      kickedName: player.name,
      targetSocketId: player.socketId,
      wasSpectator: false,
    };
  }

  openDeckSetup(room: ServerRoom, actorId: string): { ok: boolean; errorVi?: string } {
    if (room.hostPlayerId !== actorId) {
      return { ok: false, errorVi: 'Chỉ Chủ phòng mới có quyền thiết lập bộ bài.' };
    }
    if (room.players.length < 3 || room.players.length > 10) {
      return { ok: false, errorVi: 'Cần từ 3 đến 10 người chơi để bắt đầu.' };
    }
    room.phase = 'DECK_SETUP';
    const validation = validateDeck(room.selectedDeck, room.players.length);
    if (!validation.valid) {
      room.selectedDeck = getRecommendedDeck(room.players.length);
    }
    this.touch(room);
    return { ok: true };
  }

  updateDeck(
    room: ServerRoom,
    actorId: string,
    selectedDeck: string[]
  ): { ok: boolean; errorVi?: string } {
    if (room.hostPlayerId !== actorId) {
      return { ok: false, errorVi: 'Chỉ Chủ phòng mới có quyền thay đổi bộ bài.' };
    }
    if (room.phase !== 'DECK_SETUP') {
      return { ok: false, errorVi: 'Chỉ có thể chỉnh sửa bộ bài ở màn hình Thiết Lập.' };
    }
    room.selectedDeck = [...selectedDeck];
    this.touch(room);
    return { ok: true };
  }

  updateSettings(
    room: ServerRoom,
    actorId: string,
    patch: Partial<RoomSettings>
  ): { ok: boolean; errorVi?: string } {
    if (room.hostPlayerId !== actorId) {
      return { ok: false, errorVi: 'Chỉ Chủ phòng mới có quyền đổi cài đặt.' };
    }
    if (
      patch.dayDurationSeconds &&
      [180, 300, 420, 600].includes(patch.dayDurationSeconds)
    ) {
      room.settings.dayDurationSeconds = patch.dayDurationSeconds;
    }
    if (patch.nightStepSeconds && [10, 15, 20].includes(patch.nightStepSeconds)) {
      room.settings.nightStepSeconds = patch.nightStepSeconds;
    }
    this.touch(room);
    return { ok: true };
  }

  addBotPlayer(
    room: ServerRoom,
    actorId: string,
    now: number = Date.now()
  ): { ok: boolean; errorVi?: string; bot?: ServerPlayer } {
    if (room.hostPlayerId !== actorId) {
      return { ok: false, errorVi: 'Chỉ Chủ phòng mới có thể thêm Bot Test.' };
    }
    if (room.phase !== 'LOBBY') {
      return { ok: false, errorVi: 'Chỉ thêm Bot Test khi đang ở Sảnh Chờ.' };
    }
    if (room.players.length >= 10) {
      return { ok: false, errorVi: 'Phòng đã đủ tối đa 10 người chơi.' };
    }

    const botNames = [
      'Bot Lan',
      'Bot Hùng',
      'Bot Mai',
      'Bot Khoa',
      'Bot Vy',
      'Bot Tuấn',
      'Bot Linh',
      'Bot Nam',
      'Bot Thảo',
    ];
    const used = new Set(room.players.map((p) => p.name.toLowerCase()));
    const name =
      botNames.find((n) => !used.has(n.toLowerCase())) ?? `Bot #${room.players.length + 1}`;

    const bot: ServerPlayer = {
      id: crypto.randomUUID(),
      name,
      sessionToken: crypto.randomUUID(),
      socketId: null,
      isBot: true,
      isConnected: true,
      joinedAt: now,
      isReady: false,
      hasConfirmedCurtain: false,
      wantsEarlyVote: false,
    };

    room.players.push(bot);
    if (room.players.length >= 3) {
      room.selectedDeck = getRecommendedDeck(room.players.length);
    }
    this.touch(room, now);
    return { ok: true, bot };
  }

  startRulesReview(
    room: ServerRoom,
    actorId: string,
    now: number = Date.now()
  ): { ok: boolean; errorVi?: string } {
    if (room.hostPlayerId !== actorId) {
      return { ok: false, errorVi: 'Chỉ Chủ phòng mới có thể bắt đầu ván chơi.' };
    }
    const validation = validateDeck(room.selectedDeck, room.players.length);
    if (!validation.valid) {
      return { ok: false, errorVi: validation.issues[0]?.messageVi ?? 'Bộ bài không hợp lệ.' };
    }
    room.phase = 'RULES_REVIEW';
    room.phaseEndsAt = null;
    room.endgame = null;
    room.game = null;
    for (const p of room.players) {
      p.isReady = Boolean(p.isBot);
      p.hasConfirmedCurtain = false;
      p.wantsEarlyVote = false;
    }
    this.touch(room, now);
    return { ok: true };
  }

  startCurtainPeek(
    room: ServerRoom,
    rng: () => number = Math.random,
    now: number = Date.now()
  ): void {
    room.game = dealGame(
      room.players.map((p) => ({ id: p.id, name: p.name })),
      room.selectedDeck,
      rng
    );
    room.phase = 'CURTAIN_PEEK';
    room.phaseEndsAt = null;
    for (const p of room.players) {
      p.hasConfirmedCurtain = Boolean(p.isBot);
    }
    this.touch(room, now);
  }

  startNightStep(room: ServerRoom, stepIndex: number, now: number = Date.now()): boolean {
    if (!room.game) return false;
    if (stepIndex >= room.game.schedule.length) {
      this.startDayPhase(room, now);
      return false;
    }
    room.phase = 'NIGHT';
    prepareNightStep(room.game, stepIndex);
    // No countdown timer during night so new players can take their time
    room.phaseEndsAt = null;
    this.touch(room, now);
    return true;
  }

  hasConnectedHumanActorForCurrentStep(room: ServerRoom): boolean {
    if (room.phase !== 'NIGHT' || !room.game || room.game.currentStepIndex < 0) return false;
    const step = room.game.schedule[room.game.currentStepIndex];
    if (!step) return false;
    const actors = getActiveActorsForStep(room.game, step.stepId);
    return actors.some((id) => {
      const p = room.players.find((pl) => pl.id === id);
      return Boolean(p && p.isConnected && !p.isBot);
    });
  }

  handleNightAction(
    room: ServerRoom,
    playerId: string,
    payload: NightActionPayload
  ): { ok: boolean; errorVi?: string } {
    if (room.phase !== 'NIGHT' || !room.game) {
      return { ok: false, errorVi: 'Hiện không phải giai đoạn Ban Đêm.' };
    }
    this.touch(room);
    const outcome = applyNightAction(room.game, playerId, payload);
    return { ok: outcome.ok, errorVi: outcome.errorVi };
  }

  handleNightDone(
    room: ServerRoom,
    playerId: string
  ): { ok: boolean; errorVi?: string; stepFinished?: boolean } {
    if (room.phase !== 'NIGHT' || !room.game) {
      return { ok: false, errorVi: 'Hiện không phải giai đoạn Ban Đêm.' };
    }
    const res = acknowledgeNightStep(room.game, playerId);
    if (!res.ok) return res;
    this.touch(room);

    const currentStep = room.game.schedule[room.game.currentStepIndex];
    const actors = getActiveActorsForStep(room.game, currentStep.stepId);
    const activeHumans = actors.filter((id) => {
      const p = room.players.find((pl) => pl.id === id);
      return p && p.isConnected && !p.isBot;
    });

    const stepFinished = activeHumans.every((id) => {
      const r = room.game!.stepResults[stepResultKey(currentStep.stepId, id)];
      return Boolean(r?.completed && r?.acknowledged);
    });

    return { ok: true, stepFinished };
  }

  finishCurrentNightStep(room: ServerRoom, now: number = Date.now()): boolean {
    if (!room.game || room.phase !== 'NIGHT') return false;
    resolveStepTimeout(room.game);
    return this.startNightStep(room, room.game.currentStepIndex + 1, now);
  }

  startDayPhase(room: ServerRoom, now: number = Date.now()): void {
    room.phase = 'DAY';
    room.phaseEndsAt = now + room.settings.dayDurationSeconds * 1000;
    for (const p of room.players) {
      p.wantsEarlyVote = false;
    }
    this.touch(room, now);
  }

  startVotingPhase(room: ServerRoom, now: number = Date.now()): void {
    room.phase = 'VOTING';
    room.phaseEndsAt = null;
    if (room.game) {
      room.game.votes = {};
      // Dev Bot players cast a random valid non-self vote automatically
      for (const p of room.players) {
        if (!p.isBot) continue;
        const others = room.players.filter((o) => o.id !== p.id);
        if (others.length > 0) {
          const target = others[Math.floor(Math.random() * others.length)];
          castVote(room.game, p.id, target.id);
        }
      }
    }
    this.touch(room, now);
  }

  handleCastVote(
    room: ServerRoom,
    voterId: string,
    targetPlayerId: string
  ): { ok: boolean; errorVi?: string; allVoted?: boolean } {
    if (room.phase !== 'VOTING' || !room.game) {
      return { ok: false, errorVi: 'Hiện không phải giai đoạn Bỏ Phiếu.' };
    }
    const res = castVote(room.game, voterId, targetPlayerId);
    if (!res.ok) return res;
    this.touch(room);
    const allVoted =
      room.players.length > 0 && room.players.every((p) => Boolean(room.game!.votes[p.id]));
    return { ok: true, allVoted };
  }

  finishVotingToEndgame(room: ServerRoom, now: number = Date.now()): void {
    if (!room.game) return;
    room.endgame = resolveVotesAndWinners(room.game);
    room.phase = 'ENDGAME';
    room.phaseEndsAt = null;
    this.touch(room, now);
  }

  forceFinishVoting(
    room: ServerRoom,
    actorId: string,
    now: number = Date.now()
  ): { ok: boolean; errorVi?: string } {
    if (room.hostPlayerId !== actorId) {
      return { ok: false, errorVi: 'Chỉ Chủ phòng mới có quyền chốt phiếu sớm.' };
    }
    if (room.phase !== 'VOTING' || !room.game) {
      return { ok: false, errorVi: 'Hiện không phải giai đoạn Bỏ Phiếu.' };
    }
    this.finishVotingToEndgame(room, now);
    return { ok: true };
  }

  playAgain(room: ServerRoom, actorId: string): { ok: boolean; errorVi?: string } {
    if (room.hostPlayerId !== actorId) {
      return { ok: false, errorVi: 'Chỉ Chủ phòng mới có thể bắt đầu ván mới.' };
    }
    room.phase = 'DECK_SETUP';
    room.game = null;
    room.endgame = null;
    room.phaseEndsAt = null;
    for (const p of room.players) {
      p.isReady = false;
      p.hasConfirmedCurtain = false;
      p.wantsEarlyVote = false;
    }
    const validation = validateDeck(room.selectedDeck, room.players.length);
    if (!validation.valid) {
      room.selectedDeck = getRecommendedDeck(room.players.length);
    }
    this.touch(room);
    return { ok: true };
  }

  cancelGame(room: ServerRoom, actorId: string): { ok: boolean; errorVi?: string } {
    if (room.hostPlayerId !== actorId) {
      return { ok: false, errorVi: 'Chỉ Chủ phòng mới có quyền hủy trận đấu.' };
    }
    if (room.phase === 'LOBBY') {
      return { ok: false, errorVi: 'Phòng đang ở Sảnh Chờ.' };
    }
    room.phase = 'LOBBY';
    room.game = null;
    room.endgame = null;
    room.phaseEndsAt = null;
    for (const p of room.players) {
      p.isReady = false;
      p.hasConfirmedCurtain = false;
      p.wantsEarlyVote = false;
    }
    this.touch(room);
    return { ok: true };
  }

  movePlayerToSpectator(
    room: ServerRoom,
    actorId: string,
    targetPlayerId: string
  ): { ok: boolean; errorVi?: string; movedName?: string; newHost?: ServerPlayer | null } {
    if (room.phase !== 'LOBBY' && room.phase !== 'DECK_SETUP') {
      return { ok: false, errorVi: 'Hãy hủy trận về Sảnh Chờ trước khi đổi sang ghế Thính giả.' };
    }
    if (actorId !== room.hostPlayerId && actorId !== targetPlayerId) {
      return { ok: false, errorVi: 'Chỉ Chủ phòng mới có thể chuyển người khác sang ghế Thính giả.' };
    }
    const idx = room.players.findIndex((p) => p.id === targetPlayerId);
    if (idx === -1) {
      return { ok: false, errorVi: 'Không tìm thấy người chơi này.' };
    }
    if (room.players.length <= 1) {
      return { ok: false, errorVi: 'Cần giữ lại ít nhất 1 người chơi trong phòng.' };
    }

    const [player] = room.players.splice(idx, 1);
    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = undefined;
    }

    // Bots are removed cleanly instead of moved to spectators
    let newHost: ServerPlayer | null = null;
    if (!player.isBot) {
      const spectator: ServerSpectator = {
        id: player.id,
        name: player.name,
        sessionToken: player.sessionToken,
        deviceId: player.deviceId,
        socketId: player.socketId,
        isConnected: player.isConnected,
        joinedAt: player.joinedAt,
      };
      room.spectators.push(spectator);
      if (spectator.socketId) {
        this.socketIndex.set(spectator.socketId, {
          roomCode: room.roomCode,
          playerId: spectator.id,
          isSpectator: true,
        });
      }
    }

    if (room.hostPlayerId === player.id) {
      newHost = this.migrateHost(room);
    }

    if (room.players.length < 3 && room.phase === 'DECK_SETUP') {
      room.phase = 'LOBBY';
    } else if (room.players.length >= 3) {
      const check = validateDeck(room.selectedDeck, room.players.length);
      if (!check.valid) {
        room.selectedDeck = getRecommendedDeck(room.players.length);
      }
    }

    this.touch(room);
    return { ok: true, movedName: player.name, newHost };
  }

  moveSpectatorToPlayer(
    room: ServerRoom,
    actorId: string,
    targetSpectatorId: string
  ): { ok: boolean; errorVi?: string; movedName?: string } {
    if (room.phase !== 'LOBBY' && room.phase !== 'DECK_SETUP') {
      return { ok: false, errorVi: 'Chỉ có thể vào bàn chơi khi đang ở Sảnh Chờ.' };
    }
    if (actorId !== room.hostPlayerId && actorId !== targetSpectatorId) {
      return { ok: false, errorVi: 'Chỉ Chủ phòng hoặc chính thính giả mới có thể chuyển vào bàn.' };
    }
    if (room.players.length >= 10) {
      return { ok: false, errorVi: 'Bàn chơi đã đủ tối đa 10 người.' };
    }
    const idx = room.spectators.findIndex((s) => s.id === targetSpectatorId);
    if (idx === -1) {
      return { ok: false, errorVi: 'Không tìm thấy thính giả này.' };
    }

    const [spec] = room.spectators.splice(idx, 1);
    const player: ServerPlayer = {
      id: spec.id,
      name: spec.name,
      sessionToken: spec.sessionToken,
      deviceId: spec.deviceId,
      socketId: spec.socketId,
      isConnected: spec.isConnected,
      joinedAt: spec.joinedAt,
      isReady: false,
      hasConfirmedCurtain: false,
      wantsEarlyVote: false,
    };
    room.players.push(player);
    if (player.socketId) {
      this.socketIndex.set(player.socketId, {
        roomCode: room.roomCode,
        playerId: player.id,
        isSpectator: false,
      });
    }
    if (room.players.length >= 3) {
      room.selectedDeck = getRecommendedDeck(room.players.length);
    }
    this.touch(room);
    return { ok: true, movedName: player.name };
  }

  addChatMessage(
    room: ServerRoom,
    playerId: string,
    text: string,
    now: number = Date.now()
  ): { ok: boolean; errorVi?: string } {
    const clean = text.trim().slice(0, 300);
    if (!clean) return { ok: false, errorVi: 'Tin nhắn không được để trống.' };
    const player = room.players.find((p) => p.id === playerId);
    if (!player) return { ok: false, errorVi: 'Không tìm thấy người chơi.' };

    room.chat.push({
      id: crypto.randomUUID(),
      playerId: player.id,
      playerName: player.name,
      text: clean,
      createdAt: now,
    });
    if (room.chat.length > 100) {
      room.chat = room.chat.slice(-100);
    }
    this.touch(room, now);
    return { ok: true };
  }

  // --- Strict Anti-Cheat Client Projection ---

  projectRoomForPlayer(
    room: ServerRoom,
    playerId: string,
    now: number = Date.now()
  ): ClientGameView {
    const isSpectator = room.spectators.some((s) => s.id === playerId);

    const publicPlayers: PublicPlayer[] = room.players.map((p) => ({
      id: p.id,
      name: p.name,
      isHost: p.id === room.hostPlayerId,
      isBot: Boolean(p.isBot),
      isConnected: p.isConnected,
      isReady: p.isReady,
      hasConfirmedCurtain: p.hasConfirmedCurtain,
      wantsEarlyVote: p.wantsEarlyVote,
      hasVoted: Boolean(room.game?.votes[p.id]),
    }));

    const publicSpectators: PublicSpectator[] = room.spectators.map((s) => ({
      id: s.id,
      name: s.name,
      isConnected: s.isConnected,
    }));

    // ONLY reveal myInitialRoleId during CURTAIN_PEEK for actual players (never spectators)
    const myInitialRoleId =
      !isSpectator && room.phase === 'CURTAIN_PEEK' && room.game
        ? room.game.initialRoles[playerId] ?? null
        : null;

    // ONLY project night view for current step; hide everything for non-active players & spectators
    let nightView: ClientNightView | null = null;
    if (room.phase === 'NIGHT' && room.game && room.game.currentStepIndex >= 0) {
      const currentStep = room.game.schedule[room.game.currentStepIndex];
      const actors = getActiveActorsForStep(room.game, currentStep.stepId);
      const isMyTurn = !isSpectator && actors.includes(playerId);

      let myActionType = null;
      let myPromptVi: string | null = null;
      let myResult = null;

      if (isMyTurn) {
        myActionType = getActionTypeForStep(room.game, currentStep.stepId, playerId);
        myResult = room.game.stepResults[stepResultKey(currentStep.stepId, playerId)] ?? null;
        const promptRoleId =
          currentStep.stepId === '1' && myResult?.doppelgangerCopiedRoleId
            ? myResult.doppelgangerCopiedRoleId
            : currentStep.roleId;
        myPromptVi =
          getRoleById(promptRoleId).nightPromptVi ??
          'Thực hiện kỹ năng ban đêm của bạn.';
      }

      nightView = {
        schedule: [],
        currentStepIndex: 0,
        currentStep: isMyTurn
          ? currentStep
          : { stepId: '1', roleId: 'Werewolf', labelVi: 'Ban Đêm' },
        isMyTurn,
        myActionType,
        myPromptVi,
        myResult,
        hasCenterWolf: room.game.hasCenterWolf,
        centerCardCount: room.game.centerCards.length,
      };
    }

    return {
      roomCode: room.roomCode,
      phase: room.phase,
      myPlayerId: playerId,
      isSpectator,
      players: publicPlayers,
      spectators: publicSpectators,
      selectedDeck: [...room.selectedDeck],
      settings: { ...room.settings },
      phaseEndsAt: room.phaseEndsAt,
      serverNow: now,
      myInitialRoleId,
      night: nightView,
      chat: room.chat.slice(-60),
      myVoteTargetId:
        !isSpectator && room.phase === 'VOTING' && room.game
          ? room.game.votes[playerId] ?? null
          : null,
      endgame: room.phase === 'ENDGAME' ? room.endgame : null,
    };
  }
}
