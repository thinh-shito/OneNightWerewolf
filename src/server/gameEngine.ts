import {
  NIGHT_STEP_LABELS_VI,
  NIGHT_STEP_ORDER,
  ROLES_BY_ID,
  getRoleById,
} from '../shared/roles.registry';
import type {
  EndgamePlayerReveal,
  EndgameResult,
  Faction,
  HighlightedPlayerInfo,
  NightActionPayload,
  NightActionType,
  NightLogEntry,
  NightPersonalResult,
  NightScheduleItem,
  NightStepId,
} from '../shared/types';

export interface EnginePlayerRef {
  id: string;
  name: string;
}

export interface EngineGameState {
  players: EnginePlayerRef[];
  selectedDeck: string[];
  hasCenterWolf: boolean;
  initialRoles: Record<string, string>;
  currentCards: Record<string, string>;
  centerCards: string[];
  doppelgangerPlayerId: string | null;
  doppelgangerCopiedRoleId: string | null;
  schedule: NightScheduleItem[];
  currentStepIndex: number;
  stepResults: Record<string, NightPersonalResult>;
  witchPendingPeek: Record<string, number>;
  interactedBeforeAuraSeer: string[];
  nightLog: NightLogEntry[];
  votes: Record<string, string>;
}

export function stepResultKey(stepId: NightStepId, playerId: string): string {
  return `${stepId}:${playerId}`;
}

export function buildNightSchedule(
  dealtRoles: string[],
  doppelgangerCopiedRoleId: string | null = null
): NightScheduleItem[] {
  const dealtSet = new Set(dealtRoles);
  const activeSteps = new Set<NightStepId>();

  for (const roleId of dealtSet) {
    const def = ROLES_BY_ID[roleId];
    if (!def) continue;
    for (const step of def.wakeSteps) {
      activeSteps.add(step);
    }
  }

  // Only include Doppelgänger delayed steps when Doppelgänger actually copied that role
  if (dealtSet.has('Doppelgänger') && doppelgangerCopiedRoleId) {
    const copiedDef = ROLES_BY_ID[doppelgangerCopiedRoleId];
    if (copiedDef?.wakesWithWolves) {
      activeSteps.add('2');
    }
    if (doppelgangerCopiedRoleId === 'Mason') {
      activeSteps.add('4');
    }
    if (doppelgangerCopiedRoleId === 'AuraSeer') {
      activeSteps.add('7-C2');
    }
    if (doppelgangerCopiedRoleId === 'Insomniac') {
      activeSteps.add('9a');
    }
  }

  return NIGHT_STEP_ORDER.filter((s) => activeSteps.has(s)).map((stepId) => ({
    stepId,
    roleId: NIGHT_STEP_LABELS_VI[stepId].roleId,
    labelVi: NIGHT_STEP_LABELS_VI[stepId].labelVi,
  }));
}

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function dealGame(
  players: EnginePlayerRef[],
  selectedDeck: string[],
  rng: () => number = Math.random
): EngineGameState {
  if (selectedDeck.length !== players.length + 3) {
    throw new Error(
      `Deck size (${selectedDeck.length}) must equal players.length + 3 (${players.length + 3})`
    );
  }

  const shuffled = shuffleArray(selectedDeck, rng);
  const initialRoles: Record<string, string> = {};
  const currentCards: Record<string, string> = {};
  let doppelgangerPlayerId: string | null = null;

  players.forEach((p, idx) => {
    const roleId = shuffled[idx];
    initialRoles[p.id] = roleId;
    currentCards[p.id] = roleId;
    if (roleId === 'Doppelgänger') {
      doppelgangerPlayerId = p.id;
    }
  });

  const centerCards = shuffled.slice(players.length, players.length + 3);
  const hasCenterWolf = selectedDeck.includes('AlphaWerewolf');
  if (hasCenterWolf) {
    centerCards.push('Werewolf'); // Index 3: 4th Center Werewolf
  }

  const schedule = buildNightSchedule(Object.values(initialRoles));

  return {
    players: players.map((p) => ({ id: p.id, name: p.name })),
    selectedDeck: [...selectedDeck],
    hasCenterWolf,
    initialRoles,
    currentCards,
    centerCards,
    doppelgangerPlayerId,
    doppelgangerCopiedRoleId: null,
    schedule,
    currentStepIndex: -1,
    stepResults: {},
    witchPendingPeek: {},
    interactedBeforeAuraSeer: [],
    nightLog: [],
    votes: {},
  };
}

function getPlayerName(state: EngineGameState, playerId: string): string {
  return state.players.find((p) => p.id === playerId)?.name ?? playerId;
}

function recordAuraInteraction(state: EngineGameState, playerId: string): void {
  const currentStep = state.schedule[state.currentStepIndex]?.stepId;
  // AuraSeer is at #7-C; only record interactions strictly before #7-C
  const auraIdx = NIGHT_STEP_ORDER.indexOf('7-C');
  const curIdx = currentStep ? NIGHT_STEP_ORDER.indexOf(currentStep) : -1;
  if (curIdx >= 0 && curIdx < auraIdx) {
    if (!state.interactedBeforeAuraSeer.includes(playerId)) {
      state.interactedBeforeAuraSeer.push(playerId);
    }
  }
}

export function isOriginalWerewolf(state: EngineGameState, playerId: string): boolean {
  const init = state.initialRoles[playerId];
  if (!init) return false;
  if (init === 'Doppelgänger') {
    const copied = state.doppelgangerCopiedRoleId;
    return copied ? Boolean(ROLES_BY_ID[copied]?.isWerewolfCard) : false;
  }
  return Boolean(ROLES_BY_ID[init]?.isWerewolfCard);
}

export function isWakingWerewolf(state: EngineGameState, playerId: string): boolean {
  const init = state.initialRoles[playerId];
  if (!init) return false;
  if (init === 'Doppelgänger') {
    const copied = state.doppelgangerCopiedRoleId;
    return copied ? Boolean(ROLES_BY_ID[copied]?.wakesWithWolves) : false;
  }
  return Boolean(ROLES_BY_ID[init]?.wakesWithWolves);
}

export function isOriginalDreamWolf(state: EngineGameState, playerId: string): boolean {
  const init = state.initialRoles[playerId];
  if (init === 'DreamWolf') return true;
  if (init === 'Doppelgänger' && state.doppelgangerCopiedRoleId === 'DreamWolf') return true;
  return false;
}

export function getEffectiveFinalRoleId(state: EngineGameState, playerId: string): string {
  const card = state.currentCards[playerId];
  if (card === 'Doppelgänger' && state.doppelgangerCopiedRoleId) {
    return state.doppelgangerCopiedRoleId;
  }
  return card;
}

