/**
 * Authentic Adji / Oware (Benin) Rules Engine & Minimax AI
 *
 * Board layout (counter-clockwise sowing):
 *   Player 1 (Nord / AI):    [11] [10] [ 9] [ 8] [ 7] [ 6]   (left to right visually)
 *   Player 0 (Sud / Human):  [ 0] [ 1] [ 2] [ 3] [ 4] [ 5]   (left to right visually)
 *
 * Sowing moves: 0 -> 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7 -> 8 -> 9 -> 10 -> 11 -> 0
 */

export const INITIAL_SEEDS = 4;
export const WIN_TARGET = 25;

export function createInitialState() {
  return {
    pits: new Array(12).fill(INITIAL_SEEDS),
    stores: [0, 0], // [player0, player1]
    turn: 0, // 0 = Sud (Human), 1 = Nord (AI or P2)
    winner: null, // null | 0 | 1 | 'draw'
    gameOver: false,
    moveCount: 0,
    maxCapture: [0, 0],
    lastMove: null,
  };
}

export function cloneState(state) {
  return {
    pits: state.pits.slice(),
    stores: [state.stores[0], state.stores[1]],
    turn: state.turn,
    winner: state.winner,
    gameOver: state.gameOver,
    moveCount: state.moveCount,
    maxCapture: [state.maxCapture[0], state.maxCapture[1]],
    lastMove: state.lastMove,
  };
}

export function playerRange(player) {
  return player === 0 ? [0, 1, 2, 3, 4, 5] : [6, 7, 8, 9, 10, 11];
}

export function isOpponentPit(player, pitIndex) {
  return player === 0 ? pitIndex >= 6 : pitIndex < 6;
}

export function sideSum(pits, player) {
  const start = player === 0 ? 0 : 6;
  let total = 0;
  for (let i = start; i < start + 6; i++) total += pits[i];
  return total;
}

/**
 * Simulate sowing from pitIndex without mutating state.
 * Returns { pits, path, capturedPits, capturedCount, lastPit, grandSlamPrevented }
 */
export function simulateMove(pitsInput, player, pitIndex) {
  const pits = pitsInput.slice();
  const seeds = pits[pitIndex];
  if (seeds <= 0) return null;

  pits[pitIndex] = 0;
  const path = [];
  let cursor = pitIndex;
  let remaining = seeds;

  while (remaining > 0) {
    cursor = (cursor + 1) % 12;
    if (cursor === pitIndex) continue; // Skip starting pit on full wrap (>= 12 seeds)
    pits[cursor] += 1;
    path.push(cursor);
    remaining--;
  }

  const lastPit = cursor;
  const capturedPits = [];
  let capturedCount = 0;

  // Check capture backwards while landing in opponent pit with 2 or 3 seeds
  let check = lastPit;
  while (isOpponentPit(player, check) && (pits[check] === 2 || pits[check] === 3)) {
    capturedPits.push(check);
    capturedCount += pits[check];
    check = (check + 11) % 12;
  }

  // Grand Slam rule: if capturing would take ALL opponent seeds, forfeit the capture
  let grandSlamPrevented = false;
  if (capturedCount > 0) {
    const opp = 1 - player;
    const oppRemaining = sideSum(pits, opp) - capturedCount;
    if (oppRemaining === 0) {
      grandSlamPrevented = true;
      capturedPits.length = 0;
      capturedCount = 0;
    } else {
      for (const idx of capturedPits) {
        pits[idx] = 0;
      }
    }
  }

  return {
    pits,
    path,
    capturedPits,
    capturedCount,
    lastPit,
    grandSlamPrevented,
  };
}

/**
 * Returns array of legal pit indices for `player`.
 * Enforces the "must feed opponent if opponent has 0 seeds" rule when possible.
 */
export function getLegalMoves(state, player = state.turn) {
  const indices = playerRange(player);
  const nonEmpty = indices.filter((i) => state.pits[i] > 0);
  if (nonEmpty.length === 0) return [];

  const opp = 1 - player;
  if (sideSum(state.pits, opp) === 0) {
    // Must feed opponent if at least one move gives them seeds
    const feeding = nonEmpty.filter((i) => {
      const sim = simulateMove(state.pits, player, i);
      return sim && sideSum(sim.pits, opp) > 0;
    });
    return feeding.length > 0 ? feeding : [];
  }

  return nonEmpty;
}

/**
 * Apply a move and return { nextState, sim }.
 */
