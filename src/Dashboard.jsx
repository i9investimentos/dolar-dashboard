import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  TrendingUp, TrendingDown, Activity, AlertTriangle, Target, Shield,
  Zap, Crosshair, Flame, Wind, ChevronUp, ChevronDown, Radio,
} from "lucide-react";

// ===============================================
//  MACRO ASSETS — drivers do dólar (sem bancos)
// ===============================================
const MACRO_SEED = [
  { sym: "DXY",    name: "Dollar Index",      px: 105.42,  chg:  0.34, corr:  0.92, w: 22 },
  { sym: "US10Y",  name: "Treasury 10Y",      px:   4.387, chg:  0.018,corr:  0.71, w: 14 },
  { sym: "WTI",    name: "Petróleo WTI",      px:  78.21,  chg: -1.42, corr: -0.58, w: 10 },
  { sym: "BRENT",  name: "Petróleo Brent",    px:  82.65,  chg: -1.18, corr: -0.55, w:  8 },
  { sym: "USDMXN", name: "Peso Mexicano",     px:  17.51,  chg:  0.55, corr:  0.81, w: 12 },
  { sym: "USDZAR", name: "Rand Sul-Africano", px:  16.81,  chg:  1.82, corr:  0.74, w:  9 },
  { sym: "VIX",    name: "Volatility Index",  px:  19.95,  chg:  1.53, corr:  0.62, w:  8 },
  { sym: "GOLD",   name: "Ouro",              px:4513.23,  chg: -2.11, corr: -0.41, w:  5 },
  { sym: "IRON",   name: "Minério de Ferro",  px: 102.40,  chg: -1.85, corr: -0.66, w:  7 },
  { sym: "US500",  name: "S&P 500",           px:7223.50,  chg: -0.46, corr: -0.48, w:  5 },
];

const TICK_MS = 1200;

// ===============================================
//  GERADOR DE CANDLES (formato Lightweight Charts: time em segundos UNIX)
// ===============================================
function genCandles(n = 80, start = 5418.5) {
  const out = [];
  let last = start;
  const nowSec = Math.floor(Date.now() / 1000);
  const baseSec = nowSec - (nowSec % 60);
  for (let i = n - 1; i >= 0; i--) {
    const drift = (Math.sin(i / 6) + Math.cos(i / 4)) * 1.4;
    const vol = 1.6 + Math.random() * 2.4;
    const o = last;
    const c = +(o + drift + (Math.random() - 0.5) * vol).toFixed(1);
    const h = +(Math.max(o, c) + Math.random() * vol).toFixed(1);
    const l = +(Math.min(o, c) - Math.random() * vol).toFixed(1);
    out.push({ time: baseSec - i * 60, o, h, l, c });
    last = c;
  }
  return out;
}

const fmt = (n, d = 1) =>
  n === undefined || n === null || isNaN(n) ? "—"
    : Number(n).toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
const sign = (n) => (n > 0 ? "+" : "");

// ===============================================
//  CARREGAMENTO DA LIB LIGHTWEIGHT CHARTS
//  (em produção troque por: import { createChart } from "lightweight-charts")
// ===============================================
let lwcLoadingPromise = null;
function loadLightweightCharts() {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.LightweightCharts) return Promise.resolve(window.LightweightCharts);
  if (lwcLoadingPromise) return lwcLoadingPromise;
  lwcLoadingPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://unpkg.com/lightweight-charts@4.2.0/dist/lightweight-charts.standalone.production.js";
    s.async = true;
    s.onload = () => resolve(window.LightweightCharts);
    s.onerror = () => reject(new Error("Falha ao carregar lightweight-charts"));
    document.head.appendChild(s);
  });
  return lwcLoadingPromise;
}