export function getActiveActorsForStep(state: EngineGameState, stepId: NightStepId): string[] {
  const actors: string[] = [];
  for (const p of state.players) {
    const init = state.initialRoles[p.id];
    switch (stepId) {
      case '1':
        if (init === 'Doppelgänger') actors.push(p.id);
        break;
      case '2':
        if (isWakingWerewolf(state, p.id)) actors.push(p.id);
        break;
      case '2-B':
        if (init === 'AlphaWerewolf') actors.push(p.id);
        break;
      case '2-C':
        if (init === 'MysticWolf') actors.push(p.id);
        break;
      case '3':
        if (init === 'Minion') actors.push(p.id);
        break;
      case '4':
        if (init === 'Mason' || (init === 'Doppelgänger' && state.doppelgangerCopiedRoleId === 'Mason')) {
          actors.push(p.id);
        }
        break;
      case '5':
        if (init === 'Seer') actors.push(p.id);
        break;
      case '5-B':
        if (init === 'ApprenticeSeer') actors.push(p.id);
        break;
      case '6':
        if (init === 'Robber') actors.push(p.id);
        break;
      case '6-B':
        if (init === 'Witch') actors.push(p.id);
        break;
      case '7':
        if (init === 'Troublemaker') actors.push(p.id);
        break;
      case '7-C':
        if (init === 'AuraSeer') actors.push(p.id);
        break;
      case '7-C2':
        if (init === 'Doppelgänger' && state.doppelgangerCopiedRoleId === 'AuraSeer') {
          actors.push(p.id);
        }
        break;
      case '8':
        if (init === 'Drunk') actors.push(p.id);
        break;
      case '9':
        if (init === 'Insomniac') actors.push(p.id);
        break;
      case '9a':
        if (init === 'Doppelgänger' && state.doppelgangerCopiedRoleId === 'Insomniac') {
          actors.push(p.id);
        }
        break;
    }
  }
  return actors;
}

export function getActionTypeForStep(
  state: EngineGameState,
  stepId: NightStepId,
  playerId: string
): NightActionType {
  if (stepId === '1') {
    const existing = state.stepResults[stepResultKey('1', playerId)];
    if (existing?.doppelgangerFollowUpAction) {
      return existing.doppelgangerFollowUpAction;
    }
    return 'doppelganger_copy';
  }
  const map: Record<Exclude<NightStepId, '1'>, NightActionType> = {
    '2': 'werewolf_pack',
    '2-B': 'alpha_swap',
    '2-C': 'mystic_peek',
    '3': 'minion_peek',
    '4': 'mason_pack',
    '5': 'seer_peek',
    '5-B': 'apprentice_seer_peek',
    '6': 'robber_swap',
    '6-B': 'witch_swap',
    '7': 'troublemaker_swap',
    '7-C': 'aura_seer_peek',
    '7-C2': 'aura_seer_peek',
    '8': 'drunk_swap',
    '9': 'insomniac_peek',
    '9a': 'insomniac_peek',
  };
  return map[stepId];
}

function buildWolvesHighlight(state: EngineGameState, excludePlayerId?: string): HighlightedPlayerInfo[] {
  const list: HighlightedPlayerInfo[] = [];
  for (const p of state.players) {
    if (p.id === excludePlayerId) continue;
    if (isWakingWerewolf(state, p.id)) {
      list.push({ playerId: p.id, kind: 'wolf' });
    } else if (isOriginalDreamWolf(state, p.id)) {
      list.push({ playerId: p.id, kind: 'dream_wolf' });
    }
  }
  return list;
}

