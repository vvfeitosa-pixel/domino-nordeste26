// Burrinho: variante nordestina de dominó, cada um por si.
//
// Regras implementadas (explicadas pelo usuário):
// - 2 ou mais jogadores; cada um começa puxando 3 pedras. O restante é o dorme.
// - A mesa é uma fila com duas pontas, a partir da primeira pedra.
// - Primeira rodada: cada jogador sorteia uma pedra; quem tiver a maior começa.
//   O jogo segue no sentido horário (índice crescente).
// - Quem não tem pedra que encaixe puxa do dorme até aparecer uma que encaixe.
//   Se o dorme acabar e ainda não houver jogada, passa a vez.
// - A rodada continua até sobrar um só jogador com pedras: ele é o "burro".
// - O burro puxa uma pedra a mais na rodada seguinte.
// - Carroças não têm efeito especial.
// - A partida termina quando não há mais pedras no dorme.
//
// Premissas assumidas (confirmar com o usuário):
// - "Maior pedra": maior soma; em empate, o maior lado.
// - Rodadas seguintes: o burro da rodada anterior começa.
// - "Não há mais pedras no dorme": a partida acaba quando, ao distribuir a próxima
//   rodada, as mãos usariam todas as 28 pedras (dorme vazio).
// - Jogo trancado (todos passam, dorme vazio): burro é quem tem mais pedras;
//   empate pela maior soma de pontos, depois pelo menor índice.

import type { Peca } from "./regras";

export type Lado = "E" | "D";

export const TOTAL_PEDRAS = 28;
export const PEDRAS_INICIAIS = 3;

export interface Jogada {
  i: number;
  lado: Lado;
}

export interface EstadoBurrinho {
  maos: Peca[][];
  board: Peca[];
  esquerda: number | null;
  direita: number | null;
  dorme: number;
  turno: number;
  pedrasBase: number[];
  ordemSaida: number[];
  rodadaFim: boolean;
  fimPartida: boolean;
  burro: number | null;
  rodada: number;
  sorteio: Peca[];
}

