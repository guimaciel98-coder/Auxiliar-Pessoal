import { getSheetsClient, getSpreadsheetId } from "@/lib/googleSheets";

export const dynamic = "force-dynamic";

// O plano das férias fica guardado como JSON numa célula da aba App_Ferias.
// A1 guarda o plano antigo (julho/2026); o plano atual fica em A2, para não apagar o antigo.
const CELL = "'App_Ferias'!A2";

function feriasSheetId() {
  return process.env.GOOGLE_FERIAS_SPREADSHEET_ID || getSpreadsheetId();
}

async function ensureSheet(sheets, id) {
  try {
    await sheets.spreadsheets.values.get({ spreadsheetId: id, range: "'App_Ferias'!A1" });
  } catch {
    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: id,
      requestBody: { requests: [{ addSheet: { properties: { title: "App_Ferias" } } }] },
    });
  }
}

export async function GET() {
  try {
    const sheets = await getSheetsClient();
    const id = feriasSheetId();
    // Ler não cria a aba: se ainda não existir, o plano só começa vazio.
    let res;
    try { res = await sheets.spreadsheets.values.get({ spreadsheetId: id, range: CELL }); }
    catch { return Response.json({ ok: true, data: null }); }
    const raw = res.data.values?.[0]?.[0];
    return Response.json({ ok: true, data: raw ? JSON.parse(raw) : null });
  } catch (e) {
    console.error("[GET /api/routine/ferias]", e.message);
    return Response.json({ ok: false, error: e.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const sheets = await getSheetsClient();
    const id = feriasSheetId();
    await ensureSheet(sheets, id);
    await sheets.spreadsheets.values.update({
      spreadsheetId: id,
      range: CELL,
      valueInputOption: "RAW",
      requestBody: { values: [[JSON.stringify(body)]] },
    });
    return Response.json({ ok: true });
  } catch (e) {
    console.error("[POST /api/routine/ferias]", e.message);
    return Response.json({ ok: false, error: e.message }, { status: 500 });
  }
}
