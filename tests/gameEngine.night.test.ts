import { describe, expect, it } from 'vitest';
import {
  type EngineGameState,
  acknowledgeNightStep,
  applyNightAction,
  buildNightSchedule,
  prepareNightStep,
  resolveStepTimeout,
  stepResultKey,
} from '../src/server/gameEngine';

function createCustomState(
  assignments: Record<string, string>,
  centerCards: string[],
  extraCenterWolf = false
): EngineGameState {
  const players = Object.keys(assignments).map((id) => ({ id, name: `Player_${id}` }));
  const selectedDeck = [...Object.values(assignments), ...centerCards];
  const fullCenter = extraCenterWolf ? [...centerCards, 'Werewolf'] : [...centerCards];
  const doppelgangerPlayerId =
    Object.entries(assignments).find(([, r]) => r === 'Doppelgänger')?.[0] ?? null;

  return {
    players,
    selectedDeck,
    hasCenterWolf: extraCenterWolf,
    initialRoles: { ...assignments },
    currentCards: { ...assignments },
    centerCards: fullCenter,
    doppelgangerPlayerId,
    doppelgangerCopiedRoleId: null,
    schedule: buildNightSchedule(Object.values(assignments)),
    currentStepIndex: -1,
    stepResults: {},
    witchPendingPeek: {},
    interactedBeforeAuraSeer: [],
    nightLog: [],
    votes: {},
  };
}

function goToStep(state: EngineGameState, stepId: string) {
  const idx = state.schedule.findIndex((s) => s.stepId === stepId);
  expect(idx).toBeGreaterThanOrEqual(0);
  prepareNightStep(state, idx);
}

