/**
 * financeService.js — Google Sheets API · Módulo Financeiro
 *
 * Todas as leituras usam exclusivamente as abas oficiais App_*:
 *
 *  App_Gastos_Fixos     A:Grupo | B:Item | C:Previsao | D:Real | E:Controle
 *  App_Gastos_Variaveis A:Grupo | B:Item | C:Previsao | D:Real | E:Controle
 *  App_Ganhos           A:Grupo | B:Item | C:Valor | D:Confirmado | E:Prazo
 *                       (Prazo: mês final "M/AAAA" nos empréstimos; dia que cai "dia 14" no PDV)
 *  App_Poupanca         A:Mes   | B:Valor| C:Atingido
 *  App_Parcelas         A:Nome  | B:Desc | C:ValorTotal | D:ValorMensal |
 *                       E:TotalParc | F:ParcelasPagas | G:DataInicio | H:Ativo | I:Auto
 *  App_Lancamentos      A:Data  | B:Desc | C:Categoria | D:Valor
 *  App_Casa_Nova        A:Mes (MM/AAAA) | B:EvolucaoObras (simulação)
 */

import { getSheetsClient, getSpreadsheetId } from "./googleSheets";
import { mesDosGastos } from "./casaNova";

// ─── Constante de meta final de poupança ──────────────────────────────────────
const META_POUPANCA_FINAL = parseInt(process.env.META_POUPANCA ?? "50000");

// ═══════════════════════════════════════════════════════════════════════════════
// Helpers
// ═══════════════════════════════════════════════════════════════════════════════

function parseNum(raw) {
  const s = String(raw ?? "0").trim().replace(/[R$\s]/g, "").replace(/\./g, "").replace(",", ".");
  return parseFloat(s) || 0;
}

// Converte "DD/MM/YYYY" → timestamp (meia-noite local)
function parseDateBR(s) {
  const [d, m, y] = String(s ?? "").trim().split("/").map(Number);
  return d && m && y ? new Date(y, m - 1, d).getTime() : 0;
}

// Ganhos PDV guardam na coluna Prazo só o dia ("dia 14"), que se repete todo mês.
// Devolve a data prevista (DD/MM/AAAA) no mês "MM/AAAA"; dia 31 vira o último do mês.
function dataPrevista(prazo, mesAno) {
  const m   = String(prazo ?? "").trim().match(/^(?:dia\s*)?(\d{1,2})$/i);
  const dia = m ? Number(m[1]) : 0;
  if (dia < 1 || dia > 31) return null;
  const [mes, ano] = mesAno.split("/").map(Number);
  const ultimo = new Date(ano, mes, 0).getDate();
  return `${String(Math.min(dia, ultimo)).padStart(2, "0")}/${mesAno}`;
}

// ═══════════════════════════════════════════════════════════════════════════════
// fetchFinancialData — lê exclusivamente das abas App_*
// ═══════════════════════════════════════════════════════════════════════════════

