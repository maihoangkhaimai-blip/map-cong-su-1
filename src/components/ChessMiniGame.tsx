import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StoryMiniGameResult } from '../game/engine';
import { ChessDuelStage3D } from './ChessDuelStage3D';

type Color = 'w' | 'b';
type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

interface Piece {
  c: Color;
  t: PieceType;
}

type Board = (Piece | null)[][];

interface CastlingRights {
  wK: boolean;
  wQ: boolean;
  bK: boolean;
  bQ: boolean;
}

interface ChessState {
  board: Board;
  turn: Color;
  castling: CastlingRights;
  ep: { r: number; c: number } | null;
  halfMove: number;
  fullMove: number;
}

interface Move {
  fr: number;
  fc: number;
  tr: number;
  tc: number;
  promotion?: PieceType;
  isCastle?: 'K' | 'Q';
  isEnPassant?: boolean;
}

const PIECE_VALUES: Record<PieceType, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

// Piece-square tables from White's perspective (r=0 is rank 8)
const PST_PAWN = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 27, 27, 10, 5, 5],
  [0, 0, 0, 24, 24, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -22, -22, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const PST_KNIGHT = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 12, 16, 16, 12, 0, -30],
  [-30, 5, 16, 20, 20, 16, 5, -30],
  [-30, 0, 16, 20, 20, 16, 0, -30],
  [-30, 5, 12, 16, 16, 12, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const PST_BISHOP = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 6, 6, 12, 12, 6, 6, -10],
  [-10, 0, 10, 12, 12, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 6, 0, 0, 0, 0, 6, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const PST_ROOK = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [6, 12, 12, 12, 12, 12, 12, 6],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 6, 6, 0, 0, 0],
];

const PST_QUEEN = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const PST_KING = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 30, 10, 0, 0, 10, 30, 20],
];

function createInitialState(): ChessState {
  const back: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
  const board: Board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let c = 0; c < 8; c++) {
    board[0][c] = { c: 'b', t: back[c] };
    board[1][c] = { c: 'b', t: 'p' };
    board[6][c] = { c: 'w', t: 'p' };
    board[7][c] = { c: 'w', t: back[c] };
  }
  return {
    board,
    turn: 'w',
    castling: { wK: true, wQ: true, bK: true, bQ: true },
    ep: null,
    halfMove: 0,
    fullMove: 1,
  };
}

function cloneBoard(b: Board): Board {
  return b.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
}

function inBounds(r: number, c: number): boolean {
  return r >= 0 && r < 8 && c >= 0 && c < 8;
}

function findKing(board: Board, color: Color): { r: number; c: number } | null {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.c === color && p.t === 'k') return { r, c };
    }
  }
  return null;
}

function isSquareAttacked(board: Board, tr: number, tc: number, byColor: Color): boolean {
  // Pawns
  const pawnDir = byColor === 'w' ? 1 : -1;
  for (const dc of [-1, 1]) {
    const pr = tr + pawnDir;
    const pc = tc + dc;
    if (inBounds(pr, pc)) {
      const p = board[pr][pc];
      if (p && p.c === byColor && p.t === 'p') return true;
    }
  }
  // Knights
  const knightD = [
    [-2, -1],
    [-2, 1],
    [-1, -2],
    [-1, 2],
    [1, -2],
    [1, 2],
    [2, -1],
    [2, 1],
  ];
  for (const [dr, dc] of knightD) {
    const nr = tr + dr;
    const nc = tc + dc;
    if (inBounds(nr, nc)) {
      const p = board[nr][nc];
      if (p && p.c === byColor && p.t === 'n') return true;
    }
  }
  // King adjacency
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = tr + dr;
      const kc = tc + dc;
      if (inBounds(kr, kc)) {
        const p = board[kr][kc];
        if (p && p.c === byColor && p.t === 'k') return true;
      }
    }
  }
  // Diagonals (Bishop / Queen)
  for (const [dr, dc] of [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ]) {
    let r = tr + dr;
    let c = tc + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.c === byColor && (p.t === 'b' || p.t === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }
  // Orthogonals (Rook / Queen)
  for (const [dr, dc] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ]) {
    let r = tr + dr;
    let c = tc + dc;
    while (inBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p.c === byColor && (p.t === 'r' || p.t === 'q')) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }
  return false;
}

function isInCheck(board: Board, color: Color): boolean {
  const k = findKing(board, color);
  if (!k) return false;
  return isSquareAttacked(board, k.r, k.c, color === 'w' ? 'b' : 'w');
}

