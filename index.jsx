import React, { useState, useMemo, useEffect, useRef } from "react";
import { Plus, Undo2, Settings2, Trophy, Check, X, Minus, ArrowLeft } from "lucide-react";

function playPeltSound() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    [0, 0.16].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(i === 0 ? 740 : 988, now + offset);
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.35, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    });
    setTimeout(() => ctx.close(), 500);
  } catch (e) {
    // audio not available, fail silently
  }
}

const FONT_IMPORT = `@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,wght@0,600;0,700;1,600&family=JetBrains+Mono:wght@500;700&display=swap');`;

const BASE_PLAYERS = [
  { id: "E", name: "E", ring: "ring-teal-600", bg: "bg-teal-600", text: "text-teal-700", light: "bg-teal-50", border: "border-teal-600" },
  { id: "Q", name: "Q", ring: "ring-amber-600", bg: "bg-amber-600", text: "text-amber-700", light: "bg-amber-50", border: "border-amber-600" },
  { id: "A", name: "A", ring: "ring-rose-700", bg: "bg-rose-700", text: "text-rose-700", light: "bg-rose-50", border: "border-rose-700" },
  { id: "M", name: "M", ring: "ring-violet-600", bg: "bg-violet-600", text: "text-violet-700", light: "bg-violet-50", border: "border-violet-600" },
];

const GAME_MODES = [
  { id: "toepen", name: "Toepen", suit: "♠", endType: "elimination", defaultLimit: 15 },
  { id: "beverbende", name: "Beverbende", suit: "♣", endType: "elimination", defaultLimit: 15 },
  { id: "canasta", name: "Canasta", suit: "♦", endType: "highest", defaultLimit: 5000 },
  { id: "hartenjagen", name: "Hartenjagen", suit: "♥", endType: "lowest", defaultLimit: 100 },
  { id: "uno", name: "Uno", suit: "★", endType: "highest", defaultLimit: 500 },
  { id: "custom", name: "Eigen spel", suit: "✦", endType: "highest", defaultLimit: 100 },
];

function playPeltSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const notes = [660, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.13;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.25, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
    setTimeout(() => ctx.close(), 600);
  } catch (e) {
    // audio not available, fail silently
  }
}

const END_TYPES = [
  { id: "highest", label: "Hoogste wint", desc: "Wie als eerste de limiet haalt (of overschrijdt) wint met de hoogste score." },
  { id: "lowest", label: "Laagste wint", desc: "Zodra iemand de limiet bereikt, stopt het spel. De laagste score wint." },
  { id: "elimination", label: "Uitschakeling", desc: "Wie de limiet bereikt ligt eraf. Wie als laatste overblijft wint." },
];

function computeTotals(rounds, playerIds) {
  const totals = {};
  playerIds.forEach((id) => (totals[id] = 0));
  rounds.forEach((r) => {
    playerIds.forEach((id) => {
      totals[id] += r.scores[id] ?? 0;
    });
  });
  return totals;
}

const STORAGE_KEY = "current-game";

