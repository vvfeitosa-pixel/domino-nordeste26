import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { classificarBatida, resolverTrancado, somaMao } from "../src/lib/regras";

describe("classificarBatida", () => {
  it("batida simples: pedra comum em uma ponta (1 ponto)", () => {
    expect(classificarBatida([5, 1], 2, 5)).toEqual({ tipo: "Batida simples", pontos: 1 });
  });
  it("carroçada: carroça em uma só ponta (2 pontos)", () => {
    expect(classificarBatida([5, 5], 2, 5)).toEqual({ tipo: "Carroçada", pontos: 2 });
  });
  it("lá e lô: pedra simples que encaixa nas duas pontas (3 pontos)", () => {
    expect(classificarBatida([2, 5], 2, 5)).toEqual({ tipo: "Lá e Lô", pontos: 3 });
    expect(classificarBatida([5, 2], 2, 5)).toEqual({ tipo: "Lá e Lô", pontos: 3 });
  });
  it("cruzada: carroça que fecha as duas pontas (6 pontos)", () => {
    expect(classificarBatida([3, 3], 3, 3)).toEqual({ tipo: "Cruzada", pontos: 6 });
  });
  it("pontas iguais com pedra simples fecha só uma ponta: batida simples", () => {
    expect(classificarBatida([3, 0], 3, 3)).toEqual({ tipo: "Batida simples", pontos: 1 });
  });
  it("pontas iguais com carroça de outro número: carroçada", () => {
    // carroça que bate em uma ponta apenas
    expect(classificarBatida([4, 4], 4, 2)).toEqual({ tipo: "Carroçada", pontos: 2 });
  });
});

describe("resolverTrancado", () => {
  it("menor soma vence", () => {
    expect(resolverTrancado(5, 10)).toBe("A");
    expect(resolverTrancado(10, 5)).toBe("B");
  });
  it("empate não pontua", () => {
    expect(resolverTrancado(7, 7)).toBeNull();
  });
});

describe("somaMao", () => {
  it("soma as pontas de todas as pedras", () => {
    expect(somaMao([[6, 4], [3, 1]])).toBe(14);
    expect(somaMao([])).toBe(0);
  });
});

describe("cliente e servidor usam as mesmas regras", () => {
  it("regras.ts é idêntico nos dois pacotes", () => {
    const a = readFileSync(new URL("../src/lib/regras.ts", import.meta.url), "utf8");
    const b = readFileSync(new URL("../../api-server/src/lib/regras.ts", import.meta.url), "utf8");
    expect(b).toBe(a);
  });
});
