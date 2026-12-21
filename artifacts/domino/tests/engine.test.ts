/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, it } from "vitest";
import { JogoDomino, type Peca } from "../src/lib/dominoEngine";
import { MultiplayerJogoDomino } from "../../api-server/src/lib/multiplayerEngine";

type Maos = [Peca[], Peca[], Peca[], Peca[]];

function prepara(g: any, board: Peca[], maos: Maos, turno = 0, passes = 0) {
  g.board = board;
  maos.forEach((m, i) => { g.jogadores[i].mao = m; });
  g.turnoAtual = turno;
  g.passesSequidos = passes;
  g.fim = false;
  g.ehPrimeiraRodada = false;
  g.aguardandoEscolha = false;
  g.placar = { A: 0, B: 0 };
  g.jogoFinalizado = false;
}

// Duas implementações (solo e multiplayer) expostas com a mesma interface mínima.
const motores = [
  {
    nome: "solo",
    novo: () => {
      const g: any = new JogoDomino("facil");
      return {
        g,
        jogar: (i: number, lado: "E" | "D") => g.jogar(i, lado),
        passar: () => g.passarHumano(),
        estado: () => g.estado(),
      };
    },
  },
  {
    nome: "multiplayer",
    novo: () => {
      const g: any = new MultiplayerJogoDomino(["A", "B", "C", "D"], [0]);
      return {
        g,
        jogar: (i: number, lado: "E" | "D") => g.jogar(0, i, lado),
        passar: () => g.passar(0),
        estado: () => g.getStateForSeat(0),
      };
    },
  },
];

describe.each(motores)("pontuação de batida — $nome", ({ novo }) => {
  const resto: Peca[][] = [[[1, 1]], [[2, 2]], [[3, 3]]];

  const bate = (board: Peca[], ultima: Peca, lado: "E" | "D") => {
    const m = novo();
    prepara(m.g, board, [[ultima], ...resto] as Maos);
    const r = m.jogar(0, lado);
    expect(r.ok).toBe(true);
    return m.estado();
  };

  it("batida simples vale 1", () => {
    const e = bate([[2, 5]], [5, 1], "D");
    expect(e.tipoVitoria).toBe("Batida simples");
    expect(e.pontosMao).toBe(1);
    expect(e.placar.A).toBe(1);
  });

  it("carroçada vale 2", () => {
    const e = bate([[2, 5]], [5, 5], "D");
    expect(e.tipoVitoria).toBe("Carroçada");
    expect(e.placar.A).toBe(2);
  });

  it("lá e lô vale 3", () => {
    const e = bate([[2, 5]], [2, 5], "D");
    expect(e.tipoVitoria).toBe("Lá e Lô");
    expect(e.placar.A).toBe(3);
  });

  it("cruzada vale 6 e encerra a partida", () => {
    const e = bate([[3, 1], [1, 3]], [3, 3], "E");
    expect(e.tipoVitoria).toBe("Cruzada");
    expect(e.pontosMao).toBe(6);
    expect(e.placar.A).toBe(6);
    expect(e.jogoFinalizado).toBe(true);
  });

  it("pontas iguais + pedra simples é só batida simples", () => {
    const e = bate([[3, 1], [1, 3]], [3, 0], "E");
    expect(e.tipoVitoria).toBe("Batida simples");
    expect(e.placar.A).toBe(1);
  });
});

describe.each(motores)("jogo trancado — $nome", ({ novo }) => {
  // Mesa trancada nos 6 (ninguém tem 6).
  const mesa: Peca[] = [[6, 1], [1, 6]];

  it("menor soma da dupla vence 1 ponto", () => {
    const m = novo();
    prepara(m.g, mesa, [[[1, 1]], [[2, 2]], [[1, 2]], [[3, 3]]], 0, 3);
    m.passar();
    const e = m.estado();
    expect(e.fim).toBe(true);
    expect(e.tipoVitoria).toBe("Trancado");
    expect(e.vencedorTime).toBe("A"); // 2+3=5 contra 4+6=10
    expect(e.placar).toEqual({ A: 1, B: 0 });
  });

  it("dupla B vence se tiver a menor soma", () => {
    const m = novo();
    prepara(m.g, mesa, [[[3, 3]], [[1, 1]], [[2, 2]], [[1, 2]]], 0, 3);
    m.passar();
    const e = m.estado();
    expect(e.vencedorTime).toBe("B");
    expect(e.placar).toEqual({ A: 0, B: 1 });
  });

  it("empate na soma não pontua", () => {
    const m = novo();
    prepara(m.g, mesa, [[[1, 1]], [[1, 1]], [[2, 2]], [[2, 2]]], 0, 3);
    m.passar();
    const e = m.estado();
    expect(e.fim).toBe(true);
    expect(e.tipoVitoria).toBe("Trancado");
    expect(e.vencedorTime).toBeNull();
    expect(e.pontosMao).toBe(0);
    expect(e.placar).toEqual({ A: 0, B: 0 });
    expect(e.jogoFinalizado).toBe(false);
  });
});
