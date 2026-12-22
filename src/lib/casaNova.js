/**
 * casaNova.js — Evolução de Obras (Casa Nova) prevista mês a mês, para a projeção de poupança.
 *
 * Os valores vêm da aba App_Casa_Nova. Mês sem valor previsto usa o dos gastos fixos.
 * O financiamento não entra aqui: é fixo e já vem dos gastos fixos.
 */

const semAcento = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Este gasto fixo é a Evolução de Obras da Casa Nova? */
export function ehEvolucao(grupo, item) {
  return semAcento(grupo).trim() === "casa nova" && semAcento(item).trim().startsWith("evolucao");
}

/** Quanto a Evolução de Obras pesa hoje, por mês, nos gastos fixos. */
export function evolucaoAtual(fixos) {
  return (fixos ?? [])
    .filter(i => ehEvolucao(i.grupo, i.item))
    .reduce((s, i) => s + (i.real || 0), 0);
}

export const chaveMes = (mes, ano) => `${String(mes).padStart(2, "0")}/${ano}`;

/**
 * porMes: { "MM/AAAA": valor previsto }. Devolve uma função (mes, ano) → quanto somar à sobra
 * daquele mês: positivo se o previsto é menor que o valor atual, negativo se é maior.
 */
export function ajusteEvolucao(porMes, atual) {
  return (mes, ano) => {
    const previsto = porMes[chaveMes(mes, ano)];
    return previsto === undefined ? 0 : atual - (Number(previsto) || 0);
  };
}

/**
 * Mês que a aba Gastos representa agora: o mes_referencia (avança ao fechar o mês) ou,
 * se ele tiver ficado para trás, o mês do calendário. Aceita e devolve "MM/AAAA".
 */
export function mesDosGastos(mesReferencia, hoje) {
  const [m, a] = String(mesReferencia ?? "").split("/").map(Number);
  const calendario = hoje.ano * 12 + hoje.mes;
  const referencia = m >= 1 && m <= 12 && a > 2000 ? a * 12 + m : 0;
  return referencia > calendario ? chaveMes(m, a) : chaveMes(hoje.mes, hoje.ano);
}

/** Primeiro mês da projeção: o atual ou, se ele já foi fechado, o seguinte. */
export function inicioDaProjecao(ultimoFechado, hoje) {
  const n = ({ mes, ano }) => ano * 12 + (mes - 1);
  const inicio = ultimoFechado ? Math.max(n(hoje), n(ultimoFechado) + 1) : n(hoje);
  return { mes: (inicio % 12) + 1, ano: Math.floor(inicio / 12) };
}