// ===============================================
//  CHART — TradingView Lightweight Charts
// ===============================================
function TVCandleChart({ data, entry, stop, target, fibs, isExplosive }) {
  const wrapRef = useRef(null);
  const chartRef = useRef(null);
  const candleSeriesRef = useRef(null);
  const priceLinesRef = useRef([]);
  const [ready, setReady] = useState(false);
  const [err, setErr] = useState(null);

  // monta o chart uma única vez
  useEffect(() => {
    let disposed = false;
    loadLightweightCharts()
      .then((LWC) => {
        if (disposed || !wrapRef.current || !LWC) return;

        const chart = LWC.createChart(wrapRef.current, {
          layout: {
            background: { type: "solid", color: "#0a0e14" },
            textColor: "#94a3b8",
            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            fontSize: 11,
          },
          grid: {
            vertLines: { color: "rgba(22, 32, 50, 0.55)" },
            horzLines: { color: "rgba(22, 32, 50, 0.55)" },
          },
          rightPriceScale: {
            borderColor: "#1a2230",
            scaleMargins: { top: 0.08, bottom: 0.08 },
          },
          timeScale: {
            borderColor: "#1a2230",
            timeVisible: true,
            secondsVisible: false,
          },
          crosshair: {
            mode: LWC.CrosshairMode?.Normal ?? 0,
            vertLine: { color: "#3a4a5e", width: 1, style: 3, labelBackgroundColor: "#1a2230" },
            horzLine: { color: "#3a4a5e", width: 1, style: 3, labelBackgroundColor: "#1a2230" },
          },
          autoSize: true,
        });

        const candleSeries = chart.addCandlestickSeries({
          upColor: "#00e08a",
          downColor: "#ff3b5c",
          borderUpColor: "#00e08a",
          borderDownColor: "#ff3b5c",
          wickUpColor: "#00e08a",
          wickDownColor: "#ff3b5c",
          priceFormat: { type: "price", precision: 1, minMove: 0.5 },
        });

        chartRef.current = chart;
        candleSeriesRef.current = candleSeries;
        setReady(true);
      })
      .catch((e) => setErr(e.message));

    return () => {
      disposed = true;
      if (chartRef.current) {
        try { chartRef.current.remove(); } catch (_) {}
        chartRef.current = null;
      }
    };
  }, []);

  // atualiza candles
  useEffect(() => {
    if (!ready || !candleSeriesRef.current || !data?.length) return;
    const formatted = data.map((d) => ({
      time: d.time, open: d.o, high: d.h, low: d.l, close: d.c,
    }));
    candleSeriesRef.current.setData(formatted);
  }, [data, ready]);

  // (re)plot price lines: entrada / stop / alvo + fibs
  useEffect(() => {
    if (!ready || !candleSeriesRef.current) return;
    const series = candleSeriesRef.current;

    priceLinesRef.current.forEach((pl) => {
      try { series.removePriceLine(pl); } catch (_) {}
    });
    priceLinesRef.current = [];

    const LWC = window.LightweightCharts;
    const dashed = LWC?.LineStyle?.Dashed ?? 2;
    const solid = LWC?.LineStyle?.Solid ?? 0;

    const lines = [
      { price: target, color: "#00e08a", title: `🎯 ALVO ${fmt(target,1)}`,   style: solid,  width: 2 },
      { price: entry,  color: "#3da5ff", title: `▶ ENTRADA ${fmt(entry,1)}`, style: solid,  width: 2 },
      { price: stop,   color: "#ff3b5c", title: `✕ STOP ${fmt(stop,1)}`,     style: solid,  width: 2 },
      ...fibs.map((f) => ({
        price: f.price, color: f.color, title: `Fib ${f.label}`, style: dashed, width: 1,
      })),
    ];

    lines.forEach((l) => {
      const pl = series.createPriceLine({
        price: l.price,
        color: l.color,
        lineWidth: l.width,
        lineStyle: l.style,
        axisLabelVisible: true,
        title: l.title,
      });
      priceLinesRef.current.push(pl);
    });
  }, [ready, entry, stop, target, fibs]);

  return (
    <div className="relative w-full h-full">
      <div ref={wrapRef} className="absolute inset-0" />
      {!ready && !err && (
        <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-xs font-mono">
          carregando TradingView Lightweight Charts…
        </div>
      )}
      {err && (
        <div className="absolute inset-0 flex items-center justify-center text-rose-400 text-xs font-mono p-4 text-center">
          erro carregando lib: {err}
        </div>
      )}
      {isExplosive && ready && (
        <div className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-full bg-rose-500 text-[10px] font-black tracking-widest text-[#0a0e14] flex items-center gap-1 animate-pulse shadow-lg shadow-rose-500/40">
          <Flame size={11} /> DIA EXPLOSIVO
        </div>
      )}
      <div className="absolute bottom-2 right-3 z-10 text-[9px] font-mono text-slate-700 pointer-events-none select-none">
        WDO • TradingView Lightweight Charts™
      </div>
    </div>
  );
}

// ===============================================
//  GAUGE — velocímetro SVG
// ===============================================
function Gauge({ value, label, sublabel, invert = false, size = 150, icon: Icon }) {
  const v = Math.max(0, Math.min(100, value));
  const angleStart = -210, angleEnd = 30;
  const range = angleEnd - angleStart;
  const angle = angleStart + (range * v) / 100;
  const zoneVal = invert ? 100 - v : v;
  const color = zoneVal < 33 ? "#ff3b5c" : zoneVal < 66 ? "#ffb020" : "#00e08a";
  const r = size / 2 - 14, cx = size / 2, cy = size / 2;
  const polar = (ang) => {
    const rad = ((ang - 90) * Math.PI) / 180;
    return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)];
  };
  const arcPath = (a1, a2) => {
    const [x1, y1] = polar(a1); const [x2, y2] = polar(a2);
    const large = Math.abs(a2 - a1) > 180 ? 1 : 0;
    return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
  };
  const [nx, ny] = polar(angle);

  return (
    <div className="flex flex-col items-center justify-center">
      <svg width={size} height={size * 0.78} viewBox={`0 0 ${size} ${size * 0.78}`}>
        <path d={arcPath(angleStart, angleEnd)} stroke="#1a2230" strokeWidth="10" fill="none" strokeLinecap="round" />
        <path d={arcPath(angleStart, angleStart + range * 0.33)} stroke={invert ? "#00e08a22" : "#ff3b5c22"} strokeWidth="10" fill="none" strokeLinecap="round" />
        <path d={arcPath(angleStart + range * 0.33, angleStart + range * 0.66)} stroke="#ffb02022" strokeWidth="10" fill="none" strokeLinecap="round" />
        <path d={arcPath(angleStart + range * 0.66, angleEnd)} stroke={invert ? "#ff3b5c22" : "#00e08a22"} strokeWidth="10" fill="none" strokeLinecap="round" />
        <path d={arcPath(angleStart, angle)} stroke={color} strokeWidth="10" fill="none" strokeLinecap="round"
              style={{ filter: `drop-shadow(0 0 6px ${color}aa)` }} />
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={color} strokeWidth="2.5" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="6" fill="#0a0e14" stroke={color} strokeWidth="2" />
        <text x={cx} y={cy + size * 0.22} textAnchor="middle" fontSize={size * 0.18} fontWeight="800" fill="#e6edf6" fontFamily="ui-monospace,monospace">
          {Math.round(v)}
        </text>
      </svg>
      <div className="text-center -mt-1">
        <div className="text-[10px] uppercase tracking-[0.18em] text-slate-400 flex items-center justify-center gap-1">
          {Icon ? <Icon size={11} /> : null}{label}
        </div>
        <div className="text-[10px] text-slate-500 font-mono">{sublabel}</div>
      </div>
    </div>
  );
}

