import { describe, expect, it } from "vitest";
import { JogoBurrinho } from "../src/lib/burrinho";
import { escolherJogadaBurrinho } from "../src/lib/burrinhoIA";
import type { Peca } from "../src/lib/regras";
import { prng } from "./simulacao";

describe("escolherJogadaBurrinho", () => {
  it("prefere deixar pontas que a própria mão consegue jogar", () => {
    // Mesa 2..5. [5,3] deixa a ponta 3, onde sobra [3,6]; [5,4] deixa a ponta 4, onde não sobra nada.
    const mao: Peca[] = [[5, 4], [5, 3], [3, 6]];
    const j = escolherJogadaBurrinho(mao, [[2, 5]], [
      { i: 0, lado: "D" },
      { i: 1, lado: "D" },
    ]);
    expect(j.i).toBe(1);
  });

  it("devolve sempre uma jogada válida em partidas completas", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const g = new JogoBurrinho(2 + (seed % 3), prng(seed));
      let passos = 0;
      while (!g.estado().fimPartida) {
        expect(passos++).toBeLessThan(20000);
        const e = g.estado();
        if (e.rodadaFim) { g.proximaRodada(); continue; }
        const j = e.turno;
        const js = g.jogadasValidas(j);
        if (js.length) {
          const esc = escolherJogadaBurrinho(e.maos[j], e.board, js);
          expect(js).toContainEqual(esc);
          expect(g.jogar(j, esc.i, esc.lado).ok).toBe(true);
        } else if (e.dorme > 0) g.comprar(j);
        else g.passar(j);
      }
      expect(g.estado().perdedor).not.toBeNull();
    }
  });
});
