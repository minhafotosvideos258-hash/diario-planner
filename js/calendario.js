// Calendários letivos – Ensino Fundamental (Anos Iniciais e Anos Finais)
// Cada ano é descrito em DEFINICOES; o resto (dias letivos por mês, por etapa, por dia da
// semana, carga horária) é calculado. O ano em uso no diário é ANO_ATIVO.

export const MESES = ['JANEIRO', 'FEVEREIRO', 'MARÇO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
export const WD = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const WDL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const LEGENDA = [
  ['let', 'Dia letivo'], ['feriado', 'Feriado'], ['recesso', 'Recesso'], ['ferias', 'Férias'],
  ['formacao', 'Formação / planejamento'], ['sabado', 'Sábado letivo'], ['etapa', 'Início/fim de etapa'],
  ['inicio', 'Início/fim de semestre'], ['conselho', 'Conselho de classe'], ['recup', 'Recuperação final'],
  ['matricula', 'Início da matrícula']
];
export const pad = n => (n < 10 ? '0' : '') + n;
export const iso = dt => dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
export const deIso = s => { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); };
export const fmt = dt => pad(dt.getDate()) + '/' + pad(dt.getMonth() + 1);
export function hoje() { const t = new Date(); return new Date(t.getFullYear(), t.getMonth(), t.getDate()); }
const chaveDia = dt => (dt.getMonth() + 1) + '-' + dt.getDate();
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const NAO_LETIVO = new Set(['feriado', 'ferias', 'formacao', 'recesso', 'recup']);
const HORAS_POR_DIA = 4;

