"use client";
// Rotina > Férias — "modo férias": visual próprio, claro e calmo (céu, areia e mar),
// diferente do resto do app de propósito, para ajudar a desconectar.
// O plano fica salvo na planilha (aba App_Ferias) e sincroniza entre aparelhos.
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import Link from "next/link";
import { Fraunces } from "next/font/google";
import Navigation from "@/components/ui/Navigation";
import fe from "./Ferias.module.css";

const serif = Fraunces({ subsets: ["latin"], weight: ["400", "500", "600"], style: ["normal", "italic"], display: "swap", variable: "--font-serif" });

// ── Período ──────────────────────────────────────────────────────────────────
const INICIO = "2026-12-23";
const FIM    = "2027-01-18";

const DAY_ABR = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
const MES_ABR = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];

const PERIODOS = ["manhã", "tarde", "noite"];
const PER = {
  "manhã": { label: "Manhã", color: "#e9a03b" },
  "tarde": { label: "Tarde", color: "#2a9d8f" },
  "noite": { label: "Noite", color: "#7479c2" },
};

// Datas especiais dentro do período
const ESPECIAIS = {
  "2026-12-24": "Véspera de Natal",
  "2026-12-25": "Natal",
  "2026-12-31": "Réveillon",
  "2027-01-01": "Ano Novo",
};

// Dias de trabalho dentro do período (em vermelho)
const TRABALHO = new Set(["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-28", "2026-12-29"]);

// Viagens e bate-voltas (faixa colorida no calendário)
const VIAGENS = [
  { de: "2027-01-07", ate: "2027-01-10", nome: "Viagem Litoral Norte", e: "🌊", cor: "#2a9d8f", url: "https://claude.ai/artifact/T4PHV8PFkowfM8v5JZUEsj" },
  { de: "2027-01-13", ate: "2027-01-13", nome: "Bate-volta Paranapiacaba", e: "🚂", cor: "#c08a52" },
  { de: "2027-01-15", ate: "2027-01-15", nome: "Bate-volta Atibaia", e: "⛰️", cor: "#c08a52" },
];
const viagemDe = iso => VIAGENS.find(v => iso >= v.de && iso <= v.ate);

// Marcos das férias (cartões no topo)
const MARCOS = [
  { de: "2026-12-24", ate: "2026-12-25", e: "🎄", nome: "Natal" },
  { de: "2026-12-31", ate: "2027-01-01", e: "🎆", nome: "Réveillon" },
  { de: "2027-01-07", ate: "2027-01-10", e: "🌊", nome: "Litoral Norte" },
  { de: "2027-01-13", ate: "2027-01-13", e: "🚂", nome: "Paranapiacaba" },
  { de: "2027-01-15", ate: "2027-01-15", e: "⛰️", nome: "Atibaia" },
  { de: "2027-01-19", ate: "2027-01-19", e: "💼", nome: "Volta ao trabalho" },
];

// Ícone de cada atividade, pelo texto (a ordem importa: o mais específico primeiro)
const ICONES = [
  [/nata[cç][aã]o|nadar|piscina/i, "🏊", "treino"],
  [/corrida|correr/i, "🏃", "treino"],
  [/pedal|bike|ciclo/i, "🚴", "treino"],
  [/jiu/i, "🥋", "treino"],
  [/surf/i, "🏄", "treino"],
  [/escalada/i, "🧗", "treino"],
  [/trilha|pico|pedra grande/i, "🥾", "treino"],
  [/caminhada/i, "🚶", "treino"],
  [/exame|consulta|dentista|m[eé]dic|bucomaxilo|urolog|oftalmo/i, "🩺", "tarefa"],
  [/decidir/i, "🤔", "tarefa"],
  [/mercado|compras/i, "🛒", "tarefa"],
  [/\bpag|\bconta|cart[oõ]es|cart[aã]o|caixa|reembolso/i, "💳", "tarefa"],
  [/semana/i, "🗓️", "tarefa"],
  [/r[eé]veillon|virada/i, "🎆", "passeio"],
  [/ceia|natal/i, "🎄", "passeio"],
  [/p[oô]r do sol/i, "🌅", "passeio"],
  [/praia|maresias|juquehy|sahy|baleia|camburi|barra do una/i, "🏖️", "passeio"],
  [/museu|pinacoteca|japan house|vila inglesa/i, "🏛️", "passeio"],
  [/cinema|filme/i, "🎬", "descanso"],
  [/show|m[uú]sica|\bbar\b/i, "🎶", "passeio"],
  [/trem|paranapiacaba/i, "🚂", "passeio"],
  [/[oô]nibus|atibaia/i, "🚌", "passeio"],
  [/carro|congonhas|estrada|tamoios/i, "🚗", "tarefa"],
  [/mala|barraca|camping/i, "🧳", "tarefa"],
  [/almo[cç]|jantar|cozinhar|receita|comida|feij[aã]o/i, "🍽️", "passeio"],
  [/kitnet|check-in/i, "🏠", "tarefa"],
  [/caf[eé]/i, "☕", "descanso"],
  [/livro/i, "📖", "descanso"],
  [/dormir|despertador/i, "😴", "descanso"],
  [/descans|nada planejado|n[aã]o fazer nada/i, "🛋️", "descanso"],
  [/fam[ií]lia/i, "👨‍👩‍👧", "passeio"],
  [/amigos/i, "🍻", "passeio"],
  [/faxina|limp/i, "🧹", "tarefa"],
  [/lavar|roupa|toalha/i, "🧺", "tarefa"],
  [/planta|regar/i, "🪴", "tarefa"],
  [/presente|embrulhar/i, "🎁", "tarefa"],
  [/ingl[eê]s|estudar/i, "📚", "tarefa"],
  [/cabel/i, "💇", "tarefa"],
  [/contrato|vagas|curr[ií]culo|documento|visto|certid/i, "📄", "tarefa"],
  [/trabalho|reuni[aã]o|checagem|aviso de f[eé]rias/i, "💼", "tarefa"],
  [/t[eê]nis|cal[cç]a/i, "👟", "tarefa"],
];
const PER_ICONE = { "manhã": "☀️", "tarde": "🌤️", "noite": "🌙" };
function iconeDe(t, per) {
  for (const [re, e, c] of ICONES) if (re.test(t)) return { e, c };
  return { e: PER_ICONE[per] ?? "•", c: "tarefa" };
}
const CATS = [
  { k: "treino",   e: "🏃", label: "Treinos" },
  { k: "passeio",  e: "🌴", label: "Passeios" },
  { k: "descanso", e: "🛋️", label: "Descanso" },
  { k: "tarefa",   e: "✅", label: "Tarefas" },
];
const SEM_CAL = ["Seg","Ter","Qua","Qui","Sex","Sáb","Dom"];
function fmtCurto(a, b) {
  const x = isoToDate(a), y = isoToDate(b);
  return a === b ? `${x.getDate()} ${MES_ABR[x.getMonth()]}` : `${x.getDate()} a ${y.getDate()} ${MES_ABR[y.getMonth()]}`;
}

