"use client";
// Rotina > Eventos — visual no padrão do redesign.
import { useState, useEffect, useCallback } from "react";
import Navigation from "@/components/ui/Navigation";
import ModuleHeader from "@/components/ui/ModuleHeader";
import ex from "../../finance/expenses/Expenses.module.css";
import rt from "../RoutineDay.module.css";
import ev from "./Events.module.css";
import AnoView from "./AnoView";
import { MES_ABR, toISO, isoToDate, addDays, diffDias, periodo, getHolidays, folgasLongas } from "@/lib/eventosCalendario";
import { TIPO_OPTIONS, HOLIDAY_COLOR, tipoColor } from "./tipos";

// ── Helpers de data ──────────────────────────────────────────────────────────
const DAY_ABR = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
function startOfWeek(d) { // segunda-feira
  const r = new Date(d); r.setHours(0,0,0,0);
  const dow = r.getDay(); // 0=dom
  r.setDate(r.getDate() - (dow === 0 ? 6 : dow - 1));
  return r;
}
function emDias(n) { return n < 0 ? "agora" : n === 0 ? "hoje" : n === 1 ? "amanhã" : `em ${n} dias`; }

function fmtHora(h) {
  if (!h) return null;
  const m = h.match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return h;
  return `${m[1]}h${m[2] !== "00" ? m[2] : ""}`;
}

const isoParaBR = iso => iso ? iso.split("-").reverse().join("/") : "";
const FORM_VAZIO = { evento:"", tipo:"", horario:"", data:"", dataFim:"", lugar:"", nota:"", ideia:false };

