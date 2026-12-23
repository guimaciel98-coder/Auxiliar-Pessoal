import { getSheetsClient } from "@/lib/googleSheets";

export const dynamic = "force-dynamic";

const ID    = process.env.GOOGLE_ROUTINE_SPREADSHEET_ID ?? "13y2HHURgSwQp9k29w8IF6V8_QEZNskMF7j0ENOM8Gpk";
const SHEET = "App_Eventos";

// Colunas: A=Data | B=Evento | C=Tipo | D=Horário | E=Data fim | F=Lugar | G=Observação
// Linha com evento e sem data = ideia da lista "Quero fazer".
const CABECALHO = ["Data", "Evento", "Tipo", "Horário", "Data fim", "Lugar", "Observação"];

const erro = (msg, status = 400) => Response.json({ ok: false, error: msg }, { status });

// "DD/MM/AAAA" → número comparável (AAAAMMDD), ou null se a data não existir
function dataNum(s) {
  const m = String(s).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(a, mes - 1, d);
  if (a < 2000 || dt.getFullYear() !== a || dt.getMonth() !== mes - 1 || dt.getDate() !== d) return null;
  return a * 10000 + mes * 100 + d;
}

// Confere o que veio da tela e devolve { linha } pronta para a planilha, ou { falha }
function montarLinha({ data, dataFim, evento, tipo, horario, lugar, nota }) {
  const txt  = v => String(v ?? "").trim();
  const nome = txt(evento), ini = txt(data), fim = txt(dataFim);
  if (!nome) return { falha: "O nome do evento é obrigatório" };
  if (ini && !dataNum(ini)) return { falha: "Data inválida" };
  if (fim && !dataNum(fim)) return { falha: "Data final inválida" };
  if (fim && !ini) return { falha: "Falta a data de início" };
  if (fim && dataNum(fim) < dataNum(ini)) return { falha: "A data final vem antes da inicial" };
  return { linha: [ini, nome, txt(tipo), ini ? txt(horario) : "", fim === ini ? "" : fim, txt(lugar), txt(nota)] };
}

// Escreve os títulos das colunas novas na primeira vez que forem usadas
async function garantirCabecalho(sheets) {
  const r = await sheets.spreadsheets.values.get({ spreadsheetId: ID, range: `'${SHEET}'!A1:G1` });
  const atual = r.data.values?.[0] ?? [];
  if (CABECALHO.every((_, i) => String(atual[i] ?? "").trim())) return;
  await sheets.spreadsheets.values.update({
    spreadsheetId:    ID,
    range:            `'${SHEET}'!A1:G1`,
    valueInputOption: "RAW",
    requestBody:      { values: [CABECALHO.map((t, i) => String(atual[i] ?? "").trim() || t)] },
  });
}

// A linha ainda é do mesmo evento? Evita mexer na errada se a planilha mudou em outro aparelho.
async function linhaConfere(sheets, sheetRow, original) {
  const r = await sheets.spreadsheets.values.get({ spreadsheetId: ID, range: `'${SHEET}'!B${sheetRow}` });
  return String(r.data.values?.[0]?.[0] ?? "").trim() === String(original ?? "").trim();
}
const linhaValida = n => Number.isInteger(n) && n >= 2;
const MUDOU = "A lista mudou em outro aparelho. Recarregue a página e tente de novo.";

// POST — adiciona evento (com data) ou ideia (sem data)
export async function POST(req) {
  try {
    const { linha, falha } = montarLinha(await req.json());
    if (falha) return erro(falha);
    const sheets = await getSheetsClient();
    await garantirCabecalho(sheets);
    await sheets.spreadsheets.values.append({
      spreadsheetId:    ID,
      range:            `'${SHEET}'!A:G`,
      valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS",
      requestBody:      { values: [linha] },
    });
    return Response.json({ ok: true });
  } catch (e) {
    return erro(e.message, 500);
  }
}

// PUT — atualiza evento existente na linha sheetRow (`original` = nome antes da edição)
export async function PUT(req) {
  try {
    const { sheetRow, original, ...dados } = await req.json();
    if (!linhaValida(sheetRow)) return erro("sheetRow obrigatório");
    const { linha, falha } = montarLinha(dados);
    if (falha) return erro(falha);
    const sheets = await getSheetsClient();
    if (!(await linhaConfere(sheets, sheetRow, original))) return erro(MUDOU, 409);
    await garantirCabecalho(sheets);
    await sheets.spreadsheets.values.update({
      spreadsheetId:    ID,
      range:            `'${SHEET}'!A${sheetRow}:G${sheetRow}`,
      valueInputOption: "RAW",
      requestBody:      { values: [linha] },
    });
    return Response.json({ ok: true });
  } catch (e) {
    return erro(e.message, 500);
  }
}

// DELETE — remove a linha inteira (deleteDimension, não clear)
export async function DELETE(req) {
  try {
    const { sheetRow, original } = await req.json();
    if (!linhaValida(sheetRow)) return erro("sheetRow obrigatório");

    const sheets = await getSheetsClient();
    if (!(await linhaConfere(sheets, sheetRow, original))) return erro(MUDOU, 409);

    // Busca o sheetId da aba App_Eventos
    const meta    = await sheets.spreadsheets.get({ spreadsheetId: ID });
    const sheet   = meta.data.sheets.find(s => s.properties.title === SHEET);
    if (!sheet) return erro("Aba não encontrada", 404);

    await sheets.spreadsheets.batchUpdate({
      spreadsheetId: ID,
      requestBody: {
        requests: [{
          deleteDimension: {
            range: {
              sheetId:    sheet.properties.sheetId,
              dimension:  "ROWS",
              startIndex: sheetRow - 1, // 0-indexed
              endIndex:   sheetRow,
            },
          },
        }],
      },
    });

    return Response.json({ ok: true });
  } catch (e) {
    return erro(e.message, 500);
  }
}
