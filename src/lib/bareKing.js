/**
 * bareKing.js — makes sure a game ends once one side is down to a lone king.
 * Every AI level switches to finishing play; if it still drags on, the player is offered to resign.
 */
import { Chess } from 'chess.js';

/** AI moves against a lone king before the player is asked about resigning. */
export const BARE_KING_MOVE_LIMIT = 40;
/** If they play on, ask again after this many more AI moves. */
export const ASK_AGAIN_EVERY = 10;

const VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
const MATE = 1e6;

const piecesOf = (game) => game.board().flat().filter(Boolean);

export function isBareKing(game, color) {
  return piecesOf(game).every((p) => p.color !== color || p.type === 'k');
}

/** True if `color` has enough left to force checkmate. */
export function canForceMate(game, color) {
  const types = piecesOf(game).filter((p) => p.color === color).map((p) => p.type);
  if (types.some((t) => t === 'q' || t === 'r' || t === 'p')) return true;
  return types.includes('b') && types.filter((t) => t === 'b' || t === 'n').length >= 2;
}

const coords = (square) => [square.charCodeAt(0) - 97, Number(square[1]) - 1];

/** Higher is better for `winner`: material, lone king near the edge, kings close. */
function score(game, winner) {
  let material = 0;
  let own;
  let lone;
  for (const p of piecesOf(game)) {
    if (p.type === 'k') {
      if (p.color === winner) own = coords(p.square);
      else lone = coords(p.square);
    } else if (p.color === winner) {
      material += VALUES[p.type];
      if (p.type === 'p') {
        const rank = coords(p.square)[1];
        material += 30 * (winner === 'w' ? rank : 7 - rank);
      }
    }
  }
  const fromCentre = Math.abs(lone[0] - 3.5) + Math.abs(lone[1] - 3.5);
  const apart = Math.abs(own[0] - lone[0]) + Math.abs(own[1] - lone[1]);
  return material + 20 * fromCentre + 8 * (14 - apart);
}

function search(game, depth, alpha, beta, winner) {
  const winnerToMove = game.turn() === winner;
  // Prefer the quickest mate; never settle for stalemate or a repeat.
  if (game.isCheckmate()) return winnerToMove ? -MATE : MATE + depth;
  if (game.isDraw()) return -MATE / 2;
  if (depth === 0) return score(game, winner);
  let best = winnerToMove ? -Infinity : Infinity;
  for (const move of game.moves()) {
    game.move(move);
    const value = search(game, depth - 1, alpha, beta, winner);
    game.undo();
    if (winnerToMove) {
      best = Math.max(best, value);
      alpha = Math.max(alpha, value);
    } else {
      best = Math.min(best, value);
      beta = Math.min(beta, value);
    }
    if (beta <= alpha) break;
  }
  return best;
}

/** Best move for the side to play against a lone king. */
export function getFinishingMove(game) {
  const winner = game.turn();
  const depth = piecesOf(game).length <= 5 ? 3 : 2; // plies after our move + 1
  let bestMove = null;
  let bestScore = -Infinity;
  for (const move of game.moves({ verbose: true })) {
    game.move(move.san);
    const value = search(game, depth - 1, bestScore, Infinity, winner);
    game.undo();
    if (value > bestScore) { bestScore = value; bestMove = move; }
  }
  return bestMove;
}

/** True when the AI has just reached the limit, and every few moves after that. */
export function shouldOfferResign(sanMoves, playerColor) {
  const game = new Chess();
  let aiMoves = 0;
  let bare = false;
  for (const san of sanMoves) {
    const move = game.move(san);
    if (bare && move.color !== playerColor) aiMoves += 1;
    bare = bare || isBareKing(game, playerColor);
  }
  const over = aiMoves - BARE_KING_MOVE_LIMIT;
  return bare && over >= 0 && over % ASK_AGAIN_EVERY === 0
    && canForceMate(game, playerColor === 'w' ? 'b' : 'w');
}
