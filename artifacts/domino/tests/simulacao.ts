import { escolherJogada, type Dificuldade } from "../src/lib/ia";
import { classificarBatida, resolverTrancado, somaMao, type Peca } from "../src/lib/regras";

export function prng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Joga uma mão completa (4 CPUs). Retorna pontos por dupla. */
export function jogaMao(nivelA: Dificuldade, nivelB: Dificuldade, rnd: () => number): { A: number; B: number } {
  const todas: Peca[] = [];
  for (let x = 0; x <= 6; x++) for (let y = x; y <= 6; y++) todas.push([x, y]);
  for (let i = todas.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [todas[i], todas[j]] = [todas[j], todas[i]];
  }
  const maos: Peca[][] = [0, 1, 2, 3].map(i => todas.slice(i * 6, i * 6 + 6));
  const nivel = (u: number) => (u % 2 === 0 ? nivelA : nivelB);
  const faltas: number[][] = [[], [], [], []];
  const board: Peca[] = [];

  // Abre quem tem a maior carroça.
  let turno = 0;
  outer: for (let d = 6; d >= 0; d--)
    for (let i = 0; i < 4; i++)
      if (maos[i].some(([a, b]) => a === d && b === d)) { turno = i; break outer; }
  const idx = maos[turno].findIndex(([a, b]) => a === b && maos[turno].every(([c, e]) => c !== e || c <= a));
  board.push(maos[turno].splice(idx >= 0 ? idx : 0, 1)[0]);
  turno = (turno + 1) % 4;

  let passes = 0;
  for (;;) {
    const mao = maos[turno];
    const e = board[0][0], d = board[board.length - 1][1];
    const j = escolherJogada({ dificuldade: nivel(turno), uid: turno, mao, board, faltas, random: rnd });
    if (!j) {
      for (const n of [e, d]) if (!faltas[turno].includes(n)) faltas[turno].push(n);
      if (++passes >= 4) {
        const sa = somaMao(maos[0]) + somaMao(maos[2]);
        const sb = somaMao(maos[1]) + somaMao(maos[3]);
        const t = resolverTrancado(sa, sb);
        return { A: t === "A" ? 1 : 0, B: t === "B" ? 1 : 0 };
      }
    } else {
      passes = 0;
      const [peca] = mao.splice(j.i, 1);
      const { pontos } = classificarBatida(peca, e, d);
      if (j.lado === "E") board.unshift(peca[1] === e ? peca : [peca[1], peca[0]]);
      else board.push(peca[0] === d ? peca : [peca[1], peca[0]]);
      if (mao.length === 0) return turno % 2 === 0 ? { A: pontos, B: 0 } : { A: 0, B: pontos };
    }
    turno = (turno + 1) % 4;
  }
}

export function duelo(nivelA: Dificuldade, nivelB: Dificuldade, maos: number, seed: number) {
  const rnd = prng(seed);
  let A = 0, B = 0, vA = 0, vB = 0;
  for (let k = 0; k < maos; k++) {
    // alterna quem senta no lugar A/B para neutralizar vantagem de posição
    const inv = k % 2 === 1;
    const r = inv ? jogaMao(nivelB, nivelA, rnd) : jogaMao(nivelA, nivelB, rnd);
    const a = inv ? r.B : r.A, b = inv ? r.A : r.B;
    A += a; B += b;
    if (a > b) vA++; else if (b > a) vB++;
  }
  return { pontosA: A, pontosB: B, maosA: vA, maosB: vB };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const n = 4000;
  for (const [x, y] of [["dificil", "facil"], ["dificil", "medio"], ["medio", "facil"]] as const)
    console.log(x, "x", y, duelo(x, y, n, 42));
}
