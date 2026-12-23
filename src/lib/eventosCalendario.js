/**
 * Datas, feriados e folgas longas usados pela aba Rotina > Eventos.
 * Só cálculo (sem planilha e sem tela), sempre com datas no formato "AAAA-MM-DD".
 */

export const MES_ABR = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
export const MESES   = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

const p2 = n => String(n).padStart(2, "0");

// Usa a data local: com toISOString(), depois das 21h no Brasil já viraria o dia seguinte
export function toISO(d) { return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; }
export function isoToDate(iso) { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); }
export function addDays(d, n) { const r = new Date(d); r.setDate(d.getDate() + n); return r; }
export function diffDias(deISO, ateISO) { return Math.round((isoToDate(ateISO) - isoToDate(deISO)) / 86400000); }

/** "7", "7–10" ou "30/10–2/11" */
export function periodo(ini, fim) {
  const a = isoToDate(ini), b = isoToDate(fim || ini);
  if (toISO(a) === toISO(b)) return String(a.getDate());
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${a.getDate()}–${b.getDate()}`;
  return `${a.getDate()}/${a.getMonth() + 1}–${b.getDate()}/${b.getMonth() + 1}`;
}

// ── Feriados em São Paulo ────────────────────────────────────────────────────
function calcEaster(year) {
  const a=year%19,b=Math.floor(year/100),c=year%100,d=Math.floor(b/4),e=b%4;
  const f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3);
  const h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4;
  const l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451);
  const month=Math.floor((h+l-7*m+114)/31),day=((h+l-7*m+114)%31)+1;
  return new Date(year,month-1,day);
}

export function getHolidays(year) {
  const iso = (m, d) => `${year}-${p2(m)}-${p2(d)}`;
  const easter = calcEaster(year);
  const pascoa = n => toISO(addDays(easter, n));
  return {
    [iso(1, 1)]:   "Confraternização Universal",
    [iso(1, 25)]:  "Aniversário de São Paulo",
    [iso(4, 21)]:  "Tiradentes",
    [iso(5, 1)]:   "Dia do Trabalho",
    [iso(7, 9)]:   "Revolução Constitucionalista",
    [iso(9, 7)]:   "Independência do Brasil",
    [iso(10, 12)]: "Nossa Senhora Aparecida",
    [iso(11, 2)]:  "Finados",
    [iso(11, 15)]: "Proclamação da República",
    [iso(11, 20)]: "Consciência Negra",
    [iso(12, 25)]: "Natal",
    [pascoa(-48)]: "Carnaval — Segunda-feira",
    [pascoa(-47)]: "Carnaval — Terça-feira",
    [pascoa(-2)]:  "Sexta-feira da Paixão",
    [pascoa(60)]:  "Corpus Christi",
  };
}

const NOME_FOLGA = {
  "Confraternização Universal": "Ano-Novo",
  "Aniversário de São Paulo": "Aniversário de SP",
  "Revolução Constitucionalista": "9 de Julho",
  "Independência do Brasil": "Independência",
  "Proclamação da República": "República",
  "Sexta-feira da Paixão": "Páscoa",
  "Carnaval — Segunda-feira": "Carnaval",
  "Carnaval — Terça-feira": "Carnaval",
};

/**
 * Folgas de 3 dias ou mais que começam no ano: feriado colado no fim de semana,
 * ou separado dele por um único dia útil (nesse caso `ponte` é o dia a emendar).
 */
export function folgasLongas(year) {
  const feriados = { ...getHolidays(year - 1), ...getHolidays(year), ...getHolidays(year + 1) };
  const fds = d => d.getDay() === 0 || d.getDay() === 6;

  // Sequências de dias sem trabalho, com uma margem antes e depois do ano
  const blocos = [];
  let atual = null;
  for (let d = new Date(year - 1, 11, 20); d <= new Date(year + 1, 0, 12); d = addDays(d, 1)) {
    const iso = toISO(d), nome = feriados[iso];
    if (nome || fds(d)) {
      if (!atual) blocos.push(atual = { ini: iso, fim: iso, nomes: [], util: false });
      atual.fim = iso;
      if (nome) atual.nomes.push(NOME_FOLGA[nome] ?? nome);
      if (nome && !fds(d)) atual.util = true; // feriado em dia de semana
    } else atual = null;
  }

  // Emenda: um só dia útil entre dois blocos, e pelo menos um deles tem feriado em dia de semana
  const folgas = [];
  for (const b of blocos) {
    const ant = folgas[folgas.length - 1];
    if (ant && !ant.ponte && diffDias(ant.fim, b.ini) === 2 && (ant.util || b.util)) {
      ant.ponte = toISO(addDays(isoToDate(ant.fim), 1));
      ant.fim   = b.fim;
      ant.nomes.push(...b.nomes);
      ant.util  = true;
    } else folgas.push({ ...b, nomes: [...b.nomes], ponte: null });
  }

  return folgas
    .filter(f => f.util && diffDias(f.ini, f.fim) >= 2 && f.ini.startsWith(String(year)))
    .map(f => ({ ini: f.ini, fim: f.fim, ponte: f.ponte, dias: diffDias(f.ini, f.fim) + 1, nome: [...new Set(f.nomes)].join(" + ") }));
}
