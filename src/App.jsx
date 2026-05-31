import React, { useEffect, useMemo, useRef, useState } from "react";

const STORAGE = {
  progress: "hanzi8000_progress_v1",
  dictionary: "hanzi8000_dictionary_v1",
  italianNotes: "hanzi8000_italian_notes_v1",
};

const UNIHAN_SOURCES = [
  "https://raw.githubusercontent.com/overtrue/pinyin-resources/master/Unihan_Readings.txt",
  "https://csclub.uwaterloo.ca/~pbarfuss/Unihan_Readings.txt",
];

const DEMO_DATA = [
  { char: "一", pinyin: "yī", meaning: "one; a; an; alone", level: "demo" },
  { char: "人", pinyin: "rén", meaning: "person; people; human being", level: "demo" },
  { char: "口", pinyin: "kǒu", meaning: "mouth; opening; entrance", level: "demo" },
  { char: "中", pinyin: "zhōng", meaning: "middle; center; China; Chinese", level: "demo" },
  { char: "国", pinyin: "guó", meaning: "country; nation; state", level: "demo" },
  { char: "学", pinyin: "xué", meaning: "study; learning; school", level: "demo" },
  { char: "写", pinyin: "xiě", meaning: "write; draw; compose", level: "demo" },
  { char: "字", pinyin: "zì", meaning: "character; letter; word", level: "demo" },
  { char: "爱", pinyin: "ài", meaning: "love; affection; like", level: "demo" },
  { char: "家", pinyin: "jiā", meaning: "home; family; house", level: "demo" },
  { char: "水", pinyin: "shuǐ", meaning: "water; liquid", level: "demo" },
  { char: "火", pinyin: "huǒ", meaning: "fire; anger; hot", level: "demo" },
  { char: "山", pinyin: "shān", meaning: "mountain; hill", level: "demo" },
  { char: "月", pinyin: "yuè", meaning: "moon; month", level: "demo" },
  { char: "明", pinyin: "míng", meaning: "bright; clear; understand", level: "demo" },
  { char: "好", pinyin: "hǎo", meaning: "good; well; fine", level: "demo" },
  { char: "大", pinyin: "dà", meaning: "big; great; large", level: "demo" },
  { char: "小", pinyin: "xiǎo", meaning: "small; little; young", level: "demo" },
  { char: "车", pinyin: "chē", meaning: "vehicle; car; cart", level: "demo" },
  { char: "书", pinyin: "shū", meaning: "book; letter; document", level: "demo" },
];

function addNumbers(rows) {
  return rows.map((item, index) => ({ ...item, number: index + 1 }));
}

function loadJSON(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

function saveJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // If storage is full, the app continues to work without crashing.
  }
}

function decodeUnihanCode(code) {
  return String.fromCodePoint(parseInt(code.replace("U+", ""), 16));
}

function parseUnihanReadings(text, maxCount = 8050) {
  const map = new Map();

  for (const line of text.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const parts = line.split("\t");
    if (parts.length < 3) continue;

    const [code, field, value] = parts;
    if (!code.startsWith("U+")) continue;
    if (!["kMandarin", "kDefinition", "kTGHZ2013", "kHanyuPinlu"].includes(field)) continue;

    const char = decodeUnihanCode(code);
    const entry = map.get(char) || {
      char,
      pinyin: "",
      meaning: "",
      level: "extra",
      source: "Unihan",
      frequencySignal: 999999,
    };

    if (field === "kMandarin") entry.pinyin = value;
    if (field === "kDefinition") entry.meaning = value;
    if (field === "kTGHZ2013") {
      entry.level = "standard";
      const match = value.match(/(\d+)/);
      if (match) entry.frequencySignal = Number(match[1]);
    }
    if (field === "kHanyuPinlu") {
      const match = value.match(/\((\d+)\)/);
      if (match) entry.frequencySignal = Math.min(entry.frequencySignal, Number(match[1]));
    }

    map.set(char, entry);
  }

  return addNumbers(
    Array.from(map.values())
      .filter((entry) => entry.pinyin && entry.meaning)
      .sort((a, b) => {
        const aStandard = a.level === "standard" ? 0 : 1;
        const bStandard = b.level === "standard" ? 0 : 1;
        if (aStandard !== bStandard) return aStandard - bStandard;
        if (a.frequencySignal !== b.frequencySignal) return a.frequencySignal - b.frequencySignal;
        return a.char.codePointAt(0) - b.char.codePointAt(0);
      })
      .slice(0, maxCount)
      .map(({ frequencySignal, ...entry }) => entry)
  );
}