function applyMove(state: ChessState, move: Move): ChessState {
  const nb = cloneBoard(state.board);
  const moving = nb[move.fr][move.fc]!;
  const target = nb[move.tr][move.tc];
  const castling = { ...state.castling };

  nb[move.fr][move.fc] = null;

  if (move.isEnPassant) {
    nb[move.fr][move.tc] = null;
  }

  if (move.isCastle) {
    if (move.isCastle === 'K') {
      nb[move.fr][5] = nb[move.fr][7];
      nb[move.fr][7] = null;
    } else {
      nb[move.fr][3] = nb[move.fr][0];
      nb[move.fr][0] = null;
    }
  }

  nb[move.tr][move.tc] = move.promotion
    ? { c: moving.c, t: move.promotion }
    : { ...moving };

  // Update castling rights
  if (moving.t === 'k') {
    if (moving.c === 'w') {
      castling.wK = false;
      castling.wQ = false;
    } else {
      castling.bK = false;
      castling.bQ = false;
    }
  }
  if (moving.t === 'r') {
    if (move.fr === 7 && move.fc === 7) castling.wK = false;
    if (move.fr === 7 && move.fc === 0) castling.wQ = false;
    if (move.fr === 0 && move.fc === 7) castling.bK = false;
    if (move.fr === 0 && move.fc === 0) castling.bQ = false;
  }
  if (target?.t === 'r') {
    if (move.tr === 7 && move.tc === 7) castling.wK = false;
    if (move.tr === 7 && move.tc === 0) castling.wQ = false;
    if (move.tr === 0 && move.tc === 7) castling.bK = false;
    if (move.tr === 0 && move.tc === 0) castling.bQ = false;
  }

  let ep: { r: number; c: number } | null = null;
  if (moving.t === 'p' && Math.abs(move.tr - move.fr) === 2) {
    ep = { r: (move.fr + move.tr) / 2, c: move.fc };
  }

  return {
    board: nb,
    turn: state.turn === 'w' ? 'b' : 'w',
    castling,
    ep,
    halfMove: moving.t === 'p' || target ? 0 : state.halfMove + 1,
    fullMove: state.turn === 'b' ? state.fullMove + 1 : state.fullMove,
  };
}

function generateLegalMoves(state: ChessState): Move[] {
  const moves: Move[] = [];
  const cColor = state.turn;
  const opp: Color = cColor === 'w' ? 'b' : 'w';
  const board = state.board;

  const pushPromoOrNormal = (fr: number, fc: number, tr: number, tc: number) => {
    if ((cColor === 'w' && tr === 0) || (cColor === 'b' && tr === 7)) {
      for (const promotion of ['q', 'r', 'b', 'n'] as PieceType[]) {
        moves.push({ fr, fc, tr, tc, promotion });
      }
    } else {
      moves.push({ fr, fc, tr, tc });
    }
  };

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.c !== cColor) continue;

      if (p.t === 'p') {
        const dir = cColor === 'w' ? -1 : 1;
        const startRank = cColor === 'w' ? 6 : 1;
        const r1 = r + dir;
        if (inBounds(r1, c) && !board[r1][c]) {
          pushPromoOrNormal(r, c, r1, c);
          const r2 = r + dir * 2;
          if (r === startRank && !board[r2][c]) {
            moves.push({ fr: r, fc: c, tr: r2, tc: c });
          }
        }
        for (const dc of [-1, 1]) {
          const tc = c + dc;
          if (!inBounds(r1, tc)) continue;
          const cap = board[r1][tc];
          if (cap && cap.c === opp) {
            pushPromoOrNormal(r, c, r1, tc);
          } else if (state.ep && state.ep.r === r1 && state.ep.c === tc) {
            moves.push({ fr: r, fc: c, tr: r1, tc, isEnPassant: true });
          }
        }
      } else if (p.t === 'n') {
        for (const [dr, dc] of [
          [-2, -1],
          [-2, 1],
          [-1, -2],
          [-1, 2],
          [1, -2],
          [1, 2],
          [2, -1],
          [2, 1],
        ]) {
          const tr = r + dr;
          const tc = c + dc;
          if (!inBounds(tr, tc)) continue;
          const target = board[tr][tc];
          if (!target || target.c !== cColor) moves.push({ fr: r, fc: c, tr, tc });
        }
      } else if (p.t === 'k') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            const tr = r + dr;
            const tc = c + dc;
            if (!inBounds(tr, tc)) continue;
            const target = board[tr][tc];
            if (!target || target.c !== cColor) moves.push({ fr: r, fc: c, tr, tc });
          }
        }
        // Castling
        const homeR = cColor === 'w' ? 7 : 0;
        if (r === homeR && c === 4 && !isSquareAttacked(board, homeR, 4, opp)) {
          const canK = cColor === 'w' ? state.castling.wK : state.castling.bK;
          const canQ = cColor === 'w' ? state.castling.wQ : state.castling.bQ;
          if (
            canK &&
            !board[homeR][5] &&
            !board[homeR][6] &&
            board[homeR][7]?.t === 'r' &&
            board[homeR][7]?.c === cColor &&
            !isSquareAttacked(board, homeR, 5, opp) &&
            !isSquareAttacked(board, homeR, 6, opp)
          ) {
            moves.push({ fr: homeR, fc: 4, tr: homeR, tc: 6, isCastle: 'K' });
          }
          if (
            canQ &&
            !board[homeR][3] &&
            !board[homeR][2] &&
            !board[homeR][1] &&
            board[homeR][0]?.t === 'r' &&
            board[homeR][0]?.c === cColor &&
            !isSquareAttacked(board, homeR, 3, opp) &&
            !isSquareAttacked(board, homeR, 2, opp)
          ) {
            moves.push({ fr: homeR, fc: 4, tr: homeR, tc: 2, isCastle: 'Q' });
          }
        }
      } else {
        const dirs =
          p.t === 'b'
            ? [
                [-1, -1],
                [-1, 1],
                [1, -1],
                [1, 1],
              ]
            : p.t === 'r'
              ? [
                  [-1, 0],
                  [1, 0],
                  [0, -1],
                  [0, 1],
                ]
              : [
                  [-1, -1],
                  [-1, 1],
                  [1, -1],
                  [1, 1],
                  [-1, 0],
                  [1, 0],
                  [0, -1],
                  [0, 1],
                ];
        for (const [dr, dc] of dirs) {
          let tr = r + dr;
          let tc = c + dc;
          while (inBounds(tr, tc)) {
            const target = board[tr][tc];
            if (!target) {
              moves.push({ fr: r, fc: c, tr, tc });
            } else {
              if (target.c !== cColor) moves.push({ fr: r, fc: c, tr, tc });
              break;
            }
            tr += dr;
            tc += dc;
          }
        }
      }
    }
  }

  return moves.filter((m) => {
    const next = applyMove(state, m);
    return !isInCheck(next.board, cColor);
  });
}