export function prepareNightStep(state: EngineGameState, stepIndex: number): void {
  state.currentStepIndex = stepIndex;
  const item = state.schedule[stepIndex];
  if (!item) return;

  const { stepId, labelVi } = item;
  const actors = getActiveActorsForStep(state, stepId);

  if (stepId === '2') {
    const dreamWolves = state.players.filter((p) => isOriginalDreamWolf(state, p.id));
    const isLoneWolf = actors.length === 1 && dreamWolves.length === 0;

    for (const actorId of actors) {
      const others = buildWolvesHighlight(state, actorId);
      const summaryVi = isLoneWolf
        ? 'Bạn là Ma Sói duy nhất đêm nay! Bạn có thể chọn xem 1 lá bài ở giữa bàn.'
        : `Đồng đội Ma Sói của bạn: ${others
            .map((h) =>
              h.kind === 'dream_wolf'
                ? `${getPlayerName(state, h.playerId)} (👍 Sói Mộng Mơ)`
                : getPlayerName(state, h.playerId)
            )
            .join(', ')}.`;

      state.stepResults[stepResultKey(stepId, actorId)] = {
        stepId,
        actionType: 'werewolf_pack',
        summaryVi,
        highlightedPlayers: others,
        isLoneWolf,
        completed: !isLoneWolf,
      };
    }

    if (actors.length > 0 && !isLoneWolf) {
      const names = actors.map((id) => getPlayerName(state, id)).join(', ');
      const dreamNames = dreamWolves.map((p) => `${p.name} (👍)`).join(', ');
      state.nightLog.push({
        stepId,
        stepLabelVi: labelVi,
        messageVi: dreamNames
          ? `${names} nhận diện nhau · thấy ${dreamNames}.`
          : `${names} thức dậy nhận diện nhau.`,
        tokens: [
          { kind: 'card', roleId: 'Werewolf' },
          { kind: 'player', name: names },
          {
            kind: 'text',
            text: dreamNames ? `nhận diện nhau · thấy ${dreamNames}` : 'nhận diện nhau',
          },
        ],
      });
    }
    return;
  }

  if (stepId === '2-B') {
    for (const actorId of actors) {
      const eligible = state.players
        .filter((p) => p.id !== actorId && !isOriginalWerewolf(state, p.id))
        .map((p) => p.id);

      if (eligible.length === 0) {
        state.stepResults[stepResultKey(stepId, actorId)] = {
          stepId,
          actionType: 'alpha_swap',
          summaryVi: 'Không có người chơi nào ngoài phe Sói để tráo bài.',
          eligibleTargetIds: [],
          completed: true,
        };
      } else {
        state.stepResults[stepResultKey(stepId, actorId)] = {
          stepId,
          actionType: 'alpha_swap',
          summaryVi: 'Chọn 1 người chơi không phải Sói để tráo bài của họ với lá Sói Trung Tâm.',
          eligibleTargetIds: eligible,
          completed: false,
        };
      }
    }
    return;
  }

  if (stepId === '3') {
    for (const actorId of actors) {
      const wolves = buildWolvesHighlight(state, actorId);
      const summaryVi =
        wolves.length === 0
          ? 'Không có Ma Sói nào trên tay người chơi (tất cả Ma Sói đang nằm giữa bàn!).'
          : `Danh sách Ma Sói: ${wolves
              .map((h) =>
                h.kind === 'dream_wolf'
                  ? `${getPlayerName(state, h.playerId)} (👍 Sói Mộng Mơ)`
                  : getPlayerName(state, h.playerId)
              )
              .join(', ')}.`;

      state.stepResults[stepResultKey(stepId, actorId)] = {
        stepId,
        actionType: 'minion_peek',
        summaryVi,
        highlightedPlayers: wolves,
        completed: true,
      };
      state.nightLog.push({
        stepId,
        stepLabelVi: labelVi,
        actorId,
        messageVi:
          wolves.length > 0
            ? `${getPlayerName(state, actorId)} thấy bầy Sói: ${wolves
                .map((h) => getPlayerName(state, h.playerId))
                .join(', ')}.`
            : `${getPlayerName(state, actorId)} không thấy Ma Sói nào trên bàn.`,
        tokens: [
          { kind: 'card', roleId: 'Minion' },
          { kind: 'player', name: getPlayerName(state, actorId) },
          {
            kind: 'text',
            text:
              wolves.length > 0
                ? `thấy Sói: ${wolves.map((h) => getPlayerName(state, h.playerId)).join(', ')}`
                : 'không thấy Sói nào',
          },
        ],
      });
    }
    return;
  }

  if (stepId === '4') {
    for (const actorId of actors) {
      const otherMasons: HighlightedPlayerInfo[] = actors
        .filter((id) => id !== actorId)
        .map((id) => ({ playerId: id, kind: 'mason' }));

      const summaryVi =
        otherMasons.length > 0
          ? `Thợ Xây đồng hành cùng bạn: ${otherMasons
              .map((h) => getPlayerName(state, h.playerId))
              .join(', ')}.`
          : 'Không có Thợ Xây nào khác thức dậy (lá Thợ Xây còn lại đang ở giữa bàn).';

      state.stepResults[stepResultKey(stepId, actorId)] = {
        stepId,
        actionType: 'mason_pack',
        summaryVi,
        highlightedPlayers: otherMasons,
        completed: true,
      };
    }
    if (actors.length > 0) {
      state.nightLog.push({
        stepId,
        stepLabelVi: labelVi,
        messageVi:
          actors.length > 1
            ? `${actors.map((id) => getPlayerName(state, id)).join(' ↔ ')} nhận diện nhau.`
            : `${getPlayerName(state, actors[0])} thức dậy một mình.`,
        tokens: [
          { kind: 'card', roleId: 'Mason' },
          {
            kind: 'player',
            name: actors.map((id) => getPlayerName(state, id)).join(' · '),
          },
          { kind: 'text', text: actors.length > 1 ? 'nhận diện nhau' : 'dậy một mình' },
        ],
      });
    }
    return;
  }

  if (stepId === '7-C' || stepId === '7-C2') {
    for (const actorId of actors) {
      const thumbs: HighlightedPlayerInfo[] = state.interactedBeforeAuraSeer
        .filter((id) => id !== actorId)
        .map((id) => ({ playerId: id, kind: 'aura_thumb' }));

      const summaryVi =
        thumbs.length > 0
          ? `Những người đã xem hoặc di chuyển bài (👍): ${thumbs
              .map((h) => getPlayerName(state, h.playerId))
              .join(', ')}.`
          : 'Chưa có người chơi nào khác xem hoặc di chuyển bài trong đêm nay.';

      state.stepResults[stepResultKey(stepId, actorId)] = {
        stepId,
        actionType: 'aura_seer_peek',
        summaryVi,
        highlightedPlayers: thumbs,
        completed: true,
      };
      state.nightLog.push({
        stepId,
        stepLabelVi: labelVi,
        actorId,
        messageVi: `${getPlayerName(state, actorId)} thấy 👍 từ: ${
          thumbs.length > 0 ? thumbs.map((h) => getPlayerName(state, h.playerId)).join(', ') : 'không ai'
        }.`,
        tokens: [
          { kind: 'card', roleId: stepId === '7-C2' ? 'Doppelgänger' : 'AuraSeer' },
          { kind: 'player', name: getPlayerName(state, actorId) },
          {
            kind: 'text',
            text:
              thumbs.length > 0
                ? `thấy 👍 ${thumbs.map((h) => getPlayerName(state, h.playerId)).join(', ')}`
                : 'không thấy 👍',
          },
        ],
      });
    }
    return;
  }

  if (stepId === '9' || stepId === '9a') {
    for (const actorId of actors) {
      const currentCard = state.currentCards[actorId];
      const cardDef = getRoleById(currentCard);
      state.stepResults[stepResultKey(stepId, actorId)] = {
        stepId,
        actionType: 'insomniac_peek',
        summaryVi: `Lá bài hiện tại trước mặt bạn là: ${cardDef.nameVi}.`,
        revealedPlayers: [{ playerId: actorId, roleId: currentCard }],
        completed: true,
      };
      state.nightLog.push({
        stepId,
        stepLabelVi: labelVi,
        actorId,
        messageVi: `${getPlayerName(state, actorId)} xem lại bài → ${cardDef.nameVi}.`,
        tokens: [
          { kind: 'card', roleId: stepId === '9a' ? 'Doppelgänger' : 'Insomniac' },
          { kind: 'player', name: getPlayerName(state, actorId) },
          { kind: 'text', text: 'xem lại thấy' },
          { kind: 'card', roleId: currentCard },
        ],
      });
    }
    return;
  }
}

export interface NightActionOutcome {
  ok: boolean;
  errorVi?: string;
  result?: NightPersonalResult;
}