// ===============================================
//  MAIN DASHBOARD
// ===============================================
export default function Dashboard() {
  const [candles, setCandles] = useState(() => genCandles(80));
  const [tick, setTick] = useState(0);

  const [setup] = useState({
    side: "BUY",
    entry: 5418.0,
    stop: 5408.5,
    target: 5440.0,
    sizeContracts: 5,
    pointValue: 10,
  });

  const [macro, setMacro] = useState(MACRO_SEED);

  // simulação de tick (substituível por WebSocket real)
  useEffect(() => {
    const id = setInterval(() => {
      setCandles((prev) => {
        const next = [...prev];
        const last = next[next.length - 1];
        const drift = (Math.random() - 0.48) * 1.6;
        const newClose = +(last.c + drift).toFixed(1);
        next[next.length - 1] = {
          ...last,
          c: newClose,
          h: +Math.max(last.h, newClose).toFixed(1),
          l: +Math.min(last.l, newClose).toFixed(1),
        };
        if (tick > 0 && tick % 30 === 0) {
          next.shift();
          const nowSec = Math.floor(Date.now() / 1000);
          next.push({
            time: nowSec - (nowSec % 60),
            o: newClose, h: newClose, l: newClose, c: newClose,
          });
        }
        return next;
      });

      setMacro((prev) =>
        prev.map((m) => ({
          ...m,
          px: +(m.px * (1 + (Math.random() - 0.5) * 0.0004)).toFixed(m.sym === "US10Y" ? 3 : 2),
          chg: +(m.chg + (Math.random() - 0.5) * 0.04).toFixed(2),
        }))
      );
      setTick((t) => t + 1);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [tick]);

  const last = candles[candles.length - 1];
  const price = last.c;
  const sessionHigh = Math.max(...candles.map((c) => c.h));
  const sessionLow = Math.min(...candles.map((c) => c.l));
  const range = sessionHigh - sessionLow;

  const isLong = setup.side === "BUY";
  const ptsPnL = isLong ? price - setup.entry : setup.entry - price;
  const moneyPnL = ptsPnL * setup.pointValue * setup.sizeContracts;

  const riskPts = Math.abs(setup.entry - setup.stop);
  const rewardPts = Math.abs(setup.target - setup.entry);
  const rr = rewardPts / riskPts;
  const impliedProb = 1 / (1 + rr);

  const atr = useMemo(() => {
    let acc = 0;
    for (let i = 1; i < candles.length; i++) {
      const c = candles[i], p = candles[i - 1];
      acc += Math.max(c.h - c.l, Math.abs(c.h - p.c), Math.abs(c.l - p.c));
    }
    return acc / (candles.length - 1);
  }, [candles]);

  const rangePos = ((price - sessionLow) / Math.max(0.01, range)) * 100;

  const fibLevels = useMemo(() => {
    const top = sessionHigh, bot = sessionLow;
    const diff = top - bot;
    return [
      { k: 0,     label: "0",     color: "#5a6577" },
      { k: 0.236, label: "0.236", color: "#3da5ff" },
      { k: 0.382, label: "0.382", color: "#3da5ff" },
      { k: 0.5,   label: "0.5",   color: "#ffb020" },
      { k: 0.618, label: "0.618", color: "#ffb020" },
      { k: 0.786, label: "0.786", color: "#ff3b5c" },
      { k: 1,     label: "1.0",   color: "#5a6577" },
      { k: 1.618, label: "1.618", color: "#a855f7" },
    ].map((l) => ({ ...l, price: +(bot + diff * l.k).toFixed(1) }));
  }, [sessionHigh, sessionLow]);

  const nearestFib = useMemo(() => {
    let best = null;
    for (const f of fibLevels) {
      const d = Math.abs(price - f.price);
      if (!best || d < best.d) best = { ...f, d };
    }
    return best;
  }, [fibLevels, price]);

  const macroScore = useMemo(() => {
    const total = macro.reduce((s, m) => s + m.w, 0);
    const raw = macro.reduce((s, m) => s + (m.w / total) * m.corr * m.chg, 0);
    return Math.max(-100, Math.min(100, raw * 30));
  }, [macro]);

  const macroBias = macroScore > 6 ? "BULLISH" : macroScore < -6 ? "BEARISH" : "NEUTRO";

  const sma = useMemo(() => candles.slice(-20).reduce((a, c) => a + c.c, 0) / 20, [candles]);
  const trendStrength = Math.max(0, Math.min(100, 50 + ((price - sma) / Math.max(0.5, atr)) * 14));
  const distToStopPct = isLong ? (price - setup.stop) / riskPts : (setup.stop - price) / riskPts;
  const opRisk = Math.max(0, Math.min(100, 100 - distToStopPct * 100));

  const rangeFavor = isLong ? 100 - rangePos : rangePos;
  const macroFavor = isLong ? 50 + macroScore / 2 : 50 - macroScore / 2;
  const hitProb = Math.max(0, Math.min(100, rangeFavor * 0.4 + macroFavor * 0.4 + impliedProb * 100 * 0.2));
  const distToTargetPct = isLong ? (price - setup.entry) / rewardPts : (setup.entry - price) / rewardPts;
  const distToTarget = Math.max(0, Math.min(100, distToTargetPct * 100));

  const tradeScore = useMemo(() => {
    const rrScore = Math.min(100, (rr / 3) * 100);
    const rngScore = rangeFavor;
    const keyFibs = fibLevels.filter((f) => [0.5, 0.618, 0.382].includes(f.k));
    const dKey = Math.min(...keyFibs.map((f) => Math.abs(price - f.price)));
    const fibScore = Math.max(0, 100 - (dKey / Math.max(1, atr)) * 30);
    const volIdeal = 4;
    const volScore = Math.max(0, 100 - Math.abs(atr - volIdeal) * 12);
    const macroAlign = isLong ? 50 + macroScore / 2 : 50 - macroScore / 2;
    return Math.round(
      rrScore * 0.25 + rngScore * 0.20 + fibScore * 0.20 + volScore * 0.15 + macroAlign * 0.20
    );
  }, [rr, rangeFavor, fibLevels, price, atr, macroScore, isLong]);

  const vix = macro.find((m) => m.sym === "VIX")?.px ?? 18;
  const isExplosive = atr > 5.5 || vix > 22 || range > 24;

  const alerts = [];
  if (Math.abs(price - setup.target) < atr * 0.6)
    alerts.push({ kind: "good", msg: "Preço aproximando-se do ALVO", icon: Target });
  if (Math.abs(price - setup.stop) < atr * 0.5)
    alerts.push({ kind: "bad", msg: "ATENÇÃO — proximidade do STOP", icon: AlertTriangle });
  if (isExplosive)
    alerts.push({ kind: "warn", msg: "Dia explosivo — reduzir tamanho", icon: Flame });
  if (nearestFib && nearestFib.d < atr * 0.4)
    alerts.push({ kind: "info", msg: `Reagindo no Fib ${nearestFib.label}`, icon: Crosshair });

  const bestEntryNow =
    rangeFavor > 70 &&
    fibLevels.some((f) => [0.5, 0.618, 0.382].includes(f.k) && Math.abs(price - f.price) < atr * 0.5);

  const isPnLPositive = moneyPnL >= 0;

  return (
    <div className="min-h-screen w-full bg-[#06090f] text-slate-100 font-['ui-sans-serif',system-ui]">
      <header className="border-b border-slate-800/70 bg-[#0a0e14] px-5 py-3">
        <div className="flex items-center justify-between gap-6 flex-wrap">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_2px] shadow-emerald-400/50" />
              <span className="text-[10px] uppercase tracking-[0.25em] text-slate-400">LIVE</span>
            </div>
            <div className="h-6 w-px bg-slate-700" />
            <div>
              <div className="text-[10px] uppercase tracking-[0.22em] text-slate-500">Ativo</div>
              <div className="font-mono font-bold text-2xl tracking-tight leading-none">
                WDO<span className="text-slate-500 text-base ml-1">M1</span>
              </div>
            </div>
            <div className="h-9 w-px bg-slate-700" />
            <div>
              <div className="text-[10px] uppercase tracking-[0.22em] text-slate-500">Preço</div>
              <div className={`font-mono font-bold text-2xl tracking-tight leading-none ${last.c >= last.o ? "text-emerald-400" : "text-rose-400"}`}>
                {fmt(price, 1)}
              </div>
            </div>
            <div className="h-9 w-px bg-slate-700" />
            <div>
              <div className="text-[10px] uppercase tracking-[0.22em] text-slate-500">Direção</div>
              <div className={`font-mono font-bold text-base tracking-tight leading-none ${setup.side === "BUY" ? "text-emerald-400" : "text-rose-400"}`}>
                {setup.side === "BUY" ? "▲ COMPRADO" : "▼ VENDIDO"} • {setup.sizeContracts}c
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <BiasBadge bias={macroBias} score={macroScore} />
            {isExplosive && (
              <div className="px-3 py-1.5 rounded-md bg-rose-500/15 border border-rose-500/40 text-rose-300 text-[11px] font-bold uppercase tracking-widest flex items-center gap-1.5 animate-pulse">
                <Flame size={13} /> Dia Explosivo
              </div>
            )}
            <div className="px-3 py-1.5 rounded-md bg-slate-800/70 border border-slate-700 text-slate-300 text-[11px] font-mono">
              {new Date().toLocaleTimeString("pt-BR")}
            </div>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-12 gap-3 p-4">
        <Kpi label="Resultado P&L"
             value={`${sign(moneyPnL)}R$ ${fmt(Math.abs(moneyPnL), 2)}`}
             sub={`${sign(ptsPnL)}${fmt(ptsPnL, 1)} pts`}
             tone={isPnLPositive ? "good" : "bad"}
             icon={isPnLPositive ? TrendingUp : TrendingDown} big />
        <Kpi label="Risco / Retorno" value={`1 : ${fmt(rr, 2)}`}
             sub={`Risco ${fmt(riskPts, 1)} • Alvo ${fmt(rewardPts, 1)} pts`}
             tone={rr >= 2 ? "good" : rr >= 1.3 ? "warn" : "bad"} icon={Shield} />
        <Kpi label="Prob. Implícita" value={`${fmt(impliedProb * 100, 1)}%`}
             sub="break-even mínimo" tone="neutral" icon={Activity} />
        <Kpi label="Range do dia" value={`${fmt(range, 1)} pts`}
             sub={`H ${fmt(sessionHigh, 1)} • L ${fmt(sessionLow, 1)}`} tone="neutral" icon={Wind} />
        <Kpi label="ATR (vol.)" value={fmt(atr, 2)}
             sub={atr > 5.5 ? "alta — cautela" : atr < 2 ? "baixa" : "normal"}
             tone={atr > 5.5 ? "warn" : "neutral"} icon={Zap} />
        <ScoreCard score={tradeScore} bestEntry={bestEntryNow} />
      </div>

      <div className="grid grid-cols-12 gap-3 px-4 pb-4">
        <aside className="col-span-12 lg:col-span-3 bg-[#0a0e14] border border-slate-800/70 rounded-lg p-3">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] uppercase tracking-[0.22em] text-slate-400 flex items-center gap-1.5">
              <Radio size={12} /> Macro Drivers
            </h3>
            <div className={`text-[10px] font-bold tracking-wider ${macroBias === "BULLISH" ? "text-emerald-400" : macroBias === "BEARISH" ? "text-rose-400" : "text-slate-400"}`}>
              {macroBias} {macroScore > 0 ? "+" : ""}{fmt(macroScore, 1)}
            </div>
          </div>
          <p className="text-[10px] text-slate-500 mb-3 leading-snug">
            Drivers do dólar (USD/BRL) — correlação &gt; 0 ⇒ ativo subindo empurra dólar pra cima.
          </p>
          <div className="space-y-1.5 max-h-[640px] overflow-auto pr-1">
            {macro.map((m) => (<MacroRow key={m.sym} {...m} />))}
          </div>
        </aside>

        <section className="col-span-12 lg:col-span-6 bg-[#0a0e14] border border-slate-800/70 rounded-lg p-3 flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[11px] uppercase tracking-[0.22em] text-slate-400">
              WDO • M1 — TradingView Lightweight Charts
            </h3>
            <div className="flex items-center gap-3 text-[10px] font-mono">
              <span className="text-slate-500">SMA20</span>
              <span className="text-slate-300">{fmt(sma, 1)}</span>
              <span className="text-slate-500">RANGE</span>
              <span className="text-slate-300">{fmt(range, 1)}</span>
            </div>
          </div>
          <div className="flex-1 min-h-[420px] relative">
            <TVCandleChart
              data={candles}
              entry={setup.entry}
              stop={setup.stop}
              target={setup.target}
              fibs={fibLevels}
              isExplosive={isExplosive}
            />
          </div>
          <div className="grid grid-cols-8 gap-1 mt-3">
            {fibLevels.map((f) => {
              const dist = Math.abs(price - f.price);
              const near = dist < atr * 0.4;
              return (
                <div key={f.label}
                     className={`text-[10px] font-mono px-1.5 py-1 rounded border ${near ? "border-amber-400/60 bg-amber-400/10" : "border-slate-800 bg-slate-900/40"}`}
                     title={`${f.label} → ${fmt(f.price, 1)}`}>
                  <div className="flex items-center justify-between">
                    <span style={{ color: f.color }}>{f.label}</span>
                    {near && <span className="text-amber-400">●</span>}
                  </div>
                  <div className="text-slate-300">{fmt(f.price, 1)}</div>
                </div>
              );
            })}
          </div>
        </section>

        <aside className="col-span-12 lg:col-span-3 bg-[#0a0e14] border border-slate-800/70 rounded-lg p-3">
          <h3 className="text-[11px] uppercase tracking-[0.22em] text-slate-400 mb-3">
            Termômetros do trade
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <Gauge value={trendStrength} label="Força tendência" sublabel="preço vs média" icon={TrendingUp} />
            <Gauge value={opRisk} label="Risco operação" sublabel="distância do stop" invert icon={Shield} />
            <Gauge value={hitProb} label="Prob. acerto" sublabel="range + macro + R/R" icon={Crosshair} />
            <Gauge value={distToTarget} label="Até o alvo" sublabel="caminho percorrido" icon={Target} />
          </div>
          <div className="mt-4">
            <h4 className="text-[10px] uppercase tracking-[0.22em] text-slate-500 mb-2">Alertas</h4>
            <div className="space-y-1.5">
              {alerts.length === 0
                ? <div className="text-[11px] text-slate-500 italic">sem alertas — operação tranquila</div>
                : alerts.map((a, i) => <Alert key={i} {...a} />)}
            </div>
          </div>
          <div className="mt-4 border-t border-slate-800 pt-3">
            <h4 className="text-[10px] uppercase tracking-[0.22em] text-slate-500 mb-2">Setup ativo</h4>
            <div className="grid grid-cols-3 gap-2 text-center">
              <SetupBox label="ENTRADA" value={fmt(setup.entry, 1)} color="text-sky-400" />
              <SetupBox label="STOP" value={fmt(setup.stop, 1)} color="text-rose-400" />
              <SetupBox label="ALVO" value={fmt(setup.target, 1)} color="text-emerald-400" />
            </div>
          </div>
        </aside>
      </div>

      <div className="px-4 pb-6">
        <ExplosiveDayPlaybook active={isExplosive} atr={atr} vix={vix} />
      </div>

      <footer className="border-t border-slate-800/70 px-5 py-2 text-[10px] text-slate-600 font-mono flex items-center justify-between">
        <span>WDO Trading Terminal • powered by TradingView Lightweight Charts™</span>
        <span>tick #{tick}</span>
      </footer>
    </div>
  );
}

// ===============================================
//  SUBCOMPONENTES
// ===============================================
function Kpi({ label, value, sub, tone = "neutral", icon: Icon, big }) {
  const toneCls =
    tone === "good" ? "text-emerald-400" :
    tone === "bad"  ? "text-rose-400"    :
    tone === "warn" ? "text-amber-400"   : "text-slate-100";
  const ringCls =
    tone === "good" ? "border-emerald-400/30 shadow-emerald-500/5" :
    tone === "bad"  ? "border-rose-400/30 shadow-rose-500/5"      :
    tone === "warn" ? "border-amber-400/30 shadow-amber-500/5"    : "border-slate-800";
  return (
    <div className={`${big ? "col-span-12 md:col-span-3" : "col-span-6 md:col-span-2"} bg-[#0a0e14] border ${ringCls} rounded-lg p-3 shadow-lg`}>
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] uppercase tracking-[0.22em] text-slate-500">{label}</span>
        {Icon && <Icon size={13} className="text-slate-500" />}
      </div>
      <div className={`font-mono font-bold ${big ? "text-3xl" : "text-xl"} tracking-tight leading-none ${toneCls}`}>
        {value}
      </div>
      {sub && <div className="text-[10px] text-slate-500 mt-1 font-mono">{sub}</div>}
    </div>
  );
}

