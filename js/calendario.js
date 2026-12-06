// Calendário letivo 2026 – Ensino Fundamental (Anos Iniciais e Anos Finais)
// Transcrito do calendário oficial da escola. Para um novo ano, edite este arquivo.

export const ANO = 2026;

export const EV = {};
function add(m, dias, t, s) { dias.forEach(d => { EV[m + '-' + d] = { t, s }; }); }
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

add(1, [1], 'feriado', 'Confraternização Universal');
add(1, range(2, 31), 'ferias', 'Férias');
add(2, [2, 3], 'formacao', 'Formação de professores / planejamento');
add(2, [4], 'inicio', 'Início do semestre e da 1ª etapa');
add(2, [16, 17, 18], 'recesso', 'Recesso de Carnaval');
add(3, [7], 'formacao', 'Formação de professores / contra turno');
add(4, [2, 20], 'recesso', 'Recesso');
add(4, [3], 'feriado', 'Paixão de Cristo');
add(4, [21], 'feriado', 'Tiradentes');
add(4, [24], 'etapa', 'Término da 1ª etapa');
add(4, [27], 'etapa', 'Início da 2ª etapa');
add(5, [1], 'feriado', 'Dia do Trabalhador');
add(5, [23], 'sabado', 'Sábado letivo – Cantos e Encantos, Dia no parque (vale segunda)');
add(6, [4], 'feriado', 'Corpus Christi');
add(6, [5], 'recesso', 'Recesso');
add(7, [6], 'etapa', 'Término da 2ª etapa');
add(7, [7], 'etapa', 'Início da 3ª etapa');
add(7, [11], 'sabado', 'Sábado letivo – Festa cultural, Copa do Mundo (vale segunda) · fim do 1º semestre');
add(7, range(13, 27), 'recesso', 'Recesso escolar');
add(7, [28], 'inicio', 'Início do 2º semestre');
add(8, [15], 'feriado', 'Assunção de Nossa Senhora');
add(9, [7], 'feriado', 'Independência do Brasil');
add(9, [19], 'sabado', 'Sábado letivo – Festa da Primavera, Festa da família (vale segunda)');
add(9, [30], 'etapa', 'Término da 3ª etapa');
add(10, [1], 'etapa', 'Início da 4ª etapa');
add(10, [5], 'matricula', 'Início da matrícula e renovação para o próximo ano');
add(10, [12], 'feriado', 'Feriado Nacional');
add(10, [13, 14, 16], 'recesso', 'Recesso');
add(10, [15], 'recesso', 'Recesso – Dia do Professor');
add(11, [2], 'feriado', 'Finados');
add(11, [7], 'sabado', 'Sábado letivo – Feira de Ciências, Robótica (vale segunda)');
add(11, [15], 'feriado', 'Proclamação da República');
add(11, [20], 'feriado', 'Consciência Negra');
add(12, [5], 'sabado', 'Sábado letivo – Formatura (vale terça)');
add(12, [7, 24, 28, 29, 30, 31], 'recesso', 'Recesso');
add(12, [8], 'feriado', 'Imaculada Conceição');
add(12, [9], 'conselho', 'Conselho de Classe · dia com horário de sexta');
add(12, [16], 'inicio', 'Término da 4ª etapa e do semestre · dia com horário de sexta');
add(12, [17, 18], 'recup', 'Recuperação final / formação');
add(12, [21, 22, 23], 'formacao', 'Formação / planejamento');
add(12, [25], 'feriado', 'Natal');

// Dias de reposição: qual dia da semana o horário segue (1 = segunda … 5 = sexta)
export const REPO = { '5-23': 1, '7-11': 1, '9-19': 1, '11-7': 1, '12-5': 2, '12-9': 5, '12-16': 5 };
const NAO_LETIVO = new Set(['feriado', 'ferias', 'formacao', 'recesso', 'recup']);

export const ETAPAS = [
  { n: 1, a: [2, 4], b: [4, 24], per: '04/02 a 24/04', dias: 51, horas: 204 },
  { n: 2, a: [4, 27], b: [7, 6], per: '27/04 a 06/07', dias: 49, horas: 196 },
  { n: 3, a: [7, 7], b: [9, 30], per: '07/07 a 30/09', dias: 52, horas: 208 },
  { n: 4, a: [10, 1], b: [12, 16], per: '01/10 a 16/12', dias: 48, horas: 192 }
];
export const TOTAL_DIAS = 200, TOTAL_HORAS = 800;
export const CONSELHO = '09/12';

export const SABADOS = [
  ['23/05', 'Cantos e Encantos – Dia no parque', 'vale segunda'],
  ['11/07', 'Festa cultural – Copa do Mundo', 'vale segunda'],
  ['19/09', 'Festa da Primavera – Festa da família', 'vale segunda'],
  ['07/11', 'Feira de Ciências – Robótica', 'vale segunda'],
  ['05/12', 'Formatura', 'vale terça']
];
export const SEMANAIS = [
  ['Segunda', 36, '23/05 · 11/07 · 19/09 · 07/11', 40],
  ['Terça', 39, '05/12', 40],
  ['Quarta', 42, '09/12 e 16/12 seguem o horário de sexta', 40],
  ['Quinta', 40, '—', 40],
  ['Sexta', 38, '09/12 · 16/12', 40],
  ['Sábado', 5, 'ver sábados letivos', '']
];
export const LEGENDA = [
  ['let', 'Dia letivo'], ['feriado', 'Feriado'], ['recesso', 'Recesso'], ['ferias', 'Férias'],
  ['formacao', 'Formação / planejamento'], ['sabado', 'Sábado letivo'], ['etapa', 'Início/fim de etapa'],
  ['inicio', 'Início/fim de semestre'], ['conselho', 'Conselho de classe'], ['recup', 'Recuperação final'],
  ['matricula', 'Início da matrícula']
];

export const MESES = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
export const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const WDL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export const pad = n => (n < 10 ? '0' : '') + n;
export const D = (m, d) => new Date(ANO, m - 1, d);
export const chaveDia = dt => (dt.getMonth() + 1) + '-' + dt.getDate();
export const iso = dt => dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
export const deIso = s => { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
export const fmt = dt => pad(dt.getDate()) + '/' + pad(dt.getMonth() + 1);
export function hoje() { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
export const INICIO = D(2, 4), FIM = D(12, 16);

export function letivo(dt) {
  const e = EV[chaveDia(dt)], w = dt.getDay();
  if (dt < INICIO || dt > FIM) return false;
  if (e && NAO_LETIVO.has(e.t)) return false;
  if (w === 0) return false;
  if (w === 6) return !!REPO[chaveDia(dt)];
  return true;
}
export const horarioDe = dt => REPO[chaveDia(dt)] || dt.getDay();
export function etRange(e) { const E = ETAPAS[e - 1]; return [D(E.a[0], E.a[1]), D(E.b[0], E.b[1])]; }
export function etapaDe(dt) { for (let i = 1; i <= 4; i++) { const r = etRange(i); if (dt >= r[0] && dt <= r[1]) return i; } return 0; }
export function etapaAtual() { const t = hoje(); for (const E of ETAPAS) { if (t <= D(E.b[0], E.b[1])) return E.n; } return 4; }
export function evento(dt) { return EV[chaveDia(dt)] || null; }
