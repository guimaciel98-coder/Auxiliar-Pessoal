/**
 * casaNova.js — Evolução de Obras (Casa Nova) prevista mês a mês, para a projeção de poupança.
 *
 * Os valores vêm da aba App_Casa_Nova. Mês sem valor previsto usa o dos gastos fixos.
 * O financiamento não entra aqui: é fixo e já vem dos gastos fixos.
 */

const semAcento = s => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/** Quanto a Evolução de Obras pesa hoje, por mês, nos gastos fixos. */
export function evolucaoAtual(fixos) {
  return (fixos ?? [])
    .filter(i => semAcento(i.grupo).trim() === "casa nova")
    .filter(i => semAcento(i.item).trim().startsWith("evolucao"))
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
