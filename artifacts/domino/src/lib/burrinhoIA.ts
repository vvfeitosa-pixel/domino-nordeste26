import type { Jogada } from "./burrinho";
import type { Peca } from "./regras";

/**
 * Escolhe a jogada da CPU no burrinho. O objetivo é se livrar das pedras:
 * prefere jogadas que deixam pontas que a própria CPU ainda consegue jogar,
 * e descarta pedras pesadas primeiro (desempate).
 * `jogadas` deve ser não vazio e vir de JogoBurrinho.jogadasValidas.
 */
export function escolherJogadaBurrinho(mao: Peca[], board: Peca[], jogadas: Jogada[]): Jogada {
  const e = board.length ? board[0][0] : null;
  const d = board.length ? board[board.length - 1][1] : null;

  const pontasApos = (j: Jogada): number[] => {
    const p = mao[j.i];
    if (e === null || d === null) return [p[0], p[1]];
    if (j.lado === "E") return [p[0] === e ? p[1] : p[0], d];
    return [e, p[1] === d ? p[0] : p[1]];
  };

  const score = (j: Jogada): number => {
    const resto = mao.filter((_, k) => k !== j.i);
    const pontas = pontasApos(j);
    let s = (mao[j.i][0] + mao[j.i][1]) * 0.3;
    for (const n of pontas) s += resto.filter(p => p[0] === n || p[1] === n).length * 3;
    return s;
  };

  return jogadas.reduce((m, j) => (score(j) > score(m) ? j : m));
}
