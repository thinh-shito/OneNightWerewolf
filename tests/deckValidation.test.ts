import { describe, expect, it } from 'vitest';
import { getRecommendedDeck, validateDeck } from '../src/shared/deckValidation';
import { RECOMMENDED_DECKS, ROLES_REGISTRY } from '../src/shared/roles.registry';

describe('deckValidation', () => {
  it('contains all 19 canonical roles in registry', () => {
    expect(ROLES_REGISTRY).toHaveLength(19);
  });

  it('validates all recommended presets for 3 to 10 players', () => {
    for (let n = 3; n <= 10; n++) {
      const preset = getRecommendedDeck(n);
      const res = validateDeck(preset, n);
      expect(res.valid, `Preset for ${n} players failed: ${JSON.stringify(res.issues)}`).toBe(true);
      expect(preset.length).toBe(n + 3);
      expect(RECOMMENDED_DECKS[n]).toBeDefined();
    }
  });

  it('rejects deck when total cards != N + 3', () => {
    const res = validateDeck(['Werewolf', 'Seer', 'Robber', 'Villager'], 3);
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.code === 'CARD_COUNT')).toBe(true);
  });

  it('rejects deck with zero Werewolf cards', () => {
    const res = validateDeck(
      ['Minion', 'Seer', 'Robber', 'Troublemaker', 'Drunk', 'Insomniac'],
      3
    );
    expect(res.valid).toBe(false);
    expect(res.issues.some((i) => i.code === 'NO_WOLF')).toBe(true);
  });

  it('enforces Mason strict pair rule (0 or 2 copies only)', () => {
    const resOdd = validateDeck(
      ['Werewolf', 'Mason', 'Seer', 'Robber', 'Troublemaker', 'Insomniac'],
      3
    );
    expect(resOdd.valid).toBe(false);
    expect(resOdd.issues.some((i) => i.code === 'STEP_COPIES')).toBe(true);

    const resPair = validateDeck(
      ['Werewolf', 'Mason', 'Mason', 'Seer', 'Robber', 'Insomniac'],
      3
    );
    expect(resPair.valid).toBe(true);
  });

  it('flags hasCenterWolf when AlphaWerewolf is included', () => {
    const res = validateDeck(
      ['AlphaWerewolf', 'Seer', 'Robber', 'Troublemaker', 'Drunk', 'Insomniac'],
      3
    );
    expect(res.valid).toBe(true);
    expect(res.hasCenterWolf).toBe(true);
  });
});