function evaluateBoard(board: Board): number {
  let score = 0; // positive = White advantage
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const pr = p.c === 'w' ? r : 7 - r;
      let pst = 0;
      if (p.t === 'p') pst = PST_PAWN[pr][c];
      else if (p.t === 'n') pst = PST_KNIGHT[pr][c];
      else if (p.t === 'b') pst = PST_BISHOP[pr][c];
      else if (p.t === 'r') pst = PST_ROOK[pr][c];
      else if (p.t === 'q') pst = PST_QUEEN[pr][c];
      else if (p.t === 'k') pst = PST_KING[pr][c];
      const val = PIECE_VALUES[p.t] + pst;
      score += p.c === 'w' ? val : -val;
    }
  }
  return score;
}

function orderMoves(state: ChessState, moves: Move[]): Move[] {
  return [...moves].sort((a, b) => {
    const capA = state.board[a.tr][a.tc] ? PIECE_VALUES[state.board[a.tr][a.tc]!.t] : 0;
    const capB = state.board[b.tr][b.tc] ? PIECE_VALUES[state.board[b.tr][b.tc]!.t] : 0;
    const promoA = a.promotion ? 800 : 0;
    const promoB = b.promotion ? 800 : 0;
    return capB + promoB - (capA + promoA);
  });
}

function minimax(
  state: ChessState,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
): number {
  const legal = generateLegalMoves(state);
  if (legal.length === 0) {
    if (isInCheck(state.board, state.turn)) {
      return state.turn === 'w' ? -50000 - depth * 10 : 50000 + depth * 10;
    }
    return 0; // Stalemate
  }
  if (depth === 0) return evaluateBoard(state.board);

  const ordered = orderMoves(state, legal);
  if (maximizingWhite) {
    let best = -Infinity;
    for (const m of ordered) {
      const val = minimax(applyMove(state, m), depth - 1, alpha, beta, false);
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const m of ordered) {
      const val = minimax(applyMove(state, m), depth - 1, alpha, beta, true);
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (alpha >= beta) break;
    }
    return best;
  }
}

function pickBestMove(state: ChessState, difficulty: 'easy' | 'medium'): Move | null {
  const legal = generateLegalMoves(state);
  if (legal.length === 0) return null;
  const maximizing = state.turn === 'w';
  const depth = difficulty === 'easy' ? 1 : 2;
  const ordered = orderMoves(state, legal);

  const scored = ordered.map((m) => ({
    move: m,
    score: minimax(applyMove(state, m), depth, -Infinity, Infinity, !maximizing),
  }));
  scored.sort((a, b) => (maximizing ? b.score - a.score : a.score - b.score));

  if (difficulty === 'easy' && scored.length > 1) {
    // Pick among top 2 sensible moves for approachable kid-friendly play
    const bestScore = scored[0].score;
    const candidates = scored.filter((s) => Math.abs(s.score - bestScore) <= 65);
    if (candidates.length > 1) {
      return candidates[Math.floor(Math.random() * Math.min(2, candidates.length))].move;
    }
  }
  return scored[0].move;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
function formatMoveSan(prev: ChessState, move: Move, next: ChessState): string {
  if (move.isCastle === 'K') return 'O-O';
  if (move.isCastle === 'Q') return 'O-O-O';
  const p = prev.board[move.fr][move.fc]!;
  const captured = Boolean(prev.board[move.tr][move.tc]) || Boolean(move.isEnPassant);
  const dest = `${FILES[move.tc]}${8 - move.tr}`;
  const prefix = p.t === 'p' ? (captured ? FILES[move.fc] : '') : p.t.toUpperCase();
  const capChar = captured ? 'x' : '';
  const promo = move.promotion ? `=${move.promotion.toUpperCase()}` : '';
  const oppLegal = generateLegalMoves(next);
  const chk = isInCheck(next.board, next.turn)
    ? oppLegal.length === 0
      ? '#'
      : '+'
    : '';
  return `${prefix}${capChar}${dest}${promo}${chk}`;
}

function playChessTone(kind: 'move' | 'capture' | 'check' | 'win'): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    if (kind === 'move') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.06);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (kind === 'capture') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.09);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.11);
    } else if (kind === 'check') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.setValueAtTime(680, now + 0.08);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.09);
      osc.frequency.setValueAtTime(784, now + 0.18);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.start(now);
      osc.stop(now + 0.38);
    }
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 450);
  } catch {
    // ignore audio failure
  }
}