export function applyMove(state, pitIndex) {
  const player = state.turn;
  // Keep every caller (human input, AI, replay or online event) on the same
  // must-feed and own-side rules. A non-empty pit alone is not always legal.
  if (!getLegalMoves(state, player).includes(pitIndex)) return null;
  const sim = simulateMove(state.pits, player, pitIndex);
  if (!sim) return null;

  const next = cloneState(state);
  next.pits = sim.pits;
  next.stores[player] += sim.capturedCount;
  next.moveCount += 1;
  next.lastMove = {
    player,
    pitIndex,
    capturedCount: sim.capturedCount,
    capturedPits: sim.capturedPits,
    lastPit: sim.lastPit,
  };
  if (sim.capturedCount > next.maxCapture[player]) {
    next.maxCapture[player] = sim.capturedCount;
  }

  // Immediate majority victory
  if (next.stores[player] >= WIN_TARGET) {
    next.gameOver = true;
    next.winner = player;
    return { nextState: next, sim };
  }

  // Check if next player can move
  next.turn = 1 - player;
  const nextLegal = getLegalMoves(next, next.turn);
  if (nextLegal.length === 0) {
    // Game ends: each player collects remaining seeds on their side
    next.stores[0] += sideSum(next.pits, 0);
    next.stores[1] += sideSum(next.pits, 1);
    next.pits.fill(0);
    next.gameOver = true;
    if (next.stores[0] > next.stores[1]) next.winner = 0;
    else if (next.stores[1] > next.stores[0]) next.winner = 1;
    else next.winner = 'draw';
  }

  return { nextState: next, sim };
}

/**
 * Board evaluation heuristic for AI (from player 1's perspective)
 */
function evaluateState(state) {
  const storeDiff = state.stores[1] - state.stores[0];
  if (state.gameOver) {
    if (state.winner === 1) return 1000 + storeDiff;
    if (state.winner === 0) return -1000 + storeDiff;
    return 0;
  }

  // Bonus for seed hoard on AI side & vulnerable pits (1 or 2 seeds)
  let mobilityAI = 0;
  let mobilityHuman = 0;
  let vulnerableAI = 0;
  let vulnerableHuman = 0;

  for (let i = 6; i < 12; i++) {
    const s = state.pits[i];
    if (s > 0) mobilityAI++;
    if (s === 1 || s === 2) vulnerableAI++;
  }
  for (let i = 0; i < 6; i++) {
    const s = state.pits[i];
    if (s > 0) mobilityHuman++;
    if (s === 1 || s === 2) vulnerableHuman++;
  }

  return (
    storeDiff * 12 +
    (mobilityAI - mobilityHuman) * 1.4 +
    (vulnerableHuman - vulnerableAI) * 0.9
  );
}

function minimax(state, depth, alpha, beta, maximizing) {
  if (depth === 0 || state.gameOver) {
    return evaluateState(state);
  }

  const player = maximizing ? 1 : 0;
  const moves = getLegalMoves(state, player);
  if (moves.length === 0) {
    return evaluateState(state);
  }

  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      const res = applyMove(state, move);
      const val = minimax(res.nextState, depth - 1, alpha, beta, false);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      const res = applyMove(state, move);
      const val = minimax(res.nextState, depth - 1, alpha, beta, true);
      if (val < best) best = val;
      if (val < beta) beta = val;
      if (beta <= alpha) break;
    }
    return best;
  }
}

/**
 * Choose an AI move for player 1 based on difficulty.
 * - 'apprenti': light, fun, occasionally misses optimal captures
 * - 'ancien': solid tactical player (depth 3)
 * - 'roi': fierce Abomey master (depth 6)
 */
export function chooseAIMove(state, level = 'ancien') {
  if (state.gameOver || state.turn !== 1) return null;
  const legal = getLegalMoves(state, 1);
  if (legal.length === 0) return null;
  if (legal.length === 1) return legal[0];

  if (level === 'apprenti') {
    // Prefer captures 50% of the time, else playful random
    if (Math.random() < 0.45) {
      return legal[Math.floor(Math.random() * legal.length)];
    }
    let bestMove = legal[0];
    let bestCap = -1;
    for (const m of legal) {
      const sim = simulateMove(state.pits, 1, m);
      if (sim.capturedCount > bestCap) {
        bestCap = sim.capturedCount;
        bestMove = m;
      }
    }
    return bestMove;
  }

  const depth = level === 'roi' ? 6 : 3;
  let bestScore = -Infinity;
  let bestMoves = [];

  for (const move of legal) {
    const res = applyMove(state, move);
    const score = minimax(res.nextState, depth - 1, -Infinity, Infinity, false);
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [move];
    } else if (Math.abs(score - bestScore) < 0.01) {
      bestMoves.push(move);
    }
  }

  return bestMoves[Math.floor(Math.random() * bestMoves.length)];
}

/** Return a minimax recommendation for either side without changing state. */
export function chooseBestMoveForPlayer(state, player, level = 'ancien') {
  if (player === 1) return chooseAIMove(state, level);
  if (player !== 0) return null;

  // The evaluator is written from player 1's perspective. Rotate the ring by
  // six pits and swap stores so player 0 can use the same proven search.
  const mirroredState = {
    ...state,
    pits: state.pits.slice(6).concat(state.pits.slice(0, 6)),
    stores: [state.stores[1], state.stores[0]],
    turn: 1,
  };
  const mirroredMove = chooseAIMove(mirroredState, level);
  return mirroredMove === null ? null : (mirroredMove + 6) % 12;
}
