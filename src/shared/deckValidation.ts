import { ROLES_BY_ID, RECOMMENDED_DECKS } from './roles.registry';

export interface DeckValidationIssue {
  code:
    | 'PLAYER_COUNT'
    | 'CARD_COUNT'
    | 'NO_WOLF'
    | 'INVALID_ROLE'
    | 'STEP_COPIES'
    | 'COPY_BOUNDS';
  messageVi: string;
}

export interface DeckValidationResult {
  valid: boolean;
  requiredCards: number;
  selectedCount: number;
  wolfCount: number;
  hasCenterWolf: boolean;
  issues: DeckValidationIssue[];
}

export function validateDeck(selectedDeck: string[], playerCount: number): DeckValidationResult {
  const issues: DeckValidationIssue[] = [];
  const requiredCards = playerCount + 3;

  if (playerCount < 3 || playerCount > 10) {
    issues.push({
      code: 'PLAYER_COUNT',
      messageVi: 'Cần từ 3 đến 10 người chơi để bắt đầu ván đấu.',
    });
  }

  const counts = new Map<string, number>();
  let wolfCount = 0;
  let hasCenterWolf = false;

  for (const roleId of selectedDeck) {
    const def = ROLES_BY_ID[roleId];
    if (!def) {
      issues.push({
        code: 'INVALID_ROLE',
        messageVi: `Nhân vật không hợp lệ: ${roleId}`,
      });
      continue;
    }
    counts.set(roleId, (counts.get(roleId) ?? 0) + 1);
    if (def.isWerewolfCard) {
      wolfCount += 1;
    }
    if (def.requiresCenterWolf) {
      hasCenterWolf = true;
    }
  }

  if (selectedDeck.length !== requiredCards) {
    issues.push({
      code: 'CARD_COUNT',
      messageVi: `Tổng số thẻ phải bằng đúng ${requiredCards} lá (${playerCount} người + 3 lá giữa bàn). Hiện có ${selectedDeck.length}/${requiredCards} lá.`,
    });
  }

  if (wolfCount < 1) {
    issues.push({
      code: 'NO_WOLF',
      messageVi: 'Bộ bài phải có ít nhất 1 thẻ thuộc phe Ma Sói.',
    });
  }

  for (const [roleId, count] of counts.entries()) {
    const def = ROLES_BY_ID[roleId];
    if (!def) continue;

    if (count < def.minCopies || count > def.maxCopies) {
      issues.push({
        code: 'COPY_BOUNDS',
        messageVi: `${def.nameVi} chỉ được chọn tối đa ${def.maxCopies} lá (hiện có ${count}).`,
      });
    }

    if (def.stepCopies > 1 && count % def.stepCopies !== 0) {
      issues.push({
        code: 'STEP_COPIES',
        messageVi: `${def.nameVi} bắt buộc phải chọn đủ bộ ${def.stepCopies} lá.`,
      });
    }
  }

  return {
    valid: issues.length === 0,
    requiredCards,
    selectedCount: selectedDeck.length,
    wolfCount,
    hasCenterWolf,
    issues,
  };
}

export function getRecommendedDeck(playerCount: number): string[] {
  const clamped = Math.max(3, Math.min(10, playerCount));
  return [...(RECOMMENDED_DECKS[clamped] ?? RECOMMENDED_DECKS[5])];
}
