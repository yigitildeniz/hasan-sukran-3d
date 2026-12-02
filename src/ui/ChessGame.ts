type Color = 'w' | 'b';
type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';

interface Piece {
  color: Color;
  type: PieceType;
}

interface Move {
  fr: number;
  fc: number;
  tr: number;
  tc: number;
  capture?: Piece;
}

const SYMBOLS: Record<Color, Record<PieceType, string>> = {
  w: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' },
  b: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' },
};

const PIECE_VALUES: Record<PieceType, number> = {
  P: 10,
  N: 32,
  B: 33,
  R: 50,
  Q: 90,
  K: 900,
};

/**
 * Playable Chess modal for the Akıl Oyunları Sınıfı (Mind Games Classroom).
 * Supports full legal move validation (including check prevention & pawn promotion),
 * smart AI opponent mode ("Bilgisayara Karşı") or local 2-player mode ("2 Kişilik"),
 * crisp Unicode pieces, highlighted legal destinations, and clean return to the 3D world.
 */
export class ChessGameModal {
  private root: HTMLElement;
  private boardEl: HTMLElement;
  private statusEl: HTMLElement;
  private modeBtnEl: HTMLButtonElement;
  private capturedWEl: HTMLElement;
  private capturedBEl: HTMLElement;

  private board: (Piece | null)[][] = [];
  private turn: Color = 'w';
  private selected: { r: number; c: number } | null = null;
  private legalMoves: Move[] = [];
  private lastMove: Move | null = null;
  private vsAI = true;
  private gameOver = false;
  private aiTimer: number | null = null;
  private capturedWhite: PieceType[] = [];
  private capturedBlack: PieceType[] = [];

  open = false;