function ScoreCard({ score, bestEntry }) {
  const color = score >= 75 ? "#00e08a" : score >= 55 ? "#ffb020" : "#ff3b5c";
  const label = score >= 75 ? "EXCELENTE" : score >= 55 ? "ACEITÁVEL" : score >= 35 ? "FRACO" : "EVITAR";
  return (
    <div className="col-span-12 md:col-span-3 bg-[#0a0e14] border rounded-lg p-3 shadow-lg relative overflow-hidden"
         style={{ borderColor: `${color}55`, boxShadow: `0 0 0 1px ${color}22, 0 0 24px ${color}18` }}>
      <div className="absolute inset-0 opacity-[0.05] pointer-events-none"
           style={{ background: `radial-gradient(circle at 80% 20%, ${color} 0%, transparent 60%)` }} />
      <div className="flex items-center justify-between mb-1 relative">
        <span className="text-[10px] uppercase tracking-[0.22em] text-slate-500">Trade Score</span>
        <span className="text-[10px] font-bold" style={{ color }}>{label}</span>
      </div>
      <div className="flex items-end gap-3 relative">
        <div className="font-mono font-black text-5xl tracking-tighter leading-none" style={{ color }}>
          {score}
        </div>
        <div className="text-[10px] text-slate-500 mb-1 font-mono">/ 100</div>
      </div>
      <div className="mt-2 relative h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div className="h-full rounded-full transition-all duration-500"
             style={{ width: `${score}%`, background: `linear-gradient(90deg, ${color}aa, ${color})`, boxShadow: `0 0 8px ${color}` }} />
      </div>
      <div className="mt-2 text-[10px] text-slate-500 font-mono">R/R + range + Fib + vol + macro</div>
      {bestEntry && (
        <div className="mt-2 flex items-center gap-1.5 text-[10px] font-bold text-emerald-300">
          <Zap size={11} /> MELHOR MOMENTO DE ENTRADA
        </div>
      )}
    </div>
  );
}