export async function fetchFinancialData() {
  const sheets        = await getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const [fixosRes, variaveisRes, ganhosRes, poupancaRes, parcelasRes, configRes, lancRes, casaNovaRes] = await Promise.all([
    sheets.spreadsheets.values.get({ spreadsheetId, range: "'App_Gastos_Fixos'!A2:F500" }), // F = Auto
    sheets.spreadsheets.values.get({ spreadsheetId, range: "'App_Gastos_Variaveis'!A2:E500" }),
    sheets.spreadsheets.values.get({ spreadsheetId, range: "'App_Ganhos'!A2:E500" }),
    sheets.spreadsheets.values.get({ spreadsheetId, range: "'App_Poupanca'!A2:C100" }),
    sheets.spreadsheets.values.get({ spreadsheetId, range: "'App_Parcelas'!A2:I300" }).catch(() => ({ data: { values: [] } })),
    sheets.spreadsheets.values.get({ spreadsheetId, range: "'App_Config'!A1:B20" }).catch(() => ({ data: { values: [] } })),
    sheets.spreadsheets.values.get({ spreadsheetId, range: "'App_Lancamentos'!A2:E9999" }).catch(() => ({ data: { values: [] } })),
    sheets.spreadsheets.values.get({ spreadsheetId, range: "'App_Casa_Nova'!A2:B61" }).catch(() => ({ data: { values: [] } })),
  ]);

  // ── Ciclo do cartão: lê ciclo_inicio e melhor_dia_compra do App_Config ──────
  let variaveisRealMap = null;
  let melhorDiaCompra  = null;
  let cicloInicio      = null; // string "DD/MM/YYYY"
  let cicloInicioMs    = 0;
  let mesReferencia    = null; // "M/AAAA"

  for (const row of configRes.data.values ?? []) {
    const key = String(row[0] ?? "").trim().toLowerCase();
    if (key === "ciclo_inicio") {
      cicloInicio   = String(row[1] ?? "").trim() || null;
      cicloInicioMs = parseDateBR(String(row[1] ?? ""));
    }
    if (key === "melhor_dia_compra") {
      melhorDiaCompra = parseInt(row[1] ?? "") || null;
    }
    if (key === "mes_referencia") mesReferencia = row[1];
  }

  // Calcula o label do ciclo atual (ex: "agosto/26")
  // Se cicloInicio existe, usa o mês seguinte ao início do ciclo.
  // Fallback: calcula a partir de melhorDia e data atual.
  const MES_PT_ABBR = ["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
  function cicloAtualLabel(melhorDia) {
    if (cicloInicio) {
      const parts = cicloInicio.split("/").map(Number);
      const ciMm = parts[1], ciYyyy = parts[2];
      if (ciMm && ciYyyy) {
        const nextMon = ciMm % 12; // 0-indexed do mês seguinte
        const nextYr  = ciMm === 12 ? ciYyyy + 1 : ciYyyy;
        return `${MES_PT_ABBR[nextMon]}/${String(nextYr).slice(2)}`;
      }
    }
    const now    = new Date(Date.now() - 3 * 3600 * 1000); // BRT = UTC-3
    const today  = now.getUTCDate();
    const mIdx   = today < melhorDia ? now.getUTCMonth() : now.getUTCMonth() + 1;
    const mFinal = mIdx > 11 ? 0 : mIdx;
    const yFinal = mIdx > 11 ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
    return `${MES_PT_ABBR[mFinal]}/${String(yFinal).slice(2)}`;
  }

  // Monta mapa de gastos reais: filtra por Ciclo (col E) quando disponível,
  // senão usa data >= ciclo_inicio como fallback
  if (cicloInicioMs > 0 || melhorDiaCompra) {
    const cicloLabel = melhorDiaCompra ? cicloAtualLabel(melhorDiaCompra) : null;
    variaveisRealMap = {};
    for (const r of lancRes.data.values ?? []) {
      const dateMs   = parseDateBR(String(r[0] ?? ""));
      const category = String(r[2] ?? "").trim();
      const value    = Math.abs(parseNum(r[3] ?? "0"));
      const cicloRow = String(r[4] ?? "").trim().toLowerCase();
      if (!category || !value) continue;

      // Filtra por coluna Ciclo se disponível, senão por data
      if (cicloLabel && cicloRow) {
        if (cicloRow !== cicloLabel.toLowerCase()) continue;
      } else {
        if (!dateMs || dateMs < cicloInicioMs) continue;
      }
      variaveisRealMap[category] = (variaveisRealMap[category] ?? 0) + value;
    }
  }

  // ── Gastos ──────────────────────────────────────────────────────────────────
  const fixos     = { items: [], previsaoTotal: 0, realTotal: 0 };
  const variaveis = { items: [], previsaoTotal: 0, realTotal: 0 };

  // Fixos: sempre usa coluna D
  for (const row of fixosRes.data.values ?? []) {
    const grupo    = String(row[0] ?? "").trim();
    const item     = String(row[1] ?? "").trim();
    const previsao = Math.abs(parseNum(row[2] ?? "0"));
    const real     = Math.abs(parseNum(row[3] ?? "0"));
    const ctrl     = String(row[4] ?? "").toUpperCase() === "TRUE";
    const auto     = String(row[5] ?? "").toUpperCase() === "TRUE";
    if (!item) continue;
    fixos.items.push({ grupo, item, previsao, real, ctrl, auto });
    fixos.previsaoTotal += previsao;
    fixos.realTotal     += real;
  }

  // Variáveis: usa Lancamentos filtrados por ciclo (se configurado), senão coluna D
  for (const row of variaveisRes.data.values ?? []) {
    const grupo     = String(row[0] ?? "").trim();
    const item      = String(row[1] ?? "").trim();
    const previsao  = Math.abs(parseNum(row[2] ?? "0"));
    const realSheet = Math.abs(parseNum(row[3] ?? "0"));
    const real      = variaveisRealMap !== null ? (variaveisRealMap[item] ?? 0) : realSheet;
    const ctrl      = String(row[4] ?? "").toUpperCase() === "TRUE";
    if (!item) continue;
    variaveis.items.push({ grupo, item, previsao, real, ctrl });
    variaveis.previsaoTotal += previsao;
    variaveis.realTotal     += real;
  }

  // ── Ganhos ──────────────────────────────────────────────────────────────────
  const clt = [], pdv = [], emprestimos = [];
  const agoraBR  = new Date(Date.now() - 3 * 3600 * 1000); // BRT = UTC-3
  const mesAtivo = mesDosGastos(mesReferencia, { mes: agoraBR.getUTCMonth() + 1, ano: agoraBR.getUTCFullYear() });
  for (const row of ganhosRes.data.values ?? []) {
    const grupo     = String(row[0] ?? "").trim().toUpperCase();
    const item      = String(row[1] ?? "").trim();
    const valor     = Math.abs(parseNum(row[2] ?? "0"));
    const confirmado = String(row[3] ?? "").toUpperCase() === "TRUE";
    const prazo     = String(row[4] ?? "").trim() || null;
    if (!item || !valor) continue;
    if (grupo === "CLT")              clt.push({ item, valor, confirmado });
    else if (grupo === "EMPRESTIMOS") emprestimos.push({ item, valor, confirmado, prazo });
    else                               pdv.push({ item, valor, confirmado, prazo, previsto: dataPrevista(prazo, mesAtivo) });
  }
  // Totais brutos (sem filtro de confirmação)
  const totalCLT     = clt.reduce((s, i) => s + i.valor, 0);
  const totalPDVAll  = pdv.reduce((s, i) => s + i.valor, 0);
  const totalEmpAll  = emprestimos.reduce((s, i) => s + i.valor, 0);
  // Totais filtrados por confirmação
  const totalPDV = pdv.reduce((s, i) => i.confirmado ? s + i.valor : s, 0);
  const totalEmp = emprestimos.reduce((s, i) => i.confirmado ? s + i.valor : s, 0);
  // ganhoTudo: CLT sempre + PDV/Emp confirmados (usado em projeções conservadoras)
  const ganhoTudo = totalCLT + totalPDV + totalEmp;
  // ganhoConfirmado: só o que tem check (inclusive CLT)
  const ganhoConfirmado = clt.reduce((s, i) => i.confirmado ? s + i.valor : s, 0) + totalPDV + totalEmp;
  // ganhoTotal: todos os ganhos esperados, confirmados ou não (cenário otimista)
  const ganhoTotal = totalCLT + totalPDVAll + totalEmpAll;

  // ── Poupança ─────────────────────────────────────────────────────────────────
  const historico = [];
  for (const row of poupancaRes.data.values ?? []) {
    const mes     = String(row[0] ?? "").trim();
    const valor   = parseNum(row[1] ?? "0");
    const atingido = String(row[2] ?? "").toUpperCase() === "TRUE";
    if (!mes || !valor) continue;
    historico.push({ mes, valor, atingido });
  }
  const currentMilestone = historico.find(m => !m.atingido) ?? null;
  const gastosReal = fixos.realTotal + variaveis.realTotal;
  const realidadePoupanca = ganhoTudo - gastosReal;

  // ── Compromissos (derivados de App_Parcelas) ──────────────────────────────────
  const commitItems = [];
  // Cap: mês anterior ao mês BRT atual (pagamento do mês corrente ainda não feito)
  // getUTCMonth() em BRT equivale numericamente ao mês anterior 1-indexed
  const _capNow  = new Date(Date.now() - 3 * 3600 * 1000); // BRT
  const _capPrevM = _capNow.getUTCMonth(); // 0-indexed = mês anterior 1-indexed
  const _capPrevY = _capPrevM === 0 ? _capNow.getUTCFullYear() - 1 : _capNow.getUTCFullYear();
  for (const row of parcelasRes.data.values ?? []) {
    const ativo = String(row[7] ?? "TRUE").toUpperCase();
    if (ativo === "FALSE") continue;
    const nome        = String(row[0] ?? "").trim();
    if (!nome) continue;
    const prazo         = String(row[1] ?? "").trim() || null;
    const valorMensal   = Math.abs(parseNum(row[3] ?? "0"));
    const totalParc     = parseInt(row[4] ?? "0") || 0;
    const dataInicio    = String(row[6] ?? "").trim() || null;
    const rawPagasParc  = Math.min(totalParc, Math.max(0, parseInt(row[5] ?? "0") || 0));
    // Cap inline: só conta pagamentos até o fim do mês anterior
    const _cpParts = String(dataInicio || "0/0").split("/");
    const _cpMs = parseInt(_cpParts[0]), _cpYs = parseInt(_cpParts[1]);
    const _cpMaxP = (_cpMs && _cpYs)
      ? Math.max(0, Math.min(totalParc, (_capPrevY - _cpYs) * 12 + (_capPrevM - _cpMs) + 1))
      : totalParc;
    const pagasParc = Math.min(rawPagasParc, _cpMaxP);
    // Inclui parcelas cujo prazo é o mês atual (último pagamento ainda pendente)
    if (pagasParc >= totalParc && totalParc > 0) {
      const prazoEhMesAtual = (() => {
        if (!prazo) return false;
        const now = new Date();
        const [m, y] = String(prazo).split("/").map(Number);
        return m === now.getMonth() + 1 && y === now.getFullYear();
      })();
      if (!prazoEhMesAtual) continue;
    }
    const totalRestante = valorMensal * Math.max(0, totalParc - pagasParc);
    const auto          = String(row[8] ?? "FALSE").toUpperCase() === "TRUE";
    commitItems.push({ descricao: nome, prazo, valorMensal, totalRestante, auto, totalParc, pagasParc, dataInicio });
  }

  // ── Simulação da Casa Nova (App_Casa_Nova) ───────────────────────────────────
  const casaNova = (casaNovaRes.data.values ?? [])
    .map(row => ({ mes: String(row[0] ?? "").trim(), evolucao: parseNum(row[1]) }))
    .filter(m => /^\d{2}\/\d{4}$/.test(m.mes));

  // ── Summary ──────────────────────────────────────────────────────────────────
  const gastosBudget = fixos.previsaoTotal + variaveis.previsaoTotal;

  return {
    summary: {
      ganhoCLT:          Math.abs(totalCLT),
      ganhoTudo:         Math.abs(ganhoTudo),
      ganhoConfirmado:   Math.abs(ganhoConfirmado),
      ganhoTotal:        Math.abs(ganhoTotal),
      gastosBudget: Math.abs(gastosBudget),
      gastosReal:   Math.abs(gastosReal),
      saldoCLT:     totalCLT  - gastosBudget,
      saldoTudo:    ganhoTudo - gastosBudget,
    },
    ganhos: {
      clt:              totalCLT,
      pdv:              totalPDV,
      emprestimos:      totalEmp,
      emprestimosTotal: totalEmpAll,
      total:            ganhoTudo,
      items:            { clt, pdv, emprestimos },
    },
    gastos: {
      budget:    Math.abs(gastosBudget),
      real:      gastosReal,
      fixos,
      variaveis,
    },
    poupanca: {
      realidade:        realidadePoupanca,
      meta:             META_POUPANCA_FINAL,
      progresso:        Math.round((realidadePoupanca / META_POUPANCA_FINAL) * 1000) / 10,
      historico,
      currentMilestone,
    },
    compromissos: {
      items:         commitItems,
      totalRestante: commitItems.reduce((s, c) => s + c.totalRestante, 0),
    },
    casaNova,
    config: { melhorDiaCompra, cicloInicio },
  };
}

// ═══════════════════════════════════════════════════════════════════════════════
// fetchFutureCommitments — App_Parcelas
// ═══════════════════════════════════════════════════════════════════════════════

export async function fetchFutureCommitments() {
  const sheets        = await getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId, range: "'App_Parcelas'!A2:I300",
  });

  const items = [];
  for (const row of res.data.values ?? []) {
    const ativo = String(row[7] ?? "TRUE").toUpperCase();
    if (ativo === "FALSE") continue;
    const nome = String(row[0] ?? "").trim();
    if (!nome) continue;
    const prazo         = String(row[1] ?? "").trim() || null;
    const valorMensal   = Math.abs(parseNum(row[3] ?? "0"));
    const totalParc     = parseInt(row[4] ?? "0") || 0;
    const pagasParc     = Math.min(totalParc, Math.max(0, parseInt(row[5] ?? "0") || 0));
    if (pagasParc >= totalParc && totalParc > 0) continue;
    const totalRestante = valorMensal * Math.max(0, totalParc - pagasParc);
    items.push({ descricao: nome, prazo, valorMensal, totalRestante });
  }
  return { items, totalRestante: items.reduce((s, i) => s + i.totalRestante, 0) };
}

