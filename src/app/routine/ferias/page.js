"use client";
// Rotina > Férias — plano dia a dia das férias, no visual do redesign (mesma base de Eventos).
// O plano fica salvo na planilha (aba App_Ferias) e sincroniza entre aparelhos.
import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import Navigation from "@/components/ui/Navigation";
import ModuleHeader from "@/components/ui/ModuleHeader";
import Ring from "@/components/ui/Ring";
import ex from "../../finance/expenses/Expenses.module.css";
import rt from "../RoutineDay.module.css";
import ev from "../events/Events.module.css";
import fe from "./Ferias.module.css";

// ── Período ──────────────────────────────────────────────────────────────────
const INICIO = "2026-12-24";
const FIM    = "2027-01-18";
const ACCENT = "#2dd4bf";

const DAY_ABR = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
const MES_ABR = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];

const PERIODOS = ["manhã", "tarde", "noite"];
const PER = {
  "manhã": { label: "Manhã", color: "#fbbf24" },
  "tarde": { label: "Tarde", color: "#38bdf8" },
  "noite": { label: "Noite", color: "#a78bfa" },
};

// Datas especiais dentro do período
const ESPECIAIS = {
  "2026-12-24": "Véspera de Natal",
  "2026-12-25": "Natal",
  "2026-12-31": "Réveillon",
  "2027-01-01": "Ano Novo",
};

function isoToDate(iso) { const [y,m,d] = iso.split("-").map(Number); return new Date(y, m - 1, d); }
function toISO(d) { return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; }
function addDays(d, n) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function diffDays(a, b) { return Math.round((isoToDate(b) - isoToDate(a)) / 86400000); }
function uid() { return Math.random().toString(36).slice(2, 9); }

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
    const seg = addDays(d, -((d.getDay() + 6) % 7));
    const chave = toISO(seg);
    let g = grupos.find(x => x.chave === chave);
    if (!g) { g = { chave, dias: [] }; grupos.push(g); }
    g.dias.push(iso);
  }
  return grupos.map((g, i) => {
    const a = isoToDate(g.dias[0]), b = isoToDate(g.dias[g.dias.length - 1]);
    return { ...g, nome: `Semana ${i + 1}`, faixa: g.dias.length === 1 ? `${a.getDate()} ${MES_ABR[a.getMonth()]}` : `${a.getDate()} ${MES_ABR[a.getMonth()]} – ${b.getDate()} ${MES_ABR[b.getMonth()]}` };
  });
}

const VAZIO = { v: 2, days: {}, pend: [] };