function MacroRow({ sym, name, px, chg, corr, w }) {
  const up = chg > 0;
  const decimals = sym === "US10Y" ? 3 : 2;
  return (
    <div className="grid grid-cols-12 gap-1 items-center text-[11px] py-1.5 px-1.5 rounded hover:bg-slate-800/40 transition-colors"
         title={`peso ${w}% • correlação com USD/BRL: ${corr > 0 ? "+" : ""}${corr.toFixed(2)}`}>
      <div className="col-span-4">
        <div className="font-mono font-bold text-slate-200">{sym}</div>
        <div className="text-[9px] text-slate-500 truncate">{name}</div>
      </div>
      <div className="col-span-3 font-mono text-right text-slate-200">{fmt(px, decimals)}</div>
      <div className={`col-span-3 font-mono text-right ${up ? "text-emerald-400" : "text-rose-400"} flex items-center justify-end gap-0.5`}>
        {up ? <ChevronUp size={11} /> : <ChevronDown size={11} />}
        {sign(chg)}{fmt(chg, 2)}%
      </div>
      <div className="col-span-2 text-right">
        <span className={`inline-block w-full text-[9px] font-mono rounded px-1 py-0.5 ${corr > 0 ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300"}`}>
          {corr > 0 ? "+" : ""}{corr.toFixed(2)}
        </span>
      </div>
    </div>
  );
}

