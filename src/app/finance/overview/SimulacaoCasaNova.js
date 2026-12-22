"use client";
// Simulação da Evolução de Obras (Casa Nova) dentro do painel de projeção: liga/desliga, resumo e tabela editável.
import { useState } from "react";
import s from "./SimulacaoCasaNova.module.css";

const MESES = ["Jan","Fev","Mar","Abr","Mai","Jun","Jul","Ago","Set","Out","Nov","Dez"];
const rotulo = mes => { const [m, a] = mes.split("/"); return `${MESES[Number(m) - 1]}/${a.slice(2)}`; };

export default function SimulacaoCasaNova({ fmt, hidden, meses, ligada, onLigar, onEditar, alterada, onSalvar, onDescartar, salvando, fim }) {
  const [aberta, setAberta] = useState(alterada);
  if (!meses.length) return null;

  return (
    <div className={s.caixa}>
      <div className={s.topo}>
        <label className={s.liga}>
          <input type="checkbox" checked={ligada} onChange={e => onLigar(e.target.checked)} />
          Simular Evolução de Obras
        </label>
        <button type="button" className={s.abrir} aria-expanded={aberta} onClick={() => setAberta(a => !a)}>
          {aberta ? "Fechar valores" : "Ver e mudar valores"}
        </button>
      </div>

      {ligada && fim && (
        <p className={s.resumo}>
          Em {fim.mes}: <b>{fmt(fim.com)}</b> com a simulação, <b>{fmt(fim.sem)}</b> com o valor de hoje.
        </p>
      )}

      {aberta && (
        <>
          <div className={s.tabela}>
            {meses.map(m => (
              <div key={m.mes} className={s.linha}>
                <span>{rotulo(m.mes)}</span>
                {hidden
                  ? <span className={s.valor}>{fmt(0)}</span>
                  : <input type="number" min="0" step="any" inputMode="decimal" aria-label={`Evolução de obras em ${rotulo(m.mes)}`}
                      className={s.campo} value={m.evolucao} onChange={e => onEditar(m.mes, e.target.value)} />}
              </div>
            ))}
          </div>
          {alterada && (
            <div className={s.acoes}>
              <button type="button" className={s.abrir} onClick={onDescartar} disabled={salvando}>Descartar</button>
              <button type="button" className={s.salvar} onClick={onSalvar} disabled={salvando}>{salvando ? "Salvando..." : "Salvar valores"}</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