function parseImportedText(text) {
  const trimmed = text.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("[")) {
    const parsed = JSON.parse(trimmed);
    return addNumbers(
      parsed
        .filter((item) => item.char)
        .map((item) => ({
          char: String(item.char).trim(),
          pinyin: item.pinyin || "",
          meaning: item.meaning || item.meaning_it || item.meaning_en || "",
          level: item.level || "imported",
          source: item.source || "import",
        }))
    );
  }

  const rows = trimmed.split(/\r?\n/);
  return addNumbers(
    rows
      .map((row) => {
        const cells = row.split(/[;,\t]/).map((cell) => cell.trim());
        return {
          char: cells[0],
          pinyin: cells[1] || "",
          meaning: cells.slice(2).join("; ") || "",
          level: "imported",
          source: "import",
        };
      })
      .filter((item) => item.char && item.char.length <= 4)
  );
}

function downloadFile(filename, content, type = "application/json;charset=utf-8") {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function Button({ children, className = "", ...props }) {
  return (
    <button
      className={`rounded-2xl px-4 py-3 text-sm font-bold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <div className="text-2xl font-black text-slate-900">{value}</div>
      <div className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</div>
    </div>
  );
}

export default function App() {
  const canvasRef = useRef(null);
  const padRef = useRef(null);
  const drawing = useRef(false);
  const lastPoint = useRef(null);

  const [dictionary, setDictionary] = useState(() =>
    loadJSON(STORAGE.dictionary, addNumbers(DEMO_DATA))
  );
  const [progress, setProgress] = useState(() => loadJSON(STORAGE.progress, {}));
  const [italianNotes, setItalianNotes] = useState(() => loadJSON(STORAGE.italianNotes, {}));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState("all");
  const [blockSize, setBlockSize] = useState(100);
  const [block, setBlock] = useState(0);
  const [ghost, setGhost] = useState(true);
  const [brush, setBrush] = useState(10);
  const [loading, setLoading] = useState(false);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [isStandalone, setIsStandalone] = useState(
    window.matchMedia?.("(display-mode: standalone)")?.matches || window.navigator.standalone === true
  );
  const [status, setStatus] = useState(
    "Dizionario demo caricato. Premi “Carica 8000 caratteri” per scaricare pinyin e significati."
  );


  useEffect(() => {
    const onBeforeInstallPrompt = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const onInstalled = () => {
      setInstallPrompt(null);
      setIsStandalone(true);
      setStatus("App installata correttamente sulla schermata Home.");
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  useEffect(() => saveJSON(STORAGE.dictionary, dictionary), [dictionary]);
  useEffect(() => saveJSON(STORAGE.progress, progress), [progress]);
  useEffect(() => saveJSON(STORAGE.italianNotes, italianNotes), [italianNotes]);

  const totalBlocks = Math.max(1, Math.ceil(dictionary.length / blockSize));
  const blockStart = block * blockSize;
  const blockEnd = blockStart + blockSize;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dictionary
      .slice(blockStart, blockEnd)
      .filter((item) => {
        const p = progress[item.char] || {};
        if (mode === "known" && !p.known) return false;
        if (mode === "review" && !p.review) return false;
        if (mode === "new" && (p.known || p.review || p.practiced)) return false;
        if (!q) return true;
        const note = italianNotes[item.char] || "";
        return [item.char, item.pinyin, item.meaning, note, String(item.number)]
          .join(" ")
          .toLowerCase()
          .includes(q);
      });
  }, [dictionary, blockStart, blockEnd, query, mode, progress, italianNotes]);

  const current = filtered[currentIndex] || filtered[0] || dictionary[0] || addNumbers(DEMO_DATA)[0];
  const currentProgress = progress[current.char] || { practiced: 0, known: false, review: false };
  const knownCount = dictionary.filter((item) => progress[item.char]?.known).length;
  const reviewCount = dictionary.filter((item) => progress[item.char]?.review).length;
  const practicedCount = dictionary.filter((item) => progress[item.char]?.practiced > 0).length;
  const completion = dictionary.length ? Math.round((knownCount / dictionary.length) * 100) : 0;

  useEffect(() => {
    setCurrentIndex(0);
    clearCanvas();
  }, [block, blockSize, mode, query]);

  useEffect(() => {
    setupCanvas();
    const onResize = () => setupCanvas();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext("2d");
    if (ctx) ctx.lineWidth = brush;
  }, [brush]);

  function setupCanvas() {
    const canvas = canvasRef.current;
    const pad = padRef.current;
    if (!canvas || !pad) return;

    const size = Math.min(pad.getBoundingClientRect().width, 460);
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.floor(size * ratio);
    canvas.height = Math.floor(size * ratio);
    canvas.style.width = `${size}px`;
    canvas.style.height = `${size}px`;

    const ctx = canvas.getContext("2d");
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineWidth = brush;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    canvas.getContext("2d").clearRect(0, 0, rect.width, rect.height);
  }

  function point(event) {
    const rect = canvasRef.current.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function start(event) {
    event.preventDefault();
    drawing.current = true;
    lastPoint.current = point(event);
  }

  function move(event) {
    if (!drawing.current) return;
    event.preventDefault();
    const ctx = canvasRef.current.getContext("2d");
    const p = point(event);
    ctx.beginPath();
    ctx.moveTo(lastPoint.current.x, lastPoint.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    lastPoint.current = p;
  }

  function stop() {
    drawing.current = false;
    lastPoint.current = null;
  }


  async function installApp() {
    if (installPrompt) {
      installPrompt.prompt();
      const result = await installPrompt.userChoice;
      if (result.outcome === "accepted") {
        setStatus("Installazione avviata. Troverai l’icona sulla schermata Home o nel launcher.");
      } else {
        setStatus("Installazione annullata. Puoi riprovare dal pulsante Installa app.");
      }
      setInstallPrompt(null);
      return;
    }

    setStatus("Su Android apri il menu ⋮ di Chrome e scegli ‘Aggiungi alla schermata Home’ o ‘Installa app’. Su iPhone apri Safari, premi Condividi e poi ‘Aggiungi alla schermata Home’.");
  }

  async function loadFullDictionary() {
    setLoading(true);
    setStatus("Scaricamento del dizionario Unihan con pinyin e significati...");
    let lastError = "";

    for (const source of UNIHAN_SOURCES) {
      try {
        const response = await fetch(source);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const text = await response.text();
        const parsed = parseUnihanReadings(text, 8050);
        if (parsed.length < 5000) throw new Error("Il file non contiene abbastanza caratteri utili.");
        setDictionary(parsed);
        setBlock(0);
        setCurrentIndex(0);
        clearCanvas();
        setStatus(`Dizionario completo caricato: ${parsed.length} caratteri con pinyin e significato.`);
        setLoading(false);
        return;
      } catch (error) {
        lastError = error.message;
      }
    }

    setLoading(false);
    setStatus(
      `Non sono riuscito a scaricare il dizionario online. Errore: ${lastError}. Puoi importare un CSV/JSON.`
    );
  }

  function updateProgress(update) {
    setProgress((oldProgress) => {
      const old = oldProgress[current.char] || { practiced: 0, known: false, review: false };
      return {
        ...oldProgress,
        [current.char]: {
          ...old,
          ...update(old),
          lastSeen: new Date().toISOString(),
        },
      };
    });
  }

  function next() {
    clearCanvas();
    setCurrentIndex((index) => {
      if (filtered.length <= 1) return 0;
      return (index + 1) % filtered.length;
    });
  }

  function previous() {
    clearCanvas();
    setCurrentIndex((index) => {
      if (filtered.length <= 1) return 0;
      return (index - 1 + filtered.length) % filtered.length;
    });
  }

  function markDone() {
    updateProgress((old) => ({ practiced: (old.practiced || 0) + 1 }));
  }

  function markReview() {
    updateProgress((old) => ({ practiced: (old.practiced || 0) + 1, review: true, known: false }));
    next();
  }

  function markKnown() {
    updateProgress((old) => ({ practiced: (old.practiced || 0) + 1, review: false, known: true }));
    next();
  }

  function updateItalianNote(value) {
    setItalianNotes((old) => ({ ...old, [current.char]: value }));
  }

  function exportProgress() {
    downloadFile("hanzi-progressi.json", JSON.stringify({ progress, italianNotes }, null, 2));
  }

  function exportDictionaryTemplate() {
    const sample = [
      { char: "一", pinyin: "yī", meaning: "uno; singolo; primo", level: "base" },
      { char: "人", pinyin: "rén", meaning: "persona; essere umano; gente", level: "base" },
      { char: "国", pinyin: "guó", meaning: "paese; nazione; stato", level: "base" },
    ];
    downloadFile("modello-dizionario-hanzi.json", JSON.stringify(sample, null, 2));
  }

  function exportCurrentDictionary() {
    downloadFile("dizionario-hanzi.json", JSON.stringify(dictionary, null, 2));
  }

  async function importFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseImportedText(text).slice(0, 9000);
      if (!parsed.length) throw new Error("File vuoto o formato non valido.");
      setDictionary(parsed);
      setBlock(0);
      setCurrentIndex(0);
      clearCanvas();
      setStatus(`Dizionario importato: ${parsed.length} caratteri.`);
    } catch (error) {
      setStatus(`Importazione non riuscita: ${error.message}`);
    } finally {
      event.target.value = "";
    }
  }

  function resetCurrentBlock() {
    const chars = new Set(dictionary.slice(blockStart, blockEnd).map((item) => item.char));
    setProgress((old) => {
      const copy = { ...old };
      chars.forEach((char) => delete copy[char]);
      return copy;
    });
    clearCanvas();
  }

  const padGridStyle = {
    backgroundImage:
      "linear-gradient(to right, rgba(15,23,42,.11) 1px, transparent 1px), linear-gradient(to bottom, rgba(15,23,42,.11) 1px, transparent 1px)",
    backgroundSize: "50% 50%",
  };

  const diagonalGridStyle = {
    backgroundImage:
      "linear-gradient(45deg, transparent calc(50% - 1px), rgba(15,23,42,.10) 50%, transparent calc(50% + 1px)), linear-gradient(-45deg, transparent calc(50% - 1px), rgba(15,23,42,.10) 50%, transparent calc(50% + 1px))",
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-100 p-4 text-slate-900 sm:p-6">
      <div className="mx-auto max-w-6xl">
        <header className="mb-5 rounded-[2rem] bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <div className="mb-2 inline-flex rounded-full bg-red-50 px-3 py-1 text-xs font-black uppercase tracking-[0.2em] text-red-700">
                Hanzi 8000
              </div>
              <h1 className="text-3xl font-black tracking-tight sm:text-5xl">
                Scrittura caratteri cinesi
              </h1>
              <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600 sm:text-base">
                Allenamento quotidiano con griglia, pinyin, significato, ricerca, ripasso e salvataggio locale.
                Funziona da browser su cellulare, tablet e computer.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button
                onClick={installApp}
                className={isStandalone ? "bg-emerald-100 text-emerald-800" : "bg-red-600 text-white hover:bg-red-700"}
              >
                {isStandalone ? "Già installata" : "Installa app"}
              </Button>
              <Button
                onClick={loadFullDictionary}
                disabled={loading}
                className="bg-slate-900 text-white hover:bg-slate-800"
              >
                {loading ? "Caricamento..." : "Carica 8000 caratteri"}
              </Button>
              <label className="cursor-pointer rounded-2xl bg-slate-100 px-4 py-3 text-center text-sm font-bold hover:bg-slate-200">
                Importa CSV/JSON
                <input type="file" accept=".csv,.txt,.json" onChange={importFile} className="hidden" />
              </label>
            </div>
          </div>
          <div className="mt-4 rounded-2xl bg-slate-50 p-3 text-sm text-slate-700 ring-1 ring-slate-200">
            {status}
          </div>
        </header>

        <section className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-5">
          <Stat label="Caratteri" value={dictionary.length} />
          <Stat label="Provati" value={practicedCount} />
          <Stat label="Conosciuti" value={knownCount} />
          <Stat label="Ripasso" value={reviewCount} />
          <Stat label="Completamento" value={`${completion}%`} />
        </section>

        <section className="grid gap-5 lg:grid-cols-[1fr_380px]">
          <div className="rounded-[2rem] bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:p-6">
            <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
              <div>
                <div className="text-sm font-bold uppercase tracking-wide text-slate-500">
                  Carattere n. {current.number || "—"}
                </div>
                <div className="mt-1 font-hanzi text-8xl font-black leading-none sm:text-9xl">
                  {current.char}
                </div>
                <div className="mt-3 text-2xl font-black text-red-700">
                  {current.pinyin || "pinyin non disponibile"}
                </div>
                <div className="mt-2 max-w-2xl text-base leading-7 text-slate-700">
                  <strong>Significato:</strong> {italianNotes[current.char] || current.meaning || "significato non disponibile"}
                </div>
                {italianNotes[current.char] && current.meaning && (
                  <div className="mt-1 text-sm text-slate-500">
                    Significato originale: {current.meaning}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
                <Button onClick={() => setGhost(!ghost)} className="bg-slate-100 hover:bg-slate-200">
                  {ghost ? "Nascondi guida" : "Mostra guida"}
                </Button>
                <Button onClick={clearCanvas} className="bg-slate-100 hover:bg-slate-200">
                  Cancella
                </Button>
              </div>
            </div>

            <div
              ref={padRef}
              className="relative mx-auto aspect-square w-full max-w-[460px] overflow-hidden rounded-[2rem] border border-slate-300 bg-white shadow-inner"
              style={padGridStyle}
            >
              <div className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-slate-300" />
              <div className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-slate-300" />
              <div className="absolute inset-0" style={diagonalGridStyle} />
              {ghost && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center font-hanzi text-[16rem] font-black leading-none text-slate-200 sm:text-[19rem]">
                  {current.char}
                </div>
              )}
              <canvas
                ref={canvasRef}
                className="relative z-10 touch-none"
                onPointerDown={start}
                onPointerMove={move}
                onPointerUp={stop}
                onPointerCancel={stop}
                onPointerLeave={stop}
              />
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-5">
              <Button onClick={previous} className="bg-white ring-1 ring-slate-200 hover:bg-slate-50">
                Indietro
              </Button>
              <Button onClick={markDone} className="bg-slate-100 hover:bg-slate-200">
                Fatto
              </Button>
              <Button onClick={markReview} className="bg-amber-100 text-amber-900 hover:bg-amber-200">
                Ripassare
              </Button>
              <Button onClick={markKnown} className="bg-emerald-600 text-white hover:bg-emerald-700">
                Lo so
              </Button>
              <Button onClick={next} className="bg-slate-900 text-white hover:bg-slate-800">
                Prossimo
              </Button>
            </div>
          </div>

          <aside className="space-y-5">
            <div className="rounded-[2rem] bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <h2 className="text-xl font-black">Studio</h2>
              <div className="mt-4 space-y-3">
                <label className="block text-sm font-bold text-slate-700">
                  Cerca carattere, pinyin o significato
                  <input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="es. rén, water, 家..."
                    className="mt-1 w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm font-bold text-slate-700">
                    Blocco
                    <select
                      value={block}
                      onChange={(e) => setBlock(Number(e.target.value))}
                      className="mt-1 w-full rounded-2xl border border-slate-300 px-4 py-3"
                    >
                      {Array.from({ length: totalBlocks }, (_, index) => (
                        <option key={index} value={index}>
                          {index * blockSize + 1}-{Math.min((index + 1) * blockSize, dictionary.length)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm font-bold text-slate-700">
                    Dimensione
                    <select
                      value={blockSize}
                      onChange={(e) => {
                        setBlockSize(Number(e.target.value));
                        setBlock(0);
                      }}
                      className="mt-1 w-full rounded-2xl border border-slate-300 px-4 py-3"
                    >
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                      <option value={200}>200</option>
                    </select>
                  </label>
                </div>

                <label className="block text-sm font-bold text-slate-700">
                  Modalità
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value)}
                    className="mt-1 w-full rounded-2xl border border-slate-300 px-4 py-3"
                  >
                    <option value="all">Tutti</option>
                    <option value="new">Nuovi</option>
                    <option value="review">Solo ripasso</option>
                    <option value="known">Conosciuti</option>
                  </select>
                </label>

                <label className="block text-sm font-bold text-slate-700">
                  Spessore tratto: {brush}
                  <input
                    type="range"
                    min="4"
                    max="22"
                    value={brush}
                    onChange={(e) => setBrush(Number(e.target.value))}
                    className="mt-2 w-full"
                  />
                </label>
              </div>
            </div>

            <div className="rounded-[2rem] bg-white p-5 shadow-sm ring-1 ring-slate-200">
              <h2 className="text-xl font-black">Scheda carattere</h2>
              <div className="mt-4 rounded-3xl bg-slate-50 p-4 ring-1 ring-slate-200">
                <div className="font-hanzi text-6xl font-black">{current.char}</div>
                <div className="mt-2 text-sm leading-6 text-slate-700">
                  <div><strong>Numero:</strong> {current.number || "—"}</div>
                  <div><strong>Pinyin:</strong> {current.pinyin || "—"}</div>
                  <div><strong>Fonte:</strong> {current.source || current.level || "dati locali"}</div>
                  <div><strong>Tentativi:</strong> {currentProgress.practiced || 0}</div>
                  <div>
                    <strong>Stato:</strong> {currentProgress.known ? "conosciuto" : currentProgress.review ? "da ripassare" : "nuovo"}
                  </div>
                </div>
              </div>

              <label className="mt-4 block text-sm font-bold text-slate-700">
                Significato / nota in italiano
                <textarea
                  value={italianNotes[current.char] || ""}
                  onChange={(e) => updateItalianNote(e.target.value)}
                  placeholder="Scrivi qui la tua traduzione italiana personale..."
                  className="mt-1 min-h-24 w-full rounded-2xl border border-slate-300 px-4 py-3 outline-none focus:ring-2 focus:ring-slate-900"
                />
              </label>
            </div>

            <div className="rounded-[2rem] bg-slate-900 p-5 text-white shadow-sm">
              <h2 className="text-xl font-black">Backup e dati</h2>
              <p className="mt-2 text-sm leading-6 text-slate-300">
                I dati restano salvati nel browser. Esporta periodicamente progressi e dizionario.
              </p>
              <div className="mt-4 grid gap-2">
                <Button onClick={exportProgress} className="bg-white text-slate-900 hover:bg-slate-100">
                  Esporta progressi
                </Button>
                <Button onClick={exportCurrentDictionary} className="bg-slate-700 text-white hover:bg-slate-600">
                  Esporta dizionario
                </Button>
                <Button onClick={exportDictionaryTemplate} className="bg-slate-700 text-white hover:bg-slate-600">
                  Scarica modello dizionario
                </Button>
                <Button onClick={resetCurrentBlock} className="bg-red-100 text-red-900 hover:bg-red-200">
                  Azzera blocco corrente
                </Button>
              </div>
            </div>
          </aside>
        </section>
      </div>
    </main>
  );
}