function BiasBadge({ bias, score }) {
  const map = {
    BULLISH: { c: "#00e08a", t: "DÓLAR FORTE", icon: TrendingUp },
    BEARISH: { c: "#ff3b5c", t: "DÓLAR FRACO", icon: TrendingDown },
    NEUTRO:  { c: "#94a3b8", t: "EQUILIBRADO", icon: Activity },
  };
  const cfg = map[bias];
  const Icon = cfg.icon;
  return (
    <div className="px-3 py-1.5 rounded-md flex items-center gap-2 border"
         style={{ borderColor: `${cfg.c}55`, background: `${cfg.c}12`, color: cfg.c }}>
      <Icon size={14} />
      <span className="text-[11px] font-bold uppercase tracking-wider">{cfg.t}</span>
      <span className="text-[10px] font-mono opacity-70">{score > 0 ? "+" : ""}{fmt(score, 1)}</span>
    </div>
  );
}

function SetupBox({ label, value, color }) {
  return (
    <div className="bg-slate-900/50 border border-slate-800 rounded p-2">
      <div className="text-[9px] uppercase tracking-wider text-slate-500">{label}</div>
      <div className={`font-mono font-bold text-sm ${color}`}>{value}</div>
    </div>
  );
}

function Alert({ kind, msg, icon: Icon }) {
  const map = {
    good: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    bad:  "border-rose-500/40 bg-rose-500/10 text-rose-300",
    warn: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    info: "border-sky-500/40 bg-sky-500/10 text-sky-300",
  };
  return (
    <div className={`flex items-center gap-2 px-2 py-1.5 rounded text-[10.5px] border ${map[kind]}`}>
      <Icon size={12} />
      <span className="font-medium">{msg}</span>
    </div>
  );
}

