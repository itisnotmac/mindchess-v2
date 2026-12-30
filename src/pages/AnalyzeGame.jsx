import { useRoomBackground } from '@/hooks/useRoomBackground';
import React, { useState, useEffect } from 'react';
import { invokeAI } from '@/lib/aiClient';
import ChessBoard from '@/components/chess/ChessBoard';
import EvalBar from '@/components/chess/EvalBar';
import { createGame, makeSanMove, getBestMove, evaluatePosition, loadPgnGame } from '@/lib/chessEngine';
import EvalChart from '@/components/chess/EvalChart';
import { Microscope, Loader2, ArrowLeft, ChevronLeft, ChevronRight, RotateCcw, Wand2, AlertTriangle, History, ChevronDown } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import ReportButton from '@/components/ReportButton';
import ReadAloudButton from '@/components/ReadAloudButton';
import MobileSelect from '@/components/MobileSelect';
import { useLocation, useNavigate } from 'react-router-dom';
import PremiumGate from '@/components/PremiumGate';
import { isPremium } from '@/lib/premium';
import { useAuth } from '@/lib/AuthContext';
import { storage } from '@/lib/storage';

// Depth 1 keeps analysis fast on mobile (Android WebView is single-threaded).
// Depth 3 caused UI freezes / ANRs on longer games.
const DEPTH = 1;

const QUALITY = {
  good: { label: 'Good', cls: 'text-[#39FF14] border-[#39FF14]/30 bg-[#39FF14]/10' },
  inaccuracy: { label: 'Inaccuracy', cls: 'text-[#FFB300] border-[#FFB300]/30 bg-[#FFB300]/10' },
  mistake: { label: 'Mistake', cls: 'text-[#FF8A3D] border-[#FF8A3D]/30 bg-[#FF8A3D]/10' },
  blunder: { label: 'Blunder', cls: 'text-destructive border-destructive/30 bg-destructive/10' },
};

const SAMPLE = `1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

function classify(loss) {
  if (loss < 50) return 'good';
  if (loss < 150) return 'inaccuracy';
  if (loss < 300) return 'mistake';
  return 'blunder';
}

function fmtEval(cp) {
  const p = (cp / 100).toFixed(2);
  return cp >= 0 ? `+${p}` : p;
}

export default function AnalyzeGame() {
  useRoomBackground('room-observatory');
  const [phase, setPhase] = useState('input');
  const [pgn, setPgn] = useState('');
  const [side, setSide] = useState('white');
  const [analysis, setAnalysis] = useState(null);
  const [narrative, setNarrative] = useState('');
  const [narrativeLoading, setNarrativeLoading] = useState(false);
  const [error, setError] = useState('');
  const [viewIndex, setViewIndex] = useState(0);
  const [showManualPaste, setShowManualPaste] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { premiumReady } = useAuth();
  const savedGames = storage.getGames();

  const runAnalysis = (pgnText = pgn, sideText = side) => {
    setError('');
    const g = loadPgnGame(pgnText);
    if (!g) { setError('Could not read those moves. Check the format and try again.'); return; }
    setPhase('analyzing');
    setTimeout(() => {
      const verbose = g.history({ verbose: true });
      const moves = [];
      const evalSeries = [{ ply: 0, eval: 0 }];
      const replay = createGame();
      for (let i = 0; i < verbose.length; i++) {
        const before = createGame(replay.fen());
        const turn = before.turn();
        const best = getBestMove(createGame(before.fen()), DEPTH);
        const evalBest = best ? best.score : evaluatePosition(before, DEPTH - 1);
        const played = verbose[i];
        makeSanMove(replay, played.san);
        const after = createGame(replay.fen());
        const evalAfter = evaluatePosition(after, DEPTH - 1);
        const loss = turn === 'w' ? evalBest - evalAfter : evalAfter - evalBest;
        const quality = classify(loss);
        moves.push({
          ply: i + 1, san: played.san, from: played.from, to: played.to,
          fenBefore: before.fen(), fenAfter: after.fen(),
          evalAfter, quality, loss: Math.round(loss), bestSan: best ? best.move.san : null,
          side: turn === 'w' ? 'white' : 'black',
        });
        evalSeries.push({ ply: i + 1, eval: Math.max(-1000, Math.min(1000, evalAfter)) });
      }
      const finalGame = createGame(replay.fen());
      let result = 'draw';
      if (finalGame.isCheckmate()) result = finalGame.turn() === 'w' ? '0-1' : '1-0';
      else if (finalGame.isDraw() || finalGame.isStalemate()) result = '½-½';
      const keyMoments = moves.filter(m => m.quality === 'mistake' || m.quality === 'blunder');
      setAnalysis({ moves, evalSeries, result, keyMoments, length: verbose.length });
      setViewIndex(verbose.length);
      setPhase('review');
      fetchNarrative(pgnText, result, sideText, keyMoments, moves);
    }, 50);
  };

  const fetchNarrative = async (pgnText, result, playerSide, moments, allMoves) => {
    setNarrativeLoading(true); setNarrative('');
    try {
      const momentList = moments.map(m =>
        `Move ${Math.ceil(m.ply/2)}${m.side==='white'?'.':'…'} ${m.san} (${m.side}, ${m.quality}): better was ${m.bestSan} (swing ${fmtEval(-m.loss)}).`).join('\n');

      // Ask AI for two things in one call: the narrative summary + a one-line
      // explanation for each key moment. JSON response keeps it one round-trip.
      const prompt = `You are Mind Chess, an elite, warm, encouraging chess coach. Review this game.
