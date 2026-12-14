import { describe, expect, it } from 'vitest';
import {
  type EngineGameState,
  buildNightSchedule,
  castVote,
  resolveVotesAndWinners,
} from '../src/server/gameEngine';

function createVotingState(
  finalCards: Record<string, string>,
  doppelgangerCopiedRoleId: string | null = null
): EngineGameState {
  const players = Object.keys(finalCards).map((id) => ({ id, name: `P_${id}` }));
  const selectedDeck = [...Object.values(finalCards), 'Villager', 'Villager', 'Villager'];
  return {
    players,
    selectedDeck,
    hasCenterWolf: false,
    initialRoles: { ...finalCards },
    currentCards: { ...finalCards },
    centerCards: ['Villager', 'Villager', 'Villager'],
    doppelgangerPlayerId: null,
    doppelgangerCopiedRoleId,
    schedule: buildNightSchedule(selectedDeck),
    currentStepIndex: -1,
    stepResults: {},
    witchPendingPeek: {},
    interactedBeforeAuraSeer: [],
    nightLog: [],
    votes: {},
  };
}

describe('gameEngine - Voting & Winner Resolution', () => {
  it('prevents self-voting and handles all-1-vote no-death scenario', () => {
    const state = createVotingState({ p1: 'Werewolf', p2: 'Seer', p3: 'Villager' });
    expect(castVote(state, 'p1', 'p1').ok).toBe(false);

    castVote(state, 'p1', 'p2');
    castVote(state, 'p2', 'p3');
    castVote(state, 'p3', 'p1');

    const res = resolveVotesAndWinners(state);
    expect(res.players.every((p) => !p.isDead)).toBe(true);
    expect(res.winningFactions).toEqual(['werewolf']);
  });

  it('resolves BodyGuard immunity and kills second-highest voted player (>=2 votes)', () => {
    const state = createVotingState({
      p1: 'Werewolf',
      p2: 'BodyGuard',
      p3: 'Villager',
      p4: 'Seer',
      p5: 'Robber',
    });

    // p1 gets 3 votes (including p2 BodyGuard -> p1 is protected!)
    // p3 gets 2 votes -> p3 dies instead
    castVote(state, 'p2', 'p1');
    castVote(state, 'p4', 'p1');
    castVote(state, 'p5', 'p1');
    castVote(state, 'p1', 'p3');
    castVote(state, 'p3', 'p1'); // wait: give p3 2 votes
    state.votes = {
      p2: 'p1', // BodyGuard protects p1
      p3: 'p1',
      p4: 'p1', // p1 has 3 votes (protected)
      p1: 'p3',
      p5: 'p3', // p3 has 2 votes -> dies
    };

    const res = resolveVotesAndWinners(state);
    const p1 = res.players.find((p) => p.playerId === 'p1')!;
    const p3 = res.players.find((p) => p.playerId === 'p3')!;
    expect(p1.isProtectedByBodyGuard).toBe(true);
    expect(p1.isDead).toBe(false);
    expect(p3.isDead).toBe(true);
    expect(res.winningFactions).toEqual(['werewolf']);
  });

  it('resolves Hunter retaliation and BodyGuard blocking Hunter shot', () => {
    // Hunter dies -> kills Werewolf -> Village wins
    const s1 = createVotingState({ p1: 'Hunter', p2: 'Werewolf', p3: 'Villager', p4: 'Seer' });
    s1.votes = { p2: 'p1', p3: 'p1', p4: 'p1', p1: 'p2' };
    const r1 = resolveVotesAndWinners(s1);
    expect(r1.players.find((p) => p.playerId === 'p1')!.isDead).toBe(true);
    expect(r1.players.find((p) => p.playerId === 'p2')!.isDead).toBe(true);
    expect(r1.players.find((p) => p.playerId === 'p2')!.killedByHunter).toBe(true);
    expect(r1.winningFactions).toEqual(['village']);

    // BodyGuard protects Werewolf -> Hunter shot is blocked!
    const s2 = createVotingState({ p1: 'Hunter', p2: 'Werewolf', p3: 'BodyGuard', p4: 'Seer' });
    s2.votes = { p2: 'p1', p4: 'p1', p1: 'p2', p3: 'p2' };
    const r2 = resolveVotesAndWinners(s2);
    expect(r2.players.find((p) => p.playerId === 'p1')!.isDead).toBe(true);
    expect(r2.players.find((p) => p.playerId === 'p2')!.isDead).toBe(false);
    expect(r2.winningFactions).toEqual(['werewolf']);
  });

  it('handles Tanner solo win and Tanner + Village co-win on tie', () => {
    // Tanner dies alone -> only Tanner wins (Werewolf loses!)
    const s1 = createVotingState({ p1: 'Tanner', p2: 'Werewolf', p3: 'Villager' });
    s1.votes = { p2: 'p1', p3: 'p1', p1: 'p3' };
    const r1 = resolveVotesAndWinners(s1);
    expect(r1.winningFactions).toEqual(['tanner']);

    // Tie: Tanner & Werewolf both get 2 votes -> both die -> Tanner + Village co-win
    const s2 = createVotingState({
      p1: 'Tanner',
      p2: 'Werewolf',
      p3: 'Villager',
      p4: 'Seer',
    });
    s2.votes = { p1: 'p2', p3: 'p2', p2: 'p1', p4: 'p1' };
    const r2 = resolveVotesAndWinners(s2);
    expect(r2.winningFactions.sort()).toEqual(['tanner', 'village']);
  });

  it('handles No-Werewolf games (no death = Village win; Villager death + Minion = Minion win)', () => {
    // All wolves in center, everyone gets 1 vote -> no one dies -> Village wins
    const s1 = createVotingState({ p1: 'Seer', p2: 'Minion', p3: 'Villager' });
    s1.votes = { p1: 'p2', p2: 'p3', p3: 'p1' };
    const r1 = resolveVotesAndWinners(s1);
    expect(r1.winningFactions).toEqual(['village']);

    // All wolves in center, Villager dies while Minion survives -> Werewolf (Minion) wins
    const s2 = createVotingState({ p1: 'Seer', p2: 'Minion', p3: 'Villager' });
    s2.votes = { p1: 'p3', p2: 'p3', p3: 'p1' };
    const r2 = resolveVotesAndWinners(s2);
    expect(r2.winningFactions).toEqual(['werewolf']);

    // All wolves in center, Minion dies -> Village wins
    const s3 = createVotingState({ p1: 'Seer', p2: 'Minion', p3: 'Villager' });
    s3.votes = { p1: 'p2', p3: 'p2', p2: 'p1' };
    const r3 = resolveVotesAndWinners(s3);
    expect(r3.winningFactions).toEqual(['village']);
  });

  it('resolves Doppelgänger card held by another player at endgame', () => {
    // p1 holds physical Doppelgänger card which copied Hunter
    const state = createVotingState(
      { p1: 'Doppelgänger', p2: 'Werewolf', p3: 'Villager' },
      'Hunter'
    );
    state.votes = { p2: 'p1', p3: 'p1', p1: 'p2' };
    const res = resolveVotesAndWinners(state);
    expect(res.players.find((p) => p.playerId === 'p2')!.killedByHunter).toBe(true);
    expect(res.winningFactions).toEqual(['village']);
  });
});