const ChessPieceSvg: React.FC<{ piece: Piece; sizeClass?: string }> = ({
  piece,
  sizeClass = 'h-[78%] w-[78%]',
}) => {
  const isW = piece.c === 'w';
  const fill = isW ? '#fffdf7' : '#1e293b';
  const stroke = isW ? '#14324a' : '#f8fafc';
  const accent = isW ? '#cbd5e1' : '#475569';

  return (
    <svg
      viewBox="0 0 45 45"
      className={`${sizeClass} pointer-events-none select-none drop-shadow-[0_1.5px_1.5px_rgba(0,0,0,0.35)]`}
      aria-hidden="true"
    >
      {piece.t === 'p' && (
        <path
          d="M 22.5,9 C 19.5,9 17.5,11.2 17.5,14 C 17.5,15.8 18.5,17.3 20,18.2 C 17,19.8 15.5,22.8 15.5,26.5 C 15.5,28.5 16.5,30 16.5,30 L 12.5,34.5 L 12.5,37.5 L 32.5,37.5 L 32.5,34.5 L 28.5,30 C 28.5,30 29.5,28.5 29.5,26.5 C 29.5,22.8 28,19.8 25,18.2 C 26.5,17.3 27.5,15.8 27.5,14 C 27.5,11.2 25.5,9 22.5,9 z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
      )}
      {piece.t === 'r' && (
        <g fill={fill} stroke={stroke} strokeWidth="2.1" strokeLinejoin="round">
          <path d="M 11,37 L 34,37 L 34,33.5 L 11,33.5 z" />
          <path d="M 13.5,33.5 L 13.5,29.5 L 31.5,29.5 L 31.5,33.5 z" />
          <path d="M 15,29.5 L 15,17 L 30,17 L 30,29.5 z" />
          <path d="M 12,17 L 12,9.5 L 16.5,9.5 L 16.5,13 L 20,13 L 20,9.5 L 25,9.5 L 25,13 L 28.5,13 L 28.5,9.5 L 33,9.5 L 33,17 z" />
        </g>
      )}
      {piece.t === 'n' && (
        <g fill={fill} stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
          <path d="M 12,37 L 33,37 L 33,33.5 L 12,33.5 z" />
          <path d="M 22,10 C 31.5,11 33.5,21.5 32,33.5 L 14,33.5 C 14,27.5 19,25.5 20,21.5 C 17,22.5 14,23.5 11.5,21.5 C 9.5,20 11,16.5 14,14 C 15.5,12.8 16.5,10.5 18,9 C 19.5,10 20.5,10 22,10 z" />
          <circle cx="15.8" cy="15.2" r="1.2" fill={stroke} />
        </g>
      )}
      {piece.t === 'b' && (
        <g fill={fill} stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
          <path d="M 11.5,37 L 33.5,37 L 33.5,33.5 L 11.5,33.5 z" />
          <path d="M 15,33.5 C 13.5,28 15,21 22.5,14.5 C 30,21 31.5,28 30,33.5 z" />
          <circle cx="22.5" cy="9.5" r="2.6" />
          <path d="M 19.5,24 L 25.5,24 M 22.5,21 L 22.5,27" stroke={accent} strokeWidth="1.9" />
        </g>
      )}
      {piece.t === 'q' && (
        <g fill={fill} stroke={stroke} strokeWidth="2.0" strokeLinejoin="round">
          <path d="M 11,37 L 34,37 L 34,33.5 L 11,33.5 z" />
          <path d="M 13,33.5 L 8.5,16 L 16.5,23 L 22.5,11.5 L 28.5,23 L 36.5,16 L 32,33.5 z" />
          <circle cx="8.5" cy="14" r="2" />
          <circle cx="16.5" cy="11.5" r="2" />
          <circle cx="22.5" cy="9" r="2.2" />
          <circle cx="28.5" cy="11.5" r="2" />
          <circle cx="36.5" cy="14" r="2" />
        </g>
      )}
      {piece.t === 'k' && (
        <g fill={fill} stroke={stroke} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round">
          <path d="M 22.5,6.5 L 22.5,13.5 M 19,10 L 26,10" />
          <path d="M 11.5,37 L 33.5,37 L 33.5,33.5 L 11.5,33.5 z" />
          <path d="M 13,33.5 C 10.5,25 11.5,16.5 17.5,15.5 C 20,15 21.5,17 22.5,19 C 23.5,17 25,15 27.5,15.5 C 33.5,16.5 34.5,25 32,33.5 z" />
          <path d="M 14,30 L 31,30" stroke={accent} strokeWidth="1.7" />
        </g>
      )}
    </svg>
  );
};