export default function ScoreApp() {
  const [screen, setScreen] = useState("setup");
  const [modeId, setModeId] = useState("toepen");
  const [activeIds, setActiveIds] = useState(["E", "Q", "A", "M"]);
  const [endType, setEndType] = useState("elimination");
  const [limit, setLimit] = useState(15);
  const [rounds, setRounds] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [inputVals, setInputVals] = useState({});
  const [menuOpen, setMenuOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const result = await window.storage.get(STORAGE_KEY, false);
        if (!cancelled && result && result.value) {
          const saved = JSON.parse(result.value);
          if (saved.screen) setScreen(saved.screen);
          if (saved.modeId) setModeId(saved.modeId);
          if (saved.activeIds) setActiveIds(saved.activeIds);
          if (saved.endType) setEndType(saved.endType);
          if (typeof saved.limit === "number") setLimit(saved.limit);
          if (saved.rounds) setRounds(saved.rounds);
        }
      } catch (e) {
        // no saved game yet, or storage unavailable - start fresh
      } finally {
        if (!cancelled) setLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    const state = { screen, modeId, activeIds, endType, limit, rounds };
    (async () => {
      try {
        const result = await window.storage.set(STORAGE_KEY, JSON.stringify(state), false);
        setSaveError(!result);
      } catch (e) {
        setSaveError(true);
      }
    })();
  }, [loaded, screen, modeId, activeIds, endType, limit, rounds]);

  const mode = GAME_MODES.find((m) => m.id === modeId);
  const players = BASE_PLAYERS.filter((p) => activeIds.includes(p.id));

  function pickMode(m) {
    setModeId(m.id);
    setEndType(m.endType);
    setLimit(m.defaultLimit);
  }

  function toggleActive(id) {
    setActiveIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function startGame() {
    setRounds([]);
    setScreen("play");
  }

  const totals = useMemo(() => computeTotals(rounds, activeIds), [rounds, activeIds]);

  const eliminated = useMemo(() => {
    if (endType !== "elimination") return [];
    return activeIds.filter((id) => totals[id] >= limit);
  }, [endType, totals, activeIds, limit]);

  const remaining = activeIds.filter((id) => !eliminated.includes(id));

  const peltIds = useMemo(() => {
    if (modeId !== "toepen") return [];
    return activeIds.filter((id) => !eliminated.includes(id) && totals[id] === limit - 1);
  }, [modeId, activeIds, eliminated, totals, limit]);

  const prevPeltRef = useRef(new Set());
  useEffect(() => {
    if (modeId !== "toepen") {
      prevPeltRef.current = new Set();
      return;
    }
    const newlyPelt = peltIds.filter((id) => !prevPeltRef.current.has(id));
    if (newlyPelt.length > 0) playPeltSound();
    prevPeltRef.current = new Set(peltIds);
  }, [peltIds, modeId]);

  const gameFinished = useMemo(() => {
    if (rounds.length === 0) return false;
    if (endType === "elimination") return remaining.length <= 1;
    const maxTotal = Math.max(...activeIds.map((id) => totals[id]));
    return maxTotal >= limit;
  }, [endType, rounds, remaining, activeIds, totals, limit]);

  const winners = useMemo(() => {
    if (!gameFinished) return [];
    if (endType === "elimination") return remaining;
    if (endType === "highest") {
      const max = Math.max(...activeIds.map((id) => totals[id]));
      return activeIds.filter((id) => totals[id] === max);
    }
    if (endType === "lowest") {
      const min = Math.min(...activeIds.map((id) => totals[id]));
      return activeIds.filter((id) => totals[id] === min);
    }
    return [];
  }, [gameFinished, endType, remaining, activeIds, totals]);

  function openAddRound() {
    const vals = {};
    remaining.forEach((id) => (vals[id] = ""));
    setInputVals(vals);
    setShowAdd(true);
  }

  function confirmAddRound() {
    const scores = {};
    remaining.forEach((id) => {
      const v = parseInt(inputVals[id], 10);
      scores[id] = isNaN(v) ? 0 : v;
    });
    activeIds.forEach((id) => {
      if (!(id in scores)) scores[id] = 0;
    });

    if (endType === "elimination") {
      const reachedPelt = activeIds.some((id) => {
        const oldTotal = totals[id];
        const newTotal = oldTotal + (scores[id] ?? 0);
        return newTotal === limit - 1 && oldTotal < limit - 1;
      });
      if (reachedPelt) playPeltSound();
    }

    setRounds((prev) => [...prev, { scores }]);
    setShowAdd(false);
  }

  function undoLast() {
    setRounds((prev) => prev.slice(0, -1));
  }

  function resetScores() {
    setRounds([]);
    setShowAdd(false);
    setMenuOpen(false);
  }

  function newGame() {
    setScreen("setup");
    setRounds([]);
    setShowAdd(false);
    setMenuOpen(false);
  }

  const canStart = activeIds.length >= 2 && limit > 0;

  return (
    <div
      className="min-h-screen bg-gradient-to-b from-emerald-950 to-emerald-900 flex justify-center"
      style={{ fontFamily: "'JetBrains Mono', monospace" }}
    >
      <style>{FONT_IMPORT}</style>
      <div className="w-full max-w-md pb-10">
        {!loaded ? (
          <div className="flex flex-col items-center justify-center min-h-screen text-stone-300">
            <div className="text-3xl mb-2 animate-pulse">♠</div>
            <p className="text-sm">Potje laden…</p>
          </div>
        ) : screen === "setup" ? (
          <SetupScreen
            modeId={modeId}
            pickMode={pickMode}
            activeIds={activeIds}
            toggleActive={toggleActive}
            setActiveIds={setActiveIds}
            endType={endType}
            setEndType={setEndType}
            limit={limit}
            setLimit={setLimit}
            canStart={canStart}
            startGame={startGame}
          />
        ) : (
          <PlayScreen
            mode={mode}
            players={players}
            totals={totals}
            eliminated={eliminated}
            endType={endType}
            limit={limit}
            rounds={rounds}
            gameFinished={gameFinished}
            winners={winners}
            peltIds={peltIds}
            showAdd={showAdd}
            openAddRound={openAddRound}
            confirmAddRound={confirmAddRound}
            inputVals={inputVals}
            setInputVals={setInputVals}
            setShowAdd={setShowAdd}
            undoLast={undoLast}
            remaining={remaining}
            menuOpen={menuOpen}
            setMenuOpen={setMenuOpen}
            resetScores={resetScores}
            newGame={newGame}
            saveError={saveError}
          />
        )}
      </div>
    </div>
  );
}