export function applyNightAction(
  state: EngineGameState,
  playerId: string,
  payload: NightActionPayload
): NightActionOutcome {
  const item = state.schedule[state.currentStepIndex];
  if (!item) {
    return { ok: false, errorVi: 'Không ở trong lượt ban đêm hợp lệ.' };
  }
  const { stepId, labelVi } = item;
  const actors = getActiveActorsForStep(state, stepId);
  if (!actors.includes(playerId)) {
    return { ok: false, errorVi: 'Hiện chưa phải lượt hành động của bạn.' };
  }

  const key = stepResultKey(stepId, playerId);
  const existing = state.stepResults[key];
  if (existing?.completed) {
    return { ok: false, errorVi: 'Bạn đã hoàn thành hành động trong lượt này.' };
  }

  const expectedAction = getActionTypeForStep(state, stepId, playerId);
  const actorName = getPlayerName(state, playerId);

  // 1. Doppelgänger initial copy
  if (stepId === '1' && expectedAction === 'doppelganger_copy') {
    if (payload.type !== 'doppelganger_copy') {
      return { ok: false, errorVi: 'Hành động không hợp lệ cho Kẻ Nhân Bản.' };
    }
    if (payload.targetPlayerId === playerId || !state.currentCards[payload.targetPlayerId]) {
      return { ok: false, errorVi: 'Hãy chọn 1 người chơi khác hợp lệ.' };
    }

    const copiedRoleId = state.currentCards[payload.targetPlayerId];
    const copiedDef = getRoleById(copiedRoleId);
    state.doppelgangerCopiedRoleId = copiedRoleId;
    state.schedule = buildNightSchedule(Object.values(state.initialRoles), copiedRoleId);
    recordAuraInteraction(state, playerId);

    state.nightLog.push({
      stepId,
      stepLabelVi: labelVi,
      actorId: playerId,
      messageVi: `${actorName} sao chép ${getPlayerName(state, payload.targetPlayerId)} → ${copiedDef.nameVi}.`,
      tokens: [
        { kind: 'card', roleId: 'Doppelgänger' },
        { kind: 'player', name: actorName },
        { kind: 'text', text: 'sao chép' },
        { kind: 'card', roleId: copiedRoleId },
        { kind: 'player', name: getPlayerName(state, payload.targetPlayerId) },
      ],
    });

    // If copied Minion, immediately show wolves and complete
    if (copiedRoleId === 'Minion') {
      const wolves = buildWolvesHighlight(state, playerId);
      const res: NightPersonalResult = {
        stepId,
        actionType: 'minion_peek',
        summaryVi:
          wolves.length > 0
            ? `Bạn đã sao chép Tay Sai! Danh sách Ma Sói: ${wolves
                .map((h) => getPlayerName(state, h.playerId))
                .join(', ')}.`
            : 'Bạn đã sao chép Tay Sai! Không có Ma Sói nào trên tay người chơi.',
        revealedPlayers: [{ playerId: payload.targetPlayerId, roleId: copiedRoleId }],
        highlightedPlayers: wolves,
        doppelgangerCopiedRoleId: copiedRoleId,
        doppelgangerFollowUpAction: null,
        completed: true,
      };
      state.stepResults[key] = res;
      return { ok: true, result: res };
    }

    // If copied an instant-action role, transition directly to its follow-up action in step #1
    if (copiedDef.doppelgangerInstantAction && copiedDef.nightActionType !== 'none') {
      let eligibleTargetIds: string[] | undefined;
      if (copiedDef.nightActionType === 'alpha_swap') {
        eligibleTargetIds = state.players
          .filter((p) => p.id !== playerId && !isOriginalWerewolf(state, p.id))
          .map((p) => p.id);
      }

      const canAct = eligibleTargetIds ? eligibleTargetIds.length > 0 : true;
      const res: NightPersonalResult = {
        stepId,
        actionType: copiedDef.nightActionType,
        summaryVi: canAct
          ? `Bạn đã sao chép ${copiedDef.nameVi}! Thực hiện kỹ năng ngay bây giờ.`
          : `Bạn đã sao chép ${copiedDef.nameVi}, nhưng không có mục tiêu hợp lệ để tráo.`,
        revealedPlayers: [{ playerId: payload.targetPlayerId, roleId: copiedRoleId }],
        doppelgangerCopiedRoleId: copiedRoleId,
        doppelgangerFollowUpAction: canAct ? copiedDef.nightActionType : null,
        eligibleTargetIds,
        completed: !canAct,
      };
      state.stepResults[key] = res;
      return { ok: true, result: res };
    }

    // Otherwise passive or delayed wake role (Werewolf, DreamWolf, Mason, AuraSeer, Insomniac, Villager, Hunter, BodyGuard, Tanner)
    const res: NightPersonalResult = {
      stepId,
      actionType: 'doppelganger_copy',
      summaryVi: `Bạn đã trở thành ${copiedDef.nameVi}! ${
        copiedRoleId === 'Werewolf'
          ? 'Bạn sẽ thức dậy cùng bầy Sói ở lượt #2.'
          : copiedRoleId === 'Mason'
          ? 'Bạn sẽ thức dậy cùng Thợ Xây ở lượt #4.'
          : copiedRoleId === 'AuraSeer'
          ? 'Bạn sẽ thức dậy ở lượt #7-C2.'
          : copiedRoleId === 'Insomniac'
          ? 'Bạn sẽ thức dậy ở lượt #9a.'
          : copiedRoleId === 'DreamWolf'
          ? 'Bạn sẽ ngủ xuyên đêm và giơ ngón cái cho bầy Sói.'
          : 'Ghi nhớ vai trò mới của bạn.'
      }`,
      revealedPlayers: [{ playerId: payload.targetPlayerId, roleId: copiedRoleId }],
      doppelgangerCopiedRoleId: copiedRoleId,
      doppelgangerFollowUpAction: null,
      completed: true,
    };
    state.stepResults[key] = res;
    return { ok: true, result: res };
  }

  // 2. Lone Wolf center peek (or optional skip)
  if (expectedAction === 'werewolf_pack') {
    if (!existing?.isLoneWolf) {
      return { ok: false, errorVi: 'Chỉ Sói cô độc mới được thao tác ở bước này.' };
    }
    if (payload.type === 'lone_wolf_skip') {
      const res: NightPersonalResult = {
        ...existing,
        summaryVi: 'Bạn đã chọn bỏ qua và không xem bài giữa bàn.',
        completed: true,
      };
      state.stepResults[key] = res;
      state.nightLog.push({
        stepId,
        stepLabelVi: labelVi,
        actorId: playerId,
        messageVi: `${actorName} (Sói cô độc) bỏ qua không xem bài giữa bàn.`,
        tokens: [
          { kind: 'card', roleId: state.initialRoles[playerId] ?? 'Werewolf' },
          { kind: 'player', name: actorName },
          { kind: 'text', text: 'dậy 1 mình & bỏ qua' },
        ],
      });
      return { ok: true, result: res };
    }
    if (payload.type !== 'lone_wolf_peek') {
      return { ok: false, errorVi: 'Hành động không hợp lệ cho Sói cô độc.' };
    }
    if (payload.centerIndex < 0 || payload.centerIndex > 2) {
      return { ok: false, errorVi: 'Chỉ được chọn 1 trong 3 lá giữa bàn.' };
    }
    const roleId = state.centerCards[payload.centerIndex];
    recordAuraInteraction(state, playerId);
    const res: NightPersonalResult = {
      ...existing,
      summaryVi: `Lá giữa bàn #${payload.centerIndex + 1} là: ${getRoleById(roleId).nameVi}.`,
      revealedCenter: [{ centerIndex: payload.centerIndex, roleId }],
      completed: true,
    };
    state.stepResults[key] = res;
    state.nightLog.push({
      stepId,
      stepLabelVi: labelVi,
      actorId: playerId,
      messageVi: `${actorName} (Sói cô độc) soi giữa bàn #${payload.centerIndex + 1} → ${
        getRoleById(roleId).nameVi
      }.`,
      tokens: [
        { kind: 'card', roleId: state.initialRoles[playerId] ?? 'Werewolf' },
        { kind: 'player', name: actorName },
        { kind: 'text', text: 'dậy 1 mình & soi' },
        { kind: 'center_slots', revealed: { [payload.centerIndex]: roleId }, totalSlots: 3 },
      ],
    });
    return { ok: true, result: res };
  }

  // 3. Alpha Werewolf swap with 4th center wolf card
  if (expectedAction === 'alpha_swap') {
    if (payload.type !== 'alpha_swap') {
      return { ok: false, errorVi: 'Hành động không hợp lệ cho Sói Đầu Đàn.' };
    }
    if (
      payload.targetPlayerId === playerId ||
      !state.currentCards[payload.targetPlayerId] ||
      isOriginalWerewolf(state, payload.targetPlayerId)
    ) {
      return { ok: false, errorVi: 'Phải chọn 1 người chơi không thuộc phe Sói.' };
    }
    if (!state.hasCenterWolf || state.centerCards.length < 4) {
      return { ok: false, errorVi: 'Không tìm thấy lá Sói Trung Tâm thứ 4.' };
    }
    const prevPlayerCard = state.currentCards[payload.targetPlayerId];
    const centerWolfCard = state.centerCards[3];
    state.currentCards[payload.targetPlayerId] = centerWolfCard;
    state.centerCards[3] = prevPlayerCard;
    recordAuraInteraction(state, playerId);

    const targetName = getPlayerName(state, payload.targetPlayerId);
    const res: NightPersonalResult = {
      stepId,
      actionType: 'alpha_swap',
      summaryVi: `Bạn đã tráo lá Sói Trung Tâm vào tay ${targetName}.`,
      doppelgangerCopiedRoleId: existing?.doppelgangerCopiedRoleId ?? null,
      doppelgangerFollowUpAction: null,
      completed: true,
    };
    state.stepResults[key] = res;
    state.nightLog.push({
      stepId,
      stepLabelVi: labelVi,
      actorId: playerId,
      messageVi: `${actorName} tráo Sói Trung Tâm ↔ ${targetName}.`,
      tokens: [
        { kind: 'card', roleId: 'AlphaWerewolf' },
        { kind: 'player', name: actorName },
        { kind: 'text', text: 'tráo' },
        { kind: 'card', roleId: centerWolfCard },
        { kind: 'text', text: '↔' },
        { kind: 'player', name: targetName },
      ],
    });
    return { ok: true, result: res };
  }

  // 4. Mystic Wolf peek 1 other player
  if (expectedAction === 'mystic_peek') {
    if (payload.type !== 'mystic_peek') {
      return { ok: false, errorVi: 'Hành động không hợp lệ cho Sói Huyền Bí.' };
    }
    if (payload.targetPlayerId === playerId || !state.currentCards[payload.targetPlayerId]) {
      return { ok: false, errorVi: 'Hãy chọn 1 người chơi khác hợp lệ.' };
    }
    const seenRole = state.currentCards[payload.targetPlayerId];
    recordAuraInteraction(state, playerId);
    const targetName = getPlayerName(state, payload.targetPlayerId);
    const res: NightPersonalResult = {
      stepId,
      actionType: 'mystic_peek',
      summaryVi: `Lá bài của ${targetName} là: ${getRoleById(seenRole).nameVi}.`,
      revealedPlayers: [{ playerId: payload.targetPlayerId, roleId: seenRole }],
      doppelgangerCopiedRoleId: existing?.doppelgangerCopiedRoleId ?? null,
      doppelgangerFollowUpAction: null,
      completed: true,
    };
    state.stepResults[key] = res;
    state.nightLog.push({
      stepId,
      stepLabelVi: labelVi,
      actorId: playerId,
      messageVi: `${actorName} soi ${targetName} → ${getRoleById(seenRole).nameVi}.`,
      tokens: [
        { kind: 'card', roleId: 'MysticWolf' },
        { kind: 'player', name: actorName },
        { kind: 'text', text: 'soi' },
        { kind: 'card', roleId: seenRole },
        { kind: 'player', name: targetName },
      ],
    });
    return { ok: true, result: res };
  }

  // 5. Seer peek 1 player OR 2 center cards
  if (expectedAction === 'seer_peek') {
    if (payload.type === 'seer_peek_player') {
      if (payload.targetPlayerId === playerId || !state.currentCards[payload.targetPlayerId]) {
        return { ok: false, errorVi: 'Hãy chọn 1 người chơi khác hợp lệ.' };
      }
      const seenRole = state.currentCards[payload.targetPlayerId];
      recordAuraInteraction(state, playerId);
      const targetName = getPlayerName(state, payload.targetPlayerId);
      const res: NightPersonalResult = {
        stepId,
        actionType: 'seer_peek',
        summaryVi: `Lá bài của ${targetName} là: ${getRoleById(seenRole).nameVi}.`,
        revealedPlayers: [{ playerId: payload.targetPlayerId, roleId: seenRole }],
        doppelgangerCopiedRoleId: existing?.doppelgangerCopiedRoleId ?? null,
        doppelgangerFollowUpAction: null,
        completed: true,
      };
      state.stepResults[key] = res;
      state.nightLog.push({
        stepId,
        stepLabelVi: labelVi,
        actorId: playerId,
        messageVi: `${actorName} soi ${targetName} → ${getRoleById(seenRole).nameVi}.`,
        tokens: [
          { kind: 'card', roleId: 'Seer' },
          { kind: 'player', name: actorName },
          { kind: 'text', text: 'soi' },
          { kind: 'card', roleId: seenRole },
          { kind: 'player', name: targetName },
        ],
      });
      return { ok: true, result: res };
    }

    if (payload.type === 'seer_peek_center') {
      const [i1, i2] = payload.centerIndices;
      if (i1 === i2 || i1 < 0 || i1 > 2 || i2 < 0 || i2 > 2) {
        return { ok: false, errorVi: 'Hãy chọn 2 lá bài khác nhau ở giữa bàn.' };
      }
      const r1 = state.centerCards[i1];
      const r2 = state.centerCards[i2];
      recordAuraInteraction(state, playerId);
      const res: NightPersonalResult = {
        stepId,
        actionType: 'seer_peek',
        summaryVi: `2 lá giữa bàn là: #${i1 + 1} ${getRoleById(r1).nameVi} và #${i2 + 1} ${
          getRoleById(r2).nameVi
        }.`,
        revealedCenter: [
          { centerIndex: i1, roleId: r1 },
          { centerIndex: i2, roleId: r2 },
        ],
        doppelgangerCopiedRoleId: existing?.doppelgangerCopiedRoleId ?? null,
        doppelgangerFollowUpAction: null,
        completed: true,
      };
      state.stepResults[key] = res;
      state.nightLog.push({
        stepId,
        stepLabelVi: labelVi,
        actorId: playerId,
        messageVi: `${actorName} soi giữa bàn #${i1 + 1} (${getRoleById(r1).nameVi}) & #${i2 + 1} (${
          getRoleById(r2).nameVi
        }).`,
        tokens: [
          { kind: 'card', roleId: 'Seer' },
          { kind: 'player', name: actorName },
          { kind: 'text', text: 'soi' },
          { kind: 'center_slots', revealed: { [i1]: r1, [i2]: r2 }, totalSlots: 3 },
        ],
      });
      return { ok: true, result: res };
    }

    return { ok: false, errorVi: 'Hành động không hợp lệ cho Tiên Tri.' };
  }

  // 6. Apprentice Seer peek 1 center card
  if (expectedAction === 'apprentice_seer_peek') {
    if (payload.type !== 'apprentice_seer_peek') {
      return { ok: false, errorVi: 'Hành động không hợp lệ cho Tiên Tri Tập Sự.' };
    }
    if (payload.centerIndex < 0 || payload.centerIndex > 2) {
      return { ok: false, errorVi: 'Hãy chọn 1 trong 3 lá giữa bàn.' };
    }
    const roleId = state.centerCards[payload.centerIndex];
    recordAuraInteraction(state, playerId);
    const res: NightPersonalResult = {
      stepId,
      actionType: 'apprentice_seer_peek',
      summaryVi: `Lá giữa bàn #${payload.centerIndex + 1} là: ${getRoleById(roleId).nameVi}.`,
      revealedCenter: [{ centerIndex: payload.centerIndex, roleId }],
      doppelgangerCopiedRoleId: existing?.doppelgangerCopiedRoleId ?? null,
      doppelgangerFollowUpAction: null,
      completed: true,
    };
    state.stepResults[key] = res;
    state.nightLog.push({
      stepId,
      stepLabelVi: labelVi,
      actorId: playerId,
      messageVi: `${actorName} soi giữa bàn #${payload.centerIndex + 1} → ${
        getRoleById(roleId).nameVi
      }.`,
      tokens: [
        { kind: 'card', roleId: 'ApprenticeSeer' },
        { kind: 'player', name: actorName },
        { kind: 'text', text: 'soi' },
        { kind: 'center_slots', revealed: { [payload.centerIndex]: roleId }, totalSlots: 3 },
      ],
    });
    return { ok: true, result: res };
  }

  // 7. Robber swap & view new card
  if (expectedAction === 'robber_swap') {
    if (payload.type !== 'robber_swap') {
      return { ok: false, errorVi: 'Hành động không hợp lệ cho Đạo Tặc.' };
    }
    if (payload.targetPlayerId === playerId || !state.currentCards[payload.targetPlayerId]) {
      return { ok: false, errorVi: 'Hãy chọn 1 người chơi khác để tráo bài.' };
    }
    const myOld = state.currentCards[playerId];
    const stolen = state.currentCards[payload.targetPlayerId];
    state.currentCards[playerId] = stolen;
    state.currentCards[payload.targetPlayerId] = myOld;
    recordAuraInteraction(state, playerId);

    const targetName = getPlayerName(state, payload.targetPlayerId);
    const res: NightPersonalResult = {
      stepId,
      actionType: 'robber_swap',
      summaryVi: `Bạn đã cướp bài của ${targetName}! Vai trò mới của bạn là: ${
        getRoleById(stolen).nameVi
      }.`,
      revealedPlayers: [{ playerId, roleId: stolen }],
      doppelgangerCopiedRoleId: existing?.doppelgangerCopiedRoleId ?? null,
      doppelgangerFollowUpAction: null,
      completed: true,
    };
    state.stepResults[key] = res;
    state.nightLog.push({
      stepId,
      stepLabelVi: labelVi,
      actorId: playerId,
      messageVi: `${actorName} cướp bài ${targetName} → nhận ${getRoleById(stolen).nameVi}.`,
      tokens: [
        { kind: 'card', roleId: 'Robber' },
        { kind: 'player', name: actorName },
        { kind: 'text', text: 'cướp' },
        { kind: 'card', roleId: stolen },
        { kind: 'player', name: targetName },
      ],
    });
    return { ok: true, result: res };
  }

  // 8. Witch optional peek -> mandatory swap (or skip)
  if (expectedAction === 'witch_swap') {
    if (payload.type === 'witch_skip') {
      if (state.witchPendingPeek[playerId] !== undefined) {
        return { ok: false, errorVi: 'Bạn đã xem bài giữa bàn nên bắt buộc phải chọn 1 người để tráo.' };
      }
      const res: NightPersonalResult = {
        stepId,
        actionType: 'witch_swap',
        summaryVi: 'Bạn đã chọn bỏ qua và không xem lá bài nào.',
        doppelgangerCopiedRoleId: existing?.doppelgangerCopiedRoleId ?? null,
        doppelgangerFollowUpAction: null,
        completed: true,
      };
      state.stepResults[key] = res;
      state.nightLog.push({
        stepId,
        stepLabelVi: labelVi,
        actorId: playerId,
        messageVi: `${actorName} bỏ qua không dùng kỹ năng.`,
        tokens: [
          { kind: 'card', roleId: 'Witch' },
          { kind: 'player', name: actorName },
          { kind: 'text', text: 'bỏ qua' },
        ],
      });
      return { ok: true, result: res };
    }

    if (payload.type === 'witch_peek') {
      if (state.witchPendingPeek[playerId] !== undefined) {
        return { ok: false, errorVi: 'Bạn đã xem 1 lá giữa bàn rồi. Hãy chọn người để tráo.' };
      }
      if (payload.centerIndex < 0 || payload.centerIndex > 2) {
        return { ok: false, errorVi: 'Hãy chọn 1 trong 3 lá giữa bàn.' };
      }
      const peekedRole = state.centerCards[payload.centerIndex];
      state.witchPendingPeek[playerId] = payload.centerIndex;
      recordAuraInteraction(state, playerId);

      const res: NightPersonalResult = {
        stepId,
        actionType: 'witch_swap',
        summaryVi: `Lá giữa bàn #${payload.centerIndex + 1} là ${
          getRoleById(peekedRole).nameVi
        }. BẮT BUỘC chọn 1 người chơi bất kỳ (kể cả bạn) để tráo lá này vào tay họ.`,
        revealedCenter: [{ centerIndex: payload.centerIndex, roleId: peekedRole }],
        witchPendingCenterIndex: payload.centerIndex,
        doppelgangerCopiedRoleId: existing?.doppelgangerCopiedRoleId ?? null,
        doppelgangerFollowUpAction: stepId === '1' ? 'witch_swap' : null,
        completed: false,
      };
      state.stepResults[key] = res;
      return { ok: true, result: res };
    }

    if (payload.type === 'witch_swap') {
      const centerIndex = state.witchPendingPeek[playerId];
      if (centerIndex === undefined) {
        return { ok: false, errorVi: 'Hãy xem 1 lá giữa bàn trước khi tráo.' };
      }
      if (!state.currentCards[payload.targetPlayerId]) {
        return { ok: false, errorVi: 'Người chơi không hợp lệ.' };
      }
      const centerRole = state.centerCards[centerIndex];
      const playerOld = state.currentCards[payload.targetPlayerId];
      state.currentCards[payload.targetPlayerId] = centerRole;
      state.centerCards[centerIndex] = playerOld;
      delete state.witchPendingPeek[playerId];
      recordAuraInteraction(state, playerId);

      const targetName = getPlayerName(state, payload.targetPlayerId);
      const res: NightPersonalResult = {
        stepId,
        actionType: 'witch_swap',
        summaryVi: `Bạn đã tráo lá ${getRoleById(centerRole).nameVi} vào tay ${targetName}.`,
        revealedCenter: [{ centerIndex, roleId: centerRole }],
        witchPendingCenterIndex: null,
        doppelgangerCopiedRoleId: existing?.doppelgangerCopiedRoleId ?? null,
        doppelgangerFollowUpAction: null,
        completed: true,
      };
      state.stepResults[key] = res;
      state.nightLog.push({
        stepId,
        stepLabelVi: labelVi,
        actorId: playerId,
        messageVi: `${actorName} lấy giữa bàn #${centerIndex + 1} (${
          getRoleById(centerRole).nameVi
        }) → trao cho ${targetName}.`,
        tokens: [
          { kind: 'card', roleId: 'Witch' },
          { kind: 'player', name: actorName },
          { kind: 'text', text: 'lấy' },
          { kind: 'center_slots', revealed: { [centerIndex]: centerRole }, totalSlots: 3 },
          { kind: 'text', text: '→' },
          { kind: 'player', name: targetName },
        ],
      });
      return { ok: true, result: res };
    }

    return { ok: false, errorVi: 'Hành động không hợp lệ cho Phù Thủy.' };
  }

  // 9. Troublemaker swap 2 other players
  if (expectedAction === 'troublemaker_swap') {
    if (payload.type !== 'troublemaker_swap') {
      return { ok: false, errorVi: 'Hành động không hợp lệ cho Kẻ Phá Rối.' };
    }
    const [p1, p2] = payload.targetPlayerIds;
    if (
      p1 === p2 ||
      p1 === playerId ||
      p2 === playerId ||
      !state.currentCards[p1] ||
      !state.currentCards[p2]
    ) {
      return { ok: false, errorVi: 'Hãy chọn đúng 2 người chơi khác (không bao gồm bản thân).' };
    }
    const c1 = state.currentCards[p1];
    state.currentCards[p1] = state.currentCards[p2];
    state.currentCards[p2] = c1;
    recordAuraInteraction(state, playerId);

    const n1 = getPlayerName(state, p1);
    const n2 = getPlayerName(state, p2);
    const res: NightPersonalResult = {
      stepId,
      actionType: 'troublemaker_swap',
      summaryVi: `Bạn đã bí mật tráo đổi bài giữa ${n1} và ${n2}.`,
      doppelgangerCopiedRoleId: existing?.doppelgangerCopiedRoleId ?? null,
      doppelgangerFollowUpAction: null,
      completed: true,
    };
    state.stepResults[key] = res;
    state.nightLog.push({
      stepId,
      stepLabelVi: labelVi,
      actorId: playerId,
      messageVi: `${actorName} tráo bài ${n1} ↔ ${n2}.`,
      tokens: [
        { kind: 'card', roleId: 'Troublemaker' },
        { kind: 'player', name: actorName },
        { kind: 'text', text: 'tráo' },
        { kind: 'player', name: n1 },
        { kind: 'text', text: '↔' },
        { kind: 'player', name: n2 },
      ],
    });
    return { ok: true, result: res };
  }

  // 10. Drunk mandatory swap with 1 center card (no peek)
  if (expectedAction === 'drunk_swap') {
    if (payload.type !== 'drunk_swap') {
      return { ok: false, errorVi: 'Hành động không hợp lệ cho Bợm Nhậu.' };
    }
    if (payload.centerIndex < 0 || payload.centerIndex > 2) {
      return { ok: false, errorVi: 'Hãy chọn 1 trong 3 lá giữa bàn.' };
    }
    const myOld = state.currentCards[playerId];
    const centerCard = state.centerCards[payload.centerIndex];
    state.currentCards[playerId] = centerCard;
    state.centerCards[payload.centerIndex] = myOld;
    recordAuraInteraction(state, playerId);

    const res: NightPersonalResult = {
      stepId,
      actionType: 'drunk_swap',
      summaryVi: `Bạn đã đổi bài của mình lấy lá giữa bàn #${payload.centerIndex + 1} (không được xem).`,
      doppelgangerCopiedRoleId: existing?.doppelgangerCopiedRoleId ?? null,
      doppelgangerFollowUpAction: null,
      completed: true,
    };
    state.stepResults[key] = res;
    state.nightLog.push({
      stepId,
      stepLabelVi: labelVi,
      actorId: playerId,
      messageVi: `${actorName} đổi bài ↔ giữa bàn #${payload.centerIndex + 1}.`,
      tokens: [
        { kind: 'card', roleId: 'Drunk' },
        { kind: 'player', name: actorName },
        { kind: 'text', text: 'đổi' },
        { kind: 'center_slots', revealed: { [payload.centerIndex]: centerCard }, totalSlots: 3 },
      ],
    });
    return { ok: true, result: res };
  }

  return { ok: false, errorVi: 'Không thể thực hiện hành động này.' };
}

export function acknowledgeNightStep(
  state: EngineGameState,
  playerId: string
): { ok: boolean; errorVi?: string } {
  const item = state.schedule[state.currentStepIndex];
  if (!item) {
    return { ok: false, errorVi: 'Không ở trong lượt ban đêm hợp lệ.' };
  }
  const actors = getActiveActorsForStep(state, item.stepId);
  if (!actors.includes(playerId)) {
    return { ok: false, errorVi: 'Hiện chưa phải lượt của bạn.' };
  }
  const key = stepResultKey(item.stepId, playerId);
  const existing = state.stepResults[key];
  if (!existing?.completed) {
    return { ok: false, errorVi: 'Hãy hoàn thành hành động trước khi chuyển lượt.' };
  }
  existing.acknowledged = true;
  return { ok: true };
}

/**
 * Auto-completes mandatory actions on step timeout so disconnected players never stall the room.
 */
export function resolveStepTimeout(
  state: EngineGameState,
  rng: () => number = Math.random
): void {
  const item = state.schedule[state.currentStepIndex];
  if (!item) return;

  const { stepId } = item;
  const actors = getActiveActorsForStep(state, stepId);

  for (const actorId of actors) {
    const key = stepResultKey(stepId, actorId);
    const existing = state.stepResults[key];
    if (existing?.completed) continue;

    const actionType = getActionTypeForStep(state, stepId, actorId);

    // Mandatory Drunk swap
    if (actionType === 'drunk_swap') {
      const randomCenter = Math.floor(rng() * 3);
      applyNightAction(state, actorId, { type: 'drunk_swap', centerIndex: randomCenter });
      continue;
    }

    // Mandatory Witch swap ONLY if Witch already peeked a center card
    if (actionType === 'witch_swap' && state.witchPendingPeek[actorId] !== undefined) {
      const randomPlayer = state.players[Math.floor(rng() * state.players.length)];
      if (randomPlayer) {
        applyNightAction(state, actorId, { type: 'witch_swap', targetPlayerId: randomPlayer.id });
      }
      continue;
    }
  }
}