  constructor(
    container: HTMLElement,
    private onToggleOpen: (open: boolean) => void,
    private onMoveSound?: () => void,
  ) {
    this.root = document.createElement('div');
    this.root.className = 'chess-overlay';
    this.root.innerHTML = `
      <div class="chess-modal hud-panel">
        <div class="chess-header">
          <div>
            <div class="chess-kicker">AKIL OYUNLARI SINIFI</div>
            <div class="chess-title">Satranç Masası</div>
          </div>
          <div class="chess-actions">
            <button type="button" class="mod-btn chess-mode-btn">Mod: Bilgisayara Karşı</button>
            <button type="button" class="mod-btn chess-reset-btn">Yeni Oyun</button>
            <button type="button" class="mod-close chess-close-btn" title="Masadan Kalk">✕</button>
          </div>
        </div>
        <div class="chess-status">Sıra: Beyaz (Sen)</div>
        <div class="chess-captured-row">
          <span class="chess-cap-b"></span>
          <span class="chess-cap-w"></span>
        </div>
        <div class="chess-board"></div>
        <div class="chess-footer">
          <span>Taş seç ve yeşil karelere tıkla · Piyon son sırada Vezir olur</span>
          <button type="button" class="mod-resume chess-exit-btn">Masadan Kalk</button>
        </div>
      </div>
    `;
    container.appendChild(this.root);

    this.boardEl = this.root.querySelector('.chess-board')!;
    this.statusEl = this.root.querySelector('.chess-status')!;
    this.modeBtnEl = this.root.querySelector('.chess-mode-btn')!;
    this.capturedWEl = this.root.querySelector('.chess-cap-w')!;
    this.capturedBEl = this.root.querySelector('.chess-cap-b')!;

    this.modeBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.vsAI = !this.vsAI;
      this.modeBtnEl.textContent = this.vsAI ? 'Mod: Bilgisayara Karşı' : 'Mod: 2 Kişilik';
      this.reset();
    });

    this.root.querySelector('.chess-reset-btn')!.addEventListener('click', (e) => {
      e.stopPropagation();
      this.reset();
    });

    const closeFn = (e: Event) => {
      e.stopPropagation();
      this.setOpen(false);
    };
    this.root.querySelector('.chess-close-btn')!.addEventListener('click', closeFn);
    this.root.querySelector('.chess-exit-btn')!.addEventListener('click', closeFn);

    window.addEventListener('keydown', (e) => {
      if (this.open && e.code === 'Escape') {
        e.preventDefault();
        this.setOpen(false);
      }
    });

    this.reset();
  }

  setOpen(open: boolean): void {
    if (this.open === open) return;
    this.open = open;
    this.root.classList.toggle('open', open);
    if (!open && this.aiTimer !== null) {
      window.clearTimeout(this.aiTimer);
      this.aiTimer = null;
    }
    this.onToggleOpen(open);
  }

  reset(): void {
    if (this.aiTimer !== null) {
      window.clearTimeout(this.aiTimer);
      this.aiTimer = null;
    }
    const backRank: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
    this.board = Array.from({ length: 8 }, () => Array<Piece | null>(8).fill(null));
    for (let c = 0; c < 8; c++) {
      this.board[0][c] = { color: 'b', type: backRank[c] };
      this.board[1][c] = { color: 'b', type: 'P' };
      this.board[6][c] = { color: 'w', type: 'P' };
      this.board[7][c] = { color: 'w', type: backRank[c] };
    }
    this.turn = 'w';
    this.selected = null;
    this.legalMoves = [];
    this.lastMove = null;
    this.gameOver = false;
    this.capturedWhite = [];
    this.capturedBlack = [];
    this.render();
  }

  private render(): void {
    this.boardEl.innerHTML = '';
    const moveTargets = new Set(this.legalMoves.map((m) => `${m.tr},${m.tc}`));

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = document.createElement('button');
        sq.type = 'button';
        const isLight = (r + c) % 2 === 0;
        sq.className = `chess-sq ${isLight ? 'light' : 'dark'}`;
        if (this.selected && this.selected.r === r && this.selected.c === c) {
          sq.classList.add('selected');
        }
        if (
          this.lastMove &&
          ((this.lastMove.fr === r && this.lastMove.fc === c) || (this.lastMove.tr === r && this.lastMove.tc === c))
        ) {
          sq.classList.add('last-move');
        }
        if (moveTargets.has(`${r},${c}`)) {
          sq.classList.add(this.board[r][c] ? 'can-capture' : 'can-move');
        }

        const p = this.board[r][c];
        if (p) {
          const span = document.createElement('span');
          span.className = `chess-piece ${p.color === 'w' ? 'white' : 'black'}`;
          span.textContent = SYMBOLS[p.color][p.type];
          sq.appendChild(span);
        }

        sq.addEventListener('click', (e) => {
          e.stopPropagation();
          this.onSquareClick(r, c);
        });
        this.boardEl.appendChild(sq);
      }
    }

    this.capturedBEl.textContent = this.capturedBlack.map((t) => SYMBOLS.b[t]).join('');
    this.capturedWEl.textContent = this.capturedWhite.map((t) => SYMBOLS.w[t]).join('');

    if (!this.gameOver) {
      const inCheck = this.isKingInCheck(this.board, this.turn);
      const who = this.turn === 'w' ? 'Beyaz' : this.vsAI ? 'Siyah (Bilgisayar)' : 'Siyah';
      this.statusEl.textContent = inCheck ? `⚠️ ŞAH! Sıra: ${who}` : `Sıra: ${who}`;
    }
  }

  private onSquareClick(r: number, c: number): void {
    if (this.gameOver) return;
    if (this.vsAI && this.turn === 'b') return;

    const chosenMove = this.legalMoves.find((m) => m.tr === r && m.tc === c);
    if (chosenMove) {
      this.executeMove(chosenMove);
      return;
    }

    const piece = this.board[r][c];
    if (piece && piece.color === this.turn) {
      this.selected = { r, c };
      this.legalMoves = this.getLegalMovesForSquare(this.board, r, c);
    } else {
      this.selected = null;
      this.legalMoves = [];
    }
    this.render();
  }

  private executeMove(m: Move): void {
    const moving = this.board[m.fr][m.fc]!;
    const target = this.board[m.tr][m.tc];
    if (target) {
      if (target.color === 'b') this.capturedBlack.push(target.type);
      else this.capturedWhite.push(target.type);
    }

    this.board[m.tr][m.tc] = moving;
    this.board[m.fr][m.fc] = null;

    // Auto-promote pawn reaching last rank
    if (moving.type === 'P' && (m.tr === 0 || m.tr === 7)) {
      moving.type = 'Q';
    }

    this.lastMove = m;
    this.selected = null;
    this.legalMoves = [];
    this.onMoveSound?.();

    this.turn = this.turn === 'w' ? 'b' : 'w';
    const nextMoves = this.getAllLegalMoves(this.board, this.turn);
    if (nextMoves.length === 0) {
      this.gameOver = true;
      const inCheck = this.isKingInCheck(this.board, this.turn);
      if (inCheck) {
        const winner = this.turn === 'w' ? 'Siyah' : 'Beyaz';
        this.statusEl.textContent = `🏆 ŞAH MAT! Kazanan: ${winner}`;
      } else {
        this.statusEl.textContent = '🤝 PAT! Oyun berabere bitti.';
      }
      this.render();
      return;
    }

    this.render();

    if (this.vsAI && this.turn === 'b') {
      this.aiTimer = window.setTimeout(() => {
        this.aiTimer = null;
        this.makeAIMove();
      }, 360);
    }
  }

  private makeAIMove(): void {
    if (this.gameOver || this.turn !== 'b') return;
    const moves = this.getAllLegalMoves(this.board, 'b');
    if (moves.length === 0) return;

    // Lightweight 1-ply + capture/center heuristic so AI plays smart & responsive moves
    let bestScore = -Infinity;
    let bestMoves: Move[] = [];

    for (const m of moves) {
      let score = 0;
      const cap = this.board[m.tr][m.tc];
      if (cap) score += PIECE_VALUES[cap.type] * 1.4;

      const copy = this.cloneBoard(this.board);
      const p = copy[m.fr][m.fc]!;
      copy[m.tr][m.tc] = p;
      copy[m.fr][m.fc] = null;
      if (p.type === 'P' && m.tr === 7) p.type = 'Q';

      if (this.isKingInCheck(copy, 'w')) score += 16;
      // Prefer central control
      const centerBonus = 3.5 - (Math.abs(3.5 - m.tr) + Math.abs(3.5 - m.tc)) * 0.5;
      score += centerBonus;

      // Avoid moving a valuable piece onto an immediately attacked square
      if (this.isSquareAttacked(copy, m.tr, m.tc, 'w')) {
        score -= PIECE_VALUES[p.type] * 0.75;
      }

      if (score > bestScore + 0.01) {
        bestScore = score;
        bestMoves = [m];
      } else if (Math.abs(score - bestScore) <= 0.01) {
        bestMoves.push(m);
      }
    }

    const pick = bestMoves[Math.floor(Math.random() * bestMoves.length)];
    this.executeMove(pick);
  }

  private cloneBoard(b: (Piece | null)[][]): (Piece | null)[][] {
    return b.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
  }

  private getAllLegalMoves(b: (Piece | null)[][], color: Color): Move[] {
    const out: Move[] = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (b[r][c]?.color === color) {
          out.push(...this.getLegalMovesForSquare(b, r, c));
        }
      }
    }
    return out;
  }

  private getLegalMovesForSquare(b: (Piece | null)[][], r: number, c: number): Move[] {
    const p = b[r][c];
    if (!p) return [];
    const pseudo = this.getPseudoMoves(b, r, c, p);
    return pseudo.filter((m) => {
      const copy = this.cloneBoard(b);
      copy[m.tr][m.tc] = copy[m.fr][m.fc];
      copy[m.fr][m.fc] = null;
      return !this.isKingInCheck(copy, p.color);
    });
  }

  private isKingInCheck(b: (Piece | null)[][], color: Color): boolean {
    let kr = -1;
    let kc = -1;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (p && p.color === color && p.type === 'K') {
          kr = r;
          kc = c;
          break;
        }
      }
    }
    if (kr === -1) return false;
    return this.isSquareAttacked(b, kr, kc, color === 'w' ? 'b' : 'w');
  }

  private isSquareAttacked(b: (Piece | null)[][], tr: number, tc: number, byColor: Color): boolean {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (!p || p.color !== byColor) continue;
        const moves = this.getPseudoMoves(b, r, c, p);
        if (moves.some((m) => m.tr === tr && m.tc === tc)) return true;
      }
    }
    return false;
  }

  private getPseudoMoves(b: (Piece | null)[][], r: number, c: number, p: Piece): Move[] {
    const moves: Move[] = [];
    const inBounds = (rr: number, cc: number) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8;
    const addSlide = (dirs: [number, number][]) => {
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (inBounds(nr, nc)) {
          const target = b[nr][nc];
          if (!target) {
            moves.push({ fr: r, fc: c, tr: nr, tc: nc });
          } else {
            if (target.color !== p.color) moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: target });
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    };

    if (p.type === 'P') {
      const dir = p.color === 'w' ? -1 : 1;
      const startRow = p.color === 'w' ? 6 : 1;
      if (inBounds(r + dir, c) && !b[r + dir][c]) {
        moves.push({ fr: r, fc: c, tr: r + dir, tc: c });
        if (r === startRow && !b[r + dir * 2][c]) {
          moves.push({ fr: r, fc: c, tr: r + dir * 2, tc: c });
        }
      }
      for (const dc of [-1, 1]) {
        const nr = r + dir;
        const nc = c + dc;
        if (inBounds(nr, nc) && b[nr][nc] && b[nr][nc]!.color !== p.color) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: b[nr][nc]! });
        }
      }
    } else if (p.type === 'N') {
      for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const t = b[nr][nc];
        if (!t || t.color !== p.color) moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: t ?? undefined });
      }
    } else if (p.type === 'B') {
      addSlide([[-1, -1], [-1, 1], [1, -1], [1, 1]]);
    } else if (p.type === 'R') {
      addSlide([[-1, 0], [1, 0], [0, -1], [0, 1]]);
    } else if (p.type === 'Q') {
      addSlide([[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]);
    } else if (p.type === 'K') {
      for (const [dr, dc] of [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (!inBounds(nr, nc)) continue;
        const t = b[nr][nc];
        if (!t || t.color !== p.color) moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: t ?? undefined });
      }
    }
    return moves;
  }
}
