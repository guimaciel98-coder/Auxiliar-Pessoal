import { revalidateTag } from "next/cache";
import { getSheetsClient, getSpreadsheetId } from "@/lib/googleSheets";

export const dynamic = "force-dynamic";

// Simulação da Evolução de Obras: A=Mes (MM/AAAA) | B=EvolucaoObras
const SHEET = "App_Casa_Nova";

// POST — grava a simulação inteira. Body: { meses: [{ mes, evolucao }] }
export async function POST(req) {
  try {
    const { meses } = await req.json();
    if (!Array.isArray(meses) || !meses.length || meses.length > 60) {
      return Response.json({ ok: false, error: "meses é obrigatório" }, { status: 400 });
    }
    const rows = meses.map(m => [String(m.mes ?? ""), Number(m.evolucao)]);
    const valido = rows.every(([mes, e]) =>
      /^(0[1-9]|1[0-2])\/20\d{2}$/.test(mes) && Number.isFinite(e) && e >= 0);
    if (!valido) return Response.json({ ok: false, error: "Mês ou valor inválido" }, { status: 400 });

    const sheets        = await getSheetsClient();
    const spreadsheetId = getSpreadsheetId();
    const meta = await sheets.spreadsheets.get({ spreadsheetId });
    if (!meta.data.sheets.some(s => s.properties.title === SHEET)) {
      await sheets.spreadsheets.batchUpdate({
        spreadsheetId,
        requestBody: { requests: [{ addSheet: { properties: { title: SHEET } } }] },
      });
    }

    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range: `'${SHEET}'!A1:B${rows.length + 1}`,
      valueInputOption: "RAW", // mantém "01/2027" como texto, sem virar data
      requestBody: { values: [["Mes", "EvolucaoObras"], ...rows] },
    });
    revalidateTag("finance-data"); // recarregar a página já traz o valor novo
    return Response.json({ ok: true });
  } catch (e) {
    console.error("[POST /api/finance/casa-nova]", e.message);
    return Response.json({ ok: false, error: e.message }, { status: 500 });
  }
}