// Link do campo "lugar": abre direto se for um endereço da internet; senão, procura no mapa
function lugarHref(lugar) {
  const l = lugar.trim();
  if (/^https?:\/\//i.test(l)) return l;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(l)}`;
}

// ─────────────────────────────────────────────────────────────────────────────
export default function EventosPage() {
  const [events,  setEvents]  = useState([]);
  const [ideias,  setIdeias]  = useState([]);   // lista "Quero fazer" (sem data)
  const [loading, setLoading] = useState(true);
  const [erro,    setErro]    = useState(null);
  const [modal,   setModal]   = useState(null);
  const [form,    setForm]    = useState(FORM_VAZIO);
  const [formErro, setFormErro] = useState(null);
  const [confirma, setConfirma] = useState(false); // segundo toque para excluir
  const [saving,  setSaving]  = useState(false);
  const [toast,   setToast]   = useState(null);
  const [tab,     setTab]     = useState("ano"); // "ano" | "agenda" | "feriados"
  // Em dezembro já abre no ano que vem, que é o que se está planejando
  const [ano,     setAno]     = useState(() => { const d = new Date(); return d.getFullYear() + (d.getMonth() === 11 ? 1 : 0); });

  function showToast(msg) { setToast(msg); setTimeout(()=>setToast(null), 2500); }

  const reload = useCallback(async () => {
    try {
      const d = await fetch("/api/routine?agenda=1", { cache:"no-store" }).then(r => r.json());
      if (!d.ok) throw new Error(d.error);
      setEvents(d.events);
      setIdeias(d.ideias ?? []);
      setErro(null);
    } catch { setErro("Não consegui carregar os eventos."); }
    finally { setLoading(false); }
  }, []);

  useEffect(()=>{ reload(); }, [reload]);

  // ── Janela ─────────────────────────────────────────────────────────────────
  function abrir(dados, info) {
    setForm({ ...FORM_VAZIO, ...dados });
    setFormErro(null); setConfirma(false);
    setModal(info);
  }
  // iso/fim opcionais: sem eles, começa em hoje
  function openAdd(iso, fim) { abrir({ data: iso || toISO(new Date()), dataFim: fim && fim !== iso ? fim : "" }, { editMode:false }); }
  function openAddIdeia()    { abrir({ ideia: true }, { editMode:false }); }
  function openEdit(evt) {
    abrir({
      evento: evt.activity, tipo: evt.tipo ?? "", horario: evt.horario ?? "", lugar: evt.lugar ?? "", nota: evt.nota ?? "",
      data: evt.date ?? "", dataFim: evt.dateEnd && evt.dateEnd !== evt.date ? evt.dateEnd : "", ideia: !evt.date,
    }, { editMode:true, sheetRow: evt.sheetRow, original: evt.activity, eraIdeia: !evt.date });
  }

  async function enviar(method, body) {
    const res = await fetch("/api/routine/events", { method, headers:{"Content-Type":"application/json"}, body: JSON.stringify(body) });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.ok) throw new Error(j.error || "Não consegui salvar. Tente de novo.");
  }

  async function handleSave() {
    if (saving) return;
    if (!form.evento.trim()) return setFormErro("Dê um nome.");
    if (!form.ideia && !form.data) return setFormErro("Escolha a data de início.");
    if (!form.ideia && form.dataFim && form.dataFim < form.data) return setFormErro("A data final vem antes da inicial.");
    setSaving(true); setFormErro(null);
    try {
      const body = {
        evento: form.evento.trim(), tipo: form.tipo, lugar: form.lugar, nota: form.nota,
        data:    form.ideia ? "" : isoParaBR(form.data),
        dataFim: form.ideia ? "" : isoParaBR(form.dataFim),
        horario: form.ideia ? "" : form.horario,
      };
      if (modal.editMode) await enviar("PUT", { ...body, sheetRow: modal.sheetRow, original: modal.original });
      else                await enviar("POST", body);
      showToast(modal.eraIdeia && !form.ideia ? "✓ Foi para o calendário" : modal.editMode ? "✓ Salvo" : form.ideia ? "✓ Ideia guardada" : "✓ Evento adicionado");
      setModal(null);
      await reload();
    } catch (e) { setFormErro(e.message); }
    finally { setSaving(false); }
  }

  async function handleDelete() {
    if (saving) return;
    if (!confirma) return setConfirma(true);
    setSaving(true); setFormErro(null);
    try {
      await enviar("DELETE", { sheetRow: modal.sheetRow, original: modal.original });
      showToast(`🗑 ${modal.original} removido`);
      setModal(null);
      await reload();
    } catch (e) { setFormErro(e.message); setConfirma(false); }
    finally { setSaving(false); }
  }

  // ── Dados derivados ────────────────────────────────────────────────────────
  const today = new Date(); today.setHours(0,0,0,0);
  const todayISO = toISO(today);
  const holidayMap = { ...getHolidays(today.getFullYear()), ...getHolidays(today.getFullYear()+1) };

  const eventsByDate = {};
  for (const e of events) {
    // Evento de vários dias aparece em cada um deles
    const dias = Math.min(diffDias(e.date, e.dateEnd), 365);
    for (let i = 0; i <= dias; i++) {
      const iso = toISO(addDays(isoToDate(e.date), i));
      (eventsByDate[iso] ??= []).push(dias ? { ...e, parte: `${i + 1}/${dias + 1}` } : e);
    }
  }

  // Agenda: 12 semanas a partir desta
  const weeks = [];
  const weekStart = startOfWeek(today);
  for (let w = 0; w < 12; w++) {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(weekStart, w * 7 + i);
      const iso = toISO(d);
      days.push({ date: d, iso, holiday: holidayMap[iso] ?? null, events: eventsByDate[iso] ?? [] });
    }
    const hasContent = days.some(d => d.holiday || d.events.length > 0 || d.iso >= todayISO);
    if (w === 0 || hasContent) weeks.push({ label: weekLabel(days[0].date, days[6].date), days, count: new Set(days.flatMap(d => d.events.map(e => e.sheetRow))).size });
  }
  function weekLabel(mon, sun) {
    if (mon.getMonth() === sun.getMonth()) return `${mon.getDate()}–${sun.getDate()} ${MES_ABR[mon.getMonth()]}`;
    return `${mon.getDate()} ${MES_ABR[mon.getMonth()]} – ${sun.getDate()} ${MES_ABR[sun.getMonth()]}`;
  }

  const futureHolidays = Object.entries(holidayMap)
    .filter(([iso]) => iso >= todayISO)
    .sort(([a],[b]) => a.localeCompare(b))
    .map(([iso, name]) => {
      const date = isoToDate(iso);
      return { iso, name, date, diff: Math.round((date - today) / 86400000) };
    });

  // Próximos eventos (a partir de hoje)
  const upcoming = events
    .filter(e => e.dateEnd >= todayISO)
    .sort((a, b) => a.date.localeCompare(b.date) || String(a.horario ?? "").localeCompare(String(b.horario ?? "")))
    .map(e => ({ ...e, d: isoToDate(e.date), diff: Math.round((isoToDate(e.date) - today) / 86400000) }));
  const semana   = upcoming.filter(e => e.diff < 7).length;
  const em30     = upcoming.filter(e => e.diff < 30).length;
  const proxEv   = upcoming[0];
  const proxFer  = futureHolidays[0];

  // Números da visão Ano
  const doAno       = events.filter(e => e.date <= `${ano}-12-31` && e.dateEnd >= `${ano}-01-01`);
  const folgas      = folgasLongas(ano).filter(f => f.fim >= todayISO)
    .map(f => ({ ...f, livre: !events.some(e => e.date <= f.fim && e.dateEnd >= f.ini) }));
  const folgasLivres = folgas.filter(f => f.livre);
  const cards = tab === "ano" ? [
    { label: "Próximo evento", value: proxEv ? emDias(proxEv.diff) : "—", color: "#38bdf8", hint: proxEv ? proxEv.activity : "nada marcado" },
    { label: `Marcados em ${ano}`, value: String(doAno.length), color: "#a78bfa", hint: doAno.length === 1 ? "evento no ano" : "eventos no ano" },
    { label: "Folgas livres", value: String(folgasLivres.length), color: HOLIDAY_COLOR, hint: folgasLivres[0] ? `próxima: ${folgasLivres[0].nome}` : "nenhuma sem plano" },
    { label: "Quero fazer", value: String(ideias.length), color: "#34d399", hint: ideias.length === 1 ? "ideia sem data" : "ideias sem data" },
  ] : [
    { label: "Próximo evento",  value: proxEv ? emDias(proxEv.diff) : "—", color: "#38bdf8", hint: proxEv ? proxEv.activity : "nada marcado" },
    { label: "Nesta semana",    value: String(semana), color: "#a78bfa", hint: semana === 1 ? "evento nos próximos 7 dias" : "eventos nos próximos 7 dias" },
    { label: "Próximos 30 dias", value: String(em30),  color: "#34d399", hint: "eventos marcados" },
    { label: "Próximo feriado", value: proxFer ? emDias(proxFer.diff) : "—", color: HOLIDAY_COLOR, hint: proxFer ? proxFer.name : "" },
  ];

  return (
    <div className={ex.page} style={{ background: "radial-gradient(50% 35% at 85% 0%, rgba(56,189,248,0.10), transparent 70%), #07080c" }}>
      <ModuleHeader title="Eventos" hideOnDesktop />
      <Navigation />

      {toast && <div className={ex.toast}>{toast}</div>}

      {/* Janela de evento */}
      {modal && (
        <div className={ex.overlay} onClick={() => setModal(null)}>
          <div className={`${ex.modal} ${ev.janela}`} onClick={e => e.stopPropagation()}>
            <div className={ex.modalTop}>
              <h3 className={ex.modalTitle}>{modal.editMode ? (modal.eraIdeia ? "Editar ideia" : "Editar evento") : form.ideia ? "Nova ideia" : "Novo evento"}</h3>
              <button type="button" className={ex.closeBtn} onClick={() => setModal(null)} title="Fechar">✕</button>
            </div>
            <p className={ex.modalSub}>{form.ideia ? "Sem data por enquanto. Quando decidir, é só marcar no calendário." : modal.eraIdeia ? "Escolha a data e salve para ir ao calendário." : modal.editMode ? "Altere o que precisar e salve." : "Adicione um compromisso ao calendário."}</p>
            <div className={ex.segment}>
              {[[false, "No calendário"], [true, "Quero fazer (sem data)"]].map(([k, l]) => (
                <button key={l} type="button" aria-pressed={form.ideia === k} className={`${ex.segBtn} ${form.ideia === k ? ex.segActive : ""}`}
                  onClick={() => { setForm(p => ({ ...p, ideia: k })); setFormErro(null); }}>{l}</button>
              ))}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <div>
                <label className={rt.lbl}>Evento</label>
                <input autoFocus={!modal.editMode} value={form.evento} className={rt.input}
                  onChange={e => setForm(p => ({ ...p, evento: e.target.value }))}
                  onKeyDown={e => e.key === "Enter" && handleSave()}
                  placeholder={form.ideia ? "Ex: Restaurante que indicaram, trilha…" : "Ex: Viagem para a praia, jantar…"} />
              </div>
              {!form.ideia && (
                <div className={ev.datas}>
                  <div>
                    <label className={rt.lbl} htmlFor="ev-ini">Começa</label>
                    <input id="ev-ini" type="date" value={form.data} onChange={e => setForm(p => ({ ...p, data: e.target.value }))} className={rt.input} />
                  </div>
                  <div>
                    <label className={rt.lbl} htmlFor="ev-fim">Termina (opcional)</label>
                    <input id="ev-fim" type="date" min={form.data || undefined} value={form.dataFim} onChange={e => setForm(p => ({ ...p, dataFim: e.target.value }))} className={rt.input} />
                  </div>
                  <div>
                    <label className={rt.lbl} htmlFor="ev-hora">Horário (opcional)</label>
                    <input id="ev-hora" type="time" value={form.horario} onChange={e => setForm(p => ({ ...p, horario: e.target.value }))} className={rt.input} />
                  </div>
                </div>
              )}
              <div>
                <label className={rt.lbl}>Tipo</label>
                <div className={rt.pick}>
                  {TIPO_OPTIONS.map(t => (
                    <button key={t} type="button" onClick={() => setForm(p => ({ ...p, tipo: p.tipo === t ? "" : t }))}
                      className={`${rt.pickBtn} ${form.tipo === t ? rt.pickOn : ""}`} style={{ "--c": tipoColor(t), textTransform: "capitalize" }}>
                      <i />{t}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className={`${rt.lbl} ${ev.lblLink}`} htmlFor="ev-lugar">
                  Lugar ou link (opcional)
                  {form.lugar.trim() && <a href={lugarHref(form.lugar)} target="_blank" rel="noopener noreferrer">{/^https?:/i.test(form.lugar.trim()) ? "Abrir link ↗" : "Ver no mapa ↗"}</a>}
                </label>
                <input id="ev-lugar" value={form.lugar} className={rt.input} placeholder="Endereço, cidade ou site"
                  onChange={e => setForm(p => ({ ...p, lugar: e.target.value }))} />
              </div>
              <div>
                <label className={rt.lbl} htmlFor="ev-nota">Observação (opcional)</label>
                <textarea id="ev-nota" rows={2} value={form.nota} className={`${rt.input} ${ev.nota}`} placeholder="Quem vai, o que reservar…"
                  onChange={e => setForm(p => ({ ...p, nota: e.target.value }))} />
              </div>
              {formErro && <p className={ev.formErro} role="alert">{formErro}</p>}
            </div>
            <div className={rt.mBtns}>
              {modal.editMode && <button type="button" onClick={handleDelete} disabled={saving} className={rt.del}>{confirma ? "Excluir mesmo?" : "Excluir"}</button>}
              <button type="button" onClick={() => setModal(null)} className={rt.cancel}>Cancelar</button>
              <button type="button" onClick={handleSave} disabled={saving} className={rt.save}>
                {saving ? "Salvando…" : modal.editMode ? "Salvar" : "Adicionar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cabeçalho */}
      <header className={ex.top}>
        <div className={ex.topLeft}>
          <span className={ex.eyebrow}>Rotina · {today.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}</span>
          <h1 className={ex.title}>Eventos</h1>
        </div>
        <div className={ex.topRight}>
          <div className={`${rt.switch} ${ev.abas}`}>
            {[["ano","Ano"],["agenda","Agenda"],["feriados","Feriados"]].map(([k, l]) => (
              <button key={k} className={tab === k ? rt.on : ""} onClick={() => setTab(k)}>{l}</button>
            ))}
          </div>
          <button className={ex.primaryBtn} onClick={() => openAdd()}><span className={ex.plus}>+</span> <span>Novo<span className={ev.soDesk}> evento</span></span></button>
        </div>
      </header>

      {/* Big numbers */}
      <div className={ex.tabs}>
        {cards.map(s => (
          <div key={s.label} className={ex.tabBox} style={{ "--t": s.color }}>
            <span className={ex.tabLabel}><span className={ex.tabDot} />{s.label}</span>
            <span className={ex.tabValue} style={{ color: s.color }}>{s.value}</span>
            <span className={ex.tabHint} style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{s.hint}</span>
          </div>
        ))}
      </div>

      {loading && <div className={ex.loading}>Carregando…</div>}
      {erro && <div className={ex.errorBox}><span>{erro}</span><button className={ex.retryBtn} onClick={reload}>Tentar de novo</button></div>}

      {/* ── Ano ── */}
      {!loading && tab === "ano" && (
        <AnoView ano={ano} setAno={setAno} events={events} ideias={ideias} folgas={folgas} todayISO={todayISO}
          onEdit={openEdit} onAdd={openAdd} onAddIdeia={openAddIdeia} />
      )}

      {/* ── Agenda ── */}
      {!loading && tab === "agenda" && (
        <div className={ex.layout}>
          <div className={ex.mainArea}>
            {weeks.map((week, wi) => (
              <section key={wi} className={ex.listPanel}>
                <div className={ex.sectionHead}>
                  <span className={ex.sectionDot} style={{ background: wi === 0 ? "#38bdf8" : "rgba(255,255,255,0.3)", boxShadow: wi === 0 ? "0 0 10px #38bdf8" : "none" }} />
                  <span className={ex.sectionName}>{wi === 0 ? "Esta semana" : week.label}</span>
                  {wi === 0 && <span className={ex.sectionCount}>{week.label}</span>}
                  <span className={ex.sectionTotal}>{week.count ? `${week.count} evento${week.count > 1 ? "s" : ""}` : ""}</span>
                </div>
                {week.days.map(({ date, iso, holiday, events: evs }) => {
                  const isToday   = iso === todayISO;
                  const isPast    = iso < todayISO;
                  const isWeekend = date.getDay() === 0 || date.getDay() === 6;
                  const empty     = !holiday && evs.length === 0;
                  const c = holiday ? HOLIDAY_COLOR : evs.length ? tipoColor(evs[0].tipo) : isToday ? "#38bdf8" : "rgba(255,255,255,0.08)";
                  return (
                    <div key={iso} style={{ "--c": c }}
                      className={`${ev.day} ${isToday ? ev.dayToday : ""} ${isPast && !isToday ? ev.dayPast : ""} ${isWeekend ? ev.weekend : ""} ${empty ? ev.dayEmpty : ""}`}>
                      <div className={ev.date}>
                        <span>{isToday ? "Hoje" : DAY_ABR[date.getDay()]}</span>
                        <b>{date.getDate()}</b>
                      </div>
                      <div className={ev.items}>
                        {holiday && <span className={ev.holiday}>🎉 {holiday}</span>}
                        {evs.map(e => (
                          <button key={e.sheetRow} className={ev.chip} style={{ "--c": tipoColor(e.tipo) }} onClick={() => openEdit(e)} title="Editar">
                            <i />{e.horario && <em>{fmtHora(e.horario)}</em>}<b>{e.activity}</b>{e.parte && <em>{e.parte}</em>}
                          </button>
                        ))}
                        {empty && !isPast && <span className={ev.none}>livre</span>}
                      </div>
                      {!isPast ? <button className={ev.add} onClick={() => openAdd(iso)} title="Adicionar evento neste dia">+</button> : <span />}
                    </div>
                  );
                })}
              </section>
            ))}
          </div>

          {/* Lateral: próximos eventos e feriados */}
          <div className={ex.side}>
            <div className={ex.panel}>
              <div className={ex.panelTitle}>Próximos eventos</div>
              {upcoming.length === 0 ? <p className={ex.empty} style={{ padding: "16px 0" }}>Nada marcado.</p> : (
                <div className={ev.next}>
                  {upcoming.slice(0, 6).map(e => (
                    <button key={e.sheetRow} className={ev.nextRow} style={{ "--c": tipoColor(e.tipo) }} onClick={() => openEdit(e)}>
                      <span className={ev.nextDate}><b>{e.d.getDate()}</b><span>{MES_ABR[e.d.getMonth()]}</span></span>
                      <span className={ev.nextName}>
                        <b>{e.activity}</b>
                        <small>{e.dateEnd !== e.date ? `${periodo(e.date, e.dateEnd)}${e.date.slice(0, 7) === e.dateEnd.slice(0, 7) ? ` ${MES_ABR[e.d.getMonth()]}` : ""}` : DAY_ABR[e.d.getDay()]}{e.horario ? ` · ${fmtHora(e.horario)}` : ""}{e.tipo ? ` · ${e.tipo}` : ""}</small>
                      </span>
                      <span className={ev.nextIn}>{emDias(e.diff)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className={ex.panel}>
              <div className={ex.panelTitle}>Próximos feriados</div>
              <div className={ev.next}>
                {futureHolidays.slice(0, 4).map(h => (
                  <div key={h.iso} className={ev.nextRow} style={{ "--c": HOLIDAY_COLOR, cursor: "default" }}>
                    <span className={ev.nextDate}><b>{h.date.getDate()}</b><span>{MES_ABR[h.date.getMonth()]}</span></span>
                    <span className={ev.nextName}><b>{h.name}</b><small>{h.date.toLocaleDateString("pt-BR", { weekday: "long" })}</small></span>
                    <span className={ev.nextIn}>{emDias(h.diff)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Feriados ── */}
      {!loading && tab === "feriados" && (
        <div className={ex.layout} style={{ gridTemplateColumns: "1fr" }}>
          <section className={ex.listPanel}>
            <div className={ex.sectionHead}>
              <span className={ex.sectionDot} style={{ background: HOLIDAY_COLOR, boxShadow: `0 0 10px ${HOLIDAY_COLOR}` }} />
              <span className={ex.sectionName}>Feriados em São Paulo</span>
              <span className={ex.sectionCount}>{futureHolidays.length}</span>
            </div>
            {futureHolidays.map(h => (
              <div key={h.iso} className={`${ev.holRow} ${h.diff <= 7 ? ev.holSoon : ""}`}>
                <span className={ev.nextDate} style={{ "--c": HOLIDAY_COLOR }}><b>{h.date.getDate()}</b><span>{MES_ABR[h.date.getMonth()]}</span></span>
                <span className={ev.nextName}>
                  <b>{h.name}</b>
                  <small>{h.date.toLocaleDateString("pt-BR", { weekday: "long" })} · {h.date.getFullYear()}</small>
                </span>
                <span className={ev.nextIn} style={h.diff <= 7 ? { color: HOLIDAY_COLOR } : undefined}>{emDias(h.diff)}</span>
              </div>
            ))}
          </section>
        </div>
      )}
    </div>
  );
}
