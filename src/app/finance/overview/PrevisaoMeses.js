"use client";
// Evolução de Obras mês a mês, abaixo do gráfico: faixa de ponta a ponta no computador, lista no celular.
import { useState } from "react";
import s from "./PrevisaoMeses.module.css";

const nomeMes = mes => mes.charAt(0).toUpperCase() + mes.slice(1);
const LS_FECHADA = "financeiro_previsao_fechada"; // lembra a escolha neste aparelho
const STATUS = { salvando: "Salvando...", salvo: "Salvo", erro: "Não salvou, tente de novo" };

const numero = v => (Number(v) || 0).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

// "1.100" e "1100" → 1100; "850,50" e "850.5" → 850.5 (ponto seguido de 3 dígitos é milhar)
function lerNumero(texto) {
  const n = Number(texto.replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export default function PrevisaoMeses({ fmt, hidden, meses, evolucao, evolucaoHoje, onEditar, status }) {
  const [aberta, setAberta] = useState(() => {
    try { return localStorage.getItem(LS_FECHADA) !== "1"; } catch { return true; }
  });
  const [digitando, setDigitando] = useState(null); // { chave, texto } do campo em edição

  function alternar() {
    try { localStorage.setItem(LS_FECHADA, aberta ? "1" : "0"); } catch {}
    setAberta(!aberta);
  }

  function digitar(chave, bruto) {
    const texto = bruto.replace(/[^\d.,]/g, "");
    setDigitando({ chave, texto });
    const valor = lerNumero(texto);
    if (valor !== null) onEditar(chave, valor);
  }

  if (!meses.length) return null;
  return (
    <div className={s.caixa}>
      <div className={s.topo}>
        <button type="button" className={s.abre} aria-expanded={aberta} aria-controls="previsao-meses" onClick={alternar}>
          Evolução de obras
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        <span className={`${s.status} ${status === "erro" ? s.negativo : ""}`} role="status">{STATUS[status] ?? ""}</span>
      </div>
      <ul id="previsao-meses" className={s.meses} style={{ "--n": meses.length }} hidden={!aberta}>
        {meses.map(m => {
          const valor    = evolucao[m.chave];
          const editavel = valor !== undefined;
          return (
            <li key={m.chave} className={s.mes}>
              <span className={s.nome}>{nomeMes(m.mes)}</span>
              {editavel && !hidden ? (
                <label className={s.campo}>
                  <span aria-hidden="true">R$</span>
                  <input type="text" inputMode="decimal" autoComplete="off"
                    value={digitando?.chave === m.chave ? digitando.texto : numero(valor)}
                    aria-label={`Evolução de obras em ${m.mes}, em reais`}
                    onFocus={e => e.target.select()}
                    onBlur={() => setDigitando(null)}
                    onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
                    onChange={e => digitar(m.chave, e.target.value)} />
                </label>
              ) : (
                <span className={`${s.campo} ${s.fixo}`} title={editavel ? undefined : "Vem da aba Gastos"}>
                  {hidden ? fmt(editavel ? Number(valor) : evolucaoHoje) : <><span>R$</span><b>{numero(editavel ? valor : evolucaoHoje)}</b></>}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