const DEFINICOES = {
  2026: {
    situacao: 'oficial',
    inicio: [2, 4], fim: [12, 16],
    eventos: [
      [1, [1], 'feriado', 'Confraternização Universal'],
      [1, range(2, 31), 'ferias', 'Férias'],
      [2, [2, 3], 'formacao', 'Formação de professores / planejamento'],
      [2, [4], 'inicio', 'Início do semestre e da 1ª etapa'],
      [2, [16, 17, 18], 'recesso', 'Recesso de Carnaval'],
      [3, [7], 'formacao', 'Formação de professores / contra turno'],
      [4, [2, 20], 'recesso', 'Recesso'],
      [4, [3], 'feriado', 'Paixão de Cristo'],
      [4, [21], 'feriado', 'Tiradentes'],
      [4, [24], 'etapa', 'Término da 1ª etapa'],
      [4, [27], 'etapa', 'Início da 2ª etapa'],
      [5, [1], 'feriado', 'Dia do Trabalhador'],
      [6, [4], 'feriado', 'Corpus Christi'],
      [6, [5], 'recesso', 'Recesso'],
      [7, [6], 'etapa', 'Término da 2ª etapa'],
      [7, [7], 'etapa', 'Início da 3ª etapa'],
      [7, range(13, 27), 'recesso', 'Recesso escolar'],
      [7, [28], 'inicio', 'Início do 2º semestre'],
      [8, [15], 'feriado', 'Assunção de Nossa Senhora'],
      [9, [7], 'feriado', 'Independência do Brasil'],
      [9, [30], 'etapa', 'Término da 3ª etapa'],
      [10, [1], 'etapa', 'Início da 4ª etapa'],
      [10, [5], 'matricula', 'Início da matrícula e renovação para o próximo ano'],
      [10, [12], 'feriado', 'Feriado Nacional'],
      [10, [13, 14, 16], 'recesso', 'Recesso'],
      [10, [15], 'recesso', 'Recesso – Dia do Professor'],
      [11, [2], 'feriado', 'Finados'],
      [11, [15], 'feriado', 'Proclamação da República'],
      [11, [20], 'feriado', 'Consciência Negra'],
      [12, [7, 24, 28, 29, 30, 31], 'recesso', 'Recesso'],
      [12, [8], 'feriado', 'Imaculada Conceição'],
      [12, [9], 'conselho', 'Conselho de Classe · dia com horário de sexta'],
      [12, [16], 'inicio', 'Término da 4ª etapa e do semestre · dia com horário de sexta'],
      [12, [17, 18], 'recup', 'Recuperação final / formação'],
      [12, [21, 22, 23], 'formacao', 'Formação / planejamento'],
      [12, [25], 'feriado', 'Natal']
    ],
    // sábados letivos e dias de reposição: [mês, dia, dia da semana cujo horário vale (1 = seg … 5 = sex), descrição]
    reposicoes: [
      [5, 23, 1, 'Cantos e Encantos – Dia no parque'],
      [7, 11, 1, 'Festa cultural – Copa do Mundo'],
      [9, 19, 1, 'Festa da Primavera – Festa da família'],
      [11, 7, 1, 'Feira de Ciências – Robótica'],
      [12, 5, 2, 'Formatura'],
      [12, 9, 5, ''], [12, 16, 5, '']
    ],
    etapas: [[[2, 4], [4, 24]], [[4, 27], [7, 6]], [[7, 7], [9, 30]], [[10, 1], [12, 16]]],
    conselho: '09/12',
    recuperacao: '17 e 18/12',
    observacoes: []
  },

  2027: {
    situacao: 'proposta',
    inicio: [2, 1], fim: [12, 17],
    eventos: [
      [1, [1], 'feriado', 'Confraternização Universal'],
      [1, range(2, 27).concat([30, 31]), 'ferias', 'Férias'],
      [1, [28, 29], 'formacao', 'Formação de professores / planejamento'],
      [2, [1], 'inicio', 'Início do ano letivo, do 1º semestre e da 1ª etapa'],
      [2, [8, 9], 'feriado', 'Carnaval'],
      [2, [10], 'recesso', 'Recesso – Quarta-feira de Cinzas'],
      [3, [25], 'recesso', 'Recesso – Semana Santa'],
      [3, [26], 'feriado', 'Paixão de Cristo'],
      [4, [16], 'etapa', 'Término da 1ª etapa'],
      [4, [19], 'etapa', 'Início da 2ª etapa'],
      [4, [21], 'feriado', 'Tiradentes'],
      [5, [1], 'feriado', 'Dia do Trabalhador'],
      [5, [27], 'feriado', 'Corpus Christi'],
      [6, [23], 'inicio', 'Término da 2ª etapa e do 1º semestre'],
      [6, range(24, 30), 'ferias', 'Férias escolares – Copa do Mundo Feminina FIFA 2027 (Lei nº 15.421/2026)'],
      [7, range(1, 25), 'ferias', 'Férias escolares – Copa do Mundo Feminina FIFA 2027 (Lei nº 15.421/2026)'],
      [7, [26], 'inicio', 'Início do 2º semestre e da 3ª etapa'],
      [8, [15], 'feriado', 'Assunção de Nossa Senhora'],
      [9, [7], 'feriado', 'Independência do Brasil'],
      [9, [30], 'etapa', 'Término da 3ª etapa'],
      [10, [1], 'etapa', 'Início da 4ª etapa'],
      [10, [4], 'matricula', 'Início da matrícula e renovação para o próximo ano'],
      [10, [12], 'feriado', 'Nossa Senhora Aparecida'],
      [10, [15], 'recesso', 'Recesso – Dia do Professor'],
      [11, [2], 'feriado', 'Finados'],
      [11, [15], 'feriado', 'Proclamação da República'],
      [11, [20], 'feriado', 'Consciência Negra'],
      [12, [8], 'feriado', 'Imaculada Conceição'],
      [12, [15], 'conselho', 'Conselho de Classe'],
      [12, [17], 'inicio', 'Término da 4ª etapa e do 2º semestre'],
      [12, [20, 21], 'recup', 'Recuperação final'],
      [12, [22, 23], 'formacao', 'Formação / planejamento'],
      [12, [24, 27, 28, 29, 30, 31], 'recesso', 'Recesso'],
      [12, [25], 'feriado', 'Natal']
    ],
    reposicoes: [
      [5, 22, 2, 'Cantos e Encantos – Dia no parque'],
      [6, 19, 3, 'Festa cultural – Copa do Mundo Feminina'],
      [9, 18, 4, 'Festa da Primavera – Festa da família'],
      [11, 6, 5, 'Feira de Ciências – Robótica'],
      [12, 4, 2, 'Formatura']
    ],
    etapas: [[[2, 1], [4, 16]], [[4, 19], [6, 23]], [[7, 26], [9, 30]], [[10, 1], [12, 17]]],
    conselho: '15/12',
    recuperacao: '20 e 21/12',
    observacoes: [
      'Proposta montada a partir do calendário de 2026: confirme com a direção antes de usar.',
      'Férias do meio do ano de 24/06 a 25/07, durante a Copa do Mundo Feminina FIFA 2027, conforme a Lei nº 15.421/2026. Um projeto de lei (PL 3.481/2026) quer tornar essa regra opcional: acompanhe.',
      'A mesma lei autoriza feriados em dias de jogos da seleção brasileira; se forem decretados, as aulas desses dias precisarão ser repostas.',
      'Carnaval (8 e 9/02) e Corpus Christi (27/05) são pontos facultativos nacionais; aqui seguem como em 2026.',
      'Para fechar 200 dias com 30 dias de férias em julho, as aulas começam em 01/02 e não há emendas de feriado.'
    ]
  }
};