// Frases leves (uma por dia, sempre a mesma no mesmo dia)
const FRASES = [
  "Nada aqui é urgente.",
  "O trabalho espera. O mar não.",
  "Devagar também é um ritmo.",
  "Hoje vale mais estar do que fazer.",
  "Desliga um pouco. Tá tudo bem.",
  "Menos tela, mais céu.",
];

function isoToDate(iso) { const [y,m,d] = iso.split("-").map(Number); return new Date(y, m - 1, d); }
function toISO(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function addDays(d, n) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function diffDays(a, b) { return Math.round((isoToDate(b) - isoToDate(a)) / 86400000); }
function uid() { return Math.random().toString(36).slice(2, 9); }
function fmtLongo(iso) {
  const s = isoToDate(iso).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const DIAS = (() => {
  const out = []; let d = isoToDate(INICIO); const fim = isoToDate(FIM);
  while (d <= fim) { out.push(toISO(d)); d = addDays(d, 1); }
  return out;
})();

// Agrupa os dias em semanas (segunda a domingo)
function semanas() {
  const grupos = [];
  for (const iso of DIAS) {
    const d = isoToDate(iso);
    const chave = toISO(addDays(d, -((d.getDay() + 6) % 7)));
    let g = grupos.find(x => x.chave === chave);
    if (!g) { g = { chave, dias: [] }; grupos.push(g); }
    g.dias.push(iso);
  }
  return grupos.map((g, i) => {
    const a = isoToDate(g.dias[0]), b = isoToDate(g.dias[g.dias.length - 1]);
    const faixa = g.dias.length === 1
      ? `${a.getDate()} ${MES_ABR[a.getMonth()]}`
      : `${a.getDate()} ${MES_ABR[a.getMonth()]} – ${b.getDate()} ${MES_ABR[b.getMonth()]}`;
    return { ...g, nome: `Semana ${i + 1}`, faixa };
  });
}

// Semanas completas (segunda a domingo) para a grade do calendário
function gradeCalendario() {
  const ini = isoToDate(INICIO), fim = isoToDate(FIM);
  let d = addDays(ini, -((ini.getDay() + 6) % 7));
  const out = [];
  while (d <= fim || (d.getDay() + 6) % 7 !== 0) { out.push(toISO(d)); d = addDays(d, 1); }
  return out;
}

const VAZIO = { v: 2, days: {}, pend: [], tdFeitos: {} };
// Tarefa do Todoist entra no período pelo horário (sem horário fica à tarde)
const perDaHora = h => !h ? "tarde" : h < "12:00" ? "manhã" : h < "18:00" ? "tarde" : "noite";
const msDoDia = (iso, hora) => {
  const [y, m, d] = iso.split("-").map(Number);
  if (!hora) return Date.UTC(y, m - 1, d, 15, 0, 0); // meio-dia em Brasília
  const [hh, mm] = hora.split(":").map(Number);
  return Date.UTC(y, m - 1, d, hh + 3, mm, 0);
};

// Anel de andamento (próprio, para fundo claro)
function Anel({ pct }) {
  const size = 92, stroke = 8, r = (size - stroke) / 2, circ = 2 * Math.PI * r;
  const [shown, setShown] = useState(0);
  useEffect(() => { const id = requestAnimationFrame(() => setShown(pct)); return () => cancelAnimationFrame(id); }, [pct]);
  return (
    <div className={fe.anel}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(29,54,64,0.08)" strokeWidth={stroke} />
        <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="#2a9d8f" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={circ * (1 - shown / 100)} transform={`rotate(-90 ${size/2} ${size/2})`}
          style={{ transition: "stroke-dashoffset 1s cubic-bezier(0.16,1,0.3,1)" }} />
      </svg>
      <span className={serif.className}>{pct}%</span>
    </div>
  );
}

// Folha de coqueiro desenhada em SVG: um talo curvo com folíolos dos dois lados
function Folha({ className }) {
  const fol = [];
  for (let i = 0; i < 22; i++) {
    const t = i / 21;
    const x = 40 + t * 360, y = 60 + Math.sin(t * 2.2) * 70 + t * 40;
    const len = 120 - t * 70;
    const ang = 12 + t * 18;
    fol.push(<ellipse key={"a" + i} cx={x} cy={y} rx={len / 2} ry={7 - t * 3} transform={`rotate(${ang + 55} ${x} ${y}) translate(${len / 2.2} 0)`} />);
    fol.push(<ellipse key={"b" + i} cx={x} cy={y} rx={len / 2} ry={7 - t * 3} transform={`rotate(${ang - 75} ${x} ${y}) translate(${len / 2.2} 0)`} />);
  }
  return (
    <svg className={className} viewBox="0 0 520 380" aria-hidden="true">
      <g transform="translate(520 0) scale(-1 1)">
        <path d="M40 60 Q 220 40 400 170" fill="none" strokeWidth="6" />
        {fol}
      </g>
    </svg>
  );
}

export default function FeriasPage() {
  // "Hoje" é calculado só no aparelho: o servidor usa outro fuso (à noite já seria o dia seguinte)
  const [hojeLocal, setHojeLocal] = useState(null);
  useEffect(() => { setHojeLocal(toISO(new Date())); }, []);
  const hoje = hojeLocal ?? INICIO;
  const [plano, setPlano]       = useState(VAZIO);
  const [eventos, setEventos]   = useState([]);
  const [tdTasks, setTdTasks]   = useState([]);     // tarefas do Todoist dentro das férias
  const [tdFalha, setTdFalha]   = useState(false);
  const [loading, setLoading]   = useState(true);
  const [erro, setErro]         = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [falhaSalvar, setFalhaSalvar] = useState(false);
  const [edit, setEdit]         = useState(null);   // { iso, note, items, novo, per }
  const [novaPend, setNovaPend] = useState("");
  const [aba, setAba]           = useState("dias");   // "dias" (lista), "cal" (calendário) ou "pend" (celular)
  const [sel, setSel]           = useState(null);     // dia escolhido na faixa de datas
  const stripRef = useRef(null);

  const carregou  = useRef(false);
  const saveTimer = useRef(null);

  const carregar = useCallback(async () => {
    try {
      const [rf, re, rt] = await Promise.all([
        fetch("/api/routine/ferias", { cache: "no-store" }).then(r => r.json()),
        fetch("/api/routine?agenda=1", { cache: "no-store" }).then(r => r.json()).catch(() => null),
        fetch(`/api/routine/ferias/todoist?de=${INICIO}&ate=${FIM}`, { cache: "no-store" }).then(r => r.json()).catch(() => null),
      ]);
      if (rt?.ok) { setTdTasks(rt.tasks); setTdFalha(false); } else setTdFalha(true);
      if (!rf.ok) throw new Error(rf.error);
      if (rf.data?.v === 2) setPlano({ ...VAZIO, ...rf.data });
      if (re?.ok) setEventos(re.events.filter(e => e.date >= INICIO && e.date <= FIM));
      setErro(null);
    } catch (e) {
      setErro(e.message);
    } finally {
      setLoading(false);
      carregou.current = true;
    }
  }, []);

  useEffect(() => { carregar(); }, [carregar]);

  // Fundo da página inteira e barra do celular no tom das férias (voltam ao normal ao sair da aba)
  useEffect(() => {
    document.body.classList.add(fe.bodyFerias);
    const meta = document.querySelector('meta[name="theme-color"]');
    const antes = meta?.getAttribute("content");
    meta?.setAttribute("content", "#e6f3f1");
    return () => {
      document.body.classList.remove(fe.bodyFerias);
      if (meta && antes) meta.setAttribute("content", antes);
    };
  }, []);

  // Volta para a aba → recarrega (sincroniza com o celular), a menos que haja algo esperando para salvar
  useEffect(() => {
    const onVis = () => { if (document.visibilityState === "visible" && !saveTimer.current && carregou.current) carregar(); };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [carregar]);

  // Toda mudança salva sozinha, 1 s depois da última
  function mudar(fn) {
    setPlano(p => {
      const novo = fn(p);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(async () => {
        setSalvando(true);
        try {
          const r = await fetch("/api/routine/ferias", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(novo) });
          const j = await r.json().catch(() => ({}));
          setFalhaSalvar(!r.ok || j.ok === false);
        } catch { setFalhaSalvar(true); }
        saveTimer.current = null;
        setSalvando(false);
      }, 1000);
      return novo;
    });
  }

  const dia = iso => plano.days[iso] ?? { note: "", items: [] };

  // Atividades do dia = as criadas aqui + as do Todoist (abertas e as concluídas por aqui)
  const itensDe = iso => {
    const feitos = plano.tdFeitos ?? {};
    const abertos = tdTasks.filter(t => t.iso === iso && !feitos[`${t.id}@${iso}`])
      .map(t => ({ id: `td:${t.id}`, p: perDaHora(t.hora), t: (t.hora ? `${t.hora} · ` : "") + t.t, done: false, td: t }));
    const concluidos = Object.entries(feitos).filter(([, f]) => f.iso === iso)
      .map(([k, f]) => ({ id: `tdf:${k}`, p: f.p, t: f.t, done: true, td: f, chave: k }));
    return [...dia(iso).items, ...abertos, ...concluidos];
  };

  const recarregarTd = async () => {
    try {
      const r = await fetch(`/api/routine/ferias/todoist?de=${INICIO}&ate=${FIM}`, { cache: "no-store" }).then(x => x.json());
      if (r.ok) setTdTasks(r.tasks);
    } catch {}
  };
  const postar = (url, body) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
    .then(r => r.json().then(j => { if (!r.ok || j.ok === false || j.error) throw new Error(j.error || "falhou"); return j; }));

  // Marcar uma tarefa do Todoist aqui conclui no Todoist também
  async function alternarTd(iso, i) {
    if (!i.done) {
      const t = i.td, chave = `${t.id}@${iso}`;
      mudar(p => ({ ...p, tdFeitos: { ...(p.tdFeitos ?? {}), [chave]: { id: t.id, iso, t: i.t, p: i.p, rec: t.rec } } }));
      setTdTasks(l => l.filter(x => x.id !== t.id));
      try {
        await postar("/api/tasks/complete", { taskId: t.id });
        setTdFalha(false);
        if (t.rec) setTimeout(recarregarTd, 1500); // a próxima vez pode cair nas férias
      } catch {
        mudar(p => { const f = { ...(p.tdFeitos ?? {}) }; delete f[chave]; return { ...p, tdFeitos: f }; });
        setTdFalha(true); recarregarTd();
      }
      return;
    }
    const f = i.td;
    if (f.rec) { window.alert("Essa tarefa se repete no Todoist. Para desfazer, desmarque por lá."); return; }
    mudar(p => { const n = { ...(p.tdFeitos ?? {}) }; delete n[i.chave]; return { ...p, tdFeitos: n }; });
    try { await postar("/api/tasks/reopen", { taskId: f.id }); setTdFalha(false); }
    catch { setTdFalha(true); }
    recarregarTd();
  }
  async function reagendarTd(t, iso) {
    setTdTasks(l => l.map(x => x.id === t.id ? { ...x, iso } : x));
    try { await postar("/api/tasks/reschedule", { taskId: t.id, dueDate: String(msDoDia(iso, t.hora)), timed: !!t.hora }); setTdFalha(false); }
    catch { setTdFalha(true); recarregarTd(); }
  }
  // Símbolo do dia: viagem, data especial, trabalho ou a atividade mais marcante
  const ESP_ICONE = { "2026-12-24": "🎄", "2026-12-25": "🎄", "2026-12-31": "🎆", "2027-01-01": "🥂" };
  const iconeDoDia = iso => {
    const v = viagemDe(iso); if (v) return v.e;
    if (ESP_ICONE[iso]) return ESP_ICONE[iso];
    if (TRABALHO.has(iso)) return "💼";
    const ics = itensDe(iso).map(i => iconeDe(i.t, i.p));
    return (ics.find(x => x.c === "passeio") ?? ics.find(x => x.c === "treino") ?? ics[0])?.e ?? "";
  };
  const alternar = (iso, i) => i.td ? alternarTd(iso, i) : alternarItem(iso, i.id);

  function alternarItem(iso, id) {
    mudar(p => {
      const d = p.days[iso]; if (!d) return p;
      return { ...p, days: { ...p.days, [iso]: { ...d, items: d.items.map(i => i.id === id ? { ...i, done: !i.done } : i) } } };
    });
  }

  function abrirDia(iso, per) {
    const d = dia(iso);
    setEdit({ iso, note: d.note ?? "", items: d.items.map(i => ({ ...i })), novo: "", per: per ?? "manhã" });
  }
  function addItemEdit() {
    if (!edit.novo.trim()) return;
    setEdit(e => ({ ...e, items: [...e.items, { id: uid(), p: e.per, t: e.novo.trim(), done: false }], novo: "" }));
  }
  function salvarDia() {
    const { iso, note, items } = edit;
    // O que ficou digitado no campo "nova atividade" também entra
    const todosItens = edit.novo.trim() ? [...items, { id: uid(), p: edit.per, t: edit.novo.trim(), done: false }] : items;
    const limpos = todosItens.filter(i => i.t.trim());
    mudar(p => {
      const days = { ...p.days };
      if (!note.trim() && limpos.length === 0) delete days[iso];
      else days[iso] = { note: note.trim(), items: limpos };
      return { ...p, days };
    });
    setEdit(null);
  }

  function addPend() {
    if (!novaPend.trim()) return;
    mudar(p => ({ ...p, pend: [...p.pend, { id: uid(), text: novaPend.trim(), done: false }] }));
    setNovaPend("");
  }
  const alternarPend = id => mudar(p => ({ ...p, pend: p.pend.map(x => x.id === id ? { ...x, done: !x.done } : x) }));
  const removerPend  = id => mudar(p => ({ ...p, pend: p.pend.filter(x => x.id !== id) }));

  // ── Números ────────────────────────────────────────────────────────────────
  const grupos = useMemo(semanas, []);
  const todos  = DIAS.flatMap(itensDe);
  const feitos = todos.filter(i => i.done).length;
  const pct    = todos.length ? Math.round((feitos / todos.length) * 100) : 0;
  const porCat = Object.fromEntries(CATS.map(c => [c.k, { tot: 0, ok: 0 }]));
  for (const i of todos) { const c = porCat[iconeDe(i.t, i.p).c]; c.tot++; if (i.done) c.ok++; }
  const temPlano = iso => itensDe(iso).length > 0;
  const planejados  = DIAS.filter(temPlano).length;
  const pendAbertas = plano.pend.filter(x => !x.done).length;

  const antes   = hoje < INICIO;
  const durante = hoje >= INICIO && hoje <= FIM;
  const frase   = FRASES[(isoToDate(hoje).getDate() + isoToDate(hoje).getMonth()) % FRASES.length];

  const hero = antes
    ? { num: diffDays(hoje, INICIO), unid: diffDays(hoje, INICIO) === 1 ? "dia" : "dias", texto: "para desacelerar" }
    : durante
      ? { num: diffDays(INICIO, hoje) + 1, unid: `de ${DIAS.length}`, texto: `faltam ${diffDays(hoje, FIM)} dias de descanso` }
      : { num: "✓", unid: "", texto: "férias vividas" };

  const destaqueIso = durante ? hoje : antes ? INICIO : null;
  const evDoDia     = iso => eventos.filter(e => e.date === iso);
  const diaSel      = sel ?? destaqueIso ?? INICIO;

  // Faixa de datas: começa centralizada no dia de hoje (ou no primeiro dia)
  useEffect(() => {
    const strip = stripRef.current; if (!strip) return;
    const el = strip.querySelector(`[data-iso="${diaSel}"]`); if (!el) return;
    strip.scrollTo({ left: el.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2, behavior: sel ? "smooth" : "auto" });
  }, [diaSel, loading, aba, sel, hojeLocal]);

  const umItem = (iso, i) => (
    <span key={i.id} role="checkbox" aria-checked={i.done} tabIndex={0}
      className={`${fe.item} ${i.td ? fe.itemTd : ""} ${i.done ? fe.itemDone : ""} ${arr?.kind === "item" && arr.id === i.id ? fe.itemArrastando : ""}`} style={{ "--c": PER[i.p].color }}
      onPointerDown={e => pressionarItem(e, iso, i)}
      onContextMenu={e => e.preventDefault()}
      onClick={e => { e.stopPropagation(); if (ignorarClique.current) { ignorarClique.current = false; return; } alternar(iso, i); }}
      onKeyDown={e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); e.stopPropagation(); alternar(iso, i); } }}
      title={`${i.td ? "Todoist · " : ""}${PER[i.p].label} · toque para marcar · segure e arraste para outro dia`}>
      <i>{i.done ? "✓" : iconeDe(i.t, i.p).e}</i>{i.t}
    </span>
  );
  // Dia dividido em manhã, tarde e noite: o que está livre fica à vista (e dá para soltar numa faixa)
  const faixasDoDia = iso => {
    const its = itensDe(iso), evs = evDoDia(iso);
    return (
      <span className={fe.faixas}>
        {PERIODOS.map(per => {
          const doPer = its.filter(i => i.p === per);
          const evPer = evs.filter(e => perDaHora(e.horario) === per);
          const livre = doPer.length === 0 && evPer.length === 0;
          return (
            <span key={per} data-drop-per={per}
              onClick={livre ? (e => { e.stopPropagation(); abrirDia(iso, per); }) : undefined}
              className={`${fe.faixa} ${livre ? fe.faixaLivre : ""} ${arr?.alvo === iso && arr?.per === per ? fe.faixaAlvo : ""}`}
              style={{ "--c": PER[per].color }}>
              <span className={fe.faixaRot}>{PER_ICONE[per]} {PER[per].label}</span>
              <span className={fe.faixaItens}>
                {evPer.map(e => <span key={`e${e.sheetRow}`} className={fe.evento}>{e.horario ? `${e.horario} · ` : ""}{e.activity}</span>)}
                {doPer.map(i => umItem(iso, i))}
                {livre && <em>livre</em>}
              </span>
            </span>
          );
        })}
      </span>
    );
  };
  const grade = useMemo(gradeCalendario, []);

  // ── Arrastar pendência para um dia ─────────────────────────────────────────
  const [arr, setArr]     = useState(null);   // { id, text, x, y, alvo }
  const [aviso, setAviso] = useState(null);   // { iso, itemId, pend, idx }
  const arrRef = useRef(null);
  const avisoTimer = useRef(null);
  const ignorarClique = useRef(false);
  const arrastando = arr !== null;

  function mostrarAviso(a) {
    setAviso(a);
    if (avisoTimer.current) clearTimeout(avisoTimer.current);
    if (a) avisoTimer.current = setTimeout(() => setAviso(null), 7000);
  }
  function iniciarArrasto(e, x) {
    if (x.done) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const st = { kind: "pend", id: x.id, text: x.text, x: e.clientX, y: e.clientY, alvo: null };
    arrRef.current = st; setArr(st);
  }
  // Atividade: no celular segura ~0,4 s para começar; no mouse basta arrastar
  function pressionarItem(e, iso, item) {
    if (e.button > 0 || arrRef.current || String(item.id).startsWith("tdf:")) return;
    const ini = { x: e.clientX, y: e.clientY, mouse: e.pointerType === "mouse" };
    let timer = null;
    const limpar = () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", limpar);
      window.removeEventListener("pointercancel", limpar);
    };
    const comecar = (x, y) => {
      limpar();
      ignorarClique.current = true;
      const st = { kind: "item", id: item.id, from: iso, text: item.t, x, y, alvo: null };
      arrRef.current = st; setArr(st);
    };
    function onMove(ev) {
      const dist = Math.hypot(ev.clientX - ini.x, ev.clientY - ini.y);
      if (ini.mouse) { if (dist > 6) comecar(ev.clientX, ev.clientY); }
      else if (dist > 10) limpar();
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", limpar);
    window.addEventListener("pointercancel", limpar);
    if (!ini.mouse) timer = setTimeout(() => { navigator.vibrate?.(15); comecar(ini.x, ini.y); }, 420);
  }
  function moverItem(id, from, to, per) {
    if (from === to) {
      // Mesmo dia, outra faixa: só troca o período
      if (per && !String(id).startsWith("td")) mudar(p => {
        const d = p.days[from]; if (!d) return p;
        return { ...p, days: { ...p.days, [from]: { ...d, items: d.items.map(i => i.id === id ? { ...i, p: per } : i) } } };
      });
      return;
    }
    if (String(id).startsWith("td:")) {
      const t = tdTasks.find(x => x.id === id.slice(3)); if (!t) return;
      reagendarTd(t, to);
      mostrarAviso({ kind: "td", iso: to, from, task: t, text: t.t });
      return;
    }
    const origem = plano.days[from]; const idx = origem?.items.findIndex(i => i.id === id) ?? -1;
    if (idx < 0) return;
    const item = per ? { ...origem.items[idx], p: per } : origem.items[idx];
    mudar(p => {
      const days = { ...p.days }, a = days[from]; if (!a) return p;
      const items = a.items.filter(i => i.id !== id);
      if (!items.length && !a.note) delete days[from]; else days[from] = { ...a, items };
      const b = days[to] ?? { note: "", items: [] };
      days[to] = { ...b, items: [...b.items, item] };
      return { ...p, days };
    });
    mostrarAviso({ kind: "item", iso: to, itemId: id, from, idx, text: item.t });
  }
  function moverParaDia(id, iso) {
    const idx = plano.pend.findIndex(x => x.id === id); if (idx < 0) return;
    const pend = plano.pend[idx], itemId = uid();
    mudar(p => {
      const d = p.days[iso] ?? { note: "", items: [] };
      return { ...p, pend: p.pend.filter(x => x.id !== id), days: { ...p.days, [iso]: { ...d, items: [...d.items, { id: itemId, p: "tarde", t: pend.text, done: false }] } } };
    });
    mostrarAviso({ kind: "pend", iso, itemId, pend, idx, text: pend.text });
  }
  function periodoDoAviso(per) {
    const { iso, itemId } = aviso;
    mudar(p => {
      const d = p.days[iso]; if (!d) return p;
      return { ...p, days: { ...p.days, [iso]: { ...d, items: d.items.map(i => i.id === itemId ? { ...i, p: per } : i) } } };
    });
    mostrarAviso(aviso);
  }
  function desfazerAviso() {
    const { iso, itemId, pend, idx } = aviso;
    if (aviso.kind === "td") { reagendarTd({ ...aviso.task, iso }, aviso.from); mostrarAviso(null); return; }
    if (aviso.kind === "item") {
      const { from } = aviso;
      mudar(p => {
        const days = { ...p.days }, b = days[iso]; if (!b) return p;
        const item = b.items.find(i => i.id === itemId); if (!item) return p;
        const resto = b.items.filter(i => i.id !== itemId);
        if (!resto.length && !b.note) delete days[iso]; else days[iso] = { ...b, items: resto };
        const a = days[from] ?? { note: "", items: [] };
        days[from] = { ...a, items: [...a.items.slice(0, idx), item, ...a.items.slice(idx)] };
        return { ...p, days };
      });
      mostrarAviso(null);
      return;
    }
    mudar(p => {
      const days = { ...p.days }, d = days[iso];
      if (d) {
        const items = d.items.filter(i => i.id !== itemId);
        if (!items.length && !d.note) delete days[iso]; else days[iso] = { ...d, items };
      }
      const lista = p.pend.some(x => x.id === pend.id) ? p.pend : [...p.pend.slice(0, idx), pend, ...p.pend.slice(idx)];
      return { ...p, days, pend: lista };
    });
    mostrarAviso(null);
  }
  useEffect(() => {
    if (!arrastando) return;
    const mover = ev => {
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      const alvo = el?.closest?.("[data-drop-iso]")?.getAttribute("data-drop-iso") ?? null;
      const per = alvo ? el?.closest?.("[data-drop-per]")?.getAttribute("data-drop-per") ?? null : null;
      const st = { ...arrRef.current, x: ev.clientX, y: ev.clientY, alvo, per };
      arrRef.current = st; setArr(st);
    };
    const soltar = () => {
      const st = arrRef.current; arrRef.current = null; setArr(null);
      setTimeout(() => { ignorarClique.current = false; }, 400);
      if (!st?.alvo) return;
      if (st.kind === "item") moverItem(st.id, st.from, st.alvo, st.per); else moverParaDia(st.id, st.alvo);
    };
    const cancelar = () => { arrRef.current = null; setArr(null); setTimeout(() => { ignorarClique.current = false; }, 400); };
    const travarRolagem = ev => ev.preventDefault();
    window.addEventListener("touchmove", travarRolagem, { passive: false });
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", cancelar);
    return () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", cancelar);
      window.removeEventListener("touchmove", travarRolagem);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrastando]);

  function irPara(iso) {
    setSel(iso);
    document.getElementById(`d-${iso}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (!hojeLocal) return <div className={`${fe.page} ${serif.variable}`}><Navigation /></div>;

  return (
    <div className={`${fe.page} ${serif.variable}`}>
      {/* Mar ao fundo: ondas suaves, bem lentas */}
      <div className={fe.sea} aria-hidden="true">
        <svg className={fe.wave1} viewBox="0 0 1440 120" preserveAspectRatio="none"><path d="M0 60 C 240 20 480 100 720 60 S 1200 20 1440 60 L1440 120 L0 120 Z" /></svg>
        <svg className={fe.wave2} viewBox="0 0 1440 120" preserveAspectRatio="none"><path d="M0 70 C 200 100 520 30 760 70 S 1240 100 1440 60 L1440 120 L0 120 Z" /></svg>
      </div>
      <div className={fe.sun} aria-hidden="true" />
      {/* Sombra de coqueiro balançando */}
      <div className={fe.coqueiro} aria-hidden="true">
        <Folha className={fe.folha1} />
        <Folha className={fe.folha2} />
      </div>

      <Navigation />

      {/* Editar dia */}
      {edit && (
        <div className={fe.overlay} onClick={() => setEdit(null)}>
          <div className={fe.modal} onClick={e => e.stopPropagation()}>
            <div className={fe.modalTop}>
              <div>
                <h3 className={`${fe.modalTitle} ${serif.className}`}>{fmtLongo(edit.iso)}</h3>
                {ESPECIAIS[edit.iso] && <span className={fe.especial}>{ESPECIAIS[edit.iso]}</span>}
                {TRABALHO.has(edit.iso) && <span className={fe.trabTag}>Trabalho</span>}
              </div>
              <button type="button" className={fe.close} onClick={() => setEdit(null)} title="Fechar">✕</button>
            </div>

            <label className={fe.lbl}>Atividades</label>
            <div className={fe.editList}>
              {edit.items.length === 0 && <p className={fe.vazioTxt}>Nada ainda — e tudo bem.</p>}
              {PERIODOS.flatMap(per => edit.items.filter(i => i.p === per)).map(i => (
                <div key={i.id} className={fe.editRow} style={{ "--c": PER[i.p].color }}>
                  <button type="button" className={fe.perTag}
                    onClick={() => setEdit(p => ({ ...p, items: p.items.map(x => x.id === i.id ? { ...x, p: PERIODOS[(PERIODOS.indexOf(x.p) + 1) % 3] } : x) }))}
                    title="Trocar período">{PER[i.p].label}</button>
                  <input value={i.t} className={fe.input}
                    onChange={e => setEdit(p => ({ ...p, items: p.items.map(x => x.id === i.id ? { ...x, t: e.target.value } : x) }))} />
                  <button type="button" className={fe.del} title="Remover"
                    onClick={() => setEdit(p => ({ ...p, items: p.items.filter(x => x.id !== i.id) }))}>✕</button>
                </div>
              ))}
            </div>
            <div className={fe.addBox}>
              <div className={fe.perPick}>
                {PERIODOS.map(per => (
                  <button key={per} type="button" onClick={() => setEdit(p => ({ ...p, per }))}
                    className={`${fe.perBtn} ${edit.per === per ? fe.perOn : ""}`} style={{ "--c": PER[per].color }}>
                    <i />{PER[per].label}
                  </button>
                ))}
              </div>
              <div className={fe.addRow}>
                <input value={edit.novo} className={fe.input} placeholder="Nova atividade"
                  onChange={e => setEdit(p => ({ ...p, novo: e.target.value }))}
                  onKeyDown={e => e.key === "Enter" && addItemEdit()}
                  autoFocus={typeof window !== "undefined" && window.innerWidth > 768} />
                <button type="button" className={fe.btnSoft} onClick={addItemEdit}>Adicionar</button>
              </div>
            </div>

            <label className={fe.lbl}>Anotações</label>
            <textarea value={edit.note} rows={2} className={fe.input} style={{ resize: "vertical" }}
              placeholder="Endereço, reserva, horário, quem vai…"
              onChange={e => setEdit(p => ({ ...p, note: e.target.value }))} />

            <div className={fe.modalBtns}>
              <button type="button" onClick={() => setEdit(null)} className={fe.btnGhost}>Cancelar</button>
              <button type="button" onClick={salvarDia} className={fe.btnMain}>Salvar dia</button>
            </div>
          </div>
        </div>
      )}

      {/* Arrastando: pendência segue o dedo e aparece um calendário para soltar */}
      {arr && (
        <>
          <div className={fe.ghost} style={{ left: arr.x, top: arr.y }}>{arr.text}</div>
          <div className={fe.dropPanel}>
            <div className={fe.dropHead}>{arr.alvo ? `Soltar em ${fmtLongo(arr.alvo)}` : "Solte num dia"}</div>
            <div className={fe.dropGrid}>
              {SEM_CAL.map(w => <span key={w} className={fe.dropWd}>{w}</span>)}
              {grade.map(iso => {
                if (iso < INICIO || iso > FIM) return <span key={iso} />;
                const d = isoToDate(iso), v = viagemDe(iso);
                return (
                  <div key={iso} data-drop-iso={iso}
                    className={`${fe.dropCell} ${TRABALHO.has(iso) ? fe.dropTrab : ""} ${ESPECIAIS[iso] ? fe.dropEsp : ""} ${iso === hoje ? fe.dropHoje : ""} ${arr.alvo === iso ? fe.dropOn : ""}`}
                    style={v ? { boxShadow: `inset 0 -4px 0 ${v.cor}` } : undefined}>
                    {d.getDate()}{(d.getDate() === 1 || iso === INICIO) && <small>{MES_ABR[d.getMonth()]}</small>}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Depois de soltar: escolher o período ou desfazer */}
      {aviso && !arr && (
        <div className={fe.aviso} role="status">
          <p>“{aviso.text}” foi para <b>{DAY_ABR[isoToDate(aviso.iso).getDay()]} {isoToDate(aviso.iso).getDate()}/{isoToDate(aviso.iso).getMonth() + 1}</b></p>
          <div className={fe.avisoBtns}>
            {aviso.kind !== "td" && PERIODOS.map(per => {
              const atual = plano.days[aviso.iso]?.items.find(i => i.id === aviso.itemId)?.p;
              return <button key={per} type="button" className={atual === per ? fe.avisoOn : ""} onClick={() => periodoDoAviso(per)}>{PER[per].label}</button>;
            })}
            <button type="button" className={fe.desfazer} onClick={desfazerAviso}>Desfazer</button>
          </div>
        </div>
      )}

      <main className={fe.content} data-arrastando={arr ? "1" : undefined}>
        <Link href="/" className={fe.back}>← Hub</Link>

        {/* Abertura */}
        <header className={fe.hero}>
          <div className={fe.heroLeft}>
            <span className={fe.pill}><i />Modo férias · 23 dez → 18 jan</span>
            <h1 className={`${fe.heroNum} ${serif.className}`}>
              {hero.num}<small>{hero.unid}</small>
            </h1>
            <p className={fe.heroTxt}>{hero.texto}</p>
            <p className={`${fe.frase} ${serif.className}`}>{frase}</p>
          </div>

          <div className={fe.heroStats}>
            {CATS.map(c => (
              <div key={c.k} className={fe.cat} title={`${porCat[c.k].ok} de ${porCat[c.k].tot} feitos`}>
                <em>{c.e}</em>
                <b className={serif.className}>{porCat[c.k].tot}</b>
                <span>{c.label}</span>
                <i style={{ "--p": porCat[c.k].tot ? `${(porCat[c.k].ok / porCat[c.k].tot) * 100}%` : "0%" }} />
              </div>
            ))}
          </div>

          <p className={fe.vividos}><b>{feitos}</b> de {todos.length} momentos vividos <span>·</span> {planejados} de {DIAS.length} dias com plano</p>

          {/* Linha do período: um ponto por dia */}
          <div className={fe.trilha}>
            {DIAS.map(iso => (
              <span key={iso} title={`${fmtLongo(iso)}${ESPECIAIS[iso] ? ` · ${ESPECIAIS[iso]}` : ""}`}
                className={`${fe.ponto} ${temPlano(iso) ? fe.pontoPlano : ""} ${ESPECIAIS[iso] ? fe.pontoEsp : ""} ${TRABALHO.has(iso) ? fe.pontoTrab : ""} ${iso === hoje ? fe.pontoHoje : ""} ${iso < hoje ? fe.pontoPassou : ""}`} />
            ))}
          </div>
          <div className={fe.marcos}>
            {MARCOS.map(m => {
              const passou = m.ate < hoje, agora = hoje >= m.de && hoje <= m.ate;
              const falta = diffDays(hoje, m.de);
              const dentro = m.de <= FIM;
              return (
                <button key={m.de} type="button" disabled={!dentro}
                  className={`${fe.marco} ${passou ? fe.marcoPassou : ""} ${agora ? fe.marcoAgora : ""}`}
                  onClick={() => { if (!dentro) return; setAba("dias"); setTimeout(() => irPara(m.de), 60); }}>
                  <em>{m.e}</em>
                  <b>{m.nome}</b>
                  <span>{fmtCurto(m.de, m.ate)}</span>
                  <small>{agora ? "é agora!" : passou ? "já foi" : falta === 1 ? "amanhã" : `em ${falta} dias`}</small>
                </button>
              );
            })}
          </div>
          <span className={fe.sync} data-falha={(falhaSalvar || tdFalha) && !salvando ? "1" : undefined}>
            {salvando ? "Salvando…" : falhaSalvar ? "Não salvou · tente de novo" : tdFalha ? "Todoist não respondeu" : carregou.current && !erro ? "Salvo" : ""}
          </span>
        </header>

        {!loading && !erro && (
          <div className={fe.mBar}>
            <div className={fe.seg}>
              <button type="button" className={aba === "dias" ? fe.segOn : ""} onClick={() => setAba("dias")}>Dias</button>
              <button type="button" className={aba === "cal" ? fe.segOn : ""} onClick={() => setAba("cal")}>Calendário</button>
            </div>
            {aba === "dias" && (
              <div className={fe.strip} ref={stripRef}>
                {DIAS.map(iso => {
                  const d = isoToDate(iso);
                  return (
                    <button key={iso} type="button" data-iso={iso} onClick={() => irPara(iso)}
                      className={`${fe.chip} ${iso === diaSel ? fe.chipOn : ""} ${ESPECIAIS[iso] ? fe.chipEsp : ""} ${TRABALHO.has(iso) ? fe.chipTrab : ""} ${iso < hoje ? fe.chipPast : ""}`}>
                      <span>{DAY_ABR[d.getDay()]}</span>
                      <b>{d.getDate()}</b>
                      <em className={fe.chipIco}>{iconeDoDia(iso)}</em>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {loading && <div className={fe.loading}>Carregando…</div>}
        {erro && !loading && (
          <div className={fe.erro}>
            <p><b>Não foi possível carregar.</b> {erro}</p>
            <button onClick={carregar} className={fe.btnSoft}>Tentar novamente</button>
          </div>
        )}

        {!loading && !erro && (
          <div className={fe.layout} data-aba={aba}>
            <div className={fe.colMain}>
            <div className={fe.vista}>
              <button type="button" className={aba !== "cal" ? fe.vistaOn : ""} onClick={() => setAba("dias")}>Lista</button>
              <button type="button" className={aba === "cal" ? fe.vistaOn : ""} onClick={() => setAba("cal")}>Calendário</button>
            </div>

            {aba === "cal" && (
              <section className={`${fe.card} ${fe.cal}`}>
                <div className={fe.calHead}>
                  <h2 className={serif.className}>Dezembro e janeiro</h2>
                  <span>segure uma atividade para mudar de dia</span>
                </div>
                <div className={fe.calGrid}>
                  {SEM_CAL.map(w => <span key={w} className={fe.calWd}>{w}</span>)}
                  {grade.map(iso => {
                    const d = isoToDate(iso);
                    if (iso < INICIO || iso > FIM) return <span key={iso} className={fe.calOut}>{d.getDate()}</span>;
                    const v = viagemDe(iso);
                    const its = itensDe(iso);
                    const pers = PERIODOS.filter(p => its.some(i => i.p === p));
                    const tudoFeito = its.length > 0 && its.every(i => i.done);
                    const dow = (d.getDay() + 6) % 7;
                    return (
                      <button key={iso} type="button" onClick={() => setSel(iso)} data-drop-iso={iso}
                        className={`${arr?.alvo === iso ? fe.alvo : ""} ${fe.calCell} ${iso === diaSel ? fe.calSel : ""} ${iso === hoje ? fe.calHoje : ""} ${iso < hoje ? fe.calPast : ""} ${ESPECIAIS[iso] ? fe.calEsp : ""} ${TRABALHO.has(iso) ? fe.calTrab : ""}`}
                        title={`${fmtLongo(iso)}${ESPECIAIS[iso] ? " · " + ESPECIAIS[iso] : ""}${TRABALHO.has(iso) ? " · Trabalho" : ""}${v ? " · " + v.nome : ""}`}>
                        <b className={serif.className}>{d.getDate()}{(d.getDate() === 1 || iso === INICIO) && <small>{MES_ABR[d.getMonth()]}</small>}</b>
                        <span className={fe.calDots}>{tudoFeito ? <em>✓</em> : [...new Set([v?.e, ...its.map(i => iconeDe(i.t, i.p).e)].filter(Boolean))].slice(0, 3).map(e => <span key={e}>{e}</span>)}</span>
                        <span className={fe.calPers} aria-hidden="true">{PERIODOS.map(p => <i key={p} data-on={its.some(i => i.p === p) ? "1" : undefined} style={{ "--c": PER[p].color }} />)}</span>
                        <span className={fe.calTxt}>{its.slice(0, 2).map(i => <span key={i.id}>{i.t}</span>)}</span>
                        {v && <span className={fe.calBand} style={{ background: v.cor }}
                          data-ini={iso === v.de || dow === 0 ? "1" : undefined} data-fim={iso === v.ate || dow === 6 ? "1" : undefined} />}
                      </button>
                    );
                  })}
                </div>
                <div className={fe.calLeg}>
                  <span><b className={fe.legPers}>{PERIODOS.map(p => <i key={p} style={{ background: PER[p].color }} />)}</b>manhã · tarde · noite (vazia = livre)</span>
                  <span><i className={fe.legTrab} />Trabalho</span>
                  <span><i className={fe.legFer} />Feriado</span>
                  {VIAGENS.map(v => (
                    <span key={v.de}><i style={{ background: v.cor }} />{v.nome} · {fmtCurto(v.de, v.ate)}
                      {v.url && <a href={v.url} target="_blank" rel="noopener noreferrer">ver roteiro ↗</a>}</span>
                  ))}
                </div>

                {(() => {
                  const iso = diaSel, info = dia(iso), evs = evDoDia(iso), v = viagemDe(iso);
                  return (
                    <div className={fe.calDia}>
                      <div className={fe.calDiaTop}>
                        <h3 className={serif.className}>{fmtLongo(iso)}</h3>
                        <button type="button" className={fe.btnSoft} onClick={() => abrirDia(iso)}>Editar</button>
                      </div>
                      {(ESPECIAIS[iso] || v || TRABALHO.has(iso)) && (
                        <span className={fe.headline}>
                          {TRABALHO.has(iso) && <span className={fe.trabTag}>Trabalho</span>}
                          {ESPECIAIS[iso] && <span className={fe.especial}>{ESPECIAIS[iso]}</span>}
                          {v && <span className={fe.viagemTag} style={{ "--v": v.cor }}>{v.nome}</span>}
                        </span>
                      )}
                      <div data-drop-iso={iso}>{faixasDoDia(iso)}</div>
                      {info.note && <span className={fe.note}>{info.note}</span>}
                    </div>
                  );
                })()}
              </section>
            )}

            {aba !== "cal" && (
            <div className={fe.semanas}>
              {grupos.map(g => {
                const nItens = g.dias.reduce((s, iso) => s + itensDe(iso).length, 0);
                return (
                  <section key={g.chave} className={fe.card}>
                    <div className={fe.semHead}>
                      <h2 className={serif.className}>{g.nome}</h2>
                      <span>{g.faixa}</span>
                      <em>{nItens ? `${nItens} ${nItens > 1 ? "atividades" : "atividade"}` : ""}</em>
                    </div>
                    {g.dias.map(iso => {
                      const d = isoToDate(iso);
                      const info = dia(iso);
                      const evs = evDoDia(iso);
                      const passado = iso < hoje;
                      const fds = d.getDay() === 0 || d.getDay() === 6;
                      const nDia = itensDe(iso).length;
                      const vazio = nDia === 0 && evs.length === 0 && !ESPECIAIS[iso] && !viagemDe(iso) && !TRABALHO.has(iso);
                      return (
                        <div key={iso} id={`d-${iso}`} data-drop-iso={iso} data-emoji={iconeDoDia(iso)} style={viagemDe(iso) ? { "--v": viagemDe(iso).cor } : undefined} className={`${arr?.alvo === iso ? fe.alvo : ""} ${fe.day} ${viagemDe(iso) ? fe.dayViagem : ""} ${passado ? fe.dayPast : ""} ${iso === hoje ? fe.dayToday : ""} ${fds ? fe.dayFds : ""}`}>
                          <div className={`${fe.date} ${ESPECIAIS[iso] ? fe.dateEsp : ""} ${TRABALHO.has(iso) ? fe.dateTrab : ""}`}>
                            <span>{DAY_ABR[d.getDay()]}</span>
                            <b className={serif.className}>{d.getDate()}</b>
                            {(d.getDate() === 1 || iso === INICIO) && <small>{MES_ABR[d.getMonth()]}</small>}
                          </div>
                          <button type="button" className={fe.body} onClick={() => abrirDia(iso)} title="Planejar o dia">
                            {(ESPECIAIS[iso] || viagemDe(iso) || TRABALHO.has(iso)) && (
                              <span className={fe.headline}>
                                {TRABALHO.has(iso) && <span className={fe.trabTag}>Trabalho</span>}
                                {ESPECIAIS[iso] && <span className={fe.especial}>{ESPECIAIS[iso]}</span>}
                                {viagemDe(iso) && <span className={fe.viagemTag} style={{ "--v": viagemDe(iso).cor }}>{viagemDe(iso).nome}</span>}
                              </span>
                            )}
                            {passado && nDia === 0 && evs.length === 0 ? <span className={fe.livre}>—</span> : faixasDoDia(iso)}
                            {info.note && <span className={fe.note}>{info.note}</span>}
                          </button>
                          <button type="button" className={fe.add} onClick={() => abrirDia(iso)} title="Planejar o dia">+</button>
                        </div>
                      );
                    })}
                  </section>
                );
              })}
            </div>
            )}
            </div>

            {/* Lateral */}
            <aside className={fe.side}>
              <div className={`${fe.card} ${fe.andamento}`}>
                <Anel pct={pct} />
                <div>
                  <b className={serif.className}>{feitos}<small>/{todos.length}</small></b>
                  <span>momentos vividos</span>
                </div>
              </div>

            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
