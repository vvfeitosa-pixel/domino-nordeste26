/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from "vitest";
import { JogoBurrinho, maiorPeca } from "../src/lib/burrinho";
import type { Peca } from "../src/lib/regras";
import { prng } from "./simulacao";

function prepara(g: any, p: { maos: Peca[][]; board?: Peca[]; dorme?: Peca[]; turno?: number }) {
  g.maos = p.maos;
  g.board = p.board ?? [];
  g.dormeP = p.dorme ?? [];
  g.turno = p.turno ?? 0;
  g.passes = 0;
  g.rodadaFim = false;
  g.ordemSaida = [];
}

describe("distribuição", () => {
  it("cada jogador começa com 3 pedras e o resto vai para o dorme", () => {
    for (const n of [2, 3, 4]) {
      const e = new JogoBurrinho(n, prng(1)).estado();
      expect(e.maos).toHaveLength(n);
      e.maos.forEach(m => expect(m).toHaveLength(3));
      expect(e.dorme).toBe(28 - 3 * n);
    }
  });
  it("não há pedras repetidas entre mãos e dorme", () => {
    const g: any = new JogoBurrinho(4, prng(2));
    const todas = [...g.maos.flat(), ...g.dormeP].map((p: Peca) => p.join(","));
    expect(new Set(todas).size).toBe(28);
  });
  it("exige pelo menos 2 jogadores", () => {
    expect(() => new JogoBurrinho(1)).toThrow();
  });
});

describe("quem começa", () => {
  it("na primeira rodada, quem sorteou a maior pedra começa", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const e = new JogoBurrinho(4, prng(seed)).estado();
      const melhor = e.sorteio.reduce((m, p, i) => (maiorPeca(p, e.sorteio[m]) > 0 ? i : m), 0);
      expect(e.turno).toBe(melhor);
    }
  });
  it("maiorPeca compara a soma e depois o maior lado", () => {
    expect(maiorPeca([6, 6], [6, 5])).toBeGreaterThan(0);
    expect(maiorPeca([6, 2], [5, 3])).toBeGreaterThan(0);
  });
});

describe("jogadas", () => {
  it("o primeiro jogador pode lançar qualquer pedra", () => {
    const g: any = new JogoBurrinho(2, prng(3));
    prepara(g, { maos: [[[1, 2], [4, 4], [0, 6]], [[3, 3]]], turno: 0 });
    expect(g.jogadasValidas(0)).toHaveLength(3);
    expect(g.jogar(0, 1, "D").ok).toBe(true);
    expect(g.estado().board).toEqual([[4, 4]]);
  });
  it("duas pontas a partir da primeira pedra", () => {
    const g: any = new JogoBurrinho(2, prng(3));
    prepara(g, { maos: [[[4, 1], [0, 0]], [[4, 2], [1, 5], [6, 6]]], board: [[4, 4]], turno: 1 });
    expect(g.jogar(1, 0, "E").ok).toBe(true);
    expect(g.estado()).toMatchObject({ esquerda: 2, direita: 4 });
    expect(g.jogar(0, 0, "D").ok).toBe(true);
    expect(g.estado()).toMatchObject({ esquerda: 2, direita: 1 });
  });
  it("recusa pedra que não encaixa e jogada fora da vez", () => {
    const g: any = new JogoBurrinho(2, prng(3));
    prepara(g, { maos: [[[0, 1]], [[2, 3], [4, 4]]], board: [[5, 6]], turno: 0 });
    expect(g.jogar(0, 0, "E").ok).toBe(false);
    expect(g.jogar(1, 0, "E").ok).toBe(false);
  });
  it("sentido horário: o turno vai para o próximo índice", () => {
    const g: any = new JogoBurrinho(3, prng(3));
    prepara(g, { maos: [[[5, 1], [0, 0]], [[1, 2], [3, 3]], [[2, 2], [4, 4]]], board: [[5, 6]], turno: 0 });
    g.jogar(0, 0, "E");
    expect(g.estado().turno).toBe(1);
  });
});

describe("dorme", () => {
  it("sem jogada, puxa do dorme até aparecer pedra que encaixe", () => {
    const g: any = new JogoBurrinho(2, prng(4));
    prepara(g, { maos: [[[0, 0]], [[1, 1], [2, 2]]], board: [[5, 6]], dorme: [[0, 1], [2, 3], [6, 4]], turno: 1 });
    expect(g.jogadasValidas(1)).toHaveLength(0);
    expect(g.comprar(1)).toMatchObject({ ok: true, peca: [0, 1] });
    expect(g.jogadasValidas(1)).toHaveLength(0);
    expect(g.comprar(1)).toMatchObject({ ok: true, peca: [2, 3] });
    expect(g.comprar(1)).toMatchObject({ ok: true, peca: [6, 4] });
    expect(g.jogadasValidas(1)).toHaveLength(1);
    expect(g.estado().dorme).toBe(0);
  });
  it("quem tem jogada não pode puxar nem passar", () => {
    const g: any = new JogoBurrinho(2, prng(4));
    prepara(g, { maos: [[[5, 1]], [[0, 0]]], board: [[5, 6]], dorme: [[2, 2]], turno: 0 });
    expect(g.comprar(0).ok).toBe(false);
    expect(g.passar(0).ok).toBe(false);
  });
  it("com o dorme cheio não pode passar; vazio, passa a vez", () => {
    const g: any = new JogoBurrinho(3, prng(4));
    prepara(g, { maos: [[[0, 0]], [[1, 1]], [[2, 2], [3, 3]]], board: [[5, 6]], dorme: [[4, 4]], turno: 0 });
    expect(g.passar(0).ok).toBe(false);
    g.comprar(0);
    expect(g.passar(0).ok).toBe(true);
    expect(g.estado().turno).toBe(1);
  });
});

