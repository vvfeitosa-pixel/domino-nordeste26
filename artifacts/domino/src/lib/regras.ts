// Regras de pontuação do dominó pernambucano (6 pedras, com dorme).
// ATENÇÃO: este arquivo é copiado em api-server/src/lib/regras.ts.
// Mantenha os dois idênticos (há um teste que verifica isso).

export type Peca = [number, number];
export type TipoBatida = "Batida simples" | "Carroçada" | "Lá e Lô" | "Cruzada";

export const SCORE_LIMIT = 6;

export const PONTOS: Record<TipoBatida, number> = {
  "Batida simples": 1,
  "Carroçada": 2,
  "Lá e Lô": 3,
  "Cruzada": 6,
};

/**
 * Classifica a batida a partir da última pedra e das pontas ANTES da jogada.
 * - Cruzada: carroça que fecha as duas pontas (pontas iguais à carroça).
 * - Lá e Lô: pedra simples que encaixa nas duas pontas (pontas diferentes,
 *   e a pedra é exatamente [esquerda, direita]).
 * - Carroçada: carroça que bate em uma só ponta.
 * - Batida simples: demais casos.
 */
export function classificarBatida(
  peca: Peca,
  esquerdaAntes: number | null,
  direitaAntes: number | null,
): { tipo: TipoBatida; pontos: number } {
  const ehCarroca = peca[0] === peca[1];
  const temPontas = esquerdaAntes !== null && direitaAntes !== null;

  let tipo: TipoBatida;
  if (ehCarroca && temPontas && esquerdaAntes === direitaAntes && peca[0] === esquerdaAntes) {
    tipo = "Cruzada";
  } else if (
    !ehCarroca && temPontas && esquerdaAntes !== direitaAntes &&
    ((peca[0] === esquerdaAntes && peca[1] === direitaAntes) ||
      (peca[0] === direitaAntes && peca[1] === esquerdaAntes))
  ) {
    tipo = "Lá e Lô";
  } else if (ehCarroca) {
    tipo = "Carroçada";
  } else {
    tipo = "Batida simples";
  }
  return { tipo, pontos: PONTOS[tipo] };
}

export function somaMao(mao: Peca[]): number {
  return mao.reduce((s, [a, b]) => s + a + b, 0);
}

/** Jogo trancado: menor soma vence 1 ponto; empate não pontua (null). */
export function resolverTrancado(somaA: number, somaB: number): "A" | "B" | null {
  if (somaA === somaB) return null;
  return somaA < somaB ? "A" : "B";
}
