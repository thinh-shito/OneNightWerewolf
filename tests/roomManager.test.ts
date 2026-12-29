import { describe, expect, it } from 'vitest';
import { ROOM_IDLE_TTL_MS, RoomManager } from '../src/server/roomManager';

describe('RoomManager - Isolation, Reconnect, Host Migration, GC & Anti-Cheat', () => {
  it('isolates multiple concurrent rooms and supports sessionToken auto-reconnect', () => {
    const rm = new RoomManager();
    const { room: r1, player: host1 } = rm.createRoom('An', 'sock-1');
    const { room: r2 } = rm.createRoom('Binh', 'sock-2');
    expect(r1.roomCode).not.toBe(r2.roomCode);

    const joinRes = rm.joinRoom(r1.roomCode, 'Chi', 'sock-3');
    expect(joinRes.ok).toBe(true);

    // Disconnect and reconnect Chi with sessionToken
    rm.markDisconnected('sock-3');
    expect(r1.players.find((p) => p.id === joinRes.player!.id)!.isConnected).toBe(false);

    const recon = rm.reconnectPlayer(r1.roomCode, joinRes.player!.sessionToken, 'sock-3-new');
    expect(recon.ok).toBe(true);
    expect(recon.player!.id).toBe(joinRes.player!.id);
    expect(recon.player!.isConnected).toBe(true);
    expect(r1.hostPlayerId).toBe(host1.id);
  });

  it('automatically migrates host when host leaves', () => {
    const rm = new RoomManager();
    const { room, player: host } = rm.createRoom('Host', 's1', 1000);
    const p2 = rm.joinRoom(room.roomCode, 'Second', 's2', 2000).player!;
    rm.joinRoom(room.roomCode, 'Third', 's3', 3000);

    const leaveRes = rm.leaveRoom(room.roomCode, host.id);
    expect(leaveRes.closed).toBe(false);
    expect(leaveRes.newHost?.id).toBe(p2.id);
    expect(room.hostPlayerId).toBe(p2.id);
  });

  it('garbage-collects rooms inactive for more than 2 hours', () => {
    const rm = new RoomManager();
    const start = 1_000_000;
    const { room: stale } = rm.createRoom('Stale', 's1', start);
    const { room: active } = rm.createRoom('Active', 's2', start + ROOM_IDLE_TTL_MS - 10_000);

    const deleted = rm.sweepInactiveRooms(start + ROOM_IDLE_TTL_MS + 1);
    expect(deleted).toEqual([stale.roomCode]);
    expect(rm.getRoom(stale.roomCode)).toBeUndefined();
    expect(rm.getRoom(active.roomCode)).toBeDefined();
  });

  it('enforces strict anti-cheat state projection (zero leaked roles or sessionTokens)', () => {
    const rm = new RoomManager();
    const { room, player: p1 } = rm.createRoom('P1', 's1');
    const p2 = rm.joinRoom(room.roomCode, 'P2', 's2').player!;
    const p3 = rm.joinRoom(room.roomCode, 'P3', 's3').player!;

    room.selectedDeck = ['Werewolf', 'Seer', 'Robber', 'Troublemaker', 'Drunk', 'Insomniac'];
    rm.startCurtainPeek(room, () => 0.1);

    // During CURTAIN_PEEK: p1 sees only own initial role, zero sessionTokens, zero center cards
    const peekView = rm.projectRoomForPlayer(room, p1.id);
    expect(peekView.myInitialRoleId).toBe(room.game!.initialRoles[p1.id]);
    const peekJson = JSON.stringify(peekView);
    expect(peekJson).not.toContain(p1.sessionToken);
    expect(peekJson).not.toContain(p2.sessionToken);
    expect(peekJson).not.toContain(p3.sessionToken);
    expect(peekView.endgame).toBeNull();

    // During NIGHT: sleeping player sees null actionType / null result
    rm.startNightStep(room, 0);
    for (const p of [p1, p2, p3]) {
      const nv = rm.projectRoomForPlayer(room, p.id);
      expect(nv.myInitialRoleId).toBeNull();
      if (!nv.night?.isMyTurn) {
        expect(nv.night?.myActionType).toBeNull();
        expect(nv.night?.myResult).toBeNull();
      }
    }

    // During DAY: own card peek is strictly locked (myInitialRoleId === null)
    rm.startDayPhase(room);
    const dayView = rm.projectRoomForPlayer(room, p1.id);
    expect(dayView.myInitialRoleId).toBeNull();
    expect(dayView.night).toBeNull();
    expect(dayView.endgame).toBeNull();
  });

  it('supports Spectator mode mid-game with anti-cheat projection, reconnect, and leave', () => {
    const rm = new RoomManager();
    const { room } = rm.createRoom('P1', 's1');
    rm.joinRoom(room.roomCode, 'P2', 's2');
    rm.joinRoom(room.roomCode, 'P3', 's3');
    room.selectedDeck = ['Werewolf', 'Seer', 'Robber', 'Troublemaker', 'Drunk', 'Insomniac'];
    rm.startCurtainPeek(room, () => 0.1);

    // Regular player blocked mid-game, spectator allowed!
    const blocked = rm.joinRoom(room.roomCode, 'LatePlayer', 's4', Date.now(), false);
    expect(blocked.ok).toBe(false);

    const specJoin = rm.joinRoom(room.roomCode, 'Watcher', 's5', Date.now(), true);
    expect(specJoin.ok).toBe(true);
    expect(specJoin.spectator).toBeDefined();

    // Spectator sees zero secret roles
    const specView = rm.projectRoomForPlayer(room, specJoin.spectator!.id);
    expect(specView.isSpectator).toBe(true);
    expect(specView.myInitialRoleId).toBeNull();
    expect(specView.spectators).toHaveLength(1);

    // Spectator reconnects seamlessly
    rm.markDisconnected('s5');
    const recon = rm.reconnectPlayer(room.roomCode, specJoin.spectator!.sessionToken, 's5-new');
    expect(recon.ok).toBe(true);
    expect(recon.spectator?.isConnected).toBe(true);

    // Spectator leaves without closing the room
    const left = rm.leaveRoom(room.roomCode, specJoin.spectator!.id);
    expect(left.closed).toBe(false);
    expect(left.wasSpectator).toBe(true);
    expect(room.spectators).toHaveLength(0);
  });

  it('reclaims existing seat seamlessly when the same device rejoins via room:join (Lobby & mid-game) and blocks other devices', () => {
    const rm = new RoomManager();
    const { room, player: host } = rm.createRoom('An', 's1', 1000, 'dev-an');
    const p2Res = rm.joinRoom(room.roomCode, 'Binh', 's2', 2000, false, { deviceId: 'dev-binh' });
    const p3Res = rm.joinRoom(room.roomCode, 'Chi', 's3', 3000, false, { deviceId: 'dev-chi' });
    expect(p2Res.ok && p3Res.ok).toBe(true);

    // Different device with same name is rejected
    const imposter = rm.joinRoom(room.roomCode, 'Binh', 's-imp', 3500, false, {
      deviceId: 'dev-other',
    });
    expect(imposter.ok).toBe(false);

    // Start game so room is mid-game (CURTAIN_PEEK)
    room.selectedDeck = ['Werewolf', 'Seer', 'Robber', 'Troublemaker', 'Drunk', 'Insomniac'];
    rm.startCurtainPeek(room, () => 0.1);

    // Binh navigates away (disconnects) and returns via HomePage "Tham Gia Phòng" (room:join) with same deviceId
    rm.markDisconnected('s2');
    expect(room.players.find((p) => p.id === p2Res.player!.id)!.isConnected).toBe(false);

    const reclaim = rm.joinRoom(room.roomCode, 'Binh', 's2-new', 4000, false, {
      deviceId: 'dev-binh',
    });
    expect(reclaim.ok).toBe(true);
    expect(reclaim.reclaimed).toBe(true);
    expect(reclaim.player?.id).toBe(p2Res.player!.id);
    expect(reclaim.player?.isConnected).toBe(true);
    expect(room.players).toHaveLength(3);

    // Direct /room/[code] reconnect with deviceId fallback (even without sessionToken)
    rm.markDisconnected('s2-new');
    const fallbackRecon = rm.reconnectPlayer(room.roomCode, undefined, 's2-third', 5000, 'dev-binh');
    expect(fallbackRecon.ok).toBe(true);
    expect(fallbackRecon.player?.id).toBe(p2Res.player!.id);

    // Cross-browser handoff (e.g. Zalo in-app browser -> Safari/Chrome):
    // When original seat is disconnected, typing exact same name on new browser reclaims seat & updates deviceId
    rm.markDisconnected('s2-third');
    const crossBrowser = rm.joinRoom(room.roomCode, 'Binh', 's2-safari', 6000, false, {
      deviceId: 'dev-binh-safari',
    });
    expect(crossBrowser.ok).toBe(true);
    expect(crossBrowser.reclaimed).toBe(true);
    expect(crossBrowser.player?.id).toBe(p2Res.player!.id);
    expect(crossBrowser.player?.deviceId).toBe('dev-binh-safari');

    // Anti-cheat: deviceId never leaks in projected view
    const viewJson = JSON.stringify(rm.projectRoomForPlayer(room, host.id));
    expect(viewJson).not.toContain('dev-an');
    expect(viewJson).not.toContain('dev-binh');
    expect(viewJson).not.toContain('dev-chi');
  });

  it('requires 100% of players (including temporarily disconnected ones) to vote before ending the game', () => {
    const rm = new RoomManager();
    const { room, player: p1 } = rm.createRoom('P1', 's1');
    const p2 = rm.joinRoom(room.roomCode, 'P2', 's2').player!;
    const p3 = rm.joinRoom(room.roomCode, 'P3', 's3').player!;

    room.selectedDeck = ['Werewolf', 'Seer', 'Robber', 'Troublemaker', 'Drunk', 'Insomniac'];
    rm.startCurtainPeek(room, () => 0.1);
    rm.startVotingPhase(room);

    // No countdown timeout during VOTING
    expect(room.phaseEndsAt).toBeNull();

    // Even if p3 temporarily disconnects, voting must NOT finish until p3 also votes
    rm.markDisconnected('s3');
    const v1 = rm.handleCastVote(room, p1.id, p2.id);
    expect(v1.ok).toBe(true);
    expect(v1.allVoted).toBe(false);

    const v2 = rm.handleCastVote(room, p2.id, p1.id);
    expect(v2.ok).toBe(true);
    expect(v2.allVoted).toBe(false);

    // Once p3 reconnects and casts vote, allVoted becomes true
    rm.reconnectPlayer(room.roomCode, p3.sessionToken, 's3-new');
    const v3 = rm.handleCastVote(room, p3.id, p1.id);
    expect(v3.ok).toBe(true);
    expect(v3.allVoted).toBe(true);

    // Host can force-finish voting when someone is permanently AFK/hung (their vote is not counted)
    rm.startVotingPhase(room);
    rm.handleCastVote(room, p1.id, p2.id);
    rm.handleCastVote(room, p2.id, p1.id);
    // Non-host rejected
    expect(rm.forceFinishVoting(room, p2.id).ok).toBe(false);
    // Host succeeds and p3's missing vote is ignored (votedForId === null)
    expect(rm.forceFinishVoting(room, p1.id).ok).toBe(true);
    expect(room.phase).toBe('ENDGAME');
    const p3Reveal = room.endgame!.players.find((p) => p.playerId === p3.id)!;
    expect(p3Reveal.votedForId).toBeNull();
  });

  it('allows players to rename in LOBBY, blocks duplicates, and locks rename after LOBBY', () => {
    const rm = new RoomManager();
    const { room, player: p1 } = rm.createRoom('An', 's1');
    const p2 = rm.joinRoom(room.roomCode, 'Binh', 's2').player!;
    rm.joinRoom(room.roomCode, 'Chi', 's3');

    // Valid rename in LOBBY
    const okRes = rm.renameMember(room, p2.id, 'Binh Pro');
    expect(okRes.ok).toBe(true);
    expect(room.players.find((p) => p.id === p2.id)?.name).toBe('Binh Pro');

    // Duplicate name rejected (case-insensitive)
    const dupRes = rm.renameMember(room, p2.id, 'an');
    expect(dupRes.ok).toBe(false);

    // Empty name rejected
    expect(rm.renameMember(room, p2.id, '   ').ok).toBe(false);

    // Once host opens DECK_SETUP, rename is locked
    rm.openDeckSetup(room, p1.id);
    expect(rm.renameMember(room, p2.id, 'NewName').ok).toBe(false);
  });

  it('allows host to kick players and spectators only in LOBBY/DECK_SETUP, blocking non-host, self-kick, and mid-game kick', () => {
    const rm = new RoomManager();
    const { room, player: host } = rm.createRoom('Host', 's1');
    const p2 = rm.joinRoom(room.roomCode, 'P2', 's2').player!;
    const p3 = rm.joinRoom(room.roomCode, 'P3', 's3').player!;
    const spec = rm.joinRoom(room.roomCode, 'Spec', 's4', Date.now(), true).spectator!;

    // Non-host and self-kick rejected
    expect(rm.kickMember(room, p2.id, p3.id).ok).toBe(false);
    expect(rm.kickMember(room, host.id, host.id).ok).toBe(false);

    // Host kicks player in LOBBY
    const kickPlayer = rm.kickMember(room, host.id, p3.id);
    expect(kickPlayer.ok).toBe(true);
    expect(kickPlayer.kickedName).toBe('P3');
    expect(kickPlayer.targetSocketId).toBe('s3');
    expect(room.players.map((p) => p.id)).toEqual([host.id, p2.id]);

    // Re-add p3 and open DECK_SETUP -> kicking spectator in DECK_SETUP succeeds
    const p3b = rm.joinRoom(room.roomCode, 'P3', 's3b').player!;
    rm.openDeckSetup(room, host.id);
    expect(rm.kickMember(room, host.id, spec.id).ok).toBe(true);
    expect(room.spectators).toHaveLength(0);

    // Start game -> kicking either players or spectators mid-game is blocked
    const spec2 = rm.joinRoom(room.roomCode, 'Spec2', 's5', Date.now(), true).spectator!;
    room.selectedDeck = ['Werewolf', 'Seer', 'Robber', 'Troublemaker', 'Drunk', 'Insomniac'];
    rm.startCurtainPeek(room, () => 0.1);
    expect(rm.kickMember(room, host.id, p3b.id).ok).toBe(false);
    expect(rm.kickMember(room, host.id, spec2.id).ok).toBe(false);
  });

  it('allows Host to cancel an active match back to LOBBY and move AFK player to spectator and back', () => {
    const rm = new RoomManager();
    const { room, player: host } = rm.createRoom('Host', 's1');
    const p2 = rm.joinRoom(room.roomCode, 'AFK_Player', 's2').player!;
    rm.joinRoom(room.roomCode, 'P3', 's3');

    room.selectedDeck = ['Werewolf', 'Seer', 'Robber', 'Troublemaker', 'Drunk', 'Insomniac'];
    rm.startCurtainPeek(room, () => 0.1);

    // Non-host cannot cancel
    expect(rm.cancelGame(room, p2.id).ok).toBe(false);
    // Host cancels back to LOBBY
    expect(rm.cancelGame(room, host.id).ok).toBe(true);
    expect(room.phase).toBe('LOBBY');
    expect(room.game).toBeNull();

    // Host moves AFK player to spectator seat
    const moved = rm.movePlayerToSpectator(room, host.id, p2.id);
    expect(moved.ok).toBe(true);
    expect(room.players.some((p) => p.id === p2.id)).toBe(false);
    expect(room.spectators.some((s) => s.id === p2.id)).toBe(true);

    // Spectator returns to player seat
    const rejoined = rm.moveSpectatorToPlayer(room, p2.id, p2.id);
    expect(rejoined.ok).toBe(true);
    expect(room.players.some((p) => p.id === p2.id)).toBe(true);
    expect(room.spectators).toHaveLength(0);
  });

  it('advances night step immediately when active actor clicks night:done (handleNightDone)', () => {
    const rm = new RoomManager();
    const { room, player: p1 } = rm.createRoom('P1', 's1');
    const p2 = rm.joinRoom(room.roomCode, 'P2', 's2').player!;
    const p3 = rm.joinRoom(room.roomCode, 'P3', 's3').player!;

    room.selectedDeck = ['Troublemaker', 'Insomniac', 'Villager', 'Werewolf', 'Seer', 'Drunk'];
    rm.startCurtainPeek(room, () => 0.1);
    // Force exact roles so p1 is Troublemaker and p2 is Insomniac
    room.game!.initialRoles = { [p1.id]: 'Troublemaker', [p2.id]: 'Insomniac', [p3.id]: 'Villager' };
    room.game!.currentCards = { ...room.game!.initialRoles };
    room.game!.schedule = [
      { stepId: '7', roleId: 'Troublemaker', labelVi: 'Kẻ Phá Rối' },
      { stepId: '9', roleId: 'Insomniac', labelVi: 'Kẻ Mất Ngủ' },
    ];

    rm.startNightStep(room, 0);
    // Cannot click done before performing Troublemaker swap
    expect(rm.handleNightDone(room, p1.id).ok).toBe(false);

    // Perform Troublemaker swap, then click done -> stepFinished === true immediately
    expect(
      rm.handleNightAction(room, p1.id, {
        type: 'troublemaker_swap',
        targetPlayerIds: [p2.id, p3.id],
      }).ok
    ).toBe(true);
    const doneRes = rm.handleNightDone(room, p1.id);
    expect(doneRes.ok).toBe(true);
    expect(doneRes.stepFinished).toBe(true);

    // Advance immediately to Insomniac
    const stillInNight = rm.finishCurrentNightStep(room);
    expect(stillInNight).toBe(true);
    expect(room.game!.schedule[room.game!.currentStepIndex].stepId).toBe('9');
  });
});
