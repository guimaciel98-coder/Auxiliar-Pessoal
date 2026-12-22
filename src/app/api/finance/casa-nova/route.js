import { revalidateTag } from "next/cache";
import { getSheetsClient, getSpreadsheetId } from "@/lib/googleSheets";

export const dynamic = "force-dynamic";

// Evolução de Obras prevista: A=Mes (MM/AAAA) | B=EvolucaoObras
const SHEET = "App_Casa_Nova";

// POST — grava só os meses alterados. Body: { meses: [{ mes, evolucao }] }
export async function POST(req) {
  try {
    const { meses } = await req.json();
    if (!Array.isArray(meses) || !meses.length || meses.length > 60) {
      return Response.json({ ok: false, error: "meses é obrigatório" }, { status: 400 });
    }
    const alterados = meses.map(m => ({ mes: String(m.mes ?? ""), evolucao: Number(m.evolucao) }));
    if (!alterados.every(m => /^(0[1-9]|1[0-2])\/20\d{2}$/.test(m.mes) && Number.isFinite(m.evolucao) && m.evolucao >= 0)) {
      return Response.json({ ok: false, error: "Mês ou valor inválido" }, { status: 400 });
    }

    const sheets        = await getSheetsClient();
    const spreadsheetId = getSpreadsheetId();
    const res    = await sheets.spreadsheets.values.get({ spreadsheetId, range: `'${SHEET}'!A2:A61` });
    const linhas = (res.data.values ?? []).map(r => String(r[0] ?? "").trim());

    const data = alterados.map(m => {
      const i = linhas.indexOf(m.mes);
      if (i === -1) throw new Error(`Mês ${m.mes} não está na aba ${SHEET}`);
      return { range: `'${SHEET}'!B${i + 2}`, values: [[m.evolucao]] };
    });
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId,
      requestBody: { valueInputOption: "RAW", data },
    });

    revalidateTag("finance-data"); // recarregar a página já traz o valor novo
    return Response.json({ ok: true });
  } catch (e) {
    console.error("[POST /api/finance/casa-nova]", e.message);
    return Response.json({ ok: false, error: e.message }, { status: 500 });
  }
}
