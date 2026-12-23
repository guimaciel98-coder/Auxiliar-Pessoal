"use client";
// Rotina > Eventos > Ano — os 12 meses numa tela, folgas longas e a lista "Quero fazer".
import { useState } from "react";
import ex from "../../finance/expenses/Expenses.module.css";
import ev from "./Events.module.css";
import { MESES, periodo, getHolidays, isoToDate } from "@/lib/eventosCalendario";
import { TIPO_OPTIONS, HOLIDAY_COLOR, tipoColor } from "./tipos";

const p2 = n => String(n).padStart(2, "0");
const tipoDe = e => (e.tipo || "outro").toLowerCase();

export default function AnoView({ ano, setAno, events, ideias, folgas, todayISO, onEdit, onAdd, onAddIdeia }) {
  const [filtro, setFiltro]     = useState(null);   // tipo escolhido, ou null = todos
  const [passados, setPassados] = useState(false);  // celular: mostrar meses que já passaram

  const doAno = events.filter(e => e.date <= `${ano}-12-31` && e.dateEnd >= `${ano}-01-01`);
  // Só oferece os tipos que existem no ano ou na lista de ideias
  const usados = new Set([...doAno, ...ideias].map(tipoDe));
  const tipos  = [...TIPO_OPTIONS.filter(t => usados.has(t)), ...[...usados].filter(t => !TIPO_OPTIONS.includes(t))];
  const ativo  = filtro && usados.has(filtro) ? filtro : null;
  const passa  = e => !ativo || tipoDe(e) === ativo;

  const feriados = Object.entries(getHolidays(ano));
  const mesHoje  = todayISO.slice(0, 7);

  const meses = MESES.map((nome, i) => {
    const chave = `${ano}-${p2(i + 1)}`, ini = `${chave}-01`, fim = `${chave}-31`;
    const evs = doAno.filter(e => passa(e) && e.date <= fim && e.dateEnd >= ini);
    const fol = ativo ? [] : folgas.filter(f => f.ini <= fim && f.fim >= ini);
    // Feriado solto no meio da semana, que não vira folga longa
    const fer = ativo ? [] : feriados.filter(([iso]) => iso.startsWith(chave) && iso >= todayISO
      && ![0, 6].includes(isoToDate(iso).getDay()) && !folgas.some(f => iso >= f.ini && iso <= f.fim));
    const itens = [
      ...evs.map(e => ({ k: `e${e.sheetRow}`, ini: e.date, e })),
      ...fol.map(f => ({ k: `f${f.ini}`, ini: f.ini, f })),
      ...fer.map(([iso, n]) => ({ k: `h${iso}`, ini: iso, h: n })),
    ].sort((a, b) => a.ini.localeCompare(b.ini) || (a.e ? -1 : 1));
    return { nome, chave, itens, qtd: evs.length, passou: chave < mesHoje, atual: chave === mesHoje };
  });
  const temPassados = meses.some(m => m.passou);

  return (
    <div className={`${ex.layout} ${ev.anoLayout}`}>
      <div className={ex.mainArea}>
        <div className={ev.anoBar}>
          <div className={ev.anoNav}>
            <button type="button" onClick={() => setAno(ano - 1)} aria-label={`Ver ${ano - 1}`}>‹</button>
            <b>{ano}</b>
            <button type="button" onClick={() => setAno(ano + 1)} aria-label={`Ver ${ano + 1}`}>›</button>
          </div>
          {tipos.length > 1 && (
            <div className={ev.filtros}>
              <button type="button" aria-pressed={!ativo} className={`${ev.filtro} ${!ativo ? ev.filtroOn : ""}`} style={{ "--c": "#fff" }} onClick={() => setFiltro(null)}>Todos</button>
              {tipos.map(t => (
                <button key={t} type="button" aria-pressed={ativo === t} className={`${ev.filtro} ${ativo === t ? ev.filtroOn : ""}`} style={{ "--c": tipoColor(t) }}
                  onClick={() => setFiltro(ativo === t ? null : t)}><i />{t}</button>
              ))}
            </div>
          )}
        </div>

        {temPassados && (
          <button type="button" className={ev.verPassados} onClick={() => setPassados(v => !v)}>
            {passados ? "Esconder meses que já passaram" : "Mostrar meses que já passaram"}
          </button>
        )}

        <div className={ev.meses}>
          {meses.map((m, i) => (
            <section key={m.chave} className={`${ev.mes} ${m.passou ? ev.mesPassou : ""} ${m.passou && !passados ? ev.mesOculto : ""} ${m.atual ? ev.mesAtual : ""}`}>
              <header>
                <h3>{m.nome}</h3>
                {m.qtd > 0 && <span>{m.qtd}</span>}
                <button type="button" className={ev.add} title={`Adicionar evento em ${m.nome.toLowerCase()}`} aria-label={`Adicionar evento em ${m.nome.toLowerCase()}`}
                  onClick={() => onAdd(m.atual ? todayISO : `${ano}-${p2(i + 1)}-01`)}>+</button>
              </header>
              {m.itens.map(({ k, ini, e, f, h }) => e ? (
                <button key={k} type="button" className={ev.item} style={{ "--c": tipoColor(e.tipo) }} onClick={() => onEdit(e)}
                  title={[e.activity, e.lugar, e.nota].filter(Boolean).join(" · ")}>
                  <em>{periodo(e.date, e.dateEnd)}</em><b>{e.activity}</b>
                </button>
              ) : f ? (
                <button key={k} type="button" className={`${ev.item} ${ev.folga} ${f.livre ? "" : ev.folgaUsada}`} style={{ "--c": HOLIDAY_COLOR }} onClick={() => onAdd(f.ini, f.fim)}
                  title={`${f.nome}: ${f.dias} dias${f.ponte ? `, emendando dia ${isoToDate(f.ponte).getDate()}` : ""}. Toque para planejar algo.`}>
                  <em>{periodo(f.ini, f.fim)}</em>
                  <span><b>{f.nome}</b><small>{f.dias} dias{f.ponte ? " com ponte" : ""}{f.livre ? "" : " · com plano"}</small></span>
                </button>
              ) : (
                <div key={k} className={ev.feriado}><em>{periodo(ini)}</em><span>{h}</span></div>
              ))}
              {m.itens.length === 0 && <p className={ev.none}>livre</p>}
            </section>
          ))}
        </div>
      </div>

      <div className={`${ex.side} ${ev.anoSide}`}>
        <div className={ex.panel}>
          <div className={ev.ideiasTopo}>
            <div className={ex.panelTitle}>Quero fazer</div>
            <button type="button" className={ev.novaIdeia} onClick={onAddIdeia}>+ Nova ideia</button>
          </div>
          {ideias.length === 0
            ? <p className={ev.ideiasVazio}>Guarde aqui o que dá vontade de fazer, mesmo sem data: um restaurante, um passeio, uma viagem.</p>
            : (
              <div className={ev.ideias}>
                {ideias.filter(passa).map(e => (
                  <button key={e.sheetRow} type="button" className={ev.ideia} style={{ "--c": tipoColor(e.tipo) }} onClick={() => onEdit(e)}>
                    <i /><span><b>{e.activity}</b>{(e.lugar || e.nota) && <small>{e.lugar || e.nota}</small>}</span>
                  </button>
                ))}
                {!ideias.some(passa) && <p className={ev.ideiasVazio}>Nenhuma ideia deste tipo.</p>}
              </div>
            )}
        </div>
      </div>
    </div>
  );
}