interface HistoryEntry {
  stateBefore: ChessState;
  san: string;
  move: Move;
  captured: Piece | null;
}

export const ChessMiniGame: React.FC<{
  onComplete: (res: StoryMiniGameResult) => void;
  onClose: () => void;
}> = ({ onComplete, onClose }) => {
  const [game, setGame] = useState<ChessState>(() => createInitialState());
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [selected, setSelected] = useState<{ r: number; c: number } | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{ fr: number; fc: number; tr: number; tc: number } | null>(null);
  const [hintMove, setHintMove] = useState<Move | null>(null);
  const [difficulty, setDifficulty] = useState<'easy' | 'medium'>('easy');
  const [botThinking, setBotThinking] = useState(false);
  const [stageReplayKey, setStageReplayKey] = useState(0);

  const botTimerRef = useRef<number | null>(null);

  const legalMoves = useMemo(() => generateLegalMoves(game), [game]);
  const inCheckNow = useMemo(() => isInCheck(game.board, game.turn), [game]);
  const checkedKingPos = useMemo(
    () => (inCheckNow ? findKing(game.board, game.turn) : null),
    [game, inCheckNow],
  );

  const gameResult: 'playing' | 'checkmate_w' | 'checkmate_b' | 'draw' = useMemo(() => {
    if (legalMoves.length === 0) {
      if (inCheckNow) return game.turn === 'b' ? 'checkmate_w' : 'checkmate_b';
      return 'draw';
    }
    if (game.halfMove >= 100) return 'draw';
    return 'playing';
  }, [legalMoves, inCheckNow, game.turn, game.halfMove]);

  const playerMovesCount = useMemo(
    () => history.filter((h) => h.stateBefore.turn === 'w').length,
    [history],
  );

  const capturedByWhite = useMemo(
    () => history.filter((h) => h.stateBefore.turn === 'w' && h.captured).map((h) => h.captured!),
    [history],
  );
  const capturedByBlack = useMemo(
    () => history.filter((h) => h.stateBefore.turn === 'b' && h.captured).map((h) => h.captured!),
    [history],
  );

  const materialBalance = useMemo(() => {
    let wPts = 0;
    let bPts = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = game.board[r][c];
        if (!p || p.t === 'k') continue;
        const v = PIECE_VALUES[p.t] / 100;
        if (p.c === 'w') wPts += v;
        else bPts += v;
      }
    }
    return Math.round(wPts - bPts);
  }, [game.board]);

  const executeMove = useCallback((curState: ChessState, move: Move) => {
    const cap = curState.board[move.tr][move.tc]
      ? { ...curState.board[move.tr][move.tc]! }
      : move.isEnPassant
        ? { c: curState.turn === 'w' ? ('b' as Color) : ('w' as Color), t: 'p' as PieceType }
        : null;
    const next = applyMove(curState, move);
    const san = formatMoveSan(curState, move, next);

    if (san.endsWith('#')) playChessTone('win');
    else if (san.endsWith('+')) playChessTone('check');
    else if (cap) playChessTone('capture');
    else playChessTone('move');

    setGame(next);
    setHistory((prev) => [...prev, { stateBefore: curState, san, move, captured: cap }]);
    setSelected(null);
    setPendingPromo(null);
    setHintMove(null);
  }, []);

  // Bot (Mai) responds automatically on Black's turn
  useEffect(() => {
    if (gameResult !== 'playing' || game.turn !== 'b') {
      setBotThinking(false);
      return;
    }
    setBotThinking(true);
    botTimerRef.current = window.setTimeout(() => {
      const botMove = pickBestMove(game, difficulty);
      setBotThinking(false);
      if (botMove) {
        executeMove(game, botMove);
      }
    }, 550);

    return () => {
      if (botTimerRef.current !== null) {
        window.clearTimeout(botTimerRef.current);
        botTimerRef.current = null;
      }
    };
  }, [game, gameResult, difficulty, executeMove]);

  const handleRestart = () => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
    setBotThinking(false);
    setGame(createInitialState());
    setHistory([]);
    setSelected(null);
    setPendingPromo(null);
    setHintMove(null);
    setStageReplayKey((k) => k + 1);
  };

  const handleUndo = () => {
    if (botThinking || history.length === 0) return;
    // Undo back to White's turn (undo 2 plies if Black just moved, else 1)
    const stepsBack = game.turn === 'w' && history.length >= 2 ? 2 : 1;
    const targetIdx = Math.max(0, history.length - stepsBack);
    setGame(history[targetIdx].stateBefore);
    setHistory(history.slice(0, targetIdx));
    setSelected(null);
    setPendingPromo(null);
    setHintMove(null);
  };

  const handleHint = () => {
    if (game.turn !== 'w' || gameResult !== 'playing' || botThinking) return;
    const best = pickBestMove(game, 'medium');
    if (best) {
      setHintMove(best);
      setSelected({ r: best.fr, c: best.fc });
    }
  };

  const selectedLegalMoves = useMemo(() => {
    if (!selected) return [];
    return legalMoves.filter((m) => m.fr === selected.r && m.fc === selected.c);
  }, [selected, legalMoves]);

  const handleSquareClick = (r: number, c: number) => {
    if (gameResult !== 'playing' || game.turn !== 'w' || botThinking || pendingPromo) return;

    const matchingMoves = selectedLegalMoves.filter((m) => m.tr === r && m.tc === c);
    if (matchingMoves.length > 0) {
      if (matchingMoves.some((m) => m.promotion)) {
        setPendingPromo({ fr: selected!.r, fc: selected!.c, tr: r, tc: c });
        return;
      }
      executeMove(game, matchingMoves[0]);
      return;
    }

    const clickedPiece = game.board[r][c];
    if (clickedPiece && clickedPiece.c === 'w') {
      if (selected && selected.r === r && selected.c === c) {
        setSelected(null);
      } else {
        setSelected({ r, c });
        setHintMove(null);
      }
    } else {
      setSelected(null);
    }
  };

  const lastEntry = history.length > 0 ? history[history.length - 1] : null;
  const movePairs = useMemo(() => {
    const pairs: Array<{ num: number; w: string; b?: string }> = [];
    for (let i = 0; i < history.length; i += 2) {
      pairs.push({
        num: i / 2 + 1,
        w: history[i].san,
        b: history[i + 1]?.san,
      });
    }
    return pairs;
  }, [history]);

  const canFinishStory = gameResult === 'checkmate_w' || gameResult === 'draw' || playerMovesCount >= 4;
  const rewardPoints =
    gameResult === 'checkmate_w'
      ? 75
      : materialBalance >= 2 || playerMovesCount >= 6
        ? 60
        : 50;
  const rewardCoins = gameResult === 'checkmate_w' ? 30 : 20;

  return (
    <div>
      {/* Header */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-xl font-bold text-[#14324a]">
            ♟️ Ván Cờ Vua cùng Mai
          </h3>
          <p className="text-xs font-bold text-[#475569]">
            Bình tĩnh quan sát kỹ từng nước cờ như khi quan sát trước lúc qua đường
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#eef7ff] px-3 py-1 text-sm font-extrabold text-[#14324a] whitespace-nowrap"
        >
          Đóng
        </button>
      </div>

      {/* Live 3D Animated Sit-Down & Chess Duel Stage */}
      <ChessDuelStage3D
        turn={game.turn}
        botThinking={botThinking}
        moveCount={history.length}
        inCheck={inCheckNow}
        gameResult={gameResult}
        replayKey={stageReplayKey}
      />

      {/* Main 2-column layout: Board + Side Controls */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_250px] md:items-start">
        {/* Chessboard Container */}
        <div className="relative mx-auto w-full max-w-[420px]">
          {/* Top opponent strip (Mai - Black) */}
          <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold text-[#14324a]">
            <span className="flex items-center gap-1.5">
              <span>🎒 Mai (Quân Đen)</span>
              {botThinking && <span className="text-[#b45309]">· Đang suy nghĩ…</span>}
            </span>
            <span className="tabular-nums text-[#64748b]">
              {materialBalance < 0 ? `+${Math.abs(materialBalance)}` : ''}
            </span>
          </div>

          <div className="relative rounded-xl border-4 border-[#4a2c18] bg-[#4a2c18] p-1.5 shadow-[0_6px_0_rgba(20,50,74,0.28)]">
            <div className="grid grid-cols-8 overflow-hidden rounded-md border border-[#2c190c]">
              {game.board.map((row, r) =>
                row.map((cell, c) => {
                  const isLight = (r + c) % 2 === 0;
                  const isSelected = selected?.r === r && selected?.c === c;
                  const legalTarget = selectedLegalMoves.find((m) => m.tr === r && m.tc === c);
                  const isLastMove =
                    lastEntry &&
                    ((lastEntry.move.fr === r && lastEntry.move.fc === c) ||
                      (lastEntry.move.tr === r && lastEntry.move.tc === c));
                  const isHint =
                    hintMove &&
                    ((hintMove.fr === r && hintMove.fc === c) ||
                      (hintMove.tr === r && hintMove.tc === c));
                  const isKingInCheck =
                    checkedKingPos && checkedKingPos.r === r && checkedKingPos.c === c;

                  let bgClass = isLight ? 'bg-[#f4ecd8]' : 'bg-[#2e6f40]';
                  if (isLastMove) bgClass = isLight ? 'bg-[#e6df9c]' : 'bg-[#488a45]';
                  if (isSelected) bgClass = 'bg-[#fbbf24]';
                  if (isHint && !isSelected) bgClass = 'bg-[#fde047]';
                  if (isKingInCheck) bgClass = 'bg-[#ef4444]';

                  return (
                    <button
                      key={`${r}-${c}`}
                      type="button"
                      onClick={() => handleSquareClick(r, c)}
                      aria-label={`Ô ${FILES[c]}${8 - r}`}
                      className={`relative flex aspect-square cursor-pointer items-center justify-center transition-colors duration-150 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-[#ffb703] ${bgClass}`}
                    >
                      {/* Rank & File coordinates */}
                      {c === 0 && (
                        <span
                          className={`pointer-events-none absolute top-0.5 left-0.5 text-[9px] leading-none font-black ${
                            isLight ? 'text-[#2e6f40]' : 'text-[#f4ecd8]'
                          }`}
                        >
                          {8 - r}
                        </span>
                      )}
                      {r === 7 && (
                        <span
                          className={`pointer-events-none absolute right-0.5 bottom-0.5 text-[9px] leading-none font-black ${
                            isLight ? 'text-[#2e6f40]' : 'text-[#f4ecd8]'
                          }`}
                        >
                          {FILES[c]}
                        </span>
                      )}

                      {cell && <ChessPieceSvg piece={cell} />}

                      {/* Legal Move Affordance */}
                      {legalTarget && !cell && (
                        <span className="pointer-events-none h-3 w-3 rounded-full bg-[#14324a]/35" />
                      )}
                      {legalTarget && cell && (
                        <span className="pointer-events-none absolute inset-1 rounded-full border-[3px] border-[#14324a]/55" />
                      )}
                    </button>
                  );
                }),
              )}
            </div>

            {/* Pawn Promotion Choice Overlay */}
            {pendingPromo && (
              <div className="absolute inset-0 z-20 flex items-center justify-center rounded-lg bg-[#14324a]/70 p-3">
                <div className="rounded-2xl border-[3px] border-[#14324a] bg-white p-3 text-center shadow-lg">
                  <p className="mb-2 text-sm font-black text-[#14324a]">Chọn quân phong cấp:</p>
                  <div className="flex gap-2">
                    {(['q', 'r', 'b', 'n'] as PieceType[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() =>
                          executeMove(game, { ...pendingPromo, promotion: t })
                        }
                        className="grid h-12 w-12 cursor-pointer place-items-center rounded-xl border-2 border-[#14324a] bg-[#fff8d6] hover:bg-[#fde68a]"
                      >
                        <ChessPieceSvg piece={{ c: 'w', t }} sizeClass="h-9 w-9" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bottom player strip (An - White) */}
          <div className="mt-1.5 flex items-center justify-between text-xs font-extrabold text-[#14324a]">
            <span>🧒 An (Quân Trắng)</span>
            <span className="tabular-nums text-[#0f766e]">
              {materialBalance > 0 ? `+${materialBalance}` : ''} · {playerMovesCount} nước đã đi
            </span>
          </div>
        </div>

        {/* Right Side Panel: Turn, Difficulty, Captured, Move Log, Actions */}
        <div className="flex flex-col gap-2.5">
          {/* Status Banner (non-hue-only: explicit icon + text) */}
          <div
            className={`rounded-xl border-2 border-[#14324a] p-2.5 text-sm font-extrabold ${
              gameResult === 'checkmate_w'
                ? 'bg-[#dcfce7] text-[#14532d]'
                : gameResult === 'checkmate_b'
                  ? 'bg-[#fee2e2] text-[#7f1d1d]'
                  : inCheckNow
                    ? 'bg-[#fef3c7] text-[#92400e]'
                    : 'bg-[#fff8d6] text-[#14324a]'
            }`}
          >
            {gameResult === 'checkmate_w' && '🏆 Chiếu hết! An đã thắng Mai!'}
            {gameResult === 'checkmate_b' && '⚠️ Mai đã chiếu hết! Thử lại ván mới nhé.'}
            {gameResult === 'draw' && '🤝 Hòa cờ! Một ván đấu rất cân tài.'}
            {gameResult === 'playing' &&
              (inCheckNow
                ? `🚨 Chiếu tướng! ${game.turn === 'w' ? 'Bảo vệ Vua Trắng ngay!' : 'Mai đang tìm đường thoát!'}`
                : game.turn === 'w'
                  ? '♟️ Lượt của An — Chạm quân Trắng để đi'
                  : '⏳ Lượt của Mai — Đợi chút nhé…')}
          </div>

          {/* Difficulty Selector */}
          <div className="flex items-center justify-between gap-2 rounded-xl border-2 border-[#cbd5e1] bg-[#f8fafc] p-1.5">
            <span className="pl-1.5 text-xs font-extrabold text-[#475569]">Độ khó:</span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setDifficulty('easy')}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-extrabold whitespace-nowrap ${
                  difficulty === 'easy'
                    ? 'bg-[#14324a] text-white'
                    : 'bg-white text-[#475569]'
                }`}
              >
                Dễ
              </button>
              <button
                type="button"
                onClick={() => setDifficulty('medium')}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-extrabold whitespace-nowrap ${
                  difficulty === 'medium'
                    ? 'bg-[#14324a] text-white'
                    : 'bg-white text-[#475569]'
                }`}
              >
                Chiến thuật
              </button>
            </div>
          </div>

          {/* Captured Pieces */}
          <div className="rounded-xl border-2 border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-2 text-xs font-bold text-[#475569]">
            <div className="flex min-h-[20px] flex-wrap items-center gap-0.5">
              <span className="mr-1 text-[#14324a]">An ăn:</span>
              {capturedByWhite.length === 0 ? (
                <span className="text-[#94a3b8]">Chưa có</span>
              ) : (
                capturedByWhite.map((p, idx) => (
                  <span key={idx} className="inline-block h-4 w-4">
                    <ChessPieceSvg piece={p} sizeClass="h-4 w-4" />
                  </span>
                ))
              )}
            </div>
            <div className="mt-1 flex min-h-[20px] flex-wrap items-center gap-0.5">
              <span className="mr-1 text-[#14324a]">Mai ăn:</span>
              {capturedByBlack.length === 0 ? (
                <span className="text-[#94a3b8]">Chưa có</span>
              ) : (
                capturedByBlack.map((p, idx) => (
                  <span key={idx} className="inline-block h-4 w-4">
                    <ChessPieceSvg piece={p} sizeClass="h-4 w-4" />
                  </span>
                ))
              )}
            </div>
          </div>

          {/* Compact Algebraic Move History */}
          <div className="h-[104px] overflow-y-auto rounded-xl border-2 border-[#e2e8f0] bg-white px-2.5 py-2 text-xs font-bold text-[#14324a] tabular-nums">
            {movePairs.length === 0 ? (
              <p className="text-[#94a3b8]">Biên bản nước đi sẽ hiện ở đây…</p>
            ) : (
              <div className="grid grid-cols-2 gap-x-2 gap-y-0.5">
                {movePairs.map((mp) => (
                  <div key={mp.num} className="flex gap-1.5">
                    <span className="text-[#64748b]">{mp.num}.</span>
                    <span>{mp.w}</span>
                    {mp.b && <span className="text-[#475569]">{mp.b}</span>}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Utility Buttons */}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={handleHint}
              disabled={game.turn !== 'w' || gameResult !== 'playing' || botThinking}
              className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#fef3c7] px-2 py-2 text-xs font-extrabold text-[#14324a] whitespace-nowrap disabled:opacity-45"
            >
              💡 Gợi ý
            </button>
            <button
              type="button"
              onClick={handleUndo}
              disabled={botThinking || history.length === 0}
              className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#eef7ff] px-2 py-2 text-xs font-extrabold text-[#14324a] whitespace-nowrap disabled:opacity-45"
            >
              ↩ Đi lại
            </button>
            <button
              type="button"
              onClick={handleRestart}
              className="cursor-pointer rounded-xl border-2 border-[#14324a] bg-[#f1f5f9] px-2 py-2 text-xs font-extrabold text-[#14324a] whitespace-nowrap"
            >
              🔄 Ván mới
            </button>
          </div>

          {/* Complete Day 4 Story Action */}
          {canFinishStory ? (
            <button
              type="button"
              onClick={() =>
                onComplete({
                  passed: true,
                  score: rewardPoints,
                  safetyDelta: rewardPoints,
                  coins: rewardCoins,
                  summary:
                    gameResult === 'checkmate_w'
                      ? 'Chiếu hết Mai trong ván cờ vua Ngày 4'
                      : 'Chơi ván cờ vua điềm tĩnh cùng Mai ở Ngày 4',
                })
              }
              className="font-display min-h-[48px] w-full cursor-pointer rounded-2xl border-[3px] border-[#14324a] bg-[#2a9d8f] px-4 py-2.5 text-base font-bold text-white shadow-[0_4px_0_#14324a]"
            >
              {gameResult === 'checkmate_w'
                ? `Chiếu hết! Nhận +${rewardPoints} Điểm 🎉`
                : `Hoàn thành Ngày 4 (+${rewardPoints} Điểm) ✓`}
            </button>
          ) : (
            <p className="text-center text-xs font-bold text-[#64748b]">
              Đi ít nhất {Math.max(0, 4 - playerMovesCount)} nước nữa (hoặc chiếu hết Mai) để hoàn thành Ngày 4
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