export function castVote(
  state: EngineGameState,
  voterId: string,
  targetPlayerId: string
): { ok: boolean; errorVi?: string } {
  if (!state.currentCards[voterId] || !state.currentCards[targetPlayerId]) {
    return { ok: false, errorVi: 'Người chơi không hợp lệ.' };
  }
  if (voterId === targetPlayerId) {
    return { ok: false, errorVi: 'Bạn không được tự bỏ phiếu cho chính mình.' };
  }
  state.votes[voterId] = targetPlayerId;
  return { ok: true };
}

export function resolveVotesAndWinners(state: EngineGameState): EndgameResult {
  // 1. Tally votes
  const votesReceived: Record<string, number> = {};
  for (const p of state.players) {
    votesReceived[p.id] = 0;
  }
  for (const [voterId, targetId] of Object.entries(state.votes)) {
    if (voterId !== targetId && votesReceived[targetId] !== undefined) {
      votesReceived[targetId] += 1;
    }
  }

  // 2. Effective final roles
  const effectiveFinalRoles: Record<string, string> = {};
  for (const p of state.players) {
    effectiveFinalRoles[p.id] = getEffectiveFinalRoleId(state, p.id);
  }

  // 3. BodyGuard immunity
  const protectedIds = new Set<string>();
  for (const p of state.players) {
    if (effectiveFinalRoles[p.id] === 'BodyGuard') {
      const target = state.votes[p.id];
      if (target && target !== p.id) {
        protectedIds.add(target);
      }
    }
  }

  // 4. Vote deaths among non-protected players (requires >= 2 votes)
  const deadIds = new Set<string>();
  const killedByHunterIds = new Set<string>();

  let maxEligibleVotes = 0;
  for (const p of state.players) {
    if (protectedIds.has(p.id)) continue;
    if (votesReceived[p.id] > maxEligibleVotes) {
      maxEligibleVotes = votesReceived[p.id];
    }
  }

  if (maxEligibleVotes >= 2) {
    for (const p of state.players) {
      if (!protectedIds.has(p.id) && votesReceived[p.id] === maxEligibleVotes) {
        deadIds.add(p.id);
      }
    }
  }

  // 5. Hunter retaliation (iterative to handle Doppel-Hunter chains; BodyGuard blocks Hunter)
  let changed = true;
  while (changed) {
    changed = false;
    for (const deadId of Array.from(deadIds)) {
      if (effectiveFinalRoles[deadId] === 'Hunter') {
        const hunterTarget = state.votes[deadId];
        if (hunterTarget && !deadIds.has(hunterTarget) && !protectedIds.has(hunterTarget)) {
          deadIds.add(hunterTarget);
          killedByHunterIds.add(hunterTarget);
          changed = true;
        }
      }
    }
  }

  // 6. Determine winning factions
  const playersWithWolf = state.players.filter(
    (p) => ROLES_BY_ID[effectiveFinalRoles[p.id]]?.isWerewolfCard
  );
  const deadWolves = playersWithWolf.filter((p) => deadIds.has(p.id));
  const playersWithMinion = state.players.filter((p) => effectiveFinalRoles[p.id] === 'Minion');
  const deadMinions = playersWithMinion.filter((p) => deadIds.has(p.id));
  const deadTanners = state.players.filter(
    (p) => effectiveFinalRoles[p.id] === 'Tanner' && deadIds.has(p.id)
  );
  const deadNonTanners = state.players.filter(
    (p) => effectiveFinalRoles[p.id] !== 'Tanner' && deadIds.has(p.id)
  );

  const winningFactions: Faction[] = [];

  const tannerWon = deadTanners.length > 0;
  if (tannerWon) {
    winningFactions.push('tanner');
  }

  let villageWon = false;
  let werewolfWon = false;

  if (playersWithWolf.length > 0) {
    if (deadWolves.length > 0) {
      villageWon = true;
    } else if (!tannerWon) {
      werewolfWon = true;
    }
  } else {
    // Zero Werewolves on players' hands (all Wolves in center)
    if (deadIds.size === 0) {
      villageWon = true;
    } else if (playersWithMinion.length > 0) {
      if (deadMinions.length > 0) {
        villageWon = true;
      } else if (!tannerWon && deadNonTanners.length > 0) {
        werewolfWon = true;
      }
    }
  }

  if (villageWon) winningFactions.push('village');
  if (werewolfWon) winningFactions.push('werewolf');

  // 7. Build per-player reveal
  const playersReveal: EndgamePlayerReveal[] = state.players.map((p) => {
    const effRole = effectiveFinalRoles[p.id];
    const effDef = getRoleById(effRole);
    const finalFaction: Faction = effDef.faction;
    const didWin =
      finalFaction === 'tanner'
        ? tannerWon
        : finalFaction === 'werewolf'
        ? werewolfWon
        : villageWon;

    return {
      playerId: p.id,
      name: p.name,
      initialRoleId: state.initialRoles[p.id],
      finalRoleId: state.currentCards[p.id],
      effectiveFinalRoleId: effRole,
      finalFaction,
      votedForId: state.votes[p.id] ?? null,
      votesReceived: votesReceived[p.id],
      isDead: deadIds.has(p.id),
      isProtectedByBodyGuard: protectedIds.has(p.id),
      killedByHunter: killedByHunterIds.has(p.id),
      didWin,
    };
  });

  // 8. Human-readable Vietnamese summary
  let summaryVi = 'Không có phe nào giành chiến thắng!';
  if (winningFactions.length === 2 && tannerWon && villageWon) {
    summaryVi = 'Phe Dân Làng và Kẻ Chán Đời CÙNG CHIẾN THẮNG!';
  } else if (tannerWon) {
    summaryVi = 'Kẻ Chán Đời CHIẾN THẮNG ĐỘC LẬP!';
  } else if (villageWon) {
    summaryVi =
      playersWithWolf.length === 0 && deadIds.size === 0
        ? 'Phe Dân Làng CHIẾN THẮNG! (Không có Ma Sói nào và không ai bị loại)'
        : 'Phe Dân Làng CHIẾN THẮNG!';
  } else if (werewolfWon) {
    summaryVi =
      playersWithWolf.length === 0
        ? 'Phe Ma Sói (Tay Sai) CHIẾN THẮNG!'
        : 'Phe Ma Sói CHIẾN THẮNG!';
  }

  return {
    winningFactions,
    players: playersReveal,
    centerCards: [...state.centerCards],
    nightLog: [...state.nightLog],
    summaryVi,
    doppelgangerCopiedRoleId: state.doppelgangerCopiedRoleId,
  };
}
