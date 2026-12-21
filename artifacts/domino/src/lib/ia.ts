// IA das CPUs do dominó pernambucano.
// ATENÇÃO: este arquivo é copiado em api-server/src/lib/ia.ts.
// Mantenha os dois idênticos (há um teste que verifica isso).

import { classificarBatida, type Peca } from "./regras";

export type Lado = "E" | "D";
export type Dificuldade = "facil" | "medio" | "dificil";

export interface JogadaIA {
  i: number;
  lado: Lado;
}

export interface ContextoIA {
  dificuldade: Dificuldade;
  uid: number;
  mao: Peca[];
  /** Pedras já na mesa, em ordem. */
  board: Peca[];
  /** faltas[j] = números que o jogador j mostrou não ter (passou com eles nas pontas). */
  faltas: number[][];
  /** Número aleatório em [0,1); injetável para testes. */
  random?: () => number;
}

interface Opcao {
  i: number;
  lado: Lado;
  peca: Peca;
  novaE: number;
  novaD: number;
}

function pontasDe(board: Peca[]): [number | null, number | null] {
  if (board.length === 0) return [null, null];
  return [board[0][0], board[board.length - 1][1]];
}

/** Todas as jogadas legais, incluindo as duas pontas quando a pedra encaixa em ambas. */
export function jogadasValidas(mao: Peca[], board: Peca[]): Opcao[] {
  const [e, d] = pontasDe(board);
  const ops: Opcao[] = [];
  mao.forEach((peca, i) => {
    if (e === null || d === null) {
      ops.push({ i, lado: "D", peca, novaE: peca[0], novaD: peca[1] });
      return;
    }
    if (peca[0] === e || peca[1] === e) {
      ops.push({ i, lado: "E", peca, novaE: peca[0] === e ? peca[1] : peca[0], novaD: d });
    }
    if (peca[0] === d || peca[1] === d) {
      ops.push({ i, lado: "D", peca, novaE: e, novaD: peca[1] === d ? peca[0] : peca[1] });
    }
  });
  return ops;
}

function pontasIguais(o: Opcao): boolean {
  return o.novaE === o.novaD;
}

function pontosDaBatida(o: Opcao, board: Peca[]): number {
  const [e, d] = pontasDe(board);
  return classificarBatida(o.peca, e, d).pontos;
}

function escolherMedio(ctx: ContextoIA, ops: Opcao[]): Opcao {
  const mao = ctx.mao;
  const score = (o: Opcao): number => {
    if (mao.length === 1) return 1000 + pontosDaBatida(o, ctx.board);
    let s = o.peca[0] + o.peca[1];
    if (pontasIguais(o)) s -= 8;
    if (mao.length === 2) s += 15;
    return s;
  };
  return ops.reduce((m, o) => (score(o) > score(m) ? o : m));
}

function escolherDificil(ctx: ContextoIA, ops: Opcao[]): Opcao {
  const { mao, uid, board, faltas } = ctx;
  const parceiro = (uid + 2) % 4;
  const adversarios = [(uid + 1) % 4, (uid + 3) % 4];

  // Quantas pedras de cada número já saíram (cada número aparece em 7 pedras).
  const jogadas = new Array<number>(7).fill(0);
  for (const [a, b] of board) {
    jogadas[a]++;
    if (a !== b) jogadas[b]++;
  }

  const score = (o: Opcao): number => {
    // Batida: sempre a de mais pontos.
    if (mao.length === 1) return 1000 + pontosDaBatida(o, board);

    const restante = mao.filter((_, k) => k !== o.i);
    const novas = [o.novaE, o.novaD];
    let s = 0;

    // Descarte: pedras pesadas primeiro (protege no trancado) e carroças cedo
    // (são as mais difíceis de encaixar depois).
    s += (o.peca[0] + o.peca[1]) * 0.8;
    if (o.peca[0] === o.peca[1]) s += 3;

    // Quase batendo: sobrar uma pedra que ainda encaixa nas pontas.
    if (restante.length === 1) {
      const u = restante[0];
      if (novas.some(n => u[0] === n || u[1] === n)) s += 30;
      else s += 6;
    }

    for (const n of novas) {
      // Deixar pontas que eu consigo jogar de novo.
      const minhas = restante.filter(p => p[0] === n || p[1] === n).length;
      s += minhas * 4;
      if (minhas === 0) s -= 3;

      // Parceiro sem esse número: não entregue a ponta que ele não joga.
      if (faltas[parceiro]?.includes(n)) s -= 9;
      // Adversários sem esse número: pontas que eles não conseguem usar.
      for (const adv of adversarios) if (faltas[adv]?.includes(n)) s += 8;

      // Número quase esgotado na mesa: poucas pedras restantes para encaixar.
      if (jogadas[n] >= 6 && minhas === 0) s -= 2;
    }

    // Pontas iguais permitem Cruzada/Lá e Lô para quem tiver a carroça;
    // só vale se os dois adversários já faltaram nesse número.
    if (pontasIguais(o)) {
      const seguro = adversarios.every(a => faltas[a]?.includes(o.novaE));
      s += seguro ? 4 : -14;
    }
    return s;
  };

  let melhor = ops[0];
  let melhorScore = -Infinity;
  for (const o of ops) {
    const sc = score(o);
    if (sc > melhorScore) { melhorScore = sc; melhor = o; }
  }
  return melhor;
}

/** Escolhe a jogada da CPU. Retorna null se não houver jogada (deve passar). */
export function escolherJogada(ctx: ContextoIA): JogadaIA | null {
  const ops = jogadasValidas(ctx.mao, ctx.board);
  if (ops.length === 0) return null;

  let o: Opcao;
  switch (ctx.dificuldade) {
    case "facil": {
      const r = (ctx.random ?? Math.random)();
      o = ops[Math.floor(r * ops.length)];
      break;
    }
    case "medio":
      o = escolherMedio(ctx, ops);
      break;
    default:
      o = escolherDificil(ctx, ops);
  }
  return { i: o.i, lado: o.lado };
}

