// Aba da Evolução de Obras prevista: A=Mes (MM/AAAA) | B=EvolucaoObras
const SHEET = "App_Casa_Nova";

/** Monta as gravações dos meses pedidos, para usar num batchUpdate; `faltando` = meses sem linha na aba. */
export async function gravacoesEvolucao(sheets, spreadsheetId, meses) {
  const res    = await sheets.spreadsheets.values.get({ spreadsheetId, range: `'${SHEET}'!A2:A61` });
  const linhas = (res.data.values ?? []).map(r => String(r[0] ?? "").trim());
  const data = [], faltando = [];
  for (const m of meses) {
    const i = linhas.indexOf(m.mes);
    if (i === -1) faltando.push(m.mes);
    else data.push({ range: `'${SHEET}'!B${i + 2}`, values: [[m.evolucao]] });
  }
  return { data, faltando };
}