function SetupScreen({ modeId, pickMode, activeIds, toggleActive, setActiveIds, endType, setEndType, limit, setLimit, canStart, startGame }) {
  return (
    <div className="px-4 pt-8">
      <header className="mb-8 text-center">
        <p className="text-amber-500 text-xs tracking-[0.3em] uppercase mb-1">Kaartspel scoreblok</p>
        <h1
          className="text-4xl text-stone-100"
          style={{ fontFamily: "'Fraunces', serif", fontWeight: 700 }}
        >
          Nieuw potje
        </h1>
      </header>

      <Section label="Wie spelen er mee?">
        <div className="flex flex-wrap gap-2 mb-2">
          {BASE_PLAYERS.map((p) => {
            const active = activeIds.includes(p.id);
            return (
              <button
                key={p.id}
                onClick={() => toggleActive(p.id)}
                className={`w-14 h-14 rounded-full flex items-center justify-center text-lg font-bold border-2 transition ${
                  active ? `${p.bg} border-transparent text-white` : "bg-transparent border-emerald-700 text-emerald-600"
                }`}
                style={{ fontFamily: "'Fraunces', serif" }}
              >
                {p.name}
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between">
          <p className={`text-xs ${activeIds.length < 2 ? "text-rose-400" : "text-stone-400"}`}>
            {activeIds.length < 2 ? "Kies minstens 2 spelers." : `${activeIds.length} spelers geselecteerd`}
          </p>
          <button
            onClick={() =>
              setActiveIds(activeIds.length === BASE_PLAYERS.length ? [] : BASE_PLAYERS.map((p) => p.id))
            }
            className="text-amber-500 text-xs font-bold"
          >
            {activeIds.length === BASE_PLAYERS.length ? "Wis alles" : "Selecteer alle"}
          </button>
        </div>
      </Section>

      <Section label="Spel">
        <div className="grid grid-cols-2 gap-2">
          {GAME_MODES.map((m) => {
            const selected = m.id === modeId;
            return (
              <button
                key={m.id}
                onClick={() => pickMode(m)}
                className={`rounded-xl border-2 px-3 py-3 text-left transition ${
                  selected ? "bg-amber-500 border-amber-500 text-emerald-950" : "bg-emerald-900/60 border-emerald-800 text-stone-200"
                }`}
              >
                <div className="text-xl leading-none mb-1">{m.suit}</div>
                <div className="text-sm font-bold" style={{ fontFamily: "'Fraunces', serif" }}>
                  {m.name}
                </div>
              </button>
            );
          })}
        </div>
      </Section>

      <Section label="Einde van het spel">
        <div className="space-y-2">
          {END_TYPES.map((et) => {
            const selected = endType === et.id;
            return (
              <button
                key={et.id}
                onClick={() => setEndType(et.id)}
                className={`w-full text-left rounded-xl border-2 px-4 py-3 transition ${
                  selected ? "bg-emerald-800 border-amber-500" : "bg-emerald-900/60 border-emerald-800"
                }`}
              >
                <div className="flex items-center gap-2">
                  <div
                    className={`w-4 h-4 rounded-full border-2 flex-shrink-0 ${
                      selected ? "border-amber-500 bg-amber-500" : "border-emerald-600"
                    }`}
                  />
                  <span className="text-stone-100 font-bold text-sm">{et.label}</span>
                </div>
                <p className="text-stone-400 text-xs mt-1 ml-6">{et.desc}</p>
              </button>
            );
          })}
        </div>
      </Section>

      <Section label="Limiet">
        <div className="flex items-center gap-3 bg-emerald-900/60 border-2 border-emerald-800 rounded-xl px-4 py-3">
          <button
            onClick={() => setLimit((v) => Math.max(1, v - 5))}
            className="w-9 h-9 rounded-full bg-emerald-800 text-stone-100 flex items-center justify-center flex-shrink-0"
          >
            <Minus size={16} />
          </button>
          <input
            type="number"
            value={limit}
            onChange={(e) => setLimit(Math.max(1, parseInt(e.target.value, 10) || 1))}
            className="flex-1 bg-transparent text-center text-stone-100 text-2xl font-bold outline-none"
          />
          <button
            onClick={() => setLimit((v) => v + 5)}
            className="w-9 h-9 rounded-full bg-emerald-800 text-stone-100 flex items-center justify-center flex-shrink-0"
          >
            <Plus size={16} />
          </button>
        </div>
      </Section>

      <button
        onClick={startGame}
        disabled={!canStart}
        className={`w-full mt-4 rounded-xl py-4 text-lg font-bold tracking-wide transition ${
          canStart ? "bg-amber-500 text-emerald-950" : "bg-emerald-900 text-emerald-700"
        }`}
        style={{ fontFamily: "'Fraunces', serif" }}
      >
        Start spel
      </button>
    </div>
  );
}

function Section({ label, children }) {
  return (
    <div className="mb-6">
      <h2 className="text-amber-500 text-xs tracking-[0.2em] uppercase mb-2">{label}</h2>
      {children}
    </div>
  );
}

function PlayScreen({
  mode, players, totals, eliminated, endType, limit, rounds, gameFinished, winners, peltIds,
  showAdd, openAddRound, confirmAddRound, inputVals, setInputVals, setShowAdd,
  undoLast, remaining, menuOpen, setMenuOpen, resetScores, newGame, saveError,
}) {
  return (
    <div>
      <div className="sticky top-0 z-10 bg-emerald-950/95 backdrop-blur border-b border-emerald-800 px-4 pt-4 pb-3">
        <div className="flex items-center justify-between mb-3">
          <button onClick={newGame} className="text-stone-300 flex items-center gap-1 text-sm">
            <ArrowLeft size={16} /> Setup
          </button>
          <div className="text-stone-100 flex items-center gap-1" style={{ fontFamily: "'Fraunces', serif" }}>
            <span className="text-lg">{mode.suit}</span>
            <span className="font-bold">{mode.name}</span>
          </div>
          <div className="relative">
            <button onClick={() => setMenuOpen((v) => !v)} className="text-stone-300 p-1">
              <Settings2 size={18} />
            </button>
            {menuOpen && (
              <div className="absolute right-0 mt-2 w-40 bg-stone-100 rounded-lg shadow-xl overflow-hidden z-20">
                <button
                  onClick={resetScores}
                  className="w-full text-left px-3 py-2 text-sm text-stone-800 hover:bg-stone-200"
                >
                  Scores wissen
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1">
          {players.map((p) => {
            const isOut = eliminated.includes(p.id);
            const isWinner = gameFinished && winners.includes(p.id);
            const isPelt = !isOut && !isWinner && peltIds.includes(p.id);
            return (
              <div
                key={p.id}
                className={`flex-shrink-0 rounded-xl px-3 py-2 border-2 min-w-[72px] text-center ${
                  isWinner
                    ? "border-amber-500 bg-amber-500/20"
                    : isOut
                    ? "border-emerald-800 bg-emerald-900/40 opacity-50"
                    : isPelt
                    ? "border-orange-500 bg-orange-50"
                    : `${p.border} ${p.light}`
                }`}
              >
                <div className={`text-xs font-bold ${isOut ? "text-stone-400" : isPelt ? "text-orange-600" : p.text}`}>{p.name}</div>
                <div className={`text-xl font-bold ${isOut ? "text-stone-400 line-through" : "text-stone-900"}`}>
                  {totals[p.id]}
                </div>
                {isOut && <div className="text-[10px] text-rose-500 font-bold">AF</div>}
                {isPelt && <div className="text-[10px] text-orange-500 font-bold">PELT</div>}
                {isWinner && <div className="text-[10px] text-amber-600 font-bold">WINST</div>}
              </div>
            );
          })}
        </div>
      </div>

      <div className="px-4 pt-4">
        {saveError && (
          <div className="mb-3 text-[11px] text-rose-400 bg-rose-950/40 border border-rose-800 rounded-lg px-3 py-1.5">
            Opslaan mislukt — je voortgang wordt mogelijk niet bewaard.
          </div>
        )}
        {gameFinished && (
          <div className="mb-4 rounded-xl bg-amber-500 text-emerald-950 px-4 py-4 flex items-center gap-3">
            <Trophy size={28} />
            <div>
              <div className="text-xs uppercase tracking-wide font-bold">Spel afgelopen</div>
              <div className="text-lg font-bold" style={{ fontFamily: "'Fraunces', serif" }}>
                {winners.map((id) => players.find((p) => p.id === id)?.name).join(" & ")} wint!
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between mb-2">
          <h2 className="text-amber-500 text-xs tracking-[0.2em] uppercase">Rondes ({rounds.length})</h2>
          <button
            onClick={undoLast}
            disabled={rounds.length === 0}
            className={`flex items-center gap-1 text-xs ${rounds.length === 0 ? "text-emerald-800" : "text-stone-300"}`}
          >
            <Undo2 size={14} /> Undo
          </button>
        </div>

        <div className="rounded-xl overflow-hidden border border-emerald-800 mb-4">
          <div className="flex bg-emerald-900 text-stone-400 text-xs px-3 py-2">
            <div className="w-8">#</div>
            {players.map((p) => (
              <div key={p.id} className={`flex-1 text-center font-bold ${p.text}`}>
                {p.name}
              </div>
            ))}
          </div>
          {rounds.length === 0 ? (
            <div className="bg-stone-100 px-3 py-6 text-center text-stone-400 text-sm">
              Nog geen rondes. Voeg de eerste ronde toe.
            </div>
          ) : (
            rounds.map((r, i) => (
              <div key={i} className="flex bg-stone-100 border-t border-stone-200 px-3 py-2 text-stone-800">
                <div className="w-8 text-stone-400">{i + 1}</div>
                {players.map((p) => (
                  <div key={p.id} className="flex-1 text-center font-bold">
                    {r.scores[p.id] ?? 0}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        {!gameFinished && !showAdd && (
          <button
            onClick={openAddRound}
            className="w-full rounded-xl bg-amber-500 text-emerald-950 py-3 font-bold flex items-center justify-center gap-2"
            style={{ fontFamily: "'Fraunces', serif" }}
          >
            <Plus size={18} /> Ronde toevoegen
          </button>
        )}

        {showAdd && (
          <div className="rounded-xl bg-stone-100 p-4 space-y-3">
            <h3 className="text-stone-800 font-bold text-sm mb-1" style={{ fontFamily: "'Fraunces', serif" }}>
              Nieuwe ronde
            </h3>
            {remaining.map((id) => {
              const p = players.find((pp) => pp.id === id);
              return (
                <div key={id} className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full ${p.bg} text-white flex items-center justify-center text-xs font-bold flex-shrink-0`}>
                    {p.name}
                  </div>
                  <input
                    type="number"
                    inputMode="numeric"
                    placeholder="0"
                    value={inputVals[id]}
                    onChange={(e) => setInputVals((prev) => ({ ...prev, [id]: e.target.value }))}
                    className="flex-1 bg-white border border-stone-300 rounded-lg px-3 py-2 text-stone-900 font-bold outline-none focus:border-amber-500"
                  />
                </div>
              );
            })}
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setShowAdd(false)}
                className="flex-1 rounded-lg bg-stone-200 text-stone-600 py-2 font-bold flex items-center justify-center gap-1"
              >
                <X size={16} /> Annuleren
              </button>
              <button
                onClick={confirmAddRound}
                className="flex-1 rounded-lg bg-emerald-800 text-white py-2 font-bold flex items-center justify-center gap-1"
              >
                <Check size={16} /> Opslaan
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