function embaralhar<T>(arr: T[], rnd: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function todasPecas(): Peca[] {
  const p: Peca[] = [];
  for (let x = 0; x <= 6; x++) for (let y = x; y <= 6; y++) p.push([x, y]);
  return p;
}

/** Compara pedras: maior soma; em empate, maior lado. */
export function maiorPeca(a: Peca, b: Peca): number {
  const sa = a[0] + a[1], sb = b[0] + b[1];
  if (sa !== sb) return sa - sb;
  return Math.max(...a) - Math.max(...b);
}

export class JogoBurrinho {
  private n: number;
  private rnd: () => number;
  private maos: Peca[][] = [];
  private dormeP: Peca[] = [];
  private board: Peca[] = [];
  private turno = 0;
  private pedrasBase: number[];
  private ordemSaida: number[] = [];
  private passes = 0;
  private rodadaFim = false;
  private fimPartida = false;
  private burro: number | null = null;
  private rodada = 0;
  private sorteio: Peca[] = [];

  constructor(nJogadores: number, rnd: () => number = Math.random) {
    if (!Number.isInteger(nJogadores) || nJogadores < 2) {
      throw new Error("O burrinho precisa de pelo menos 2 jogadores.");
    }
    if (nJogadores * PEDRAS_INICIAIS >= TOTAL_PEDRAS) {
      throw new Error("Jogadores demais para as 28 pedras.");
    }
    this.n = nJogadores;
    this.rnd = rnd;
    this.pedrasBase = new Array(nJogadores).fill(PEDRAS_INICIAIS);
    this.iniciarRodada(null);
  }

  private iniciarRodada(quemComeca: number | null): void {
    const soma = this.pedrasBase.reduce((s, v) => s + v, 0);
    if (soma >= TOTAL_PEDRAS) {
      this.fimPartida = true;
      return;
    }

    this.rodada++;
    this.board = [];
    this.ordemSaida = [];
    this.passes = 0;
    this.rodadaFim = false;
    this.burro = null;
    this.sorteio = [];

    if (quemComeca === null) {
      // Sorteio: cada um tira uma pedra; a maior começa. As pedras voltam ao monte.
      const tiradas = embaralhar(todasPecas(), this.rnd).slice(0, this.n);
      this.sorteio = tiradas;
      let melhor = 0;
      for (let i = 1; i < this.n; i++) if (maiorPeca(tiradas[i], tiradas[melhor]) > 0) melhor = i;
      this.turno = melhor;
    } else {
      this.turno = quemComeca;
    }

    const emb = embaralhar(todasPecas(), this.rnd);
    let pos = 0;
    this.maos = this.pedrasBase.map(q => {
      const m = emb.slice(pos, pos + q);
      pos += q;
      return m;
    });
    this.dormeP = emb.slice(pos);
  }

  // ─── consultas ────────────────────────────────────────────────────────────

  private pontas(): [number | null, number | null] {
    if (this.board.length === 0) return [null, null];
    return [this.board[0][0], this.board[this.board.length - 1][1]];
  }

  private encaixa(peca: Peca, lado: Lado): boolean {
    if (this.board.length === 0) return true;
    const [e, d] = this.pontas();
    const alvo = lado === "E" ? e : d;
    return peca[0] === alvo || peca[1] === alvo;
  }

  jogadasValidas(jogador: number = this.turno): Jogada[] {
    const js: Jogada[] = [];
    this.maos[jogador].forEach((p, i) => {
      if (this.board.length === 0) { js.push({ i, lado: "D" }); return; }
      if (this.encaixa(p, "E")) js.push({ i, lado: "E" });
      if (this.encaixa(p, "D")) js.push({ i, lado: "D" });
    });
    return js;
  }

  private ativos(): number[] {
    const r: number[] = [];
    for (let i = 0; i < this.n; i++) if (this.maos[i].length > 0) r.push(i);
    return r;
  }

  private proximoAtivo(de: number): number {
    for (let k = 1; k <= this.n; k++) {
      const j = (de + k) % this.n;
      if (this.maos[j].length > 0) return j;
    }
    return de;
  }

  // ─── ações ────────────────────────────────────────────────────────────────

  private podeAgir(): string | null {
    if (this.fimPartida) return "A partida terminou.";
    if (this.rodadaFim) return "A rodada terminou.";
    return null;
  }

  jogar(jogador: number, i: number, lado: Lado): { ok: boolean; mensagem: string } {
    const erro = this.podeAgir();
    if (erro) return { ok: false, mensagem: erro };
    if (jogador !== this.turno) return { ok: false, mensagem: "Não é a sua vez." };
    const mao = this.maos[jogador];
    if (i < 0 || i >= mao.length) return { ok: false, mensagem: "Índice inválido." };
    const peca = mao[i];
    if (!this.encaixa(peca, lado)) return { ok: false, mensagem: "Essa pedra não encaixa nesse lado." };

    const [e, d] = this.pontas();
    mao.splice(i, 1);
    if (this.board.length === 0) this.board.push(peca);
    else if (lado === "E") this.board.unshift(peca[1] === e ? peca : [peca[1], peca[0]]);
    else this.board.push(peca[0] === d ? peca : [peca[1], peca[0]]);

    this.passes = 0;
    if (mao.length === 0) this.ordemSaida.push(jogador);

    const ativos = this.ativos();
    if (ativos.length <= 1) {
      this.encerrarRodada(ativos[0] ?? null);
    } else {
      this.turno = this.proximoAtivo(jogador);
    }
    return { ok: true, mensagem: "" };
  }

  /** Puxa uma pedra do dorme. Só vale para quem não tem jogada. */
  comprar(jogador: number): { ok: boolean; peca?: Peca; mensagem: string } {
    const erro = this.podeAgir();
    if (erro) return { ok: false, mensagem: erro };
    if (jogador !== this.turno) return { ok: false, mensagem: "Não é a sua vez." };
    if (this.jogadasValidas(jogador).length > 0) return { ok: false, mensagem: "Você tem jogada: só puxa quem não tem pedra que encaixe." };
    const peca = this.dormeP.shift();
    if (!peca) return { ok: false, mensagem: "O dorme está vazio." };
    this.maos[jogador].push(peca);
    return { ok: true, peca, mensagem: "" };
  }

  /** Passa a vez. Só vale sem jogada e com o dorme vazio. */
  passar(jogador: number): { ok: boolean; mensagem: string } {
    const erro = this.podeAgir();
    if (erro) return { ok: false, mensagem: erro };
    if (jogador !== this.turno) return { ok: false, mensagem: "Não é a sua vez." };
    if (this.jogadasValidas(jogador).length > 0) return { ok: false, mensagem: "Você tem jogada." };
    if (this.dormeP.length > 0) return { ok: false, mensagem: "Puxe do dorme antes de passar." };

    this.passes++;
    const ativos = this.ativos();
    if (this.passes >= ativos.length) {
      this.encerrarRodada(this.burroDoTrancado(ativos));
    } else {
      this.turno = this.proximoAtivo(jogador);
    }
    return { ok: true, mensagem: "" };
  }

  private burroDoTrancado(ativos: number[]): number {
    const soma = (i: number) => this.maos[i].reduce((s, [a, b]) => s + a + b, 0);
    return ativos.reduce((pior, i) => {
      if (this.maos[i].length !== this.maos[pior].length) return this.maos[i].length > this.maos[pior].length ? i : pior;
      if (soma(i) !== soma(pior)) return soma(i) > soma(pior) ? i : pior;
      return pior;
    });
  }

  private encerrarRodada(burro: number | null): void {
    this.rodadaFim = true;
    this.burro = burro;
    if (burro !== null) this.pedrasBase[burro]++;
  }

  /** Distribui a próxima rodada; o burro anterior começa. Pode encerrar a partida. */
  proximaRodada(): { ok: boolean; mensagem: string } {
    if (this.fimPartida) return { ok: false, mensagem: "A partida terminou." };
    if (!this.rodadaFim) return { ok: false, mensagem: "A rodada ainda não terminou." };
    this.iniciarRodada(this.burro);
    return { ok: true, mensagem: "" };
  }

  estado(): EstadoBurrinho {
    const [esquerda, direita] = this.pontas();
    return {
      maos: this.maos.map(m => [...m]),
      board: [...this.board],
      esquerda,
      direita,
      dorme: this.dormeP.length,
      turno: this.turno,
      pedrasBase: [...this.pedrasBase],
      ordemSaida: [...this.ordemSaida],
      rodadaFim: this.rodadaFim,
      fimPartida: this.fimPartida,
      burro: this.burro,
      rodada: this.rodada,
      sorteio: this.sorteio.map(p => [...p] as Peca),
    };
  }
}
