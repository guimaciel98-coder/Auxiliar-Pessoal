/**
 * casaNova.js — simulação da Evolução de Obras (Casa Nova), mês a mês, na projeção de poupança.
 *
 * Cada mês: { mes: "MM/AAAA", evolucao } (aba App_Casa_Nova).
 * Mês sem linha na simulação continua usando o valor atual dos gastos fixos.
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
 * Devolve uma função (mes, ano) → quanto somar à sobra daquele mês:
 * positivo se a simulação custa menos que o valor atual, negativo se custa mais.
 */
export function ajusteEvolucao(simulacao, atual) {
  const porMes = new Map(
    (simulacao ?? []).map(m => [m.mes, Number(m.evolucao) || 0])
  );
  return (mes, ano) => {
    const simulado = porMes.get(chaveMes(mes, ano));
    return simulado === undefined ? 0 : atual - simulado;
  };
}
