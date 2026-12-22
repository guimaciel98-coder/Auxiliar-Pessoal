"use client";
// Previsão mês a mês, abaixo do gráfico: uma linha por mês, com a Evolução de Obras editável.
import s from "./PrevisaoMeses.module.css";

const nomeMes = mes => mes.charAt(0).toUpperCase() + mes.slice(1);
const STATUS = { salvando: "Salvando...", salvo: "Salvo", erro: "Não salvou, tente de novo" };

export default function PrevisaoMeses({ fmt, hidden, meses, evolucao, evolucaoHoje, onEditar, status }) {
  if (!meses.length) return null;
  return (
    <div className={s.caixa}>
      <table className={s.lista}>
        <thead>
          <tr><th scope="col">Mês</th><th scope="col">Evolução de obras</th><th scope="col">Sobra no mês</th><th scope="col">Poupança</th></tr>
        </thead>
        <tbody>
          {meses.map(m => {
            const valor    = evolucao[m.chave];
            const editavel = valor !== undefined;
            return (
              <tr key={m.chave}>
                <th scope="row">{nomeMes(m.mes)}</th>
                <td>
                  {editavel && !hidden ? (
                    <input type="number" min="0" step="any" inputMode="decimal" className={s.campo} value={valor}
                      aria-label={`Evolução de obras em ${m.mes}`}
                      onFocus={e => e.target.select()}
                      onKeyDown={e => { if (e.key === "Enter") e.currentTarget.blur(); }}
                      onChange={e => onEditar(m.chave, e.target.value)} />
                  ) : (
                    <span className={s.fixo}>{fmt(editavel ? Number(valor) : evolucaoHoje)}</span>
                  )}
                </td>
                <td className={m.sobra < 0 ? s.negativo : s.positivo}>{!hidden && m.sobra > 0 ? "+" : ""}{fmt(m.sobra)}</td>
                <td className={m.projecao < 0 ? s.negativo : s.poupanca}>{fmt(m.projecao)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className={`${s.status} ${status === "erro" ? s.negativo : ""}`} role="status">{STATUS[status] ?? ""}</div>
    </div>
  );
}