export function criarCalendario(ano) {
  const def = DEFINICOES[ano];
  if (!def) return null;
  const D = (m, d) => new Date(ano, m - 1, d);
  const EV = {};
  def.eventos.forEach(([m, dias, t, s]) => dias.forEach(d => { EV[m + '-' + d] = { t, s }; }));
  const REPO = {}, SAB_DESC = {};
  def.reposicoes.forEach(([m, d, w, s]) => {
    REPO[m + '-' + d] = w;
    const dt = D(m, d);
    if (dt.getDay() === 6) { EV[m + '-' + d] = { t: 'sabado', s: 'Sábado letivo – ' + s + ' (vale ' + WDL[w].toLowerCase() + ')' }; SAB_DESC[m + '-' + d] = s; }
  });
  const INICIO = D(...def.inicio), FIM = D(...def.fim);
  function letivo(dt) {
    const e = EV[chaveDia(dt)], w = dt.getDay();
    if (dt < INICIO || dt > FIM) return false;
    if (e && NAO_LETIVO.has(e.t)) return false;
    if (w === 0) return false;
    if (w === 6) return !!REPO[chaveDia(dt)];
    return true;
  }
  const horarioDe = dt => REPO[chaveDia(dt)] || dt.getDay();
  const ETAPAS = def.etapas.map(([a, b], i) => {
    let dias = 0;
    for (let dt = D(...a); dt <= D(...b); dt.setDate(dt.getDate() + 1)) if (letivo(dt)) dias++;
    return { n: i + 1, a, b, per: pad(a[1]) + '/' + pad(a[0]) + ' a ' + pad(b[1]) + '/' + pad(b[0]), dias, horas: dias * HORAS_POR_DIA };
  });
  const etRange = e => { const E = ETAPAS[e - 1]; return [D(...E.a), D(...E.b)]; };
  const etapaDe = dt => { for (let i = 1; i <= ETAPAS.length; i++) { const r = etRange(i); if (dt >= r[0] && dt <= r[1]) return i; } return 0; };
  // contagens
  const porMes = MESES.map((_, i) => { let n = 0; for (let d = 1; d <= new Date(ano, i + 1, 0).getDate(); d++) if (letivo(D(i + 1, d))) n++; return n; });
  const puro = [0, 0, 0, 0, 0, 0, 0], total = [0, 0, 0, 0, 0, 0, 0], repoPor = [[], [], [], [], [], [], []];
  for (let dt = new Date(INICIO); dt <= FIM; dt.setDate(dt.getDate() + 1)) {
    if (!letivo(dt)) continue;
    puro[dt.getDay()]++; total[horarioDe(dt)]++;
    if (REPO[chaveDia(dt)]) repoPor[REPO[chaveDia(dt)]].push(fmt(dt));
  }
  const SEMANAIS = [1, 2, 3, 4, 5].map(w => {
    const outros = [];
    for (let dt = new Date(INICIO); dt <= FIM; dt.setDate(dt.getDate() + 1)) if (letivo(dt) && dt.getDay() === w && horarioDe(dt) !== w) outros.push(fmt(dt) + ' segue ' + WDL[horarioDe(dt)].toLowerCase());
    return [WDL[w], puro[w], [repoPor[w].join(' · '), outros.join(' · ')].filter(Boolean).join(' | ') || '—', total[w]];
  }).concat([['Sábado', puro[6], 'ver sábados letivos', '']]);
  const SABADOS = def.reposicoes.filter(([m, d]) => D(m, d).getDay() === 6).map(([m, d, w, s]) => [pad(d) + '/' + pad(m), s, 'vale ' + WDL[w].toLowerCase()]);
  const TOTAL_DIAS = porMes.reduce((a, b) => a + b, 0);
  function etapaAtual() { const t = hoje(); for (const E of ETAPAS) { if (t <= D(...E.b)) return E.n; } return ETAPAS.length; }
  return {
    ANO: ano, situacao: def.situacao, observacoes: def.observacoes, EV, REPO, ETAPAS, TOTAL_DIAS, TOTAL_HORAS: TOTAL_DIAS * HORAS_POR_DIA,
    CONSELHO: def.conselho, RECUPERACAO: def.recuperacao, SABADOS, SEMANAIS, PORMES: porMes,
    D, INICIO, FIM, letivo, horarioDe, etRange, etapaDe, etapaAtual, evento: dt => EV[chaveDia(dt)] || null
  };
}

export const ANOS = Object.keys(DEFINICOES).map(Number);
export const ANO_ATIVO = 2026;   // ano em uso no diário (frequência, notas, conteúdos)
const ATIVO = criarCalendario(ANO_ATIVO);
export const CAL = ATIVO;
export const { ANO, EV, REPO, ETAPAS, TOTAL_DIAS, TOTAL_HORAS, CONSELHO, SABADOS, SEMANAIS, D, INICIO, FIM, letivo, horarioDe, etRange, etapaDe, etapaAtual, evento } = ATIVO;