PGN: ${pgnText}
Result: ${result}
The student played ${playerSide}.
Key moments (mistakes/blunders):
${momentList || 'None — a clean game.'}

Respond with valid JSON only, no markdown fences:
{
  "summary": "<coaching summary in markdown, ~180 words: what student did well, 1-2 key mistakes with idea behind the better move, one thing to work on next — be specific and encouraging>",
  "explanations": {
    "<ply number as string>": "<one sentence: why the played move was bad and what the better move achieves — chess-specific, plain English>"
  }
}
Include an explanation entry for EVERY key moment listed above. Use the ply numbers: ${moments.map(m=>m.ply).join(', ') || 'none'}.`;

      const res = await invokeAI(prompt);
      let parsed = null;
      try {
        // Strip markdown fences if the model wrapped its JSON in ```json ... ```
        const cleaned = (typeof res === 'string' ? res : '')
          .replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();
        parsed = JSON.parse(cleaned);
      } catch (_) {
        // If JSON parse fails (e.g. truncated response), treat the raw text as
        // the narrative — better than the generic fallback message.
        const raw = typeof res === 'string' ? res.trim() : '';
        if (raw && raw.length > 20) {
          setNarrative(raw);
          setNarrativeLoading(false);
          return;
        }
      }

      if (parsed?.summary) {
        setNarrative(parsed.summary);
        // Attach explanations to the move objects so Key Moments can display them
        if (parsed.explanations && allMoves) {
          setAnalysis(prev => {
            if (!prev) return prev;
            const updatedMoves = prev.moves.map(m => {
              const exp = parsed.explanations[String(m.ply)];
              return exp ? { ...m, explanation: exp } : m;
            });
            const updatedKeyMoments = updatedMoves.filter(m => m.quality === 'mistake' || m.quality === 'blunder');
            return { ...prev, moves: updatedMoves, keyMoments: updatedKeyMoments };
          });
        }
      } else {
        // Fallback: treat raw response as plain narrative
        setNarrative(typeof res === 'string' ? res : '');
      }
    } catch (e) {
      setNarrative('Could not generate the narrative summary, but the move-by-move review below is still yours to study.');
    }
    setNarrativeLoading(false);
  };

  const reset = () => {
    setPhase('input'); setAnalysis(null); setNarrative(''); setError(''); setPgn('');
  };

  // When navigated here from the victory modal with a PGN in location.state,
  // wait until premiumReady before auto-running analysis. If we call
  // runAnalysis immediately on mount, the analyzing spinner shows while RC
  // is still syncing — with no back button — leaving the user stuck.
  useEffect(() => {
    if (premiumReady && location.state?.pgn && phase === 'input') {
      setPgn(location.state.pgn);
      if (location.state?.side) setSide(location.state.side);
      runAnalysis(location.state.pgn, location.state.side || 'white');
    }
  }, [premiumReady]);

  // Wait for RevenueCat sync before checking premium status.
  // Without this, isPremium() reads localStorage before the entitlement
  // has been fetched, causing premium users to see the gate on first load.
  if (!premiumReady) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!isPremium()) {
    return (
      <div className="p-6 md:p-8 max-w-2xl mx-auto">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6 text-sm">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <PremiumGate feature="game_analyzer" lockStyle="overlay">
          <div className="rounded-2xl border border-border p-8 text-center opacity-0 h-64" />
        </PremiumGate>
      </div>
    );
  }

  if (phase === 'input') {
    const RESULT_LABEL = { win: 'Win', loss: 'Loss', draw: 'Draw' };
    const RESULT_COLOR = { win: 'text-[#39FF14]', loss: 'text-destructive', draw: 'text-[#FFB300]' };
    const AI_LABEL = { beginner: 'Yellow Belt', easy: 'Tough Guy', intermediate: 'Getting Serious', advanced: 'Brick Top', master: 'Final Boss' };

    return (
      <div className="p-6 md:p-8 max-w-2xl mx-auto">
        <button onClick={() => window.history.back()} className="flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6 text-sm">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="flex items-center gap-3 mb-2">
          <Microscope className="w-8 h-8 text-primary teal-text-glow" />
          <h1 className="text-3xl font-bold">Analyze My Game</h1>
        </div>
        <p className="text-sm text-muted-foreground mb-6">
          Select any game you've played to get a full move-by-move review with an evaluation
          graph, quality badges, best-move suggestions, and a coach's written summary.
        </p>

        {savedGames.length > 0 ? (
          <>
            <div className="flex items-center gap-2 mb-3">
              <History className="w-4 h-4 text-primary" />
              <span className="text-sm font-semibold">Your Games</span>
              <span className="text-xs text-muted-foreground">({savedGames.length})</span>
            </div>
            <div className="space-y-2 mb-5">
              {savedGames.map((g) => {
                const date = new Date(g.playedAt);
                const dateStr = date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
                const timeStr = date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
                const moveCount = g.pgn.split(/\d+\./).filter(Boolean).length;
                return (
                  <button
                    key={g.id}
                    onClick={() => { setPgn(g.pgn); setSide(g.side); runAnalysis(g.pgn, g.side); }}
                    className="w-full text-left bg-card border border-border hover:border-primary/50 rounded-xl p-4 transition-all flex items-center justify-between gap-3 group"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className={`text-sm font-bold ${RESULT_COLOR[g.result] || 'text-foreground'}`}>
                          {RESULT_LABEL[g.result] || g.result}
                        </span>
                        <span className="text-xs text-muted-foreground">·</span>
                        <span className="text-xs text-muted-foreground capitalize">{AI_LABEL[g.aiLevel] || g.aiLevel} AI</span>
                        <span className="text-xs text-muted-foreground">·</span>
                        <span className="text-xs text-muted-foreground capitalize">{g.side}</span>
                      </div>
                      <div className="text-xs text-muted-foreground">{dateStr} at {timeStr} · {moveCount} moves</div>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-primary group-hover:gap-2 transition-all whitespace-nowrap">
                      <Microscope className="w-4 h-4" /> Analyze
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="bg-card border border-border rounded-xl p-6 text-center mb-5">
            <History className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No games yet. Play a game against the AI and come back here to analyze it.</p>
          </div>
        )}

        {/* Manual paste — collapsed by default, available as a fallback */}
        <button
          onClick={() => setShowManualPaste(v => !v)}
          className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground mb-3 transition-colors"
        >
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showManualPaste ? 'rotate-180' : ''}`} />
          Paste a PGN manually
        </button>
        {showManualPaste && (
          <div>
            <label htmlFor="pgn-input" className="text-xs text-muted-foreground uppercase tracking-wide mb-1.5 block">Move list (PGN)</label>
            <textarea id="pgn-input" value={pgn} onChange={e => setPgn(e.target.value)} rows={6}
              placeholder="1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 ..."
              className="w-full bg-card border border-border rounded-lg p-3 font-mono text-sm focus:outline-none focus:border-primary teal-border-glow resize-y" />
            <div className="flex items-center gap-3 mt-2">
              <div className="flex items-center gap-2">
                <label className="text-xs text-muted-foreground uppercase">You played</label>
                <MobileSelect
                  value={side}
                  onChange={setSide}
                  placeholder="You played"
                  title="Side"
                  triggerClassName="w-28 bg-card border-border rounded-lg px-2 py-1.5 text-sm focus:border-primary"
                  options={[{ value: 'white', label: 'White' }, { value: 'black', label: 'Black' }]}
                />
              </div>
              <button onClick={() => setPgn(SAMPLE)} className="text-xs text-primary hover:underline ml-auto">Load sample</button>
            </div>
            {error && <p className="text-sm text-destructive mt-3">{error}</p>}
            <button onClick={() => runAnalysis()} disabled={!pgn.trim()}
              className="w-full mt-4 bg-primary text-primary-foreground py-3 rounded-lg font-bold text-lg hover:bg-primary/90 transition-all teal-glow disabled:opacity-50 flex items-center justify-center gap-2">
              <Microscope className="w-5 h-5" /> Analyze Game
            </button>
          </div>
        )}
      </div>
    );
  }

  if (phase === 'analyzing') {
    return (
      <div className="p-6 md:p-8 max-w-2xl mx-auto">
        <button onClick={() => navigate(-1)} className="flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6 text-sm">
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="flex flex-col items-center justify-center py-24">
          <Loader2 className="w-10 h-10 text-primary animate-spin mb-4" />
          <p className="text-muted-foreground">Reviewing every move… this takes a few seconds.</p>
        </div>
      </div>
    );
  }

  const a = analysis;
  const fen = (() => {
    const g = createGame();
    for (let i = 0; i < viewIndex; i++) makeSanMove(g, a.moves[i].san);
    return g.fen();
  })();
  const boardGame = createGame(fen);
  const lastMove = viewIndex > 0 ? { from: a.moves[viewIndex - 1].from, to: a.moves[viewIndex - 1].to } : null;
  const currentEval = viewIndex > 0 ? a.moves[viewIndex - 1].evalAfter : 0;

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <Microscope className="w-7 h-7 text-primary teal-text-glow" />
          <h1 className="text-2xl font-bold">Game Review</h1>
          <span className="text-sm px-2 py-1 bg-secondary rounded font-mono">{a.result}</span>
        </div>
        <button onClick={reset} className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <RotateCcw className="w-4 h-4" /> New Game
        </button>
      </div>

      <div className="grid md:grid-cols-[auto_1fr_320px] gap-6">
        <div className="flex flex-col items-center">
          <div className="flex gap-2 w-full justify-center">
            <div className="h-[400px]"><EvalBar evalCp={currentEval} /></div>
            <ChessBoard game={boardGame} fen={fen} interactive={false} lastMove={lastMove} />
          </div>
          <div className="flex items-center gap-2 mt-3">
            <button onClick={() => setViewIndex(0)} className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-border hover:bg-secondary"><RotateCcw className="w-4 h-4" /></button>
            <button onClick={() => setViewIndex(i => Math.max(0, i - 1))} disabled={viewIndex === 0} className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-border hover:bg-secondary disabled:opacity-30"><ChevronLeft className="w-4 h-4" /></button>
            <button onClick={() => setViewIndex(i => Math.min(a.length, i + 1))} disabled={viewIndex >= a.length} className="p-2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg border border-border hover:bg-secondary disabled:opacity-30"><ChevronRight className="w-4 h-4" /></button>
          </div>
          <div className="mt-1 text-xs text-muted-foreground">Move {viewIndex} of {a.length} · eval {fmtEval(currentEval)}</div>
        </div>

        <div className="space-y-4">
          <div className="bg-card border border-border rounded-xl p-4 teal-border-glow">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wide flex items-center gap-2"><Wand2 className="w-4 h-4 text-primary" /> Coach's Summary</h3>
              {narrative && !narrativeLoading && <ReadAloudButton text={narrative} />}
            </div>
            {narrativeLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="w-4 h-4 animate-spin" /> Writing your review…</div>
            ) : (
              <div className="text-sm prose prose-invert prose-sm max-w-none [&_p]:my-1.5 [&_strong]:text-primary"><ReactMarkdown>{narrative}</ReactMarkdown></div>
            )}
            {!narrativeLoading && narrative && !narrative.startsWith('Could not generate') && (
              <ReportButton
                key={narrative}
                source="analysis"
                reply={[narrative, ...a.keyMoments.map(m => m.explanation).filter(Boolean)].join('\n')}
                prompt={pgn}
              />
            )}
          </div>

          <div className="bg-card border border-border rounded-xl p-4 teal-border-glow">
            <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2">Evaluation</h3>
            <EvalChart data={a.evalSeries} />
            <p className="text-[10px] text-muted-foreground text-center mt-1">Up = White advantage · Down = Black advantage</p>
          </div>

          {a.keyMoments.length > 0 && (
            <div className="bg-card border border-border rounded-xl p-4 teal-border-glow">
              <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-[#FF8A3D]" /> Key Moments</h3>
              <div className="space-y-2 max-h-60 overflow-y-auto scrollbar-thin">
                {a.keyMoments.map((m, i) => {
                  const q = QUALITY[m.quality];
                  const moveNum = Math.ceil(m.ply / 2);
                  const isWhite = m.side === 'white';
                  return (
                    <button key={i} onClick={() => setViewIndex(m.ply)}
                      className="w-full text-left text-xs bg-secondary/50 hover:bg-secondary rounded-lg p-2 transition-colors">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {/* White/Black indicator dot */}
                          <span className={`w-2 h-2 rounded-full shrink-0 ${isWhite ? 'bg-white border border-border' : 'bg-zinc-800 border border-zinc-500'}`} />
                          <span className="font-mono truncate">
                            {moveNum}{isWhite ? '.' : '…'} {m.san}
                          </span>
                          <span className="text-muted-foreground shrink-0">({isWhite ? 'White' : 'Black'})</span>
                        </div>
                        <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded border shrink-0 ${q.cls}`}>{q.label}</span>
                      </div>
                      <div className="text-muted-foreground mt-1">
                        Better: <span className="text-primary font-mono">{m.bestSan}</span>
                        <span className="ml-1">· swing {fmtEval(-m.loss)}</span>
                      </div>
                      {m.explanation && (
                        <div className="mt-1 text-muted-foreground/80 italic leading-snug">{m.explanation}</div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="bg-card border border-border rounded-xl p-4 teal-border-glow h-fit max-h-[70vh] overflow-y-auto scrollbar-thin">
          <h3 className="text-sm font-bold text-muted-foreground uppercase tracking-wide mb-3">Moves</h3>
          <div className="space-y-1 font-mono text-sm">
            {a.moves.map((m, i) => {
              const num = Math.floor(i / 2) + 1;
              const white = i % 2 === 0;
              const q = QUALITY[m.quality];
              const active = i === viewIndex - 1;
              return (
                <button key={i} onClick={() => setViewIndex(m.ply)}
                  className={`w-full flex items-center gap-2 px-2 py-0.5 rounded text-left ${active ? 'bg-primary/20' : 'hover:bg-secondary'}`}>
                  <span className="text-muted-foreground w-6 shrink-0">{white ? `${num}.` : `${num}…`}</span>
                  <span className={active ? 'text-primary font-bold' : ''}>{m.san}</span>
                  {m.quality !== 'good' && <span className={`ml-auto text-[8px] font-bold uppercase px-1 rounded border ${q.cls}`}>{q.label.slice(0, 3)}</span>}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}