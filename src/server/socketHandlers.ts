import crypto from 'crypto';
import type { Server as SocketIOServer, Socket } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents } from '../shared/types';
import { RoomManager, type ServerRoom } from './roomManager';

type TypedIO = SocketIOServer<ClientToServerEvents, ServerToClientEvents>;
type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

export function registerSocketHandlers(io: TypedIO, roomManager: RoomManager): void {
  const broadcastRoomState = (room: ServerRoom) => {
    const now = Date.now();
    for (const player of room.players) {
      if (player.socketId) {
        const view = roomManager.projectRoomForPlayer(room, player.id, now);
        io.to(player.socketId).emit('room:state', view);
      }
    }
    for (const spec of room.spectators) {
      if (spec.socketId) {
        const view = roomManager.projectRoomForPlayer(room, spec.id, now);
        io.to(spec.socketId).emit('room:state', view);
      }
    }
  };

  const broadcastToast = (
    room: ServerRoom,
    messageVi: string,
    tone: 'info' | 'warning' | 'success' = 'info'
  ) => {
    const toast = { id: crypto.randomUUID(), messageVi, tone };
    for (const player of room.players) {
      if (player.socketId) {
        io.to(player.socketId).emit('room:toast', toast);
      }
    }
    for (const spec of room.spectators) {
      if (spec.socketId) {
        io.to(spec.socketId).emit('room:toast', toast);
      }
    }
  };

  const clearPhaseTimer = (room: ServerRoom) => {
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = undefined;
    }
  };

  const scheduleNightStepTimeout = (room: ServerRoom) => {
    clearPhaseTimer(room);
    // No timer when connected human player(s) are acting; auto-advance only if all actors are bots/disconnected
    if (roomManager.hasConnectedHumanActorForCurrentStep(room)) {
      return;
    }
    room.phaseTimer = setTimeout(() => {
      if (room.phase !== 'NIGHT') return;
      const stillInNight = roomManager.finishCurrentNightStep(room);
      broadcastRoomState(room);
      if (stillInNight) {
        scheduleNightStepTimeout(room);
      } else {
        broadcastToast(room, 'Trời đã sáng! Bắt đầu thảo luận truy tìm Ma Sói.', 'info');
        scheduleDayTimeout(room);
      }
    }, 1500);
  };

  const scheduleDayTimeout = (room: ServerRoom) => {
    clearPhaseTimer(room);
    if (!room.phaseEndsAt) return;
    const delay = Math.max(0, room.phaseEndsAt - Date.now());
    room.phaseTimer = setTimeout(() => {
      if (room.phase !== 'DAY') return;
      roomManager.startVotingPhase(room);
      broadcastToast(room, 'Hết giờ thảo luận! Hãy chỉ tay bỏ phiếu ngay.', 'warning');
      broadcastRoomState(room);
    }, delay);
  };

  // Periodic 2-hour room GC sweeper (every 5 minutes)
  const gcInterval = setInterval(() => {
    const deleted = roomManager.sweepInactiveRooms();
    if (deleted.length > 0) {
      console.log(`[GC] Cleaned up ${deleted.length} inactive room(s): ${deleted.join(', ')}`);
    }
  }, 5 * 60 * 1000);
  gcInterval.unref?.();

  io.on('connection', (socket: TypedSocket) => {
    const getActorRoom = () => {
      const session = roomManager.getSocketSession(socket.id);
      if (!session) return null;
      const room = roomManager.getRoom(session.roomCode);
      if (!room) return null;
      return { room, playerId: session.playerId };
    };

    socket.on('room:create', ({ playerName, deviceId }, cb) => {
      try {
        const { room, player } = roomManager.createRoom(playerName, socket.id, Date.now(), deviceId);
        socket.join(room.roomCode);
        cb({
          ok: true,
          data: {
            roomCode: room.roomCode,
            playerId: player.id,
            sessionToken: player.sessionToken,
            playerName: player.name,
          },
        });
        broadcastRoomState(room);
      } catch (err) {
        cb({ ok: false, errorVi: err instanceof Error ? err.message : 'Không thể tạo phòng.' });
      }
    });

    socket.on('room:join', ({ roomCode, playerName, asSpectator, sessionToken, deviceId }, cb) => {
      const res = roomManager.joinRoom(
        roomCode,
        playerName,
        socket.id,
        Date.now(),
        Boolean(asSpectator),
        { sessionToken, deviceId }
      );
      if (!res.ok || !res.room || (!res.player && !res.spectator)) {
        cb({ ok: false, errorVi: res.errorVi ?? 'Không thể tham gia phòng.' });
        return;
      }
      socket.join(res.room.roomCode);
      const member = res.player ?? res.spectator!;
      const isSpectator = Boolean(res.spectator);
      cb({
        ok: true,
        data: {
          roomCode: res.room.roomCode,
          playerId: member.id,
          sessionToken: member.sessionToken,
          playerName: member.name,
          isSpectator,
          reclaimed: Boolean(res.reclaimed),
        },
      });
      broadcastToast(
        res.room,
        res.reclaimed
          ? `${member.name} đã quay lại phòng.`
          : isSpectator
          ? `${member.name} đã vào làm Thính giả.`
          : `${member.name} đã vào phòng.`,
        'info'
      );
      broadcastRoomState(res.room);
    });

    socket.on('room:reconnect', ({ roomCode, sessionToken, deviceId }, cb) => {
      const res = roomManager.reconnectPlayer(roomCode, sessionToken, socket.id, Date.now(), deviceId);
      if (!res.ok || !res.room || (!res.player && !res.spectator)) {
        cb({ ok: false, errorVi: res.errorVi ?? 'Không thể khôi phục phiên.' });
        return;
      }
      socket.join(res.room.roomCode);
      const member = res.player ?? res.spectator!;
      cb({
        ok: true,
        data: {
          roomCode: res.room.roomCode,
          playerId: member.id,
          sessionToken: member.sessionToken,
          playerName: member.name,
          isSpectator: Boolean(res.spectator),
        },
      });
      broadcastRoomState(res.room);
    });

    socket.on('room:check_session', ({ roomCode, sessionToken, deviceId }, cb) => {
      const res = roomManager.checkSession(roomCode, sessionToken, deviceId);
      if (!res.ok || !res.room || (!res.player && !res.spectator)) {
        cb({ ok: false });
        return;
      }
      const member = res.player ?? res.spectator!;
      cb({
        ok: true,
        data: {
          roomCode: res.room.roomCode,
          playerName: member.name,
          phase: res.room.phase,
          isSpectator: Boolean(res.spectator),
        },
      });
    });

    socket.on('room:leave', (cb) => {
      const ctx = getActorRoom();
      if (!ctx) {
        cb?.({ ok: true });
        return;
      }
      const { room, playerId } = ctx;
      socket.leave(room.roomCode);
      const res = roomManager.leaveRoom(room.roomCode, playerId);
      cb?.({ ok: true });
      if (!res.closed && res.room) {
        const who = res.leavingName ?? 'Một thành viên';
        broadcastToast(
          res.room,
          res.wasSpectator ? `Thính giả ${who} đã rời phòng.` : `${who} đã rời phòng.`,
          'info'
        );
        if (res.newHost) {
          broadcastToast(
            res.room,
            `Quyền Chủ phòng đã tự động chuyển cho ${res.newHost.name}.`,
            'warning'
          );
        }
        broadcastRoomState(res.room);
      }
    });

    socket.on('room:rename', ({ newName }, cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      const res = roomManager.renameMember(ctx.room, ctx.playerId, newName);
      if (!res.ok || !res.newName) {
        cb?.({ ok: false, errorVi: res.errorVi });
        return;
      }
      cb?.({ ok: true, data: { playerName: res.newName } });
      if (res.oldName && res.oldName !== res.newName) {
        broadcastToast(ctx.room, `${res.oldName} đã đổi tên thành ${res.newName}.`, 'info');
      }
      broadcastRoomState(ctx.room);
    });

    socket.on('room:kick', ({ targetId }, cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      const res = roomManager.kickMember(ctx.room, ctx.playerId, targetId);
      cb?.({ ok: res.ok, errorVi: res.errorVi });
      if (!res.ok) return;

      if (res.targetSocketId) {
        io.to(res.targetSocketId).emit('room:closed', {
          reasonVi: 'Bạn đã bị Chủ phòng mời ra khỏi phòng.',
        });
        io.sockets.sockets.get(res.targetSocketId)?.leave(ctx.room.roomCode);
      }
      broadcastToast(ctx.room, `${res.kickedName} đã bị Chủ phòng mời ra khỏi phòng.`, 'warning');
      broadcastRoomState(ctx.room);
    });

    socket.on('room:add_bot', (cb) => {
      if (process.env.NODE_ENV === 'production') {
        cb?.({ ok: false, errorVi: 'Tính năng Bot Test chỉ khả dụng ở môi trường phát triển.' });
        return;
      }
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      const res = roomManager.addBotPlayer(ctx.room, ctx.playerId);
      cb?.({ ok: res.ok, errorVi: res.errorVi });
      if (res.ok && res.bot) {
        broadcastToast(ctx.room, `Đã thêm ${res.bot.name} (Bot Test).`, 'info');
        broadcastRoomState(ctx.room);
      }
    });

    socket.on('room:cancel_game', (cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      clearPhaseTimer(ctx.room);
      const res = roomManager.cancelGame(ctx.room, ctx.playerId);
      cb?.(res);
      if (res.ok) {
        broadcastToast(ctx.room, 'Chủ phòng đã hủy trận đấu và đưa cả phòng về Sảnh Chờ.', 'warning');
        broadcastRoomState(ctx.room);
      }
    });

    socket.on('room:move_to_spectator', ({ targetPlayerId }, cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      const res = roomManager.movePlayerToSpectator(ctx.room, ctx.playerId, targetPlayerId);
      cb?.({ ok: res.ok, errorVi: res.errorVi });
      if (res.ok) {
        if (res.movedName) {
          broadcastToast(ctx.room, `${res.movedName} đã chuyển sang ghế Thính giả.`, 'info');
        }
        if (res.newHost) {
          broadcastToast(
            ctx.room,
            `Quyền Chủ phòng đã chuyển cho ${res.newHost.name}.`,
            'warning'
          );
        }
        broadcastRoomState(ctx.room);
      }
    });

    socket.on('room:move_to_player', ({ targetSpectatorId }, cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      const res = roomManager.moveSpectatorToPlayer(ctx.room, ctx.playerId, targetSpectatorId);
      cb?.({ ok: res.ok, errorVi: res.errorVi });
      if (res.ok) {
        if (res.movedName) {
          broadcastToast(ctx.room, `${res.movedName} đã vào lại bàn chơi.`, 'success');
        }
        broadcastRoomState(ctx.room);
      }
    });

    socket.on('room:open_deck_setup', (cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      const res = roomManager.openDeckSetup(ctx.room, ctx.playerId);
      cb?.(res);
      if (res.ok) broadcastRoomState(ctx.room);
    });

    socket.on('room:back_to_lobby', (cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      if (ctx.room.hostPlayerId !== ctx.playerId) {
        return cb?.({ ok: false, errorVi: 'Chỉ Chủ phòng mới có thể quay lại sảnh.' });
      }
      ctx.room.phase = 'LOBBY';
      roomManager.touch(ctx.room);
      cb?.({ ok: true });
      broadcastRoomState(ctx.room);
    });

    socket.on('deck:update', ({ selectedDeck }, cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      const res = roomManager.updateDeck(ctx.room, ctx.playerId, selectedDeck);
      cb?.(res);
      if (res.ok) broadcastRoomState(ctx.room);
    });

    socket.on('settings:update', (patch, cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      const res = roomManager.updateSettings(ctx.room, ctx.playerId, patch);
      cb?.(res);
      if (res.ok) broadcastRoomState(ctx.room);
    });

    socket.on('game:start_rules', (cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      clearPhaseTimer(ctx.room);
      const res = roomManager.startRulesReview(ctx.room, ctx.playerId);
      cb?.(res);
      if (res.ok) {
        broadcastRoomState(ctx.room);
      }
    });

    socket.on('rules:ready', (cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      if (ctx.room.phase !== 'RULES_REVIEW') return cb?.({ ok: false, errorVi: 'Sai giai đoạn.' });
      const player = ctx.room.players.find((p) => p.id === ctx.playerId);
      if (player) player.isReady = true;
      roomManager.touch(ctx.room);

      const connected = ctx.room.players.filter((p) => p.isConnected);
      if (connected.length > 0 && connected.every((p) => p.isReady)) {
        clearPhaseTimer(ctx.room);
        roomManager.startCurtainPeek(ctx.room);
      }
      cb?.({ ok: true });
      broadcastRoomState(ctx.room);
    });

    socket.on('curtain:confirm', (cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      if (ctx.room.phase !== 'CURTAIN_PEEK') return cb?.({ ok: false, errorVi: 'Sai giai đoạn.' });
      const player = ctx.room.players.find((p) => p.id === ctx.playerId);
      if (player) player.hasConfirmedCurtain = true;
      roomManager.touch(ctx.room);

      const connected = ctx.room.players.filter((p) => p.isConnected);
      if (connected.length > 0 && connected.every((p) => p.hasConfirmedCurtain)) {
        const startedNight = roomManager.startNightStep(ctx.room, 0);
        broadcastRoomState(ctx.room);
        if (startedNight) {
          scheduleNightStepTimeout(ctx.room);
        } else {
          scheduleDayTimeout(ctx.room);
        }
        cb?.({ ok: true });
        return;
      }

      cb?.({ ok: true });
      broadcastRoomState(ctx.room);
    });

    socket.on('night:action', (payload, cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      const res = roomManager.handleNightAction(ctx.room, ctx.playerId, payload);
      cb?.(res);
      if (res.ok) {
        const player = ctx.room.players.find((p) => p.id === ctx.playerId);
        if (player?.socketId) {
          io.to(player.socketId).emit(
            'room:state',
            roomManager.projectRoomForPlayer(ctx.room, player.id)
          );
        }
      }
    });

    socket.on('night:done', (cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      const res = roomManager.handleNightDone(ctx.room, ctx.playerId);
      cb?.({ ok: res.ok, errorVi: res.errorVi });
      if (!res.ok) return;

      if (res.stepFinished) {
        clearPhaseTimer(ctx.room);
        const stillInNight = roomManager.finishCurrentNightStep(ctx.room);
        broadcastRoomState(ctx.room);
        if (stillInNight) {
          scheduleNightStepTimeout(ctx.room);
        } else {
          broadcastToast(ctx.room, 'Trời đã sáng! Bắt đầu thảo luận truy tìm Ma Sói.', 'info');
          scheduleDayTimeout(ctx.room);
        }
      } else {
        const player = ctx.room.players.find((p) => p.id === ctx.playerId);
        if (player?.socketId) {
          io.to(player.socketId).emit(
            'room:state',
            roomManager.projectRoomForPlayer(ctx.room, player.id)
          );
        }
      }
    });

    socket.on('day:toggle_early_vote', (cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      if (ctx.room.phase !== 'DAY') return cb?.({ ok: false, errorVi: 'Sai giai đoạn.' });
      const player = ctx.room.players.find((p) => p.id === ctx.playerId);
      if (player) {
        player.wantsEarlyVote = !player.wantsEarlyVote;
      }
      roomManager.touch(ctx.room);

      const connectedHumans = ctx.room.players.filter((p) => p.isConnected && !p.isBot);
      const yesCount = connectedHumans.filter((p) => p.wantsEarlyVote).length;
      if (connectedHumans.length > 0 && yesCount === connectedHumans.length) {
        clearPhaseTimer(ctx.room);
        roomManager.startVotingPhase(ctx.room);
        broadcastToast(ctx.room, 'Tất cả đã đồng ý! Chuyển sang giai đoạn Bỏ Phiếu.', 'warning');
        broadcastRoomState(ctx.room);
        cb?.({ ok: true });
        return;
      }

      cb?.({ ok: true });
      broadcastRoomState(ctx.room);
    });

    socket.on('chat:send', ({ text }, cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      const res = roomManager.addChatMessage(ctx.room, ctx.playerId, text);
      cb?.(res);
      if (res.ok) broadcastRoomState(ctx.room);
    });

    socket.on('vote:cast', ({ targetPlayerId }, cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      const res = roomManager.handleCastVote(ctx.room, ctx.playerId, targetPlayerId);
      cb?.({ ok: res.ok, errorVi: res.errorVi });
      if (!res.ok) return;

      if (res.allVoted) {
        clearPhaseTimer(ctx.room);
        roomManager.finishVotingToEndgame(ctx.room);
      }
      broadcastRoomState(ctx.room);
    });

    socket.on('vote:force_finish', (cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      const res = roomManager.forceFinishVoting(ctx.room, ctx.playerId);
      cb?.(res);
      if (res.ok) {
        clearPhaseTimer(ctx.room);
        broadcastToast(ctx.room, 'Chủ phòng đã chốt phiếu (bỏ qua người chưa bỏ phiếu).', 'warning');
        broadcastRoomState(ctx.room);
      }
    });

    socket.on('game:play_again', (cb) => {
      const ctx = getActorRoom();
      if (!ctx) return cb?.({ ok: false, errorVi: 'Bạn chưa ở trong phòng.' });
      clearPhaseTimer(ctx.room);
      const res = roomManager.playAgain(ctx.room, ctx.playerId);
      cb?.(res);
      if (res.ok) broadcastRoomState(ctx.room);
    });

    socket.on('disconnect', () => {
      const { room } = roomManager.markDisconnected(socket.id, (migratedRoom, newHost) => {
        broadcastToast(
          migratedRoom,
          `Chủ phòng mất kết nối — quyền Chủ phòng đã chuyển cho ${newHost.name}.`,
          'warning'
        );
        broadcastRoomState(migratedRoom);
      });
      if (room) {
        broadcastRoomState(room);
      }
    });
  });
}
