// Tipos de evento e suas cores (usados na janela, na Agenda e na visão Ano).
export const TIPO_OPTIONS = ["viagem","passeio","restaurante","família","social","lazer","saúde","médico","trabalho","pessoal","outro"];
const TIPO_COLOR = {
  "viagem":   "#fb923c", "passeio":  "#a3e635", "restaurante": "#e879f9",
  "família":  "#fbbf24", "trabalho": "#38bdf8", "saúde":   "#34d399",
  "social":   "#a78bfa", "lazer":    "#22d3ee", "pessoal": "#cbd5e1",
  "médico":   "#fb7185", "outro":    "#9ca3af",
};
export const HOLIDAY_COLOR = "#f472b6";
export function tipoColor(t) { return TIPO_COLOR[(t||"").toLowerCase()] ?? "#9ca3af"; }