describe('gameEngine - Night Phase', () => {
  it('allows Lone Wolf to peek 1 center card and records AuraSeer interaction', () => {
    const state = createCustomState(
      { p1: 'Werewolf', p2: 'AuraSeer', p3: 'Seer' },
      ['Werewolf', 'Robber', 'Villager']
    );

    goToStep(state, '2');
    const initRes = state.stepResults[stepResultKey('2', 'p1')];
    expect(initRes.isLoneWolf).toBe(true);
    expect(initRes.completed).toBe(false);

    const out = applyNightAction(state, 'p1', { type: 'lone_wolf_peek', centerIndex: 1 });
    expect(out.ok).toBe(true);
    expect(out.result?.revealedCenter).toEqual([{ centerIndex: 1, roleId: 'Robber' }]);

    goToStep(state, '7-C');
    const auraRes = state.stepResults[stepResultKey('7-C', 'p2')];
    expect(auraRes.highlightedPlayers?.map((h) => h.playerId)).toEqual(['p1']);
  });

  it('does NOT trigger Lone Wolf when DreamWolf is in play and shows thumb up', () => {
    const state = createCustomState(
      { p1: 'Werewolf', p2: 'DreamWolf', p3: 'Minion' },
      ['Seer', 'Robber', 'Villager']
    );

    goToStep(state, '2');
    const wolfRes = state.stepResults[stepResultKey('2', 'p1')];
    expect(wolfRes.isLoneWolf).toBe(false);
    expect(wolfRes.completed).toBe(true);
    expect(wolfRes.highlightedPlayers).toEqual([{ playerId: 'p2', kind: 'dream_wolf' }]);

    goToStep(state, '3');
    const minionRes = state.stepResults[stepResultKey('3', 'p3')];
    expect(minionRes.highlightedPlayers).toEqual([
      { playerId: 'p1', kind: 'wolf' },
      { playerId: 'p2', kind: 'dream_wolf' },
    ]);
  });

  it('executes AlphaWerewolf center-wolf swap without exposing converted player to Minion', () => {
    const state = createCustomState(
      { p1: 'AlphaWerewolf', p2: 'Villager', p3: 'Minion' },
      ['Seer', 'Robber', 'Insomniac'],
      true
    );

    goToStep(state, '2-B');
    const alphaOut = applyNightAction(state, 'p1', { type: 'alpha_swap', targetPlayerId: 'p2' });
    expect(alphaOut.ok).toBe(true);
    expect(state.currentCards.p2).toBe('Werewolf');
    expect(state.centerCards[3]).toBe('Villager');

    // Minion at #3 only sees original wolves (p1), not secretly converted p2
    goToStep(state, '3');
    const minionRes = state.stepResults[stepResultKey('3', 'p3')];
    expect(minionRes.highlightedPlayers?.map((h) => h.playerId)).toEqual(['p1']);
  });

  it('handles Robber, Witch (peek + mandatory swap), Troublemaker, AuraSeer, Drunk, Insomniac chain', () => {
    const state = createCustomState(
      {
        p1: 'Werewolf',
        p2: 'Robber',
        p3: 'Witch',
        p4: 'Troublemaker',
        p5: 'AuraSeer',
        p6: 'Drunk',
        p7: 'Insomniac',
      },
      ['Seer', 'Tanner', 'Villager']
    );

    // #6 Robber swaps with p1 (Werewolf) -> p2 becomes Werewolf, p1 becomes Robber
    goToStep(state, '6');
    const robOut = applyNightAction(state, 'p2', { type: 'robber_swap', targetPlayerId: 'p1' });
    expect(robOut.ok).toBe(true);
    expect(state.currentCards.p2).toBe('Werewolf');
    expect(state.currentCards.p1).toBe('Robber');

    // #6-B Witch peeks center[1] (Tanner) -> cannot skip now -> swaps into p7 (Insomniac)
    goToStep(state, '6-B');
    const peekOut = applyNightAction(state, 'p3', { type: 'witch_peek', centerIndex: 1 });
    expect(peekOut.ok).toBe(true);
    expect(peekOut.result?.completed).toBe(false);
    const skipAfterPeek = applyNightAction(state, 'p3', { type: 'witch_skip' });
    expect(skipAfterPeek.ok).toBe(false);
    const swapOut = applyNightAction(state, 'p3', { type: 'witch_swap', targetPlayerId: 'p7' });
    expect(swapOut.ok).toBe(true);
    expect(state.currentCards.p7).toBe('Tanner');
    expect(state.centerCards[1]).toBe('Insomniac');

    // #7 Troublemaker swaps p1 and p6
    goToStep(state, '7');
    const tmOut = applyNightAction(state, 'p4', {
      type: 'troublemaker_swap',
      targetPlayerIds: ['p1', 'p6'],
    });
    expect(tmOut.ok).toBe(true);
    expect(state.currentCards.p1).toBe('Drunk');
    expect(state.currentCards.p6).toBe('Robber');

    // #7-C AuraSeer sees p2 (Robber), p3 (Witch), p4 (Troublemaker) — NOT p1, p6 (after), p7 (after)
    goToStep(state, '7-C');
    const auraRes = state.stepResults[stepResultKey('7-C', 'p5')];
    expect(auraRes.highlightedPlayers?.map((h) => h.playerId).sort()).toEqual(['p2', 'p3', 'p4']);

    // #8 Drunk (p6) swaps with center[0] (Seer) without viewing
    goToStep(state, '8');
    const drunkOut = applyNightAction(state, 'p6', { type: 'drunk_swap', centerIndex: 0 });
    expect(drunkOut.ok).toBe(true);
    expect(state.currentCards.p6).toBe('Seer');
    expect(state.centerCards[0]).toBe('Robber');

    // #9 Insomniac (p7) sees Tanner (from Witch swap)
    goToStep(state, '9');
    const insRes = state.stepResults[stepResultKey('9', 'p7')];
    expect(insRes.revealedPlayers).toEqual([{ playerId: 'p7', roleId: 'Tanner' }]);
  });

  it('does NOT trigger AuraSeer when Witch skips', () => {
    const state = createCustomState(
      { p1: 'Werewolf', p2: 'Witch', p3: 'AuraSeer' },
      ['Werewolf', 'Seer', 'Villager']
    );

    goToStep(state, '6-B');
    const skipOut = applyNightAction(state, 'p2', { type: 'witch_skip' });
    expect(skipOut.ok).toBe(true);

    goToStep(state, '7-C');
    const auraRes = state.stepResults[stepResultKey('7-C', 'p3')];
    expect(auraRes.highlightedPlayers).toEqual([]);
  });

  it('handles Doppelgänger instant copy (Robber) and delayed copy (Insomniac #9a)', () => {
    // Case A: Doppelgänger copies Robber -> acts immediately in #1
    const s1 = createCustomState(
      { p1: 'Doppelgänger', p2: 'Robber', p3: 'Werewolf' },
      ['Seer', 'Villager', 'Drunk']
    );
    goToStep(s1, '1');
    const copyOut = applyNightAction(s1, 'p1', { type: 'doppelganger_copy', targetPlayerId: 'p2' });
    expect(copyOut.ok).toBe(true);
    expect(copyOut.result?.doppelgangerFollowUpAction).toBe('robber_swap');
    expect(copyOut.result?.completed).toBe(false);

    const instantRob = applyNightAction(s1, 'p1', { type: 'robber_swap', targetPlayerId: 'p3' });
    expect(instantRob.ok).toBe(true);
    expect(s1.currentCards.p1).toBe('Werewolf');
    expect(s1.currentCards.p3).toBe('Doppelgänger');

    // Case B: Doppelgänger copies Insomniac -> wakes at #9a
    const s2 = createCustomState(
      { p1: 'Doppelgänger', p2: 'Insomniac', p3: 'Werewolf' },
      ['Seer', 'Villager', 'Drunk']
    );
    goToStep(s2, '1');
    const copyIns = applyNightAction(s2, 'p1', { type: 'doppelganger_copy', targetPlayerId: 'p2' });
    expect(copyIns.ok).toBe(true);
    expect(copyIns.result?.completed).toBe(true);

    goToStep(s2, '9a');
    const res9a = s2.stepResults[stepResultKey('9a', 'p1')];
    expect(res9a.revealedPlayers).toEqual([{ playerId: 'p1', roleId: 'Doppelgänger' }]);
  });

  it('auto-completes Drunk and post-peek Witch on step timeout', () => {
    const state = createCustomState(
      { p1: 'Werewolf', p2: 'Witch', p3: 'Drunk' },
      ['Seer', 'Villager', 'Tanner']
    );

    goToStep(state, '6-B');
    applyNightAction(state, 'p2', { type: 'witch_peek', centerIndex: 0 });
    // Witch times out before choosing a player
    resolveStepTimeout(state, () => 0); // picks players[0] = p1
    expect(state.currentCards.p1).toBe('Seer');
    expect(state.centerCards[0]).toBe('Werewolf');

    goToStep(state, '8');
    // Drunk times out without choosing a center card
    resolveStepTimeout(state, () => 0.99); // picks centerIndex 2 (Tanner)
    expect(state.currentCards.p3).toBe('Tanner');
    expect(state.centerCards[2]).toBe('Drunk');
  });

  it('excludes undealt center roles from the night schedule', () => {
    // Only Werewolf, Seer, Villager are dealt; Robber, Troublemaker, Insomniac are in center
    const state = createCustomState(
      { p1: 'Werewolf', p2: 'Seer', p3: 'Villager' },
      ['Robber', 'Troublemaker', 'Insomniac']
    );
    expect(state.schedule.map((s) => s.stepId)).toEqual(['2', '5']);
  });

  it('allows EVERY waking role (including Lone Wolf skip) to complete and acknowledge night:done without waiting for timeout', () => {
    // 1. Lone Wolf optional skip
    const loneState = createCustomState(
      { p1: 'Werewolf', p2: 'Villager', p3: 'Hunter' },
      ['Seer', 'Robber', 'Drunk']
    );
    goToStep(loneState, '2');
    expect(applyNightAction(loneState, 'p1', { type: 'lone_wolf_skip' }).ok).toBe(true);
    expect(acknowledgeNightStep(loneState, 'p1').ok).toBe(true);

    // 2. All 15 waking roles in one comprehensive sweep
    const full = createCustomState(
      {
        d: 'Doppelgänger',
        aw: 'AlphaWerewolf',
        mw: 'MysticWolf',
        mi: 'Minion',
        m1: 'Mason',
        m2: 'Mason',
        se: 'Seer',
        as: 'ApprenticeSeer',
        rb: 'Robber',
        wi: 'Witch',
        tm: 'Troublemaker',
        au: 'AuraSeer',
        dr: 'Drunk',
        in: 'Insomniac',
      },
      ['Villager', 'Hunter', 'Tanner'],
      true
    );

    // #1 Doppelgänger copies Villager (passive) -> done
    goToStep(full, '1');
    expect(applyNightAction(full, 'd', { type: 'doppelganger_copy', targetPlayerId: 'm1' }).ok).toBe(true);
    expect(acknowledgeNightStep(full, 'd').ok).toBe(true);

    // #2 Wolves (aw, mw) -> already completed on prepare -> both done
    goToStep(full, '2');
    expect(acknowledgeNightStep(full, 'aw').ok).toBe(true);
    expect(acknowledgeNightStep(full, 'mw').ok).toBe(true);

    // #2-B AlphaWerewolf
    goToStep(full, '2-B');
    expect(applyNightAction(full, 'aw', { type: 'alpha_swap', targetPlayerId: 'm1' }).ok).toBe(true);
    expect(acknowledgeNightStep(full, 'aw').ok).toBe(true);

    // #2-C MysticWolf
    goToStep(full, '2-C');
    expect(applyNightAction(full, 'mw', { type: 'mystic_peek', targetPlayerId: 'se' }).ok).toBe(true);
    expect(acknowledgeNightStep(full, 'mw').ok).toBe(true);

    // #3 Minion
    goToStep(full, '3');
    expect(acknowledgeNightStep(full, 'mi').ok).toBe(true);

    // #4 Mason (+ Doppel-Mason)
    goToStep(full, '4');
    expect(acknowledgeNightStep(full, 'm1').ok).toBe(true);
    expect(acknowledgeNightStep(full, 'm2').ok).toBe(true);
    expect(acknowledgeNightStep(full, 'd').ok).toBe(true);

    // #5 Seer
    goToStep(full, '5');
    expect(applyNightAction(full, 'se', { type: 'seer_peek_player', targetPlayerId: 'rb' }).ok).toBe(true);
    expect(acknowledgeNightStep(full, 'se').ok).toBe(true);

    // #5-B ApprenticeSeer
    goToStep(full, '5-B');
    expect(applyNightAction(full, 'as', { type: 'apprentice_seer_peek', centerIndex: 0 }).ok).toBe(true);
    expect(acknowledgeNightStep(full, 'as').ok).toBe(true);

    // #6 Robber
    goToStep(full, '6');
    expect(applyNightAction(full, 'rb', { type: 'robber_swap', targetPlayerId: 'dr' }).ok).toBe(true);
    expect(acknowledgeNightStep(full, 'rb').ok).toBe(true);

    // #6-B Witch
    goToStep(full, '6-B');
    expect(applyNightAction(full, 'wi', { type: 'witch_skip' }).ok).toBe(true);
    expect(acknowledgeNightStep(full, 'wi').ok).toBe(true);

    // #7 Troublemaker
    goToStep(full, '7');
    expect(applyNightAction(full, 'tm', { type: 'troublemaker_swap', targetPlayerIds: ['m1', 'm2'] }).ok).toBe(true);
    expect(acknowledgeNightStep(full, 'tm').ok).toBe(true);

    // #7-C AuraSeer
    goToStep(full, '7-C');
    expect(acknowledgeNightStep(full, 'au').ok).toBe(true);

    // #8 Drunk
    goToStep(full, '8');
    expect(applyNightAction(full, 'dr', { type: 'drunk_swap', centerIndex: 1 }).ok).toBe(true);
    expect(acknowledgeNightStep(full, 'dr').ok).toBe(true);

    // #9 Insomniac
    goToStep(full, '9');
    expect(acknowledgeNightStep(full, 'in').ok).toBe(true);
  });
});
