import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { escolherJogada, jogadasValidas } from "../src/lib/ia";
import type { Peca } from "../src/lib/regras";
import { duelo } from "./simulacao";

const ctx = (over: Partial<Parameters<typeof escolherJogada>[0]> = {}) => ({
  dificuldade: "dificil" as const,
  uid: 0,
  mao: [] as Peca[],
  board: [[2, 5]] as Peca[],
  faltas: [[], [], [], []] as number[][],
  ...over,
});

describe("jogadasValidas", () => {
  it("lista as duas pontas quando a pedra encaixa em ambas", () => {
    const ops = jogadasValidas([[2, 5]], [[2, 5]]);
    expect(ops.map(o => o.lado).sort()).toEqual(["D", "E"]);
  });
  it("não lista pedras que não encaixam", () => {
    expect(jogadasValidas([[0, 1]], [[2, 5]])).toEqual([]);
  });
});

describe("escolherJogada", () => {
  it("passa (null) quando não há jogada", () => {
    for (const d of ["facil", "medio", "dificil"] as const)
      expect(escolherJogada(ctx({ dificuldade: d, mao: [[0, 1], [3, 3]] }))).toBeNull();
  });

  it("com uma pedra na mão, bate", () => {
    for (const d of ["facil", "medio", "dificil"] as const)
      expect(escolherJogada(ctx({ dificuldade: d, mao: [[2, 5]] }))).not.toBeNull();
  });

  it("no médio e difícil usa a ponta certa e legal", () => {
    for (const d of ["medio", "dificil"] as const) {
      const j = escolherJogada(ctx({ dificuldade: d, mao: [[5, 6], [0, 1]] }))!;
      expect(j.i).toBe(0);
      expect(j.lado).toBe("D"); // 5 só encaixa na direita
    }
  });

  it("difícil evita entregar ao parceiro uma ponta que ele não tem", () => {
    // Mesa 2..5. Opções: [5,3] (deixa ponta 3 na direita) ou [5,4] (deixa 4).
    // Parceiro (seat 2) já faltou no 3 → deve preferir deixar 4.
    const faltas = [[], [], [3], []];
    const j = escolherJogada(ctx({ mao: [[5, 3], [5, 4], [0, 0]], faltas }))!;
    expect(j.i).toBe(1);
  });

  it("difícil prefere deixar pontas que o adversário não joga", () => {
    // Adversário (seat 1) faltou no 3 → deixar 3 é bom.
    const faltas = [[], [3], [], []];
    const j = escolherJogada(ctx({ mao: [[5, 3], [5, 4], [0, 0]], faltas }))!;
    expect(j.i).toBe(0);
  });

  it("fácil usa o gerador injetado", () => {
    const j = escolherJogada(ctx({ dificuldade: "facil", mao: [[5, 6], [2, 1]], random: () => 0 }))!;
    expect(j).toEqual({ i: 0, lado: "D" });
  });
});

describe("força relativa (simulação determinística)", () => {
  it("difícil vence mais mãos que médio e fácil", () => {
    const contraFacil = duelo("dificil", "facil", 3000, 7);
    const contraMedio = duelo("dificil", "medio", 3000, 7);
    expect(contraFacil.maosA).toBeGreaterThan(contraFacil.maosB * 1.1);
    expect(contraMedio.maosA).toBeGreaterThan(contraMedio.maosB * 1.05);
  }, 60000);
});

describe("ia.ts idêntico no cliente e no servidor", () => {
  it("cópias iguais", () => {
    const a = readFileSync(new URL("../src/lib/ia.ts", import.meta.url), "utf8");
    const b = readFileSync(new URL("../../api-server/src/lib/ia.ts", import.meta.url), "utf8");
    expect(b).toBe(a);
  });
});
