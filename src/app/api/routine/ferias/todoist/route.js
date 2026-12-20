import { fetchAllProjectTasks } from "@/lib/todoist";
import { PROJ } from "@/config/constants";

// Trabalho (Mars Veterinary Health e a Ocupe) não entra nas férias
const FORA = new Set([PROJ.vca.id, ...(PROJ.vca.extraIds ?? [])]);

export const dynamic = "force-dynamic";

// Tarefas do Todoist (as mesmas da aba Tarefas) com data dentro do período das férias.
// Uma tarefa repetida aparece só na próxima data dela, como no próprio Todoist.
export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const de = searchParams.get("de"), ate = searchParams.get("ate");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(de ?? "") || !/^\d{4}-\d{2}-\d{2}$/.test(ate ?? "")) {
    return Response.json({ ok: false, error: "de e ate obrigatórios (AAAA-MM-DD)" }, { status: 400 });
  }
  try {
    const raw = await fetchAllProjectTasks();
    const seen = new Set();
    const tasks = [];
    for (const t of raw) {
      if (FORA.has(t.project_id) || t.checked || t.is_completed || t.completed_at || t.is_deleted || seen.has(t.id)) continue;
      const due = t.due?.date; if (!due) continue;
      const iso = due.slice(0, 10);
      if (iso < de || iso > ate) continue;
      seen.add(t.id);
      // Horário só quando é de verdade (00:00 a 03:59 conta como "sem horário", igual à aba Tarefas)
      const hora = due.includes("T") && !/T0[0-3]:00/.test(due) ? due.slice(11, 16) : null;
      tasks.push({
        id: t.id,
        t: t.content.replace(/\*\*/g, ""),
        iso,
        hora,
        rec: !!t.due?.is_recurring,
      });
    }
    tasks.sort((a, b) => (a.iso + (a.hora ?? "99")).localeCompare(b.iso + (b.hora ?? "99")));
    return Response.json({ ok: true, tasks }, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("[GET /api/routine/ferias/todoist]", e.message);
    return Response.json({ ok: false, error: e.message }, { status: 500 });
  }
}
