import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { JogoBurrinho, type EstadoBurrinho, type Lado } from "@/lib/burrinho";
import { escolherJogadaBurrinho } from "@/lib/burrinhoIA";
import { playDominoClack, playGameLoss, playGameWin, playPass, playShuffle } from "@/lib/sounds";
import { Mesa, FaceDownPeca } from "./Mesa";
import { PecaDomino } from "./PecaDomino";
import { Button } from "@/components/ui/button";

const NOMES = ["Você", "CPU 1", "CPU 2", "CPU 3"];
const CPU_DELAY_MS = 1000;

interface BurrinhoGameProps {
  /** `venceu` é verdadeiro quando o jogador humano NÃO perdeu a partida. */
  onGameOver?: (venceu: boolean) => void;
}

function fmt(p: [number, number]): string {
  return `[${p[0]}|${p[1]}]`;
}

export function BurrinhoGame({ onGameOver }: BurrinhoGameProps) {
  const [nJogadores, setNJogadores] = useState<number | null>(null);
  const jogoRef = useRef<JogoBurrinho | null>(null);
  const [estado, setEstado] = useState<EstadoBurrinho | null>(null);
  const [selecionada, setSelecionada] = useState<number | null>(null);
  const [mensagem, setMensagem] = useState("");
  const [ultimoLado, setUltimoLado] = useState<Lado | null>(null);
  const gameOverFired = useRef(false);

  const dropRefE = useRef<HTMLDivElement>(null);
  const dropRefD = useRef<HTMLDivElement>(null);

  const iniciar = useCallback((n: number) => {
    const jogo = new JogoBurrinho(n);
    jogoRef.current = jogo;
    gameOverFired.current = false;
    const e = jogo.estado();
    setNJogadores(n);
    setEstado(e);
    setSelecionada(null);
    setUltimoLado(null);
    setMensagem(`${NOMES[e.turno]} começa (${fmt(e.sorteio[e.turno])}).`);
    playShuffle();
  }, []);

  // ── Turnos das CPUs ──────────────────────────────────────────────────────
  useEffect(() => {
    const jogo = jogoRef.current;
    if (!jogo || !estado || estado.fimPartida || estado.rodadaFim || estado.turno === 0) return;

    const t = setTimeout(() => {
      const cpu = estado.turno;
      const nome = NOMES[cpu];
      const js = jogo.jogadasValidas(cpu);
      if (js.length > 0) {
        const e = jogo.estado();
        const esc = escolherJogadaBurrinho(e.maos[cpu], e.board, js);
        const peca = e.maos[cpu][esc.i];
        jogo.jogar(cpu, esc.i, esc.lado);
        setUltimoLado(esc.lado);
        setMensagem(`${nome} jogou ${fmt(peca)}.`);
        playDominoClack();
      } else if (estado.dorme > 0) {
        jogo.comprar(cpu);
        setMensagem(`${nome} puxou do dorme.`);
      } else {
        jogo.passar(cpu);
        setMensagem(`${nome} passou a vez.`);
        playPass();
      }
      setEstado(jogo.estado());
    }, CPU_DELAY_MS);

    return () => clearTimeout(t);
  }, [estado]);

  // ── Fim da partida ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!estado?.fimPartida || gameOverFired.current) return;
    gameOverFired.current = true;
    const venceu = estado.perdedor !== 0;
    onGameOver?.(venceu);
    if (venceu) playGameWin(); else playGameLoss();
  }, [estado, onGameOver]);

  // ── Jogadas do humano ────────────────────────────────────────────────────
  const minhasJogadas = useMemo(() => {
    const jogo = jogoRef.current;
    if (!jogo || !estado || estado.turno !== 0 || estado.rodadaFim || estado.fimPartida) return [];
    return jogo.jogadasValidas(0);
  }, [estado]);

  const ladosDa = (i: number): Lado[] => minhasJogadas.filter(j => j.i === i).map(j => j.lado);

  const jogar = (lado: Lado) => {
    const jogo = jogoRef.current;
    if (!jogo || selecionada === null || !estado) return;
    const peca = estado.maos[0][selecionada];
    const r = jogo.jogar(0, selecionada, lado);
    if (!r.ok) { setMensagem(r.mensagem); return; }
    setUltimoLado(lado);
    setSelecionada(null);
    setMensagem(`Você jogou ${fmt(peca)}.`);
    playDominoClack();
    setEstado(jogo.estado());
  };

  const puxar = () => {
    const jogo = jogoRef.current;
    if (!jogo) return;
    const r = jogo.comprar(0);
    if (!r.ok || !r.peca) { setMensagem(r.mensagem); return; }
    setMensagem(`Você puxou ${fmt(r.peca)} do dorme.`);
    setEstado(jogo.estado());
  };

  const passar = () => {
    const jogo = jogoRef.current;
    if (!jogo) return;
    const r = jogo.passar(0);
    if (!r.ok) { setMensagem(r.mensagem); return; }
    setMensagem("Você passou a vez.");
    playPass();
    setEstado(jogo.estado());
  };

  const proximaRodada = () => {
    const jogo = jogoRef.current;
    if (!jogo) return;
    jogo.proximaRodada();
    const e = jogo.estado();
    setEstado(e);
    setSelecionada(null);
    setUltimoLado(null);
    setMensagem(e.fimPartida ? "" : `Nova rodada! ${NOMES[e.turno]} começa.`);
    playShuffle();
  };

  const clicarPeca = (i: number) => {
    if (estado?.turno !== 0 || ladosDa(i).length === 0) return;
    setSelecionada(prev => (prev === i ? null : i));
  };

  // ── Tela de configuração ─────────────────────────────────────────────────
  if (!estado || nJogadores === null) {
    return (
      <div className="min-h-[100dvh] varanda-bg flex flex-col items-center justify-center p-5 gap-5">
        <div className="text-center">
          <h1 className="font-serif text-5xl text-white font-black drop-shadow-xl">Burrinho</h1>
          <p className="font-serif text-lg text-[#f5d9b3] italic">Cada um por si</p>
        </div>
        <div className="w-full max-w-xs bg-[#fffcf5] rounded-2xl p-6 shadow-2xl border-4 border-[#5c3018] flex flex-col gap-4">
          <p className="text-sm text-[#5c3018]">
            Todos começam com 3 pedras. Quem ficar por último é o burro e puxa uma pedra a mais na rodada seguinte.
            A partida acaba quando o dorme esvazia, e perde quem tiver mais pedras.
          </p>
          <div>
            <label className="text-xs font-bold text-[#a89078] uppercase tracking-wider">Jogadores</label>
            <div className="flex gap-2 mt-1">
              {[2, 3, 4].map(n => (
                <button
                  key={n}
                  onClick={() => setNJogadores(n)}
                  className={`flex-1 py-2 rounded-xl font-bold border-2 transition-all ${
                    nJogadores === n ? "bg-[#c4541a] text-white border-[#c4541a]" : "bg-white text-[#5c3018] border-[#a89078]"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <p className="text-[10px] text-[#a89078] mt-1">Você + CPUs</p>
          </div>
          <Button
            onClick={() => iniciar(nJogadores ?? 3)}
            className="w-full h-12 rounded-xl bg-[#c4541a] hover:bg-[#a03a10] text-white font-bold text-base"
          >
            Começar
          </Button>
        </div>
      </div>
    );
  }

  const meuTurno = estado.turno === 0 && !estado.rodadaFim && !estado.fimPartida;
  const semJogada = meuTurno && minhasJogadas.length === 0;
  const ladosSel = selecionada !== null ? ladosDa(selecionada) : [];
  const jogador = (i: number) => NOMES[i];
  const contagem = (i: number) => (estado.fimPartida && estado.maos[i].length === 0 ? estado.pedrasBase[i] : estado.maos[i].length);

  return (
    <div className="min-h-[100dvh] varanda-bg w-full flex flex-col overflow-hidden relative select-none">
      <header className="flex justify-between items-center pl-24 pr-4 py-2 z-10 shrink-0">
        <h1 className="font-serif text-lg sm:text-2xl text-white font-bold drop-shadow-md">
          Burrinho <span className="text-xs font-sans text-[#f5d9b3]/70">· rodada {estado.rodada}</span>
        </h1>
        <Button
          variant="outline" size="sm" onClick={() => iniciar(nJogadores)}
          className="bg-[#fffcf5]/90 hover:bg-[#fffcf5] text-[#5c3018] border-[#5c3018] shadow-md text-xs"
        >
          Nova Partida
        </Button>
      </header>

      {/* Jogadores */}
      <div className="flex flex-wrap justify-around items-center gap-1 px-3 pb-1 z-10 shrink-0">
        {Array.from({ length: nJogadores }).map((_, i) => {
          const naVez = estado.turno === i && !estado.rodadaFim && !estado.fimPartida;
          const saiu = estado.ordemSaida.includes(i);
          return (
            <div
              key={i}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition-all ${
                naVez ? "bg-[#f5b942] text-[#3a1a00] ring-2 ring-white/60" : "bg-[#3a1a00]/60 text-[#f5d9b3]"
              }`}
            >
              <span>{jogador(i)}</span>
              <span className="opacity-60">·</span>
              <span>{saiu ? "terminou" : `${contagem(i)} ped.`}</span>
              <span className="opacity-60 text-[10px]" title="Pedras que recebe por rodada">({estado.pedrasBase[i]}/rod.)</span>
            </div>
          );
        })}
      </div>

      {/* Mesa */}
      <div className="flex-1 flex flex-col items-center justify-start px-2 z-10 min-h-0 pt-2">
        <Mesa
          board={estado.board}
          dragActive={false}
          canDropLeft={false}
          canDropRight={false}
          dropHover={null}
          dropLeftRef={dropRefE}
          dropRightRef={dropRefD}
          lastPlayedSide={ultimoLado}
          isMyTurn={meuTurno}
        />

        <div className="mt-2 w-full max-w-[min(100%,46vh)] flex justify-between items-center px-3 py-1.5 bg-[#5c3018]/60 backdrop-blur-sm rounded-full text-white/90 text-xs font-medium border border-[#a89078]/20 shadow-inner">
          <span className="truncate max-w-[65%]">{mensagem || "Boa partida!"}</span>
          {estado.esquerda !== null && estado.direita !== null && (
            <span className="shrink-0 flex items-center gap-1.5">
              Pontas:
              <strong className="text-secondary bg-[#5c3018] px-1.5 py-0.5 rounded text-xs">{estado.esquerda}</strong>
              /
              <strong className="text-secondary bg-[#5c3018] px-1.5 py-0.5 rounded text-xs">{estado.direita}</strong>
            </span>
          )}
        </div>

        <div className="mt-2 flex items-center gap-2 max-w-full">
          <span className="text-[#f5d9b3]/60 text-[9px] font-bold uppercase tracking-widest shrink-0">
            Dorme · {estado.dorme}
          </span>
          <div className="flex flex-wrap gap-1">
            {Array.from({ length: estado.dorme }).map((_, i) => <FaceDownPeca key={i} />)}
          </div>
        </div>
      </div>

      {/* Ações */}
      <div className="flex justify-center gap-2 z-20 mt-2 min-h-[40px] px-2">
        {meuTurno && selecionada !== null && (
          <>
            <Button size="sm" disabled={!ladosSel.includes("E")} onClick={() => jogar("E")}
              className="bg-[#c4541a] hover:bg-[#a03a10] text-white font-bold">← Esquerda</Button>
            <Button size="sm" disabled={!ladosSel.includes("D")} onClick={() => jogar("D")}
              className="bg-[#c4541a] hover:bg-[#a03a10] text-white font-bold">Direita →</Button>
          </>
        )}
        {semJogada && estado.dorme > 0 && (
          <Button size="sm" onClick={puxar} className="bg-[#f5b942] hover:bg-[#e0a52e] text-[#3a1a00] font-bold">
            Sem jogada: puxar do dorme
          </Button>
        )}
        {semJogada && estado.dorme === 0 && (
          <Button size="sm" onClick={passar} className="bg-[#5c3018] hover:bg-[#3a1a00] text-[#f5d9b3] font-bold">
            Passar a vez
          </Button>
        )}
        {meuTurno && minhasJogadas.length > 0 && selecionada === null && (
          <span className="text-[#f5d9b3]/80 text-xs self-center">Escolha uma pedra para jogar</span>
        )}
      </div>

      {/* Mão */}
      <div className="w-full flex justify-center items-center mt-2 mb-3 z-20">
        <div className="wood-panel rounded-2xl shadow-xl px-4 pt-2 pb-3 max-w-[520px] w-fit mx-2">
          <div className="flex justify-between items-center gap-6 pb-1">
            <h3 className="font-serif text-base text-[#f5d9b3] flex items-center gap-2 whitespace-nowrap">
              Suas Peças
              {meuTurno && <span className="text-secondary text-[10px] font-sans px-2 py-0.5 bg-secondary/20 rounded-full">Sua Vez</span>}
            </h3>
            <span className="text-[#a89078] text-xs font-medium whitespace-nowrap">
              {estado.maos[0].length} {estado.maos[0].length === 1 ? "peça" : "peças"}
            </span>
          </div>
          <div className="flex flex-wrap justify-center gap-2 px-1 pt-2">
            {estado.maos[0].map((peca, i) => {
              const jogavel = ladosDa(i).length > 0;
              return (
                <div key={`${i}-${peca[0]}-${peca[1]}`} style={{ opacity: meuTurno && !jogavel ? 0.45 : 1 }}>
                  <PecaDomino
                    peca={peca}
                    selected={selecionada === i}
                    onClick={() => clicarPeca(i)}
                    data-testid={`burrinho-peca-${i}`}
                    className={meuTurno && jogavel ? "ring-2 ring-[#f5b942]/70" : ""}
                  />
                </div>
              );
            })}
            {estado.maos[0].length === 0 && <p className="text-[#a89078] italic text-sm py-4">Você terminou! 🎉</p>}
          </div>
        </div>
      </div>

      {/* Fim de rodada */}
      {estado.rodadaFim && !estado.fimPartida && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#fffcf5] border-4 border-[#5c3018] rounded-2xl p-6 max-w-xs w-full shadow-2xl text-center text-[#5c3018]">
            <h2 className="font-serif text-xl font-bold mb-2">Fim da rodada {estado.rodada}</h2>
            <p className="text-sm">🏆 {jogador(estado.vencedorRodada ?? 0)} terminou primeiro.</p>
            <p className="text-sm mt-1">
              🫏 {estado.burro !== null ? jogador(estado.burro) : "—"} foi o burro e puxa{" "}
              {estado.burro !== null ? estado.pedrasBase[estado.burro] : "—"} pedras na próxima.
            </p>
            <Button onClick={proximaRodada} className="w-full mt-4 bg-[#c4541a] hover:bg-[#a03a10] text-white font-bold rounded-xl">
              Próxima rodada
            </Button>
          </div>
        </div>
      )}

      {/* Fim da partida */}
      {estado.fimPartida && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#fffcf5] border-4 border-[#5c3018] rounded-2xl p-6 max-w-xs w-full shadow-2xl text-center text-[#5c3018]">
            <h2 className="font-serif text-2xl font-bold mb-2">
              {estado.perdedor === 0 ? "Você é o burro! 🫏" : "Você escapou! 🎉"}
            </h2>
            <p className="text-sm mb-2">
              O dorme acabou. Perdeu: <strong>{jogador(estado.perdedor ?? 0)}</strong>
            </p>
            <ul className="text-sm text-left bg-[#f5ede0] rounded-xl px-4 py-2 mb-4">
              {Array.from({ length: nJogadores }).map((_, i) => (
                <li key={i} className="flex justify-between">
                  <span>{jogador(i)}</span>
                  <span className="font-bold">{contagem(i)} pedras</span>
                </li>
              ))}
            </ul>
            <Button onClick={() => iniciar(nJogadores)} className="w-full bg-[#c4541a] hover:bg-[#a03a10] text-white font-bold rounded-xl">
              Nova partida
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