export default function FeriasPage() {
  const hoje = toISO(new Date());
  const [plano, setPlano]     = useState(VAZIO);
  const [eventos, setEventos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro]       = useState(null);
  const [salvando, setSalvando] = useState(false);
  const [falhaSalvar, setFalhaSalvar] = useState(false);
  const [edit, setEdit]       = useState(null);   // { iso, title, note, items }
  const [novaPend, setNovaPend] = useState("");

  const carregou  = useRef(false);
  const saveTimer = useRef(null);

  const carregar = useCallback(async () => {
    try {
      const [rf, re] = await Promise.all([
        fetch("/api/routine/ferias", { cache: "no-store" }).then(r => r.json()),
        fetch("/api/routine?agenda=1", { cache: "no-store" }).then(r => r.json()).catch(() => null),
      ]);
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

  const dia = iso => plano.days[iso] ?? { title: "", note: "", items: [] };

  function alternarItem(iso, id) {
    mudar(p => {
      const d = p.days[iso]; if (!d) return p;
      return { ...p, days: { ...p.days, [iso]: { ...d, items: d.items.map(i => i.id === id ? { ...i, done: !i.done } : i) } } };
    });
  }

  function abrirDia(iso) {
    const d = dia(iso);
    setEdit({ iso, title: d.title ?? "", note: d.note ?? "", items: d.items.map(i => ({ ...i })), novo: "", per: "manhã" });
  }
  function addItemEdit() {
    if (!edit.novo.trim()) return;
    setEdit(e => ({ ...e, items: [...e.items, { id: uid(), p: e.per, t: e.novo.trim(), done: false }], novo: "" }));
  }
  function salvarDia() {
    const { iso, title, note, items } = edit;
    const limpos = items.filter(i => i.t.trim());
    mudar(p => {
      const days = { ...p.days };
      if (!title.trim() && !note.trim() && limpos.length === 0) delete days[iso];
      else days[iso] = { title: title.trim(), note: note.trim(), items: limpos };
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
  const todos  = Object.values(plano.days).flatMap(d => d.items);
  const feitos = todos.filter(i => i.done).length;
  const pct    = todos.length ? Math.round((feitos / todos.length) * 100) : 0;
  const planejados = DIAS.filter(iso => (plano.days[iso]?.items?.length ?? 0) > 0 || plano.days[iso]?.title).length;
  const pendAbertas = plano.pend.filter(x => !x.done).length;

  const antes   = hoje < INICIO;
  const durante = hoje >= INICIO && hoje <= FIM;
  const contagem = antes
    ? { valor: `${diffDays(hoje, INICIO)} dias`, rotulo: "Faltam", dica: "para começar" }
    : durante
      ? { valor: `Dia ${diffDays(INICIO, hoje) + 1}`, rotulo: "Hoje é", dica: `de ${DIAS.length} · faltam ${diffDays(hoje, FIM)}` }
      : { valor: "Acabou", rotulo: "Férias", dica: "até a próxima" };

  const destaqueIso = durante ? hoje : antes ? INICIO : null;
  const destaque    = destaqueIso ? dia(destaqueIso) : null;
  const evDoDia     = iso => eventos.filter(e => e.date === iso);

  const fmtLongo = iso => { const s = isoToDate(iso).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }); return s.charAt(0).toUpperCase() + s.slice(1); };

  return (
    <div className={ex.page} style={{ background: `radial-gradient(50% 35% at 85% 0%, ${ACCENT}1a, transparent 70%), #07080c` }}>
      <ModuleHeader title="Férias" hideOnDesktop />
      <Navigation />

      {/* Editar dia */}
      {edit && (
        <div className={ex.overlay} onClick={() => setEdit(null)}>
          <div className={ex.modal} onClick={e => e.stopPropagation()}>
            <div className={ex.modalTop}>
              <h3 className={ex.modalTitle}>{fmtLongo(edit.iso)}</h3>
              <button type="button" className={ex.closeBtn} onClick={() => setEdit(null)} title="Fechar">✕</button>
            </div>
            <p className={ex.modalSub}>{ESPECIAIS[edit.iso] ? `${ESPECIAIS[edit.iso]} · ` : ""}Planeje o dia por período.</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <label className={rt.lbl}>Tema do dia (opcional)</label>
                <input value={edit.title} className={rt.input} placeholder="Ex: Praia, Ceia em família, Dia de descanso"
                  onChange={e => setEdit(p => ({ ...p, title: e.target.value }))} />
              </div>

              <div>
                <label className={rt.lbl}>Atividades</label>
                <div className={fe.editList}>
                  {edit.items.length === 0 && <p className={fe.editEmpty}>Nenhuma atividade ainda.</p>}
                  {PERIODOS.flatMap(per => edit.items.filter(i => i.p === per)).map(i => (
                    <div key={i.id} className={fe.editRow} style={{ "--c": PER[i.p].color }}>
                      <button type="button" className={fe.perTag}
                        onClick={() => setEdit(p => ({ ...p, items: p.items.map(x => x.id === i.id ? { ...x, p: PERIODOS[(PERIODOS.indexOf(x.p) + 1) % 3] } : x) }))}
                        title="Trocar período">{PER[i.p].label}</button>
                      <input value={i.t} className={fe.editInput}
                        onChange={e => setEdit(p => ({ ...p, items: p.items.map(x => x.id === i.id ? { ...x, t: e.target.value } : x) }))} />
                      <button type="button" className={fe.editDel} title="Remover"
                        onClick={() => setEdit(p => ({ ...p, items: p.items.filter(x => x.id !== i.id) }))}>✕</button>
                    </div>
                  ))}
                </div>
                <div className={fe.addLine}>
                  <div className={rt.pick}>
                    {PERIODOS.map(per => (
                      <button key={per} type="button" onClick={() => setEdit(p => ({ ...p, per }))}
                        className={`${rt.pickBtn} ${edit.per === per ? rt.pickOn : ""}`} style={{ "--c": PER[per].color }}>
                        <i />{PER[per].label}
                      </button>
                    ))}
                  </div>
                  <div className={fe.addRow}>
                    <input value={edit.novo} className={rt.input} placeholder="Nova atividade"
                      onChange={e => setEdit(p => ({ ...p, novo: e.target.value }))}
                      onKeyDown={e => e.key === "Enter" && addItemEdit()} autoFocus />
                    <button type="button" className={fe.addBtn} onClick={addItemEdit}>Adicionar</button>
                  </div>
                </div>
              </div>

              <div>
                <label className={rt.lbl}>Anotações</label>
                <textarea value={edit.note} rows={2} className={rt.input} style={{ resize: "vertical" }}
                  placeholder="Endereço, reserva, horário, quem vai…"
                  onChange={e => setEdit(p => ({ ...p, note: e.target.value }))} />
              </div>
            </div>
            <div className={rt.mBtns}>
              <button type="button" onClick={() => setEdit(null)} className={rt.cancel}>Cancelar</button>
              <button type="button" onClick={salvarDia} className={rt.save}>Salvar dia</button>
            </div>
          </div>
        </div>
      )}

      {/* Cabeçalho */}
      <header className={ex.top}>
        <div className={ex.topLeft}>
          <span className={ex.eyebrow}>Rotina · 24 de dezembro a 18 de janeiro</span>
          <h1 className={ex.title}>Férias</h1>
        </div>
        <div className={ex.topRight}>
          <span className={fe.sync} style={falhaSalvar && !salvando ? { color: "#f87171" } : undefined}>{salvando ? "Salvando…" : falhaSalvar ? "Não salvou · tente de novo" : carregou.current && !erro ? "Salvo" : ""}</span>
        </div>
      </header>

      {/* Resumo */}
      <div className={ex.tabs}>
        {[
          { label: contagem.rotulo,   value: contagem.valor,                 hint: contagem.dica, color: ACCENT },
          { label: "Dias planejados", value: `${planejados}/${DIAS.length}`, hint: "com tema ou atividade", color: "#38bdf8" },
          { label: "Atividades",      value: `${feitos}/${todos.length}`,    hint: todos.length ? `${pct}% feitas` : "nenhuma ainda", color: "#a78bfa" },
          { label: "Pendências",      value: String(pendAbertas),           hint: pendAbertas ? "para resolver" : "tudo resolvido", color: "#fbbf24" },
        ].map(s => (
          <div key={s.label} className={ex.tabBox} style={{ "--t": s.color }}>
            <span className={ex.tabLabel}><span className={ex.tabDot} />{s.label}</span>
            <span className={ex.tabValue} style={{ color: s.color }}>{s.value}</span>
            <span className={ex.tabHint}>{s.hint}</span>
          </div>
        ))}
      </div>

      {loading && <div className={ex.loading}>Carregando férias…</div>}
      {erro && !loading && (
        <div className={ex.errorBox}>
          <p><b>Não foi possível carregar.</b> {erro}</p>
          <button onClick={carregar} className={ex.retryBtn}>Tentar novamente</button>
        </div>
      )}

      {!loading && !erro && (
        <div className={ex.layout}>
          <div className={ex.mainArea}>
            {grupos.map((g, gi) => {
              const temHoje = g.dias.includes(hoje);
              const nItens = g.dias.reduce((s, iso) => s + (plano.days[iso]?.items?.length ?? 0), 0);
              return (
                <section key={g.chave} className={ex.listPanel}>
                  <div className={ex.sectionHead}>
                    <span className={ex.sectionDot} style={{ background: temHoje || (antes && gi === 0) ? ACCENT : "rgba(255,255,255,0.3)", boxShadow: temHoje || (antes && gi === 0) ? `0 0 10px ${ACCENT}` : "none" }} />
                    <span className={ex.sectionName}>{g.nome}</span>
                    <span className={ex.sectionCount}>{g.faixa}</span>
                    <span className={ex.sectionTotal}>{nItens ? `${nItens} atividade${nItens > 1 ? "s" : ""}` : ""}</span>
                  </div>
                  {g.dias.map(iso => {
                    const d = isoToDate(iso);
                    const info = dia(iso);
                    const evs = evDoDia(iso);
                    const passado = iso < hoje;
                    const ehHoje = iso === hoje;
                    const fds = d.getDay() === 0 || d.getDay() === 6;
                    const vazio = !info.title && info.items.length === 0 && evs.length === 0 && !ESPECIAIS[iso];
                    const corBarra = ESPECIAIS[iso] ? "#f472b6" : info.items.length ? ACCENT : "rgba(255,255,255,0.12)";
                    return (
                      <div key={iso} className={`${ev.day} ${fe.day} ${passado ? ev.dayPast : ""} ${ehHoje ? fe.dayToday : ""} ${fds ? ev.weekend : ""}`} style={{ "--c": corBarra }}>
                        <div className={ev.date}>
                          <span>{DAY_ABR[d.getDay()]}</span>
                          <b>{d.getDate()}</b>
                          {d.getDate() === 1 || iso === INICIO ? <small className={fe.mes}>{MES_ABR[d.getMonth()]}</small> : null}
                        </div>
                        <button type="button" className={fe.body} onClick={() => abrirDia(iso)} title="Planejar o dia">
                          {(info.title || ESPECIAIS[iso]) && (
                            <span className={fe.headline}>
                              {info.title && <b>{info.title}</b>}
                              {ESPECIAIS[iso] && <span className={ev.holiday}>{ESPECIAIS[iso]}</span>}
                            </span>
                          )}
                          {(info.items.length > 0 || evs.length > 0) && (
                            <span className={ev.items}>
                              {evs.map(e => (
                                <span key={`e${e.sheetRow}`} className={fe.evento}>{e.horario ? `${e.horario} · ` : ""}{e.activity}</span>
                              ))}
                              {PERIODOS.flatMap(per => info.items.filter(i => i.p === per)).map(i => (
                                <span key={i.id} role="checkbox" aria-checked={i.done} tabIndex={0}
                                  className={`${fe.item} ${i.done ? fe.itemDone : ""}`} style={{ "--c": PER[i.p].color }}
                                  onClick={e => { e.stopPropagation(); alternarItem(iso, i.id); }}
                                  onKeyDown={e => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); e.stopPropagation(); alternarItem(iso, i.id); } }}
                                  title={`${PER[i.p].label} · clique para marcar como feito`}>
                                  <i>{i.done ? "✓" : ""}</i>{i.t}
                                </span>
                              ))}
                            </span>
                          )}
                          {info.note && <span className={fe.note}>{info.note}</span>}
                          {vazio && <span className={ev.none}>{passado ? "—" : "livre · toque para planejar"}</span>}
                        </button>
                        <button type="button" className={ev.add} onClick={() => abrirDia(iso)} title="Planejar o dia">+</button>
                      </div>
                    );
                  })}
                </section>
              );
            })}
          </div>

          {/* Lateral */}
          <div className={ex.side}>
            {destaque && (
              <div className={ex.panel} style={{ background: `radial-gradient(120% 90% at 100% 0%, ${ACCENT}22, transparent 65%), linear-gradient(180deg, rgba(255,255,255,0.045), rgba(255,255,255,0.02))`, borderColor: `${ACCENT}55` }}>
                <span className={rt.nowLbl} style={{ color: ACCENT }}><i style={{ background: ACCENT }} />{durante ? "Hoje" : "Primeiro dia"}</span>
                <div className={rt.nowName}>{destaque.title || fmtLongo(destaqueIso)}</div>
                <div className={rt.nowMeta}>{destaque.title ? fmtLongo(destaqueIso) : ESPECIAIS[destaqueIso] ?? "Nada planejado ainda"}</div>
                <div className={fe.periodos}>
                  {PERIODOS.map(per => {
                    const its = destaque.items.filter(i => i.p === per);
                    return (
                      <div key={per} className={fe.periodo} style={{ "--c": PER[per].color }}>
                        <span>{PER[per].label}</span>
                        {its.length ? its.map(i => <b key={i.id} className={i.done ? fe.riscado : ""}>{i.t}</b>) : <em>livre</em>}
                      </div>
                    );
                  })}
                </div>
                <button type="button" className={fe.linkBtn} onClick={() => abrirDia(destaqueIso)}>Planejar este dia →</button>
              </div>
            )}

            <div className={ex.panel}>
              <div className={ex.panelTitle}>Andamento</div>
              <div className={ex.ringPanel}>
                <Ring pct={pct} color={ACCENT} size={88} stroke={9}>
                  <span className={ex.ringPct}>{pct}%</span>
                </Ring>
                <div className={ex.ringInfo}>
                  <span className={ex.bigValue}>{feitos}<span style={{ fontSize: 15, color: "rgba(255,255,255,0.4)" }}>/{todos.length}</span></span>
                  <span className={ex.ringSub}>atividades feitas</span>
                </div>
              </div>
            </div>

            <div className={ex.panel}>
              <div className={ex.panelTitle}>Pendências antes e durante</div>
              <div className={fe.pendList}>
                {plano.pend.length === 0 && <p className={fe.editEmpty}>Reservas, compras, malas… anote aqui.</p>}
                {[...plano.pend].sort((a, b) => a.done - b.done).map(x => (
                  <div key={x.id} className={`${fe.pend} ${x.done ? fe.pendDone : ""}`}>
                    <button type="button" className={fe.pendCheck} onClick={() => alternarPend(x.id)} aria-label={x.done ? "Desmarcar" : "Marcar como feita"}>{x.done ? "✓" : ""}</button>
                    <span>{x.text}</span>
                    <button type="button" className={fe.editDel} onClick={() => removerPend(x.id)} title="Remover">✕</button>
                  </div>
                ))}
              </div>
              <div className={fe.addRow} style={{ marginTop: 10 }}>
                <input value={novaPend} className={rt.input} placeholder="Nova pendência"
                  onChange={e => setNovaPend(e.target.value)} onKeyDown={e => e.key === "Enter" && addPend()} />
                <button type="button" className={fe.addBtn} onClick={addPend}>+</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