// ═══════════════════════════════════════════════════════════════════════════════
// fetchDailyHistory — App_Lancamentos
// ═══════════════════════════════════════════════════════════════════════════════

export async function fetchDailyHistory() {
  const sheets        = await getSheetsClient();
  const spreadsheetId = getSpreadsheetId();

  const res = await sheets.spreadsheets.values.get({
    spreadsheetId, range: "'App_Lancamentos'!A2:E9999",
  });

  const byDate = {};
  for (const row of res.data.values ?? []) {
    const dateRaw  = String(row[0] ?? "").trim();
    const category = String(row[2] ?? "").trim();
    const value    = Math.abs(parseNum(row[3] ?? "0"));
    if (!dateRaw || !category || !value) continue;
    if (!byDate[dateRaw]) byDate[dateRaw] = {};
    byDate[dateRaw][category] = (byDate[dateRaw][category] || 0) + value;
  }

  const parseDate = s => {
    const [d, m, y] = s.split("/").map(Number);
    return isNaN(d) ? 0 : new Date(y, m - 1, d).getTime();
  };

  return Object.entries(byDate)
    .map(([date, cats]) => ({
      date,
      entries: Object.entries(cats).map(([category, value]) => ({ category, value })),
    }))
    .sort((a, b) => parseDate(b.date) - parseDate(a.date));
}