function ExplosiveDayPlaybook({ active, atr, vix }) {
  return (
    <div className={`rounded-lg border p-3 transition-all ${active ? "border-rose-500/40 bg-rose-500/[0.04]" : "border-slate-800/70 bg-[#0a0e14]"}`}>
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-[11px] uppercase tracking-[0.22em] text-slate-400 flex items-center gap-1.5">
          <Flame size={12} className={active ? "text-rose-400" : "text-slate-500"} />
          Playbook — proteção contra dias explosivos
        </h3>
        <div className="text-[10px] font-mono text-slate-500">
          ATR {fmt(atr, 2)} • VIX {fmt(vix, 2)}
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
        <Rule active={active} title="Reduzir tamanho" body="Cortar contratos pela metade quando ATR > 5.5 ou VIX > 22." />
        <Rule active={active} title="Stop mais largo" body="Stop ≥ 1.5 × ATR — evita estopadas em wicks." />
        <Rule active={active} title="Esperar reteste" body="Não entrar em rompimento puro: aguardar reteste no nível 0.5 / 0.618 do Fib." />
        <Rule active={active} title="Limite de loss diário" body="Máximo 2 trades perdedores. Após o 2º, encerra a sessão." />
      </div>
    </div>
  );
}

function Rule({ active, title, body }) {
  return (
    <div className={`rounded p-2.5 border ${active ? "border-rose-500/30 bg-rose-500/[0.05]" : "border-slate-800 bg-slate-900/40"}`}>
      <div className={`text-[11px] font-bold mb-1 ${active ? "text-rose-300" : "text-slate-300"}`}>{title}</div>
      <div className="text-[10.5px] text-slate-400 leading-snug">{body}</div>
    </div>
  );
}