describe("fim da rodada e burro", () => {
  it("quem termina sai; a rodada segue até sobrar um", () => {
    const g: any = new JogoBurrinho(3, prng(5));
    prepara(g, { maos: [[[5, 1]], [[1, 2], [2, 3]], [[2, 2], [4, 4]]], board: [[5, 6]], turno: 0 });
    g.jogar(0, 0, "E");
    let e = g.estado();
    expect(e.ordemSaida).toEqual([0]);
    expect(e.rodadaFim).toBe(false);
    expect(e.turno).toBe(1); // o jogador 0 não tem mais pedras
    g.jogar(1, 0, "E"); // 1-2 na ponta 1
    g.jogar(2, 0, "E"); // 2-2 na ponta 2
    g.jogar(1, 0, "E"); // 2-3: jogador 1 fica sem pedras
    e = g.estado();
    expect(e.ordemSaida).toEqual([0, 1]);
    expect(e.rodadaFim).toBe(true);
    expect(e.burro).toBe(2);
    expect(e.pedrasBase).toEqual([3, 3, 4]);
  });

  it("o burro puxa uma pedra a mais e começa a próxima rodada", () => {
    const g: any = new JogoBurrinho(2, prng(6));
    prepara(g, { maos: [[[5, 1]], [[0, 0], [3, 3]]], board: [[5, 6]], turno: 0 });
    g.jogar(0, 0, "E");
    expect(g.estado()).toMatchObject({ rodadaFim: true, burro: 1 });
    expect(g.proximaRodada().ok).toBe(true);
    const e = g.estado();
    expect(e.maos[0]).toHaveLength(3);
    expect(e.maos[1]).toHaveLength(4);
    expect(e.turno).toBe(1);
    expect(e.rodada).toBe(2);
  });

  it("burros sucessivos continuam somando uma pedra", () => {
    const g: any = new JogoBurrinho(2, prng(7));
    for (let r = 0; r < 3; r++) {
      prepara(g, { maos: [[[5, 1]], [[0, 0], [3, 3]]], board: [[5, 6]], turno: 0 });
      g.jogar(0, 0, "E");
      g.proximaRodada();
    }
    expect(g.estado().pedrasBase).toEqual([3, 6]);
  });

  it("trancado (todos passam, dorme vazio): burro é quem tem mais pedras", () => {
    const g: any = new JogoBurrinho(3, prng(8));
    prepara(g, { maos: [[[0, 0]], [[1, 1], [2, 2]], [[3, 3]]], board: [[5, 6]], turno: 0 });
    g.passar(0); g.passar(1); g.passar(2);
    const e = g.estado();
    expect(e.rodadaFim).toBe(true);
    expect(e.burro).toBe(1);
    expect(e.pedrasBase).toEqual([3, 4, 3]);
  });

  it("não aceita jogadas depois do fim da rodada", () => {
    const g: any = new JogoBurrinho(2, prng(6));
    prepara(g, { maos: [[[5, 1]], [[0, 0]]], board: [[5, 6]], turno: 0 });
    g.jogar(0, 0, "E");
    expect(g.jogar(1, 0, "D").ok).toBe(false);
  });
});

describe("fim da partida", () => {
  it("termina quando as mãos usariam todo o dorme", () => {
    const g: any = new JogoBurrinho(4, prng(9));
    // 4 jogadores: 3+3+3+3=12 -> o burro acumula até 12+k >= 28
    let guarda = 0;
    while (!g.estado().fimPartida && guarda++ < 100) {
      const maosAnt = g.estado().pedrasBase.slice();
      prepara(g, { maos: [[[5, 1]], [[1, 2]], [[2, 3]], [[0, 0], [3, 3]]], board: [[5, 6]], turno: 0 });
      g.pedrasBase = maosAnt;
      g.jogar(0, 0, "E"); g.jogar(1, 0, "E"); g.jogar(2, 0, "E");
      g.proximaRodada();
    }
    const e = g.estado();
    expect(e.fimPartida).toBe(true);
    expect(e.pedrasBase.reduce((s: number, v: number) => s + v, 0)).toBeGreaterThanOrEqual(28);
    expect(g.proximaRodada().ok).toBe(false);
  });
});

describe("partidas aleatórias sempre terminam", () => {
  it("joga com jogadores automáticos sem travar nem violar invariantes", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const n = 2 + (seed % 4);
      const rnd = prng(seed);
      const g = new JogoBurrinho(n, rnd);
      let passos = 0;
      while (!g.estado().fimPartida) {
        expect(passos++).toBeLessThan(20000);
        let e = g.estado();
        if (e.rodadaFim) { g.proximaRodada(); continue; }
        const j = e.turno;
        const js = g.jogadasValidas(j);
        if (js.length > 0) {
          const jg = js[Math.floor(rnd() * js.length)];
          expect(g.jogar(j, jg.i, jg.lado).ok).toBe(true);
        } else if (g.comprar(j).ok) {
          // continua a vez do mesmo jogador
        } else {
          expect(g.passar(j).ok).toBe(true);
        }
        e = g.estado();
        // conservação: mãos + dorme + mesa = 28
        expect(e.maos.reduce((s, m) => s + m.length, 0) + e.dorme + e.board.length).toBe(28);
      }
    }
  });
});
