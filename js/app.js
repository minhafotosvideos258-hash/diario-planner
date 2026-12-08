import * as C from './calendario.js';
import { criarStore, MODO } from './store.js';

// ------------------------------------------------------------------ constantes
const DISC = [
  { k: 'por', c: 'L. PORTUGUESA', n: 'LÍNGUA PORTUGUESA', s: 'PORT.' },
  { k: 'mat', c: 'MATEMÁTICA', n: 'MATEMÁTICA', s: 'MAT.' },
  { k: 'cie', c: 'CIÊNCIAS', n: 'CIÊNCIAS', s: 'CIÊN.' },
  { k: 'geo', c: 'GEOGRAFIA', n: 'GEOGRAFIA', s: 'GEO.' },
  { k: 'his', c: 'HISTÓRIA', n: 'HISTÓRIA', s: 'HIST.' },
  { k: 'ing', c: 'L. INGLESA', n: 'LÍNGUA INGLESA', s: 'INGL.' },
  { k: 'rob', c: 'ROBÓTICA', n: 'ROBÓTICA', s: 'ROB.' },
  { k: 'soc', c: 'SOCIOEMOCIONAL', n: 'SOCIOEMOCIONAL', s: 'SOCIO.' },
  { k: 'art', c: 'ARTE', n: 'ARTE', s: 'ARTE' },
  { k: 'edf', c: 'ED. FÍSICA', n: 'EDUCAÇÃO FÍSICA', s: 'ED. F.' }
];
const DM = Object.fromEntries(DISC.map(d => [d.k, d]));
const SERIES = [
  [1, '#c0392b', 'ANOS INICIAIS'], [2, '#c0571a', 'ANOS INICIAIS'], [3, '#8a6d0b', 'ANOS INICIAIS'], [4, '#1e8449', 'ANOS INICIAIS'],
  [5, '#117a65', 'ANOS INICIAIS'], [6, '#2471a3', 'ANOS FINAIS'], [7, '#7d3c98', 'ANOS FINAIS'], [8, '#b0185a', 'ANOS FINAIS'], [9, '#6d4c41', 'ANOS FINAIS']
].map(([id, cor, nivel]) => ({ id, cor, nivel, label: id + 'º ANO', curto: id + 'º' }));
// Lista padrão de turmas: 1º e 2º ano com A e B; do 3º ao 9º, turma única
const PADRAO_TURMAS = [['1A', 1, 'A'], ['1B', 1, 'B'], ['2A', 2, 'A'], ['2B', 2, 'B'], ['3', 3, ''], ['4', 4, ''], ['5', 5, ''], ['6', 6, ''], ['7', 7, ''], ['8', 8, ''], ['9', 9, '']];
const MOTIVOS = { '': 'Ativo', TR: 'Transferido', RM: 'Remanejado', DE: 'Desistente', OB: 'Óbito' };
const PAPEIS = { admin: 'Escola / coordenação', professor: 'Professor(a)', responsavel: 'Responsável' };

// ------------------------------------------------------------------ utilidades
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const num = v => { if (v === undefined || v === null || v === '') return null; const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; };
const nf = (n, d = 1) => n === null || n === undefined || isNaN(n) ? '—' : n.toFixed(d).replace('.', ',');
const pct = n => n === null ? '—' : Math.round(n) + '%';
function nest(f, v) { const ks = f.split('.'), o = {}; let c = o; ks.forEach((k, i) => { if (i === ks.length - 1) c[k] = v; else c = c[k] = {}; }); return o; }
function setIn(obj, f, v) { const ks = f.split('.'); let c = obj; ks.slice(0, -1).forEach(k => { if (!c[k] || typeof c[k] !== 'object') c[k] = {}; c = c[k]; }); c[ks[ks.length - 1]] = v; }
const getIn = (obj, f) => f.split('.').reduce((c, k) => (c == null ? undefined : c[k]), obj);
const idNovo = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const ordemAlunos = (a, b) => (a.numero || 999) - (b.numero || 999) || String(a.nome).localeCompare(String(b.nome));
function toast(msg, ms = 3200) { const t = document.getElementById('toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => { t.style.display = 'none'; }, ms); }

// ------------------------------------------------------------------ estado
const S = { store: null, user: null, perfil: null, escola: {}, fechadas: {}, turmas: [], v: null, materia: '' };
function setMateria(k) {
  S.materia = k || '';
  try { localStorage.setItem('diario-materia-' + (S.user && S.user.email), S.materia); } catch (e) {}
}
function lerMateria() {
  let k = ''; try { k = localStorage.getItem('diario-materia-' + S.user.email) || ''; } catch (e) {}
  const minhas = materiasDisponiveis();
  if (!minhas.some(d => d.k === k)) k = minhas.length === 1 ? minhas[0].k : '';
  S.materia = k;
}
function materiasDisponiveis() {
  if (isAdmin()) return DISC;
  if (!isProf()) return [];
  const ks = new Set((S.perfil.atribuicoes || []).map(x => x.split('|')[1]));
  return DISC.filter(d => ks.has(d.k));
}
const turmasDaSerie = n => S.turmas.filter(t => t.serie === +n && (S.materia ? podeDisc(t.id, S.materia) : podeTurma(t.id)))
  .sort((a, b) => String(a.letra).localeCompare(b.letra));
const app = document.getElementById('app');
const isAdmin = () => S.perfil && S.perfil.papel === 'admin';
const isProf = () => S.perfil && S.perfil.papel === 'professor';
const isResp = () => S.perfil && S.perfil.papel === 'responsavel';
const podeDisc = (t, d) => isAdmin() || (isProf() && (S.perfil.atribuicoes || []).includes(t + '|' + d));
const discsDaTurma = t => DISC.filter(d => podeDisc(t, d.k));
const podeTurma = t => isAdmin() || (isProf() && (S.perfil.turmas || []).includes(t));
const travada = e => !!S.fechadas[e] && !isAdmin();
const turma = id => S.turmas.find(t => t.id === id);
function serieInfo(n) {
  n = +n;
  if (n <= 9) return SERIES[n - 1];
  const nome = (S.escola.seriesExtras || {})[n];
  return { id: n, cor: '#7f8c8d', nivel: 'SÉRIE EXTRA', label: nome || 'ABA EXTRA', curto: '+' };
}
const nomeTurma = t => t ? serieInfo(t.serie).label + (t.letra ? ' ' + t.letra : '') : '';
const pontosEt = () => num(S.escola.pontosEtapa) || 25;
const mediaPct = () => num(S.escola.mediaPct) || 60;
const freqMin = () => num(S.escola.freqMin) || 75;

// ------------------------------------------------------------------ regras do diário
const diarioVazio = () => ({ horario: {}, dias: {}, conteudo: {}, ativ: {}, obs: '' });
function colsFor(d, e) {
  const dias = getIn(d, 'dias.' + e) || {}, out = [];
  Object.keys(dias).sort().forEach(k => { const n = +dias[k] || 0, dt = C.deIso(k); for (let i = 0; i < n; i++) out.push({ dt, iso: k, i, n, key: k + '#' + i }); });
  return out;
}
function prevFor(d, e) {
  const r = C.etRange(e); let t = 0;
  for (let dt = new Date(r[0]); dt <= r[1]; dt.setDate(dt.getDate() + 1)) if (C.letivo(dt)) t += +((d.horario || {})[C.horarioDe(dt)] || 0);
  return t;
}
const dada = c => c.dt <= C.hoje();
const ativo = (a, dt) => (!a.entrada || dt >= C.deIso(a.entrada)) && (!a.saida || dt <= C.deIso(a.saida));
function freqAluno(nd, cols, e, a) {
  let aulas = 0, faltas = 0;
  cols.forEach(c => { if (!dada(c) || !ativo(a, c.dt)) return; aulas++; if (getIn(nd, 'faltas.' + e + '.' + c.key)) faltas++; });
  const semData = +(getIn(nd, 'faltasSemData.' + e) || 0);
  return { aulas, faltas: faltas + semData, semData };
}
function somaNotas(nd, e) { let t = 0, any = false; for (let j = 0; j < 8; j++) { const v = num(getIn(nd, 'notas.' + e + '.' + j)); if (v !== null) { t += v; any = true; } } return any ? t : null; }
function notaEtapa(nd, e) { const s = somaNotas(nd, e), r = num(getIn(nd, 'rec.' + e)); if (r !== null) return Math.max(s || 0, r); return s; }
function totalAno(nd) { let t = 0, any = false; for (let e = 1; e <= 4; e++) { const v = notaEtapa(nd, e); if (v !== null) { t += v; any = true; } } return any ? t : null; }
function situacao(nd) {
  const media = pontosEt() * 4 * mediaPct() / 100, tot = totalAno(nd), rf = num(getIn(nd, 'recFinal'));
  const completo = [1, 2, 3, 4].every(e => notaEtapa(nd, e) !== null);
  if (C.hoje() <= C.FIM && !S.fechadas.final) return { txt: 'Em andamento', cls: '', res: tot };
  if (!completo) return { txt: 'Notas incompletas', cls: 'ruim', res: tot };
  if (tot === null) return { txt: 'Sem notas', cls: '', res: null };
  if (tot >= media) return { txt: 'Aprovado', cls: 'bom', res: tot };
  if (rf === null) return { txt: 'Recuperação final', cls: 'ruim', res: tot };
  const res = Math.max(tot, rf);
  return res >= media ? { txt: 'Aprovado após recuperação', cls: 'bom', res } : { txt: 'Reprovado', cls: 'ruim', res };
}

// ------------------------------------------------------------------ dados
const alunosDaTurma = async t => (await S.store.query('alunos', [['turmaId', '==', t]])).sort(ordemAlunos);
async function carregarChave(v, t, d) {
  const chave = t + '|' + d;
  const [diario, alunos, notas] = await Promise.all([S.store.get('diarios/' + chave), alunosDaTurma(t), S.store.query('notas', [['chave', '==', chave]])]);
  v.chave = chave; v.t = t; v.d = d; v.alunos = alunos;
  v.docs['diarios/' + chave] = Object.assign(diarioVazio(), diario || {});
  const porAluno = Object.fromEntries(notas.map(n => [n.alunoId, n]));
  alunos.forEach(a => { v.docs['notas/' + chave + '|' + a.id] = porAluno[a.id] || {}; });
}
const diarioDe = v => v.docs['diarios/' + v.chave];
const notaDoc = (v, a) => v.docs['notas/' + v.chave + '|' + a.id];
function base(path) {
  const [col, id] = [path.slice(0, path.indexOf('/')), path.slice(path.indexOf('/') + 1)];
  if (col === 'notas') { const [t, d, a] = id.split('|'); return { chave: t + '|' + d, turmaId: t, disc: d, alunoId: a }; }
  if (col === 'diarios') { const [t, d] = id.split('|'); return { chave: id, turmaId: t, disc: d }; }
  return {};
}
async function salvar(path, f, val, redesenha = true) {
  if (S.v && S.v.docs) { if (!S.v.docs[path]) S.v.docs[path] = {}; setIn(S.v.docs[path], f, val); }
  if (redesenha) agendar();
  try { await S.store.set(path, Object.assign(base(path), nest(f, val))); }
  catch (e) { console.error(e); toast('Não foi possível salvar: sem permissão ou etapa fechada.'); route(); }
}
async function salvarObj(path, obj, redesenha = true) {
  if (S.v && S.v.docs) S.v.docs[path] = deep(S.v.docs[path] || {}, obj);
  if (redesenha) agendar();
  try { await S.store.set(path, Object.assign(base(path), obj)); }
  catch (e) { console.error(e); toast('Não foi possível salvar: sem permissão ou etapa fechada.'); route(); }
}
function deep(a, b) { const o = Object.assign({}, a); for (const k in b) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? deep(o[k] || {}, b[k]) : b[k]; return o; }

// ------------------------------------------------------------------ casca (topo, abas, caderno)
function aplicarTema() {
  const r = document.documentElement.style;
  r.setProperty('--cor', S.escola.corCapa || '#1f3a6b');
  r.setProperty('--dest', S.escola.corDestaque || '#ffd75e');
  document.title = 'Diário de Classe · ' + (S.escola.nome || '');
  let ic = document.querySelector('link[rel="icon"]'); if (!ic) { ic = document.createElement('link'); ic.rel = 'icon'; document.head.appendChild(ic); }
  ic.href = logoSrc();
}
const espiral = () => '<div class="espiral" aria-hidden="true">' + '<i></i>'.repeat(14) + '</div>';
// Logo: a enviada pela escola no painel; sem ela, a logo padrão do site (img/logo.webp)
const LOGO_PADRAO = 'img/logo.webp';
const logoSrc = () => S.escola.logo || LOGO_PADRAO;
function logoHTML(tam = 150) {
  return '<div class="logo-circ" style="width:' + tam + 'px;height:' + tam + 'px"><img src="' + esc(logoSrc()) + '" alt="Logo da escola"></div>';
}
function seriesNoMenu(nivel) {
  const s = SERIES.filter(x => x.nivel === nivel).filter(x => isAdmin() || turmasDaSerie(x.id).length);
  return s.map(x => '<a href="#/serie/' + x.id + '">' + x.label + '</a>').join('') || '<a href="#/" aria-disabled="true">Nenhuma série</a>';
}
function topo() {
  let nav = '<a href="#/">INÍCIO</a><a href="#/calendario">CALENDÁRIO</a>';
  if (isAdmin()) nav += '<div class="menu"><button type="button" data-menu aria-haspopup="true">BOLETINS ▾</button><div class="dd">' + [1, 2, 3, 4].map(e => '<a href="#/boletins/' + e + '">' + e + 'ª ETAPA</a>').join('') + '<a href="#/boletins/0">RESULTADO FINAL</a></div></div>';
  if (!isResp()) {
    nav += '<div class="menu"><button type="button" data-menu aria-haspopup="true">ANOS INICIAIS ▾</button><div class="dd">' + seriesNoMenu('ANOS INICIAIS') + '</div></div>';
    nav += '<div class="menu"><button type="button" data-menu aria-haspopup="true">ANOS FINAIS ▾</button><div class="dd">' + seriesNoMenu('ANOS FINAIS') + '</div></div>';
    nav += '<a href="#/alertas">ALERTAS</a>';
  }
  if (isAdmin()) nav += '<a href="#/admin/escola">PAINEL DA ESCOLA</a>';
  nav += '<button type="button" class="btn-topo" data-act="sair">SAIR</button>';
  const mat = !isResp() ? '<a href="#/" class="pill" style="background:var(--dest);color:#1b1b1b;text-decoration:none" title="Trocar a matéria">' + (S.materia ? DM[S.materia].c + ' ▾' : 'ESCOLHER MATÉRIA') + '</a>' : '';
  return '<header class="topo"><span class="marca">DIÁRIOS</span><span class="escola">' + esc(S.escola.nome || '') + ' · ' + C.ANO + '</span>' + mat +
    '<nav aria-label="Menu principal">' + nav + '</nav><div class="usuario">' + esc(S.perfil.nome || S.user.email) + '<br>' + PAPEIS[S.perfil.papel] + '</div></header>' +
    (MODO === 'demo' ? '<div class="faixa-demo nao-imp">MODO DEMONSTRAÇÃO: os dados ficam só neste navegador. <button type="button" data-act="resetDemo">Recomeçar demonstração</button></div>' : '');
}
function abas(ativa) {
  if (isResp()) {
    const filhos = S.v && S.v.filhosAbas || S.filhos || [];
    return '<nav class="abas" aria-label="Filhos">' + filhos.map(f => {
      const t = turma(f.turmaId), cor = t ? serieInfo(t.serie).cor : '#7f8c8d';
      return '<a class="aba' + (ativa === 'aluno:' + f.id ? ' ativa' : '') + '" style="background:' + cor + '" href="#/aluno/' + f.id + '"><b>' + esc(String(f.nome || '').split(' ')[0].slice(0, 7)) + '</b><span>' + esc(t ? serieInfo(t.serie).curto + (t.letra || '') : '') + '</span></a>';
    }).join('') + '<a class="aba' + (ativa === 'cal' ? ' ativa' : '') + '" style="background:#1f3a6b" href="#/calendario"><b>CAL</b><span>CALEND.</span></a></nav>';
  }
  const ex = S.escola.seriesExtras || {};
  const lista = SERIES.concat([10, 11].map(n => serieInfo(n)));
  return '<nav class="abas" aria-label="Séries">' + lista.map(s => {
    const temTurma = turmasDaSerie(s.id).length > 0;
    const extraVazia = s.id > 9 && !ex[s.id];
    const cls = 'aba' + (ativa === s.id ? ' ativa' : '') + (s.id > 9 ? ' extra' : '') + (!temTurma && !(isAdmin() && !extraVazia) ? ' off' : '');
    const href = extraVazia ? '#/extra/' + s.id : '#/serie/' + s.id;
    return '<a class="' + cls + '" style="background:' + s.cor + '" href="' + href + '" aria-label="' + esc(s.label) + '"><b>' + (s.id > 9 ? '+' : s.id + 'º') + '</b><span>' + (s.id > 9 ? (extraVazia ? 'EXTRA' : esc(s.label.slice(0, 8))) : 'ANO') + '</span></a>';
  }).join('') + '</nav>';
}
function casca(r) {
  const conteudo = r.unica !== undefined ? '<section class="pagina">' + r.unica + '</section>'
    : '<section class="pagina' + (r.capa ? ' capa-esq' : '') + '"' + (r.esqStyle ? ' style="' + r.esqStyle + '"' : '') + '>' + r.esq + '</section>' + espiral() + '<section class="pagina"' + (r.dirStyle ? ' style="' + r.dirStyle + '"' : '') + '>' + r.dir + '</section>';
  return topo() + '<div class="mesa"><main class="caderno" id="conteudo"><div class="folhas">' + conteudo + '</div></main>' + abas(r.aba) + '</div>';
}
function cabImp(titulo, extra = '') {
  return '<div class="so-imp"><div class="cab-imp"><img src="' + esc(logoSrc()) + '" alt="">' +
    '<div><b style="font-size:15px">' + esc(S.escola.nome) + '</b><br>' + esc(S.escola.endereco || '') + '<br><b>' + esc(titulo) + '</b> ' + extra + '</div></div></div>';
}
const assinaturas = (...nomes) => '<div class="assinaturas so-imp" style="display:none">' + nomes.map(n => '<div>' + esc(n) + '</div>').join('') + '</div>';

// ------------------------------------------------------------------ desenho e rotas
let agendado = null;
function agendar() { clearTimeout(agendado); agendado = setTimeout(desenhar, 0); }
function desenhar() {
  if (!S.v || !S.v.view) return;
  const ae = document.activeElement, foco = ae && ae.id, sel = ae && 'selectionStart' in ae ? [ae.selectionStart, ae.selectionEnd] : null;
  const rolagens = Array.from(document.querySelectorAll('[data-rola]')).map(el => [el.dataset.rola, el.scrollTop, el.scrollLeft]);
  const y = window.scrollY;
  app.innerHTML = casca(S.v.view.draw(S.v));
  rolagens.forEach(([k, t, l]) => { const el = document.querySelector('[data-rola="' + k + '"]'); if (el) { el.scrollTop = t; el.scrollLeft = l; } });
  window.scrollTo(0, y);
  if (foco) { const el = document.getElementById(foco); if (el) { el.focus({ preventScroll: true }); if (sel && el.setSelectionRange && el.type !== 'date' && el.type !== 'number') try { el.setSelectionRange(sel[0], sel[1]); } catch (e) {} } }
}
async function route() {
  if (!S.perfil) return;
  const partes = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const nome = partes[0] || '';
  const V = VIEWS[nome] || VIEWS[''];
  const v = { docs: {}, p: partes.slice(1), view: V };
  S.v = v;
  if (!app.querySelector('.mesa')) app.innerHTML = '<div class="carregando">Carregando…</div>';
  else { const c = document.getElementById('conteudo'); if (c) c.style.opacity = '.6'; }
  try {
    await V.load(v);
    if (S.v !== v || v.ir) return;
    app.innerHTML = casca(V.draw(v));
    window.scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    if (S.v !== v) return;
    v.view = VIEWS.erro; v.msg = e.message || String(e);
    app.innerHTML = casca(VIEWS.erro.draw(v));
  }
}
function semAcesso() { throw new Error('Você não tem acesso a esta página.'); }

const VIEWS = {};
VIEWS.erro = { load() {}, draw: v => ({ unica: '<div class="aviso erro">' + esc(v.msg) + '</div><p><a class="btn" href="#/">Voltar ao início</a></p>' }) };

// ---------- CAPA
VIEWS[''] = {
  async load(v) {
    if (isResp()) v.filhos = await carregarFilhos();
  },
  draw(v) {
    const EA = C.etapaAtual(), E = C.ETAPAS[EA - 1];
    const esq = logoHTML() + '<div style="color:var(--dest);font-size:34px;font-weight:700;line-height:1.1;max-width:520px">' + esc(S.escola.nome) + '</div>' +
      '<div style="font-size:92px;font-weight:700;line-height:1">' + C.ANO + '</div><div style="color:#c9daf8;font-size:22px;letter-spacing:4px">DIÁRIO DE CLASSE</div>' +
      '<div style="color:#c9daf8;font-size:14px">Ensino Fundamental · Anos Iniciais e Anos Finais</div>';
    let dir = '<div><div class="sub">HOJE · ' + C.fmt(C.hoje()) + '/' + C.ANO + '</div><h1>' + EA + 'ª ETAPA</h1><div>' + E.per + (S.fechadas[EA] ? ' · fechada' : '') + '</div></div>' +
      '<p style="margin:0">Olá, <b>' + esc(S.perfil.nome || S.user.email) + '</b> (' + PAPEIS[S.perfil.papel] + ').</p>';
    if (isResp()) {
      dir += '<h2 class="sublinhado">MEUS FILHOS</h2>';
      dir += v.filhos.length ? '<div class="grade-btns">' + v.filhos.map(f => { const t = turma(f.turmaId); return '<a class="filho" style="background:' + (t ? serieInfo(t.serie).cor : '#7f8c8d') + '" href="#/aluno/' + f.id + '"><b>' + esc(f.nome) + '</b><span>' + esc(nomeTurma(t)) + ' · ver notas e frequência</span></a>'; }).join('') + '</div>'
        : '<div class="aviso">Nenhum aluno vinculado ao seu e-mail ainda. Fale com a secretaria da escola.</div>';
      dir += '<a class="btn" href="#/calendario">CALENDÁRIO LETIVO</a>';
    } else {
      const mats = materiasDisponiveis();
      dir += '<div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn" href="#/calendario">CALENDÁRIO LETIVO</a>' + (isAdmin() ? '<a class="btn" href="#/boletins/' + EA + '">BOLETINS</a>' : '') + '<a class="btn" href="#/alertas">ALERTAS</a>' + (isAdmin() ? '<a class="btn pri" href="#/admin/escola">PAINEL DA ESCOLA</a>' : '') + '</div>';
      if (!mats.length) dir += '<div class="aviso">A coordenação ainda não vinculou turmas e disciplinas ao seu cadastro.</div>';
      else {
        dir += '<h2 class="sublinhado">1. ESCOLHA SUA MATÉRIA</h2><div class="grade-btns" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr))">' +
          mats.map(d => '<button type="button" class="btn' + (S.materia === d.k ? ' pri' : '') + '" style="min-height:52px" data-act="materia" data-k="' + d.k + '" aria-pressed="' + (S.materia === d.k) + '">' + d.c + '</button>').join('') + '</div>';
        if (S.materia) {
          const ss = SERIES.concat([10, 11].map(serieInfo)).filter(s => turmasDaSerie(s.id).length);
          dir += '<h2 class="sublinhado">2. ESCOLHA A SÉRIE · ' + DM[S.materia].c + '</h2><p class="sub" style="margin:0">As abas coloridas ao lado também abrem direto em ' + DM[S.materia].c + '.</p>' +
            (ss.length ? '<div class="grade-btns" style="grid-template-columns:repeat(auto-fill,minmax(120px,1fr))">' + ss.map(s => '<a class="btn" style="background:' + s.cor + ';color:#fff;border:0;min-height:56px;flex-direction:column" href="#/serie/' + s.id + '">' + esc(s.label) + '<span style="font-weight:400;font-size:11px">' + turmasDaSerie(s.id).map(t => esc(t.letra || 'turma única')).join(' · ') + '</span></a>').join('') + '</div>'
              : '<div class="aviso">Nenhuma turma com ' + DM[S.materia].c + (isAdmin() ? '. Cadastre turmas em <a href="#/admin/turmas">Painel da escola › Turmas</a>.' : ' atribuída a você.') + '</div>');
        } else dir += '<div class="aviso">Escolha a matéria acima. Depois, cada série abre direto nela.</div>';
      }
    }
    return { capa: true, esq, dir, aba: isResp() ? null : null };
  }
};
async function carregarFilhos() {
  const ids = S.perfil.alunos || [];
  const lst = (await Promise.all(ids.map(id => S.store.get('alunos/' + id).then(a => a ? Object.assign({ id }, a) : null)))).filter(Boolean);
  S.filhos = lst;
  return lst;
}

// ---------- CALENDÁRIO LETIVO
function mesHTML(m, opts = {}) {
  const K = opts.cal || C.CAL;
  const first = new Date(K.ANO, m - 1, 1).getDay(), nd = new Date(K.ANO, m, 0).getDate(), T = C.hoje();
  let cells = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(w => '<span class="wd">' + w + '</span>').join('') + '<span></span>'.repeat(first), cont = 0;
  for (let d = 1; d <= nd; d++) {
    const dt = K.D(m, d), ev = K.evento(dt), L = K.letivo(dt);
    let cls = L ? 'd-let' : ''; if (ev) cls += ' d-' + ev.t; if (+dt === +T) cls += ' d-hoje';
    const tit = C.pad(d) + '/' + C.pad(m) + (ev ? ' – ' + ev.s : L ? ' – dia letivo' : '');
    if (opts.cel) { const r = opts.cel(dt, cls, tit); cells += r.html; cont += r.n; }
    else { if (L) cont++; cells += '<span class="' + cls + '" title="' + esc(tit) + '">' + d + '</span>'; }
  }
  return '<div class="mes"><header>' + C.MESES[m - 1] + '<span>' + cont + (opts.unid || '') + '</span></header><div class="dias">' + cells + '</div></div>';
}
VIEWS.calendario = {
  load(v) { v.ano = +v.p[0] || C.ANO_ATIVO; v.K = C.criarCalendario(v.ano) || C.CAL; v.ano = v.K.ANO; },
  draw(v) {
    const K = v.K, ativo = K.ANO === C.ANO_ATIVO;
    const anos = '<div class="chips nao-imp">' + C.ANOS.map(a => '<a class="chip' + (a === K.ANO ? ' on' : '') + '" href="#/calendario/' + a + '">' + a + (a === C.ANO_ATIVO ? ' (em uso)' : '') + '</a>').join('') + '</div>';
    const esq = '<div class="titulo-linha sublinhado">' + logoHTML(46) + '<div><h1>CALENDÁRIO LETIVO ' + K.ANO + '</h1><div class="sub">' + esc(S.escola.nome) + ' · Ensino Fundamental (Anos Iniciais e Anos Finais) · ' + K.TOTAL_DIAS + ' dias letivos</div></div><div class="dir">' + anos + '<button class="btn peq nao-imp" data-act="imprimir">Imprimir</button></div></div>' +
      (K.situacao === 'proposta' ? '<div class="aviso"><b>Proposta de calendário ' + K.ANO + '.</b> Confira com a direção antes de usar. O diário continua usando o calendário de ' + C.ANO_ATIVO + ' até a virada do ano letivo.</div>' : '') +
      '<div class="meses">' + C.MESES.map((_, i) => mesHTML(i + 1, { cal: K })).join('') + '</div><div class="sub">Passe o mouse (ou toque) em um dia para ver o evento. O dia de hoje tem contorno vermelho.</div>';
    const leg = '<div class="legenda">' + C.LEGENDA.map(([c, t]) => '<span><span class="sw d-' + c + '" style="' + (c === 'let' ? 'background:var(--creme);border:1px solid #ddd' : '') + '"></span>' + t + '</span>').join('') + '</div>';
    const porMes = C.MESES.map((m, i) => [m.slice(0, 3), K.PORMES[i]]);
    const dir = '<h3>LEGENDA</h3>' + leg +
      '<h3>ETAPAS LETIVAS</h3><div class="tab-info" style="grid-template-columns:50px 1fr 50px 70px"><div class="h">Etapa</div><div class="h">Período</div><div class="h">Dias</div><div class="h">C. horária</div>' +
      K.ETAPAS.map(E => '<div>' + E.n + 'ª' + (ativo && S.fechadas[E.n] ? ' 🔒' : '') + '</div><div>' + E.per + '</div><div>' + E.dias + '</div><div>' + E.horas + 'h</div>').join('') +
      '<div class="h" style="grid-column:span 2;text-align:right">TOTAL</div><div class="h">' + K.TOTAL_DIAS + '</div><div class="h">' + K.TOTAL_HORAS + 'h</div></div>' +
      '<div class="duas-col"><div><h3>DIAS LETIVOS POR MÊS</h3><div class="tab-info" style="grid-template-columns:repeat(4,1fr);text-align:center">' + porMes.map(([m, n]) => '<div><b style="color:var(--cor)">' + m + '</b><br>' + n + '</div>').join('') + '</div></div>' +
      '<div><h3>SÁBADOS LETIVOS</h3><div class="tab-info" style="grid-template-columns:46px 1fr">' + K.SABADOS.map(s => '<div>' + s[0] + '</div><div>' + esc(s[1]) + ' <i>(' + s[2] + ')</i></div>').join('') + '</div></div></div>' +
      '<h3>DIAS LETIVOS SEMANAIS + REPOSIÇÃO</h3><div class="tab-info" style="grid-template-columns:70px 44px 1fr 34px"><div class="h">Dia</div><div class="h">Dias</div><div class="h">Reposição</div><div class="h">=</div>' +
      K.SEMANAIS.map(s => '<div>' + s[0] + '</div><div>' + s[1] + '</div><div>' + s[2] + '</div><div><b>' + s[3] + '</b></div>').join('') + '</div>' +
      '<h3>OUTRAS INFORMAÇÕES</h3><div style="font-size:13px;line-height:1.6">Hino Nacional (Lei nº 12.031/2009): executado toda <b>sexta-feira</b>.<br>Conselho de Classe: <b>' + K.CONSELHO + '</b>' + (isResp() || !ativo ? '' : ' · <a href="#/conselhos">atas do Conselho de Classe</a>') + '<br>Recuperação final: <b>' + K.RECUPERACAO + '</b><br>' + esc(S.escola.endereco || '') + '</div>' +
      (K.observacoes.length ? '<h3>OBSERVAÇÕES SOBRE ' + K.ANO + '</h3><ul style="font-size:13px;line-height:1.5;margin:0;padding-left:18px">' + K.observacoes.map(o => '<li>' + esc(o) + '</li>').join('') + '</ul>' : '');
    return { esq, dir, esqStyle: 'flex:1.25', aba: isResp() ? 'cal' : null };
  }
};

// ---------- SÉRIE
VIEWS.serie = {
  load(v) {
    v.n = +v.p[0]; v.ts = turmasDaSerie(v.n);
    // Com a matéria escolhida e uma única turma, abre direto a capa da matéria.
    if (S.materia && v.ts.length === 1) { location.replace('#/disc/' + v.ts[0].id + '/' + S.materia); v.ir = true; }
  },
  draw(v) {
    const s = serieInfo(v.n), M = S.materia ? DM[S.materia] : null;
    const esq = '<div style="background:' + s.cor + ';color:#fff;border-radius:8px;padding:14px 18px"><div style="font-size:30px;font-weight:700;line-height:1">' + esc(s.label) + '</div><div style="font-size:13px;letter-spacing:1px;margin-top:4px">ENSINO FUNDAMENTAL · ' + s.nivel + (M ? ' · ' + M.c : '') + '</div></div>' +
      '<h2>ESCOLHA A TURMA' + (M ? ' · ' + M.c : '') + '</h2>' + (v.ts.length ? '<div class="grade-btns">' + v.ts.map(t => '<a class="btn" style="min-height:80px;font-size:22px;border-left:8px solid ' + s.cor + '" href="' + (M ? '#/disc/' + t.id + '/' + M.k : '#/turma/' + t.id) + '">' + esc(nomeTurma(t)) + '</a>').join('') + '</div>' +
        (M ? '<div class="chips">' + v.ts.map(t => '<a class="chip" href="#/turma/' + t.id + '">Registro dos alunos · ' + esc(nomeTurma(t)) + '</a>').join('') + '</div>' : '')
        : '<div class="aviso">Nenhuma turma cadastrada nesta série' + (isAdmin() ? '. <a href="#/admin/turmas">Cadastrar turma</a>' : ' para você.') + '</div>');
    const dir = '<h2 class="sublinhado">COMO FUNCIONA</h2><ol style="line-height:1.7;margin:0;padding-left:20px"><li>Escolha a turma (A, B…).</li><li>Escolha a disciplina.</li><li>Na capa da disciplina, marque os dias de aula no <b>calendário de aulas</b> (ou use o horário semanal).</li><li>Lance frequência, avaliações, conteúdos e pareceres por etapa.</li></ol>' +
      (isProf() ? '<div class="aviso">Você vê apenas as turmas e disciplinas atribuídas a você pela coordenação.</div>' : '');
    return { esq, dir, aba: v.n };
  }
};
VIEWS.extra = { load(v) { v.n = +v.p[0]; }, draw: v => ({ unica: '<div style="text-align:center;padding:60px 20px;color:#6b6b6b"><div style="font-size:64px">+</div><h2>Aba reservada</h2><p>Espaço livre para uma nova série ou turma.' + (isAdmin() ? ' Dê um nome a ela em <a href="#/admin/escola">Painel da escola › Dados da escola</a>.' : '') + '</p></div>', aba: v.n }) };

// ---------- TURMA
VIEWS.turma = {
  async load(v) {
    v.t = turma(v.p[0]); if (!v.t || !podeTurma(v.t.id)) semAcesso();
    v.alunos = await alunosDaTurma(v.t.id);
  },
  draw(v) {
    const s = serieInfo(v.t.serie), ds = discsDaTurma(v.t.id);
    const esq = '<div class="titulo-linha"><a class="btn peq" href="#/serie/' + s.id + '">‹ ' + esc(s.label) + '</a></div>' +
      '<div style="background:' + s.cor + ';color:#fff;border-radius:8px;padding:14px 18px"><div style="font-size:30px;font-weight:700;line-height:1">' + esc(nomeTurma(v.t)) + '</div><div style="font-size:13px;letter-spacing:1px;margin-top:4px">ENSINO FUNDAMENTAL · ' + s.nivel + '</div></div>' +
      '<h2>ESCOLHA A DISCIPLINA</h2><div class="grade-btns">' + ds.map(d => '<a class="btn" style="min-height:58px;border-left:6px solid ' + s.cor + ';justify-content:flex-start" href="#/disc/' + v.t.id + '/' + d.k + '">' + d.c + '</a>').join('') + '</div>' +
      (isAdmin() ? '<h3>BOLETIM DA TURMA</h3><div class="chips">' + [1, 2, 3, 4].map(e => '<a class="chip" href="#/boletim/' + v.t.id + '/' + e + '">' + e + 'ª etapa</a>').join('') + '<a class="chip" href="#/boletim/' + v.t.id + '/0">Resultado final</a></div>' : '') +
      '<div class="chips"><a class="chip" href="#/conselho/' + v.t.id + '">Ata do Conselho de Classe</a><a class="chip" href="#/alertas/' + v.t.id + '">Alertas da turma</a></div>';
    const lista = v.alunos.length ? '<div class="tab-info" style="grid-template-columns:36px 1fr auto">' + v.alunos.map(a => '<div><b>' + esc(a.numero) + '</b></div><div>' + esc(a.nome) + '</div><div class="sub">' + (a.motivo ? MOTIVOS[a.motivo] + (a.saida ? ' em ' + C.fmt(C.deIso(a.saida)) : '') : a.entrada ? 'entrou em ' + C.fmt(C.deIso(a.entrada)) : '') + '</div>').join('') + '</div>'
      : '<div class="aviso">Nenhum aluno cadastrado nesta turma.' + (isAdmin() ? ' <a href="#/admin/alunos/' + v.t.id + '">Cadastrar alunos</a>' : '') + '</div>';
    const dir = '<div class="titulo-linha sublinhado"><h2>REGISTRO DOS ALUNOS</h2><div class="dir">' + (isAdmin() ? '<a class="btn peq" href="#/admin/alunos/' + v.t.id + '">Editar alunos</a>' : '') + '</div></div>' +
      '<div class="kpis"><div class="kpi">Alunos ativos<b>' + v.alunos.filter(a => !a.motivo).length + '</b></div><div class="kpi cinza">Transferidos / outros<b>' + v.alunos.filter(a => a.motivo).length + '</b></div></div>' + lista +
      '<label class="campo" for="obsTurma" style="color:var(--vermelho)">OBSERVAÇÕES GERAIS DA TURMA' + (isAdmin() ? '' : ' (coordenação)') + '</label>' +
      '<textarea id="obsTurma" class="pautado" ' + (isAdmin() ? 'data-path="turmas/' + v.t.id + '" data-f="obs" data-noredraw="1"' : 'readonly') + ' placeholder="Anotações gerais desta turma…">' + esc(v.t.obs || '') + '</textarea>';
    return { esq, dir, aba: v.t.serie };
  }
};

// ---------- DISCIPLINA (capa + etapas)
VIEWS.disc = {
  async load(v) { const [t, d] = v.p; v.tt = turma(t); if (!v.tt || !DM[d] || !podeDisc(t, d)) semAcesso(); if (S.materia !== d) setMateria(d); await carregarChave(v, t, d); },
  draw(v) {
    const dd = diarioDe(v), s = serieInfo(v.tt.serie), EA = C.etapaAtual(), D_ = DM[v.d];
    const ro = isAdmin() || isProf() ? '' : 'disabled';
    const hor = [1, 2, 3, 4, 5].map(w => {
      const n = +((dd.horario || {})[w] || 0);
      return '<div class="' + (n ? 'tem' : '') + '"><b>' + C.WDL[w] + '</b><div class="ctl"><button type="button" data-act="hor" data-w="' + w + '" data-n="' + (n - 1) + '" aria-label="Diminuir aulas de ' + C.WDL[w] + '" ' + ro + '>−</button><b>' + n + '</b><button type="button" data-act="hor" data-w="' + w + '" data-n="' + (n + 1) + '" aria-label="Aumentar aulas de ' + C.WDL[w] + '" ' + ro + '>+</button></div><small>' + (n >= 2 ? 'geminadas' : n ? '1 aula' : 'sem aula') + '</small></div>';
    }).join('');
    const prevs = [1, 2, 3, 4].map(e => prevFor(dd, e)), tot = prevs.reduce((a, b) => a + b, 0);
    const esq = '<div class="titulo-linha"><a class="btn peq" href="#/turma/' + v.t + '">‹ ' + esc(nomeTurma(v.tt)) + '</a><div class="dir"><span class="pill" style="background:' + s.cor + '">' + esc(nomeTurma(v.tt)) + ' · ' + s.nivel + '</span></div></div>' +
      '<div style="text-align:center;padding:8px 0"><div class="disc-titulo" style="background:' + s.cor + '">' + D_.n + '</div></div>' +
      '<div class="sub" style="text-align:center">Professor(a): <b>' + esc(dd.profNome || (isProf() ? S.perfil.nome : '—')) + '</b>' + (dd.profRegistro || (isProf() && S.perfil.registro) ? ' · ' + esc(dd.profRegistro || S.perfil.registro) : '') + '</div>' +
      '<a class="btn ok" style="min-height:52px;font-size:16px" href="#/aulas/' + v.t + '/' + v.d + '">CALENDÁRIO DE AULAS · marcar os dias de aula</a>' +
      '<h3>HORÁRIO SEMANAL <span class="sub" style="font-weight:400">(calcula as aulas previstas e permite marcar tudo de uma vez)</span></h3><div class="horario">' + hor + '</div>' +
      '<h3 style="color:var(--vinho);text-align:center">AULAS PREVISTAS POR ETAPA</h3><div class="tab-info" style="grid-template-columns:1.6fr repeat(5,1fr);text-align:center;border:3px solid #1b1b1b"><div class="h" style="background:var(--creme)">COMPONENTE</div>' + [1, 2, 3, 4].map(e => '<div class="h" style="background:var(--creme)">' + e + 'ª</div>').join('') + '<div class="h" style="background:var(--creme)">T</div><div style="text-align:left;background:#e2f0d9">' + D_.c + '</div>' + prevs.map(p => '<div>' + p + '</div>').join('') + '<div><b>' + tot + '</b></div></div>' +
      '<div class="chips"><a class="chip" href="#/final/' + v.t + '/' + v.d + '">Recuperação final e situação</a><a class="chip" href="#/alertas/' + v.t + '">Alertas</a></div>' +
      '<label class="campo" for="obsDisc" style="color:var(--vermelho)">OBSERVAÇÕES – ' + D_.c + '</label><textarea id="obsDisc" class="entrada" rows="3" data-path="diarios/' + v.chave + '" data-f="obs" data-noredraw="1" placeholder="Observações desta disciplina…">' + esc(dd.obs || '') + '</textarea>';
    const dir = C.ETAPAS.map(E => {
      const cols = colsFor(dd, E.n), dadas = cols.filter(dada).length, clara = E.n >= 3;
      return '<div class="etapa' + (clara ? ' clara' : '') + (E.n === EA ? ' atual' : '') + '"><div class="nome-et">' + E.n + 'ª ETAPA</div><div class="cad">' + E.per + ' · ' + (S.fechadas[E.n] ? '🔒 fechada' : E.n === EA ? 'ETAPA ATUAL' : E.n < EA ? 'encerrada' : 'a iniciar') + '</div>' +
        '<div class="serie">' + esc(nomeTurma(v.tt)) + '</div><a href="#/freq/' + v.t + '/' + v.d + '/' + E.n + '">FREQUÊNCIA – ' + E.n + '</a><a href="#/aval/' + v.t + '/' + v.d + '/' + E.n + '">AVALIAÇÕES E CONTEÚDO – ' + E.n + '</a><a href="#/parecer/' + v.t + '/' + v.d + '/' + E.n + '">PARECERES – ' + E.n + '</a>' +
        '<div class="cad">' + dadas + ' aulas dadas · ' + prevs[E.n - 1] + ' previstas</div></div>';
    }).join('');
    return { esq, dir: '<div class="etapas" style="flex:1">' + dir + '</div>', dirStyle: 'padding:0', aba: v.tt.serie };
  }
};

// ---------- CALENDÁRIO DE AULAS
VIEWS.aulas = {
  async load(v) { const [t, d] = v.p; v.tt = turma(t); if (!v.tt || !podeDisc(t, d)) semAcesso(); await carregarChave(v, t, d); },
  draw(v) {
    const dd = diarioDe(v), EA = C.etapaAtual();
    const cel = (dt, cls, tit) => {
      const e = C.etapaDe(dt), k = C.iso(dt), n = +(getIn(dd, 'dias.' + e + '.' + k) || 0);
      const ok = e > 0 && dt.getDay() !== 0 && !travada(e);
      if (n === 1) cls += ' d-a1'; if (n >= 2) cls += ' d-a2';
      tit += n ? ' · ' + n + (n > 1 ? ' aulas (geminadas)' : ' aula') : '';
      if (e && travada(e)) tit += ' · etapa fechada';
      return { n, html: '<button type="button" class="' + cls + '" title="' + esc(tit) + '" aria-label="' + esc(tit) + '" ' + (ok ? 'data-act="dia" data-e="' + e + '" data-k="' + k + '" data-n="' + ((n + 1) % 4) + '"' : 'disabled') + '>' + dt.getDate() + (n === 2 ? '²' : n === 3 ? '³' : '') + '</button>' };
    };
    const meses = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(m => mesHTML(m, { cel, unid: ' aulas' })).join('');
    const hp = [1, 2, 3, 4, 5].filter(w => +(dd.horario || {})[w]).map(w => C.WDL[w] + ': ' + dd.horario[w]);
    const unica = '<div class="titulo-linha"><a class="btn peq" href="#/disc/' + v.t + '/' + v.d + '">‹ ' + DM[v.d].c + '</a><h1>CALENDÁRIO DE AULAS</h1><span class="pill" style="background:' + serieInfo(v.tt.serie).cor + '">' + esc(nomeTurma(v.tt)) + '</span><span class="pill claro">' + DM[v.d].c + '</span></div>' +
      '<div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start"><div class="meses aulas" style="flex:1;min-width:300px">' + meses + '</div>' +
      '<div style="width:320px;max-width:100%;display:flex;flex-direction:column;gap:10px"><div class="aviso" style="line-height:1.6"><b>Como marcar</b><br>Clique no dia em que deu aula:<br>1 clique = <b>1 aula</b><br>2 cliques = <b>2 aulas geminadas</b> (²)<br>3 cliques = <b>3 aulas</b> (³)<br>4º clique = desmarca o dia</div>' +
      '<div class="legenda"><span><span class="sw d-a1"></span>1 aula</span><span><span class="sw d-a2"></span>Geminadas</span><span><span class="sw" style="background:var(--creme);border:1px solid #ddd"></span>Dia letivo</span><span><span class="sw" style="background:#cfe9d9"></span>Feriado</span><span><span class="sw" style="background:#fbe3c4"></span>Recesso</span><span><span class="sw" style="background:#dfe6f3"></span>Sábado letivo</span></div>' +
      '<div class="cartao" style="display:flex;flex-direction:column;gap:8px"><b>Atalho pelo horário</b><span class="sub">Horário: <b>' + (hp.join(' · ') || 'não definido') + '</b></span>' +
      (hp.length ? '<button class="btn ok" data-act="preencher">Marcar pelo horário até hoje</button><span class="sub">Marca os dias letivos até hoje pelo horário, sem mudar o que já foi marcado nem etapas fechadas.</span>' : '<a class="btn pri" href="#/disc/' + v.t + '/' + v.d + '">Definir horário semanal</a>') + '</div>' +
      '<h3>RESUMO POR ETAPA</h3>' + C.ETAPAS.map(E => {
        const cols = colsFor(dd, E.n), p = prevFor(dd, E.n);
        return '<div class="cartao" style="padding:10px;' + (E.n === EA ? 'background:var(--creme)' : '') + '"><div class="titulo-linha"><b style="color:var(--cor)">' + E.n + 'ª ETAPA ' + (S.fechadas[E.n] ? '🔒' : '') + '</b><span class="sub dir">' + E.per + '</span></div><div class="sub">' + cols.filter(dada).length + ' aulas dadas' + (p ? ' de ' + p + ' previstas' : '') + '</div>' +
          '<div style="display:flex;gap:6px;margin-top:6px"><a class="btn pri peq" style="flex:1" href="#/freq/' + v.t + '/' + v.d + '/' + E.n + '">Abrir frequência</a>' + (travada(E.n) ? '' : '<button class="btn perigo peq" data-act="limparEtapa" data-e="' + E.n + '" aria-label="Limpar as marcações da ' + E.n + 'ª etapa">Limpar</button>') + '</div></div>';
      }).join('') + '</div></div>';
    return { unica, aba: v.tt.serie };
  }
};

// ---------- FREQUÊNCIA
function topoEtapa(v, tela) {
  const e = v.e, s = serieInfo(v.tt.serie);
  const chips = [1, 2, 3, 4].map(n => '<a class="chip' + (n === e ? ' on' : '') + '" href="#/' + tela + '/' + v.t + '/' + v.d + '/' + n + '">' + n + 'ª' + (S.fechadas[n] ? ' 🔒' : '') + '</a>').join('');
  const outras = { freq: 'FREQUÊNCIA', aval: 'AVALIAÇÕES E CONTEÚDO', parecer: 'PARECERES' };
  return '<div class="titulo-linha nao-imp"><a class="btn peq" href="#/disc/' + v.t + '/' + v.d + '">‹ ' + DM[v.d].c + '</a><span class="pill" style="background:' + s.cor + '">' + esc(nomeTurma(v.tt)) + '</span><span class="pill claro">' + DM[v.d].c + '</span>' +
    '<div class="dir"><div class="chips">' + chips + '</div>' + Object.keys(outras).filter(k => k !== tela).map(k => '<a class="btn peq" href="#/' + k + '/' + v.t + '/' + v.d + '/' + e + '">' + outras[k] + '</a>').join('') + '</div></div>' +
    (S.fechadas[e] ? '<div class="aviso nao-imp">🔒 A ' + e + 'ª etapa foi fechada pela coordenação.' + (isAdmin() ? ' Como coordenação, você ainda pode corrigir.' : ' Os lançamentos estão somente para leitura.') + '</div>' : '');
}
function cabProf(v) { const dd = diarioDe(v); return 'Prof.: ' + (dd.profNome || (isProf() ? S.perfil.nome : '')) + ' · ' + (dd.profRegistro || (isProf() ? S.perfil.registro || '' : '')); }
VIEWS.freq = {
  async load(v) { const [t, d, e] = v.p; v.e = +e || C.etapaAtual(); v.tt = turma(t); if (!v.tt || !podeDisc(t, d)) semAcesso(); await carregarChave(v, t, d); },
  draw(v) {
    const dd = diarioDe(v), e = v.e, cols = colsFor(dd, e), E = C.ETAPAS[e - 1], tr = travada(e), p = prevFor(dd, e), nd = cols.filter(dada).length;
    const head = cols.map(c => '<th class="data' + (dada(c) ? '' : ' fut') + (c.i === 0 ? ' g1' : '') + '" title="' + C.WDL[c.dt.getDay()] + ' ' + C.fmt(c.dt) + (c.n > 1 ? ' – ' + (c.i + 1) + 'ª aula' : '') + '">' + C.fmt(c.dt) + (c.n > 1 ? ' · ' + (c.i + 1) + 'ª' : '') + (c.dt.getDay() === 6 ? ' ▲' : '') + '</th>').join('');
    const rows = v.alunos.map(a => {
      const n = notaDoc(v, a), fr = freqAluno(n, cols, e, a);
      const cells = cols.map(c => {
        const g = c.i === 0 ? ' g1' : '';
        if (!ativo(a, c.dt)) return '<td class="cel bloq' + g + '" title="' + esc(MOTIVOS[a.motivo] || 'Fora do período de matrícula') + '">' + (a.motivo || '—') + '</td>';
        if (!dada(c)) return '<td class="cel fut' + g + '"></td>';
        const f = !!getIn(n, 'faltas.' + e + '.' + c.key);
        return '<td class="cel dada ' + (f ? 'falta' : 'pres') + g + '"><button type="button" id="f-' + a.id + '-' + c.key.replace('#', '_') + '" data-act="falta" data-a="' + a.id + '" data-k="' + c.key + '" aria-label="' + esc(a.nome) + ', ' + C.fmt(c.dt) + (c.n > 1 ? ', ' + (c.i + 1) + 'ª aula' : '') + (f ? ', falta' : ', presente') + '" ' + (tr ? 'disabled' : '') + '>' + (f ? 'F' : '•') + '</button></td>';
      }).join('');
      const fp = fr.aulas ? (fr.aulas - fr.faltas) / fr.aulas * 100 : null;
      return '<tr><td class="n">' + esc(a.numero) + '</td><td class="nome" title="' + esc(a.nome) + '">' + esc(a.nome) + (a.motivo ? ' <small>(' + a.motivo + ')</small>' : '') + '</td>' + cells + '<td title="' + (fr.semData ? fr.semData + ' falta(s) importada(s) sem data' : '') + '"><b>' + fr.faltas + '</b>' + (fr.semData ? '<small>*</small>' : '') + '</td><td class="' + (fp !== null && fp < freqMin() ? 'ruim' : '') + '">' + pct(fp) + '</td></tr>';
    }).join('');
    const unica = topoEtapa(v, 'freq') + cabImp('REGISTRO DIÁRIO DE FREQUÊNCIA – ' + e + 'ª ETAPA (' + E.per + ')', '· ' + nomeTurma(v.tt) + ' · ' + DM[v.d].n + ' · ' + cabProf(v)) +
      '<div class="titulo-linha nao-imp"><h1>REGISTRO DIÁRIO DE FREQUÊNCIA</h1><div class="dir"><button class="btn peq" data-act="imprimir">Imprimir</button><button class="btn peq" data-act="csvFreq">Baixar Excel</button></div></div>' +
      '<div class="kpis"><div class="kpi">Etapa<b>' + E.per + '</b></div><div class="kpi">Aulas previstas<b>' + (p || '—') + '</b></div><div class="kpi verde">Aulas dadas<b>' + nd + '</b></div><div class="kpi">Dias com aula<b>' + new Set(cols.map(c => c.iso)).size + '</b></div><div class="kpi cinza">Faltam dar<b>' + (p ? Math.max(0, p - nd) : '—') + '</b></div>' +
      '<a class="btn ok nao-imp" href="#/aulas/' + v.t + '/' + v.d + '">Marcar dias de aula no calendário</a></div>' +
      (!v.alunos.length ? '<div class="aviso">Nenhum aluno cadastrado nesta turma.</div>' : !cols.length ? '<div class="aviso">Nenhum dia de aula marcado nesta etapa. <a class="btn ok peq" href="#/aulas/' + v.t + '/' + v.d + '">Abrir o calendário de aulas</a></div>'
        : '<div class="tab-box" data-rola="freq"><table class="t"><thead><tr><th class="n">Nº</th><th class="nome">ESTUDANTE</th>' + head + '<th>FALTAS</th><th>FREQ.</th></tr></thead><tbody>' + rows + '</tbody></table></div>') +
      '<div class="legenda nao-imp"><span><span class="sw" style="background:#27ae60"></span>Aula dada</span><span><span class="sw" style="background:#d9d9d9"></span>Marcada para data futura</span><span>Geminada = duas colunas no mesmo dia (1ª e 2ª aula), com faltas separadas</span><span><b style="color:#c0392b">F</b> falta · <b style="color:var(--verde)">•</b> presente (clique para trocar)</span><span>TR/RM/DE: aluno fora do período de matrícula</span>' + (v.alunos.some(a => getIn(notaDoc(v, a), 'faltasSemData.' + e)) ? '<span><b>*</b> inclui faltas importadas da planilha da escola sem data</span>' : '') + '</div>' +
      assinaturas('Professor(a)', 'Coordenação pedagógica', 'Secretaria');
    return { unica, aba: v.tt.serie };
  }
};

// ---------- AVALIAÇÕES E CONTEÚDO
VIEWS.aval = {
  async load(v) {
    const [t, d, e] = v.p; v.e = +e || C.etapaAtual(); v.tt = turma(t); if (!v.tt || !podeDisc(t, d)) semAcesso(); await carregarChave(v, t, d);
    v.outras = S.turmas.filter(x => x.serie === v.tt.serie && x.id !== t && podeDisc(x.id, d));
  },
  draw(v) {
    const dd = diarioDe(v), e = v.e, cols = colsFor(dd, e), tr = travada(e), dis = tr ? 'disabled' : '', path = 'diarios/' + v.chave;
    const E = C.ETAPAS[e - 1];
    let somaV = 0;
    const at = [0, 1, 2, 3, 4, 5, 6, 7].map(j => { const a = getIn(dd, 'ativ.' + e + '.' + j) || {}; const vv = num(a.val); if (vv !== null) somaV += vv; return a; });
    const media = pontosEt() * mediaPct() / 100;
    const ativHTML = '<table class="t" style="width:100%"><thead><tr><th>Nº</th><th style="text-align:left">DESCRIÇÃO DA ATIVIDADE</th><th>VALOR</th></tr></thead><tbody>' + at.map((a, j) =>
      '<tr><td><b>' + (j + 1) + '</b></td><td style="padding:0"><input id="ad-' + j + '" class="cel larga" aria-label="Descrição da atividade ' + (j + 1) + '" value="' + esc(a.desc || '') + '" data-path="' + path + '" data-f="ativ.' + e + '.' + j + '.desc" data-noredraw="1" placeholder="Ex.: Avaliação bimestral" ' + dis + '></td><td style="padding:0"><input id="av-' + j + '" class="cel" inputmode="decimal" aria-label="Valor da atividade ' + (j + 1) + '" value="' + esc(a.val || '') + '" data-path="' + path + '" data-f="ativ.' + e + '.' + j + '.val" placeholder="—" ' + dis + '></td></tr>').join('') +
      '<tr><td colspan="2" style="text-align:right"><b>TOTAL DE PONTOS DA ETAPA</b></td><td class="' + (Math.abs(somaV - pontosEt()) > 0.001 ? 'ruim' : 'bom') + '">' + nf(somaV) + '</td></tr></tbody></table>' +
      (Math.abs(somaV - pontosEt()) > 0.001 ? '<div class="sub" style="color:var(--vinho)">A soma das atividades deve fechar ' + nf(pontosEt()) + ' pontos na etapa.</div>' : '');
    const diasU = []; const vistos = {}; cols.forEach(c => { if (!vistos[c.iso]) { vistos[c.iso] = 1; diasU.push(c); } });
    const contHTML = diasU.length ? '<table class="t" style="width:100%"><thead><tr><th>DATA</th><th style="text-align:left">CONTEÚDO LECIONADO</th><th>BNCC</th></tr></thead><tbody>' + diasU.map(c => {
      const ct = getIn(dd, 'conteudo.' + e + '.' + c.iso) || {};
      const cls = dada(c) ? (ct.txt ? 'bom' : 'ruim') : '';
      return '<tr><td class="' + cls + '" style="font-size:11px">' + C.fmt(c.dt) + ' ' + C.WD[c.dt.getDay()] + (c.n > 1 ? ' (' + c.n + ')' : '') + '</td><td style="padding:0"><input id="ct-' + c.iso + '" class="cel larga" aria-label="Conteúdo de ' + C.fmt(c.dt) + '" value="' + esc(ct.txt || '') + '" data-path="' + path + '" data-f="conteudo.' + e + '.' + c.iso + '.txt" data-noredraw="1" placeholder="Conteúdo da aula" ' + dis + '></td><td style="padding:0"><input id="bn-' + c.iso + '" class="cel" style="width:82px" aria-label="Código BNCC de ' + C.fmt(c.dt) + '" value="' + esc(ct.bncc || '') + '" data-path="' + path + '" data-f="conteudo.' + e + '.' + c.iso + '.bncc" data-noredraw="1" data-upper="1" placeholder="código" ' + dis + '></td></tr>';
    }).join('') + '</tbody></table>' : '<div class="aviso">Marque os dias de aula no <a href="#/aulas/' + v.t + '/' + v.d + '">calendário de aulas</a> para listar as datas aqui.</div>';
    const copiar = v.outras.length && diasU.length && !tr ? '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap" class="nao-imp"><label for="copiaPara" class="sub">Copiar os conteúdos desta etapa para:</label><select id="copiaPara" class="entrada">' + v.outras.map(x => '<option value="' + x.id + '">' + esc(nomeTurma(x)) + '</option>').join('') + '</select><button class="btn peq" data-act="copiarCont">Copiar</button></div>' : '';
    const rows = v.alunos.map(a => {
      const n = notaDoc(v, a), np = 'notas/' + v.chave + '|' + a.id, soma = somaNotas(n, e), ne = notaEtapa(n, e), fr = freqAluno(n, cols, e, a);
      const inputs = at.map((x, j) => { const val = getIn(n, 'notas.' + e + '.' + j) || '', vv = num(val), mx = num(x.val); return '<td style="padding:0" class="' + (vv !== null && mx !== null && vv > mx ? 'ruim' : '') + '"><input id="n-' + a.id + '-' + j + '" class="cel" inputmode="decimal" aria-label="Nota de ' + esc(a.nome) + ' na atividade ' + (j + 1) + '" value="' + esc(val) + '" data-path="' + np + '" data-f="notas.' + e + '.' + j + '" ' + dis + '></td>'; }).join('');
      const rec = getIn(n, 'rec.' + e) || '';
      const ets = [1, 2, 3, 4].map(x => '<td>' + nf(notaEtapa(n, x)) + '</td>').join('');
      return '<tr><td class="n">' + esc(a.numero) + '</td><td class="nome" title="' + esc(a.nome) + '">' + esc(a.nome) + '</td>' + inputs + '<td>' + nf(soma) + '</td><td style="padding:0"><input id="r-' + a.id + '" class="cel" inputmode="decimal" aria-label="Recuperação de ' + esc(a.nome) + '" value="' + esc(rec) + '" data-path="' + np + '" data-f="rec.' + e + '" ' + dis + '></td>' +
        '<td class="' + (ne === null ? 'neutro' : ne >= media ? 'bom' : 'ruim') + '">' + nf(ne) + '</td><td>' + fr.faltas + '</td>' + ets + '<td class="neutro">' + nf(totalAno(n)) + '</td></tr>';
    }).join('');
    const notasHTML = '<div class="tab-box" data-rola="aval"><table class="t"><thead><tr><th class="n" rowspan="2">Nº</th><th class="nome" rowspan="2">ESTUDANTE</th><th colspan="8">NOTAS DAS ATIVIDADES · ' + e + 'ª ETAPA</th><th colspan="4" style="background:#e8daef">RESULTADO DA ETAPA</th><th colspan="5" style="background:#b9d3a8">CONSOLIDADO</th></tr><tr>' +
      at.map((x, j) => '<th title="' + esc(x.desc || '') + '">A' + (j + 1) + '<br><small style="font-weight:400">' + esc(x.val || '—') + '</small></th>').join('') + '<th>SOMA</th><th>REC.</th><th>NOTA</th><th>FALT.</th><th>1ª</th><th>2ª</th><th>3ª</th><th>4ª</th><th>ANO</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
    const unica = topoEtapa(v, 'aval') + cabImp('AVALIAÇÕES E CONTEÚDOS – ' + e + 'ª ETAPA (' + E.per + ')', '· ' + nomeTurma(v.tt) + ' · ' + DM[v.d].n + ' · ' + cabProf(v)) +
      '<div class="titulo-linha nao-imp"><h1>AVALIAÇÕES E CONTEÚDOS</h1><div class="dir"><button class="btn peq" data-act="imprimir">Imprimir</button><button class="btn peq" data-act="csvAval">Baixar Excel</button></div></div>' +
      '<div class="kpis"><div class="kpi">Aulas previstas / dadas<b>' + (prevFor(dd, e) || '—') + ' / ' + cols.filter(dada).length + '</b></div><div class="kpi">Pontos da etapa / média<b>' + nf(pontosEt()) + ' / ' + nf(media) + '</b></div><div class="kpi cinza">Nota da etapa<b style="font-size:12px">maior entre soma e REC.</b></div></div>' +
      '<div style="display:flex;gap:14px;flex-wrap:wrap;align-items:flex-start"><div style="width:420px;max-width:100%;display:flex;flex-direction:column;gap:10px"><h3>ATIVIDADES REALIZADAS NA ETAPA</h3>' + ativHTML + '<h3>CONTEÚDO LECIONADO · ' + E.per + '</h3>' + copiar + '<div class="tab-box" style="max-height:360px" data-rola="cont">' + contHTML + '</div></div>' +
      '<div style="flex:1;min-width:300px">' + (v.alunos.length ? notasHTML : '<div class="aviso">Nenhum aluno cadastrado nesta turma.</div>') + '</div></div>' + assinaturas('Professor(a)', 'Coordenação pedagógica', 'Secretaria');
    return { unica, aba: v.tt.serie };
  }
};

// ---------- PARECERES
VIEWS.parecer = {
  async load(v) { const [t, d, e] = v.p; v.e = +e || C.etapaAtual(); v.tt = turma(t); if (!v.tt || !podeDisc(t, d)) semAcesso(); await carregarChave(v, t, d); },
  draw(v) {
    const e = v.e, dis = travada(e) ? 'disabled' : '';
    const unica = topoEtapa(v, 'parecer') + cabImp('PARECERES DESCRITIVOS – ' + e + 'ª ETAPA', '· ' + nomeTurma(v.tt) + ' · ' + DM[v.d].n) +
      '<div class="titulo-linha"><h1>PARECERES DESCRITIVOS · ' + e + 'ª ETAPA</h1><div class="dir nao-imp"><button class="btn peq" data-act="imprimir">Imprimir</button></div></div>' +
      '<p class="sub nao-imp" style="margin:0">O parecer aparece no boletim que a família vê. Muito usado nos Anos Iniciais.</p>' +
      (v.alunos.length ? '<div class="duas-col">' + v.alunos.map(a => '<label class="campo" for="p-' + a.id + '">' + esc(a.numero) + '. ' + esc(a.nome) + '<textarea id="p-' + a.id + '" rows="4" data-path="notas/' + v.chave + '|' + a.id + '" data-f="parecer.' + e + '" data-noredraw="1" placeholder="Desenvolvimento, participação, avanços e pontos de atenção…" ' + dis + '>' + esc(getIn(notaDoc(v, a), 'parecer.' + e) || '') + '</textarea></label>').join('') + '</div>' : '<div class="aviso">Nenhum aluno cadastrado nesta turma.</div>');
    return { unica, aba: v.tt.serie };
  }
};

// ---------- RECUPERAÇÃO FINAL E SITUAÇÃO (por disciplina)
VIEWS.final = {
  async load(v) { const [t, d] = v.p; v.tt = turma(t); if (!v.tt || !podeDisc(t, d)) semAcesso(); await carregarChave(v, t, d); },
  draw(v) {
    const dd = diarioDe(v), dis = S.fechadas.final && !isAdmin() ? 'disabled' : '', media = pontosEt() * 4 * mediaPct() / 100;
    const rows = v.alunos.map(a => {
      const n = notaDoc(v, a), sit = situacao(n);
      let aulas = 0, faltas = 0; [1, 2, 3, 4].forEach(e => { const f = freqAluno(n, colsFor(dd, e), e, a); aulas += f.aulas; faltas += f.faltas; });
      const fp = aulas ? (aulas - faltas) / aulas * 100 : null;
      return '<tr><td class="n">' + esc(a.numero) + '</td><td class="nome">' + esc(a.nome) + '</td>' + [1, 2, 3, 4].map(e => '<td>' + nf(notaEtapa(n, e)) + '</td>').join('') + '<td class="neutro">' + nf(totalAno(n)) + '</td>' +
        '<td style="padding:0"><input id="rf-' + a.id + '" class="cel" inputmode="decimal" aria-label="Recuperação final de ' + esc(a.nome) + '" value="' + esc(getIn(n, 'recFinal') || '') + '" data-path="notas/' + v.chave + '|' + a.id + '" data-f="recFinal" ' + dis + '></td>' +
        '<td><b>' + nf(sit.res) + '</b></td><td>' + aulas + '</td><td>' + faltas + '</td><td class="' + (fp !== null && fp < freqMin() ? 'ruim' : '') + '">' + pct(fp) + '</td><td class="' + sit.cls + '" style="text-align:left">' + sit.txt + '</td></tr>';
    }).join('');
    const unica = '<div class="titulo-linha nao-imp"><a class="btn peq" href="#/disc/' + v.t + '/' + v.d + '">‹ ' + DM[v.d].c + '</a><span class="pill" style="background:' + serieInfo(v.tt.serie).cor + '">' + esc(nomeTurma(v.tt)) + '</span><span class="pill claro">' + DM[v.d].c + '</span><div class="dir"><button class="btn peq" data-act="imprimir">Imprimir</button></div></div>' +
      cabImp('RESULTADO FINAL', '· ' + nomeTurma(v.tt) + ' · ' + DM[v.d].n) +
      '<h1>RECUPERAÇÃO FINAL E SITUAÇÃO</h1>' + (S.fechadas.final ? '<div class="aviso">🔒 O resultado final foi fechado pela coordenação.</div>' : '') +
      '<div class="aviso" style="line-height:1.6">Regras configuradas pela escola: <b>' + nf(pontosEt() * 4, 0) + ' pontos</b> no ano (' + nf(pontosEt(), 0) + ' por etapa), média para aprovação <b>' + nf(media) + '</b> (' + mediaPct() + '%). Quem ficar abaixo faz a <b>recuperação final</b> (' + C.D(12, 17).toLocaleDateString('pt-BR').slice(0, 5) + ' e 18/12), e vale a maior nota entre o total do ano e a recuperação. A frequência mínima da LDB é de <b>' + freqMin() + '%</b> do total de horas e entra na situação geral do boletim.</div>' +
      (v.alunos.length ? '<div class="tab-box" data-rola="final"><table class="t"><thead><tr><th class="n">Nº</th><th class="nome">ESTUDANTE</th><th>1ª</th><th>2ª</th><th>3ª</th><th>4ª</th><th>TOTAL</th><th>REC. FINAL</th><th>RESULTADO</th><th>AULAS</th><th>FALTAS</th><th>FREQ.</th><th>SITUAÇÃO</th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="aviso">Nenhum aluno cadastrado.</div>') +
      assinaturas('Professor(a)', 'Coordenação pedagógica', 'Secretaria');
    return { unica, aba: v.tt.serie };
  }
};

// ---------- BOLETINS (escola)
VIEWS.boletins = {
  load(v) { if (!isAdmin()) semAcesso(); v.e = +v.p[0]; },
  draw(v) {
    const unica = '<h1>BOLETINS · ' + (v.e ? v.e + 'ª ETAPA' : 'RESULTADO FINAL') + '</h1><div class="chips">' + [1, 2, 3, 4].map(e => '<a class="chip' + (e === v.e ? ' on' : '') + '" href="#/boletins/' + e + '">' + e + 'ª etapa</a>').join('') + '<a class="chip' + (!v.e ? ' on' : '') + '" href="#/boletins/0">Resultado final</a></div>' +
      '<h2>Escolha a turma</h2><div class="grade-btns">' + S.turmas.slice().sort((a, b) => a.serie - b.serie || String(a.letra).localeCompare(b.letra)).map(t => '<a class="btn" style="border-left:6px solid ' + serieInfo(t.serie).cor + ';min-height:56px" href="#/boletim/' + t.id + '/' + v.e + '">' + esc(nomeTurma(t)) + '</a>').join('') + '</div>' +
      (S.turmas.length ? '' : '<div class="aviso">Nenhuma turma cadastrada.</div>');
    return { unica };
  }
};
async function carregarTurmaToda(v, t) {
  const [alunos, notas, diarios] = await Promise.all([alunosDaTurma(t), S.store.query('notas', [['turmaId', '==', t]]), S.store.query('diarios', [['turmaId', '==', t]])]);
  v.alunos = alunos; v.diarios = Object.fromEntries(diarios.map(d => [d.disc, Object.assign(diarioVazio(), d)]));
  v.notas = {}; notas.forEach(n => { v.notas[n.disc + '|' + n.alunoId] = n; });
}
function resumoAluno(a, diarios, notasDe) {
  let aulasT = 0, faltasT = 0;
  const linhas = DISC.map(d => {
    const dd = diarios[d.k], n = notasDe(d.k) || {};
    if (!dd && !notasDe(d.k)) return null;
    const ets = [1, 2, 3, 4].map(e => { const f = dd ? freqAluno(n, colsFor(dd, e), e, a) : { aulas: 0, faltas: 0 }; aulasT += f.aulas; faltasT += f.faltas; return { nota: notaEtapa(n, e), ...f }; });
    const aulas = ets.reduce((s, x) => s + x.aulas, 0), faltas = ets.reduce((s, x) => s + x.faltas, 0);
    return { d, n, dd, ets, aulas, faltas, sit: situacao(n), total: totalAno(n) };
  }).filter(Boolean);
  const fp = aulasT ? (aulasT - faltasT) / aulasT * 100 : null;
  let geral = 'Em andamento';
  if (C.hoje() > C.FIM || S.fechadas.final) {
    if (fp !== null && fp < freqMin()) geral = 'Reprovado por frequência';
    else if (linhas.some(l => l.sit.txt === 'Reprovado')) geral = 'Reprovado';
    else if (linhas.some(l => l.sit.txt === 'Recuperação final')) geral = 'Em recuperação final';
    else geral = 'Aprovado';
  }
  return { linhas, aulasT, faltasT, fp, geral };
}
VIEWS.boletim = {
  async load(v) { if (!isAdmin()) semAcesso(); v.tt = turma(v.p[0]); if (!v.tt) semAcesso(); v.e = +v.p[1]; await carregarTurmaToda(v, v.tt.id); },
  draw(v) {
    const e = v.e, media = pontosEt() * mediaPct() / 100;
    const head = DISC.map(d => '<th>' + d.s + '</th>').join('');
    const rows = v.alunos.map(a => {
      const cells = DISC.map(d => {
        const n = v.notas[d.k + '|' + a.id], dd = v.diarios[d.k];
        if (!n && !dd) return '<td>—</td>';
        if (!e) { const s = situacao(n || {}); return '<td class="' + s.cls + '" title="' + s.txt + '">' + nf(s.res) + '</td>'; }
        const ne = notaEtapa(n || {}, e), f = dd ? freqAluno(n || {}, colsFor(dd, e), e, a).faltas : 0;
        return '<td class="' + (ne === null ? '' : ne >= media ? 'bom' : 'ruim') + '">' + nf(ne) + (f ? ' <small>· ' + f + 'F</small>' : '') + '</td>';
      }).join('');
      const r = resumoAluno(a, v.diarios, k => v.notas[k + '|' + a.id]);
      return '<tr><td class="n">' + esc(a.numero) + '</td><td class="nome"><a href="#/aluno/' + a.id + '">' + esc(a.nome) + '</a></td>' + cells + '<td class="' + (r.fp !== null && r.fp < freqMin() ? 'ruim' : '') + '">' + pct(r.fp) + '</td>' + (!e ? '<td style="text-align:left">' + r.geral + '</td>' : '') + '</tr>';
    }).join('');
    const obsK = 'obsBol.' + (e || 'final');
    const unica = '<div class="titulo-linha nao-imp"><a class="btn peq" href="#/boletins/' + e + '">‹ Turmas</a><span class="pill" style="background:' + serieInfo(v.tt.serie).cor + '">' + esc(nomeTurma(v.tt)) + '</span><div class="chips">' + [1, 2, 3, 4].map(x => '<a class="chip' + (x === e ? ' on' : '') + '" href="#/boletim/' + v.tt.id + '/' + x + '">' + x + 'ª</a>').join('') + '<a class="chip' + (!e ? ' on' : '') + '" href="#/boletim/' + v.tt.id + '/0">Final</a></div><div class="dir"><button class="btn peq" data-act="imprimir">Imprimir</button><button class="btn peq" data-act="csvBoletim">Baixar Excel</button></div></div>' +
      cabImp('BOLETIM DA TURMA – ' + (e ? e + 'ª ETAPA' : 'RESULTADO FINAL'), '· ' + nomeTurma(v.tt)) +
      '<h1 class="nao-imp">BOLETIM · ' + esc(nomeTurma(v.tt)) + ' · ' + (e ? e + 'ª ETAPA' : 'RESULTADO FINAL') + '</h1><p class="sub nao-imp" style="margin:0">' + (e ? 'Nota da etapa em cada disciplina e faltas (F). Verde: na média; vermelho: abaixo.' : 'Resultado do ano por disciplina (passe o mouse para ver a situação) e situação geral.') + ' Clique no nome para abrir o boletim individual.</p>' +
      (v.alunos.length ? '<div class="tab-box" data-rola="bol"><table class="t"><thead><tr><th class="n">Nº</th><th class="nome">ESTUDANTE</th>' + head + '<th>FREQ.</th>' + (!e ? '<th>SITUAÇÃO</th>' : '') + '</tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="aviso">Nenhum aluno cadastrado.</div>') +
      '<label class="campo nao-imp" for="obsBol" style="color:var(--vermelho)">OBS. BOLETINS</label><textarea id="obsBol" class="entrada nao-imp" rows="3" data-path="turmas/' + v.tt.id + '" data-f="' + obsK + '" data-noredraw="1" placeholder="Observações sobre os boletins desta etapa…">' + esc(getIn(v.tt, obsK) || '') + '</textarea>' +
      assinaturas('Direção', 'Coordenação pedagógica', 'Secretaria');
    return { unica, aba: v.tt.serie };
  }
};

// ---------- BOLETIM INDIVIDUAL (escola e família)
VIEWS.aluno = {
  async load(v) {
    const id = v.p[0];
    if (isResp()) { if (!(S.perfil.alunos || []).includes(id)) semAcesso(); if (!S.filhos) await carregarFilhos(); }
    else if (!isAdmin()) semAcesso();
    const a = await S.store.get('alunos/' + id); if (!a) semAcesso();
    v.a = Object.assign({ id }, a); v.tt = turma(a.turmaId);
    const ds = await Promise.all(DISC.map(d => Promise.all([S.store.get('diarios/' + a.turmaId + '|' + d.k), S.store.get('notas/' + a.turmaId + '|' + d.k + '|' + id)])));
    v.diarios = {}; v.notas = {};
    DISC.forEach((d, i) => { if (ds[i][0]) v.diarios[d.k] = Object.assign(diarioVazio(), ds[i][0]); if (ds[i][1]) v.notas[d.k] = ds[i][1]; });
  },
  draw(v) {
    const a = v.a, r = resumoAluno(a, v.diarios, k => v.notas[k]), media = pontosEt() * mediaPct() / 100;
    const linhas = r.linhas.map(l => '<tr><td style="text-align:left;font-weight:700">' + l.d.c + '</td>' + l.ets.map((x, i) => '<td class="' + (x.nota === null ? '' : x.nota >= media ? 'bom' : 'ruim') + '">' + nf(x.nota) + '</td><td>' + (x.aulas ? x.faltas : '—') + '</td>').join('') +
      '<td class="neutro">' + nf(l.total) + '</td><td>' + nf(num(getIn(l.n, 'recFinal'))) + '</td><td>' + (l.aulas ? pct((l.aulas - l.faltas) / l.aulas * 100) : '—') + '</td><td class="' + l.sit.cls + '" style="text-align:left">' + l.sit.txt + '</td></tr>').join('');
    const pareceres = r.linhas.flatMap(l => [1, 2, 3, 4].map(e => [l.d.c, e, getIn(l.n, 'parecer.' + e)]).filter(x => x[2]));
    const conteudos = r.linhas.map(l => {
      const itens = [1, 2, 3, 4].flatMap(e => Object.keys(getIn(l.dd || {}, 'conteudo.' + e) || {}).sort().map(k => [k, getIn(l.dd, 'conteudo.' + e + '.' + k)])).filter(x => x[1] && x[1].txt);
      return itens.length ? '<details><summary><b>' + l.d.c + '</b> (' + itens.length + ' aulas registradas)</summary><div class="lista-simples" style="margin:6px 0">' + itens.map(([k, c]) => '<div>' + C.fmt(C.deIso(k)) + '</div><div>' + esc(c.txt) + (c.bncc ? ' <small>(' + esc(c.bncc) + ')</small>' : '') + '</div>').join('') + '</div></details>' : '';
    }).join('');
    const unica = '<div class="titulo-linha nao-imp">' + (isAdmin() && v.tt ? '<a class="btn peq" href="#/boletim/' + v.tt.id + '/' + C.etapaAtual() + '">‹ Boletim da turma</a>' : '') + '<div class="dir"><button class="btn peq" data-act="imprimir">Imprimir boletim</button></div></div>' +
      cabImp('BOLETIM ESCOLAR ' + C.ANO) +
      '<div class="titulo-linha"><div><h1>' + esc(a.nome) + '</h1><div class="sub">' + esc(nomeTurma(v.tt)) + ' · Nº ' + esc(a.numero) + ' · Ensino Fundamental · ' + C.ANO + (a.motivo ? ' · ' + MOTIVOS[a.motivo] : '') + '</div></div></div>' +
      '<div class="kpis"><div class="kpi">Frequência geral<b>' + pct(r.fp) + '</b></div><div class="kpi cinza">Aulas / faltas<b>' + r.aulasT + ' / ' + r.faltasT + '</b></div><div class="kpi ' + (r.geral.startsWith('Aprovado') ? 'verde' : r.geral.startsWith('Reprovado') || r.geral.includes('recuperação') ? 'vermelho' : '') + '">Situação<b>' + r.geral + '</b></div></div>' +
      (r.fp !== null && r.fp < freqMin() + 5 ? '<div class="aviso erro">Atenção: frequência ' + (r.fp < freqMin() ? 'abaixo' : 'perto') + ' do mínimo de ' + freqMin() + '% exigido por lei.</div>' : '') +
      (r.linhas.length ? '<div class="tab-box" data-rola="ind"><table class="t"><thead><tr><th rowspan="2" style="text-align:left">DISCIPLINA</th>' + [1, 2, 3, 4].map(e => '<th colspan="2">' + e + 'ª ETAPA</th>').join('') + '<th rowspan="2">TOTAL</th><th rowspan="2">REC. FINAL</th><th rowspan="2">FREQ.</th><th rowspan="2">SITUAÇÃO</th></tr><tr>' + '<th>Nota</th><th>Faltas</th>'.repeat(4) + '</tr></thead><tbody>' + linhas + '</tbody></table></div>' : '<div class="aviso">Ainda não há lançamentos para este aluno.</div>') +
      '<p class="sub" style="margin:0">Cada etapa vale ' + nf(pontosEt(), 0) + ' pontos (média ' + nf(media) + '). No ano: ' + nf(pontosEt() * 4, 0) + ' pontos, média ' + nf(media * 4) + '.</p>' +
      (pareceres.length ? '<h2>PARECERES</h2>' + pareceres.map(([d, e, t]) => '<div class="cartao"><b style="color:var(--cor)">' + d + ' · ' + e + 'ª etapa</b><div style="white-space:pre-wrap;margin-top:4px">' + esc(t) + '</div></div>').join('') : '') +
      (conteudos ? '<h2 class="nao-imp">CONTEÚDOS LECIONADOS</h2><div class="nao-imp">' + conteudos + '</div>' : '') +
      assinaturas('Direção', 'Secretaria', 'Responsável');
    return { unica, aba: isResp() ? 'aluno:' + a.id : v.tt && v.tt.serie };
  }
};

// ---------- ALERTAS
function alertasDe(t, d, dd, alunos, notasDe) {
  const out = [], tt = turma(t), lugar = nomeTurma(tt) + ' · ' + DM[d].c, link = '#/disc/' + t + '/' + d;
  const T = C.hoje(), mediaE = pontosEt() * mediaPct() / 100;
  alunos.filter(a => !a.motivo).forEach(a => {
    const n = notasDe(a.id) || {};
    let aulas = 0, faltas = 0; [1, 2, 3, 4].forEach(e => { const f = freqAluno(n, colsFor(dd, e), e, a); aulas += f.aulas; faltas += f.faltas; });
    if (aulas >= 4) { const fp = (aulas - faltas) / aulas * 100; if (fp < freqMin() + 5) out.push({ tag: 'freq', nome: 'Frequência', txt: '<b>' + esc(a.nome) + '</b> com ' + pct(fp) + ' de frequência (' + faltas + ' faltas em ' + aulas + ' aulas)' + (fp < freqMin() ? ' — abaixo do mínimo.' : ' — perto do mínimo.'), link: '#/freq/' + t + '/' + d + '/' + C.etapaAtual(), lugar }); }
    [1, 2, 3, 4].forEach(e => {
      if (C.etRange(e)[1] >= T && !S.fechadas[e]) return;
      const ne = notaEtapa(n, e);
      if (ne === null) out.push({ tag: 'nota', nome: 'Nota', txt: '<b>' + esc(a.nome) + '</b> sem nota lançada na ' + e + 'ª etapa.', link: '#/aval/' + t + '/' + d + '/' + e, lugar });
      else if (ne < mediaE) out.push({ tag: 'nota', nome: 'Nota', txt: '<b>' + esc(a.nome) + '</b> abaixo da média na ' + e + 'ª etapa (' + nf(ne) + ' de ' + nf(pontosEt()) + ').', link: '#/aval/' + t + '/' + d + '/' + e, lugar });
    });
  });
  [1, 2, 3, 4].forEach(e => {
    const sem = []; const vistos = {};
    colsFor(dd, e).filter(dada).forEach(c => { if (vistos[c.iso]) return; vistos[c.iso] = 1; if (!getIn(dd, 'conteudo.' + e + '.' + c.iso + '.txt')) sem.push(C.fmt(c.dt)); });
    if (sem.length) out.push({ tag: 'cont', nome: 'Conteúdo', txt: sem.length + ' aula(s) sem conteúdo lançado na ' + e + 'ª etapa: ' + sem.slice(0, 8).join(', ') + (sem.length > 8 ? '…' : ''), link: '#/aval/' + t + '/' + d + '/' + e, lugar });
    let soma = 0, tem = false; for (let j = 0; j < 8; j++) { const x = num(getIn(dd, 'ativ.' + e + '.' + j + '.val')); if (x !== null) { soma += x; tem = true; } }
    if (tem && Math.abs(soma - pontosEt()) > 0.001) out.push({ tag: 'soma', nome: 'Pontos', txt: 'Atividades da ' + e + 'ª etapa somam ' + nf(soma) + ' pontos (o total deve ser ' + nf(pontosEt()) + ').', link: '#/aval/' + t + '/' + d + '/' + e, lugar });
  });
  return out;
}
VIEWS.alertas = {
  async load(v) {
    if (isResp()) semAcesso();
    v.tid = v.p[0] || '';
    let pares = [];
    if (isAdmin()) { if (!v.tid) { v.escolher = true; return; } pares = DISC.map(d => [v.tid, d.k]); }
    else pares = (S.perfil.atribuicoes || []).map(x => x.split('|')).filter(([t]) => turma(t) && (!v.tid || t === v.tid));
    const turmasU = [...new Set(pares.map(p => p[0]))];
    const alunosPor = Object.fromEntries(await Promise.all(turmasU.map(async t => [t, await alunosDaTurma(t)])));
    v.lista = [];
    await Promise.all(pares.map(async ([t, d]) => {
      const chave = t + '|' + d;
      const [dd, notas] = await Promise.all([S.store.get('diarios/' + chave), S.store.query('notas', [['chave', '==', chave]])]);
      if (!dd && !notas.length) return;
      const m = Object.fromEntries(notas.map(n => [n.alunoId, n]));
      v.lista.push(...alertasDe(t, d, Object.assign(diarioVazio(), dd || {}), alunosPor[t], id => m[id]));
    }));
  },
  draw(v) {
    if (v.escolher) return { unica: '<h1>ALERTAS</h1><p>Escolha a turma para verificar:</p><div class="grade-btns">' + S.turmas.slice().sort((a, b) => a.serie - b.serie).map(t => '<a class="btn" style="border-left:6px solid ' + serieInfo(t.serie).cor + '" href="#/alertas/' + t.id + '">' + esc(nomeTurma(t)) + '</a>').join('') + '</div>' };
    const grupos = { freq: [], nota: [], cont: [], soma: [] }; v.lista.forEach(x => grupos[x.tag].push(x));
    const bloco = (k, titulo) => grupos[k].length ? '<h2>' + titulo + ' (' + grupos[k].length + ')</h2>' + grupos[k].map(x => '<div class="alerta-item"><span class="tag ' + k + '">' + x.nome + '</span><div style="flex:1">' + x.txt + '<div class="sub">' + esc(x.lugar) + '</div></div><a class="btn peq" href="' + x.link + '">Abrir</a></div>').join('') : '';
    const unica = '<div class="titulo-linha"><h1>ALERTAS' + (v.tid ? ' · ' + esc(nomeTurma(turma(v.tid))) : '') + '</h1>' + (isAdmin() || v.tid ? '<div class="dir"><a class="btn peq" href="#/alertas">' + (isAdmin() ? 'Outra turma' : 'Todas as minhas turmas') + '</a></div>' : '') + '</div>' +
      (v.lista.length ? bloco('freq', 'Frequência') + bloco('nota', 'Notas') + bloco('cont', 'Conteúdo não lançado') + bloco('soma', 'Soma dos pontos') : '<div class="aviso ok">Nenhum alerta. Está tudo em dia!</div>');
    return { unica };
  }
};

// ---------- CONSELHO DE CLASSE
VIEWS.conselhos = { load(v) { if (isResp()) semAcesso(); }, draw: () => ({ unica: '<h1>ATAS DO CONSELHO DE CLASSE</h1><div class="grade-btns">' + S.turmas.filter(t => podeTurma(t.id)).sort((a, b) => a.serie - b.serie).map(t => '<a class="btn" href="#/conselho/' + t.id + '">' + esc(nomeTurma(t)) + '</a>').join('') + '</div>' }) };
VIEWS.conselho = {
  async load(v) { v.tt = turma(v.p[0]); if (!v.tt || !podeTurma(v.tt.id)) semAcesso(); v.docs['conselho/' + v.tt.id] = (await S.store.get('conselho/' + v.tt.id)) || {}; },
  draw(v) {
    const c = v.docs['conselho/' + v.tt.id], p = 'conselho/' + v.tt.id, ro = isAdmin() ? '' : 'readonly';
    const unica = '<div class="titulo-linha nao-imp"><a class="btn peq" href="#/turma/' + v.tt.id + '">‹ ' + esc(nomeTurma(v.tt)) + '</a><div class="dir"><button class="btn peq" data-act="imprimir">Imprimir ata</button></div></div>' + cabImp('ATA DO CONSELHO DE CLASSE', '· ' + nomeTurma(v.tt)) +
      '<h1>ATA DO CONSELHO DE CLASSE · ' + esc(nomeTurma(v.tt)) + '</h1>' + (isAdmin() ? '' : '<div class="aviso">Somente a coordenação edita a ata.</div>') +
      '<div class="duas-col"><label class="campo">Data<input id="cData" type="date" value="' + esc(c.data || C.ANO + '-' + C.CONSELHO.split('/').reverse().join('-')) + '" data-path="' + p + '" data-f="data" data-noredraw="1" ' + ro + '></label><label class="campo">Participantes<input id="cPart" value="' + esc(c.participantes || '') + '" data-path="' + p + '" data-f="participantes" data-noredraw="1" ' + ro + ' placeholder="Direção, coordenação, professores…"></label></div>' +
      '<label class="campo" for="cTexto">Registro da reunião</label><textarea id="cTexto" class="pautado" style="min-height:420px" data-path="' + p + '" data-f="texto" data-noredraw="1" ' + ro + ' placeholder="Análise da turma, alunos em situação de atenção, encaminhamentos, decisões…">' + esc(c.texto || '') + '</textarea>' +
      assinaturas('Direção', 'Coordenação pedagógica', 'Secretaria');
    return { unica, aba: v.tt.serie };
  }
};

// ---------- PAINEL DA ESCOLA
const SECOES = { escola: 'Dados da escola', etapas: 'Fechamento de etapas', turmas: 'Turmas', alunos: 'Alunos', usuarios: 'Usuários e acessos', importar: 'Importar dados', conselhos: 'Conselho de Classe' };
VIEWS.admin = {
  async load(v) {
    if (!isAdmin()) semAcesso();
    v.sec = v.p[0] || 'escola';
    if (v.sec === 'conselhos') { location.hash = '#/conselhos'; return; }
    if (v.sec === 'alunos') { v.tid = v.p[1] || (S.turmas[0] && S.turmas[0].id) || ''; v.alunos = v.tid ? await alunosDaTurma(v.tid) : []; }
    if (v.sec === 'usuarios') {
      v.perfis = (await S.store.query('perfis')).sort((a, b) => String(a.papel).localeCompare(b.papel) || String(a.nome).localeCompare(b.nome));
      v.edit = v.p[1] ? (v.perfis.find(p => p.id === v.p[1]) || { id: v.p[1], papel: 'professor' }) : null;
      if (v.p[1] === 'novo') v.edit = { id: '', papel: v.p[2] || 'professor', atribuicoes: [], alunos: [] };
      if (v.edit && v.edit.papel === 'responsavel') v.todosAlunos = (await S.store.query('alunos')).sort(ordemAlunos);
    }
    if (v.sec === 'turmas') v.contagem = Object.fromEntries(await Promise.all(S.turmas.map(async t => [t.id, (await alunosDaTurma(t.id)).length])));
  },
  draw(v) {
    const menu = '<div class="chips nao-imp">' + Object.keys(SECOES).map(k => '<a class="chip' + (k === v.sec ? ' on' : '') + '" href="#/admin/' + k + '">' + SECOES[k] + '</a>').join('') + '</div>';
    let h = '';
    if (v.sec === 'escola') {
      const e = S.escola, ex = e.seriesExtras || {};
      h = '<div class="duas-col"><div style="display:flex;flex-direction:column;gap:12px">' +
        '<label class="campo">Nome da unidade de ensino<input id="eNome" value="' + esc(e.nome) + '" data-path="config/escola" data-f="nome" data-tema="1"></label>' +
        '<label class="campo">Endereço / contato<input id="eEnd" value="' + esc(e.endereco || '') + '" data-path="config/escola" data-f="endereco" data-tema="1"></label>' +
        '<div class="duas-col"><label class="campo">Cor da capa<input id="eCor" type="color" value="' + esc(e.corCapa || '#1f3a6b') + '" data-path="config/escola" data-f="corCapa" data-tema="1"></label><label class="campo">Cor de destaque<input id="eDest" type="color" value="' + esc(e.corDestaque || '#ffd75e') + '" data-path="config/escola" data-f="corDestaque" data-tema="1"></label></div>' +
        '<div class="chips">' + [['#1f3a6b', '#ffd75e'], ['#8b1a1a', '#f5b041'], ['#1e5631', '#f4d03f'], ['#4a235a', '#f8c471'], ['#0b5345', '#f9e79f']].map(([a, b]) => '<button class="chip" data-act="paleta" data-a="' + a + '" data-b="' + b + '" aria-label="Usar paleta ' + a + ' e ' + b + '"><span class="sw" style="background:' + a + '"></span><span class="sw" style="background:' + b + '"></span></button>').join('') + '</div>' +
        '<h3>Regras de avaliação</h3><div class="duas-col"><label class="campo">Pontos por etapa<input id="ePts" inputmode="decimal" value="' + esc(e.pontosEtapa || 25) + '" data-path="config/escola" data-f="pontosEtapa" data-tema="1"></label><label class="campo">Média para aprovação (%)<input id="eMed" inputmode="decimal" value="' + esc(e.mediaPct || 60) + '" data-path="config/escola" data-f="mediaPct" data-tema="1"></label></div>' +
        '<label class="campo">Frequência mínima (%)<input id="eFreq" inputmode="decimal" value="' + esc(e.freqMin || 75) + '" data-path="config/escola" data-f="freqMin" data-tema="1"></label>' +
        '<h3>Abas extras</h3><div class="duas-col"><label class="campo">Nome da aba extra 1<input id="eX10" value="' + esc(ex[10] || '') + '" placeholder="vazia = reservada" data-path="config/escola" data-f="seriesExtras.10" data-tema="1"></label><label class="campo">Nome da aba extra 2<input id="eX11" value="' + esc(ex[11] || '') + '" placeholder="vazia = reservada" data-path="config/escola" data-f="seriesExtras.11" data-tema="1"></label></div>' +
        '</div><div style="display:flex;flex-direction:column;gap:12px;align-items:center"><div style="background:var(--cor);padding:20px;border-radius:12px">' + logoHTML(170) + '</div><label class="btn" for="eLogo">Enviar logo (PNG ou JPG)</label><input id="eLogo" type="file" accept="image/*" class="sr" data-chg="logo">' + (e.logo ? '<button class="btn perigo peq" data-act="tirarLogo">Voltar para a logo padrão</button>' : '') + '<p class="sub">A logo aparece na tela de entrada, na capa, no calendário, nas impressões e no ícone da aba.</p></div></div>';
    }
    if (v.sec === 'etapas') {
      h = '<p>Ao fechar uma etapa, os professores não conseguem mais alterar frequência, notas, conteúdos e pareceres dela. A coordenação continua podendo corrigir.</p><div class="grade-btns">' +
        C.ETAPAS.map(E => '<div class="cartao"><h2>' + E.n + 'ª ETAPA</h2><div class="sub">' + E.per + '</div><p><b>' + (S.fechadas[E.n] ? '🔒 Fechada' : '🔓 Aberta') + '</b></p><button class="btn ' + (S.fechadas[E.n] ? '' : 'pri') + '" data-act="fechar" data-e="' + E.n + '">' + (S.fechadas[E.n] ? 'Reabrir' : 'Fechar etapa') + '</button></div>').join('') +
        '<div class="cartao"><h2>RESULTADO FINAL</h2><div class="sub">Recuperação final</div><p><b>' + (S.fechadas.final ? '🔒 Fechado' : '🔓 Aberto') + '</b></p><button class="btn ' + (S.fechadas.final ? '' : 'pri') + '" data-act="fechar" data-e="final">' + (S.fechadas.final ? 'Reabrir' : 'Fechar resultado') + '</button></div></div>';
    }
    if (v.sec === 'turmas') {
      h = '<div class="cartao" style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap"><label class="campo">Série<select id="nSerie">' + SERIES.concat([10, 11].filter(n => (S.escola.seriesExtras || {})[n]).map(serieInfo)).map(s => '<option value="' + s.id + '">' + esc(s.label) + '</option>').join('') + '</select></label><label class="campo">Turma (letra)<input id="nLetra" maxlength="3" placeholder="A" style="width:90px"></label><button class="btn pri" data-act="novaTurma">Criar turma</button></div>' +
        (PADRAO_TURMAS.some(([id]) => !turma(id)) ? '<div class="aviso">Faltam turmas da lista padrão da escola (1º A, 1º B, 2º A, 2º B, 3º ao 9º ano). <button class="btn pri peq" data-act="turmasPadrao">Criar as que faltam</button></div>' : '') +
        '<div class="tab-info" style="grid-template-columns:1fr 120px 200px"><div class="h">Turma</div><div class="h">Alunos</div><div class="h"></div>' +
        S.turmas.slice().sort((a, b) => a.serie - b.serie || String(a.letra).localeCompare(b.letra)).map(t => '<div><b>' + esc(nomeTurma(t)) + '</b></div><div>' + (v.contagem[t.id] || 0) + '</div><div style="display:flex;gap:6px"><a class="btn peq" href="#/admin/alunos/' + t.id + '">Alunos</a>' + (v.contagem[t.id] ? '' : '<button class="btn perigo peq" data-act="apagarTurma" data-t="' + t.id + '">Excluir</button>') + '</div>').join('') + '</div>';
    }
    if (v.sec === 'alunos') {
      const sel = '<label class="campo">Turma<select id="selTurma" data-chg="turmaAlunos">' + S.turmas.slice().sort((a, b) => a.serie - b.serie || String(a.letra).localeCompare(b.letra)).map(t => '<option value="' + t.id + '"' + (t.id === v.tid ? ' selected' : '') + '>' + esc(nomeTurma(t)) + '</option>').join('') + '</select></label>';
      h = !v.tid ? '<div class="aviso">Cadastre uma turma primeiro.</div>' : '<div style="display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap">' + sel + '<button class="btn pri" data-act="novoAluno">+ Adicionar aluno</button></div>' +
        '<div class="tab-box" data-rola="alunos"><table class="t"><thead><tr><th>Nº</th><th style="text-align:left">Nome do aluno</th><th>Entrada</th><th>Saída</th><th>Situação</th><th></th></tr></thead><tbody>' + v.alunos.map(a =>
          '<tr><td style="padding:0"><input id="an-' + a.id + '" class="cel" style="width:44px" inputmode="numeric" value="' + esc(a.numero) + '" data-path="alunos/' + a.id + '" data-f="numero" data-int="1" aria-label="Número"></td>' +
          '<td style="padding:0"><input id="ao-' + a.id + '" class="cel larga" style="min-width:300px;text-transform:uppercase" value="' + esc(a.nome) + '" data-path="alunos/' + a.id + '" data-f="nome" data-upper="1" data-noredraw="1" aria-label="Nome"></td>' +
          '<td style="padding:0"><input id="ae-' + a.id + '" type="date" class="cel" style="width:130px" value="' + esc(a.entrada || '') + '" data-path="alunos/' + a.id + '" data-f="entrada" aria-label="Data de entrada"></td>' +
          '<td style="padding:0"><input id="as-' + a.id + '" type="date" class="cel" style="width:130px" value="' + esc(a.saida || '') + '" data-path="alunos/' + a.id + '" data-f="saida" aria-label="Data de saída"></td>' +
          '<td style="padding:0"><select id="am-' + a.id + '" class="cel" style="width:130px" data-path="alunos/' + a.id + '" data-f="motivo" aria-label="Situação">' + Object.keys(MOTIVOS).map(k => '<option value="' + k + '"' + (k === (a.motivo || '') ? ' selected' : '') + '>' + MOTIVOS[k] + '</option>').join('') + '</select></td>' +
          '<td><button class="btn perigo peq" data-act="apagarAluno" data-a="' + a.id + '" aria-label="Excluir ' + esc(a.nome) + '">Excluir</button></td></tr>').join('') + '</tbody></table></div>' +
        '<div class="cartao"><label class="campo" for="colar">Colar lista de nomes (um por linha) — os números seguem a ordem</label><textarea id="colar" class="entrada" rows="5" placeholder="MARIA EXEMPLO DA SILVA&#10;JOÃO EXEMPLO DOS SANTOS"></textarea><button class="btn pri" style="margin-top:8px" data-act="colarAlunos">Adicionar nomes</button></div>' +
        '<p class="sub">Para aluno transferido, remanejado ou desistente: preencha a data de saída e a situação. Antes da entrada e depois da saída, a frequência fica bloqueada e não conta falta.</p>';
    }
    if (v.sec === 'usuarios') {
      if (v.edit) {
        const u = v.edit, novo = !u.id;
        let extra = '';
        if (u.papel === 'professor') {
          const ts = S.turmas.slice().sort((a, b) => a.serie - b.serie || String(a.letra).localeCompare(b.letra));
          extra = '<label class="campo">Registro do professor<input id="uReg" value="' + esc(u.registro || '') + '" placeholder="Registro nº …"></label><h3>Turmas e disciplinas deste professor</h3>' +
            (ts.length ? '<div class="tab-box" style="max-height:420px"><table class="t"><thead><tr><th class="nome" style="left:0">TURMA</th>' + DISC.map(d => '<th>' + d.s + '</th>').join('') + '</tr></thead><tbody>' + ts.map(t => '<tr><td class="nome" style="left:0">' + esc(nomeTurma(t)) + '</td>' + DISC.map(d => '<td><input type="checkbox" class="at" value="' + t.id + '|' + d.k + '" aria-label="' + esc(nomeTurma(t)) + ' ' + d.c + '"' + ((u.atribuicoes || []).includes(t.id + '|' + d.k) ? ' checked' : '') + '></td>').join('') + '</tr>').join('') + '</tbody></table></div>' : '<div class="aviso">Cadastre as turmas primeiro.</div>');
        }
        if (u.papel === 'responsavel') {
          extra = '<h3>Filhos (alunos) deste responsável</h3><input id="filtroAl" class="entrada" placeholder="Buscar aluno pelo nome…" data-filtro="1"><div class="tab-box" style="max-height:380px"><table class="t" style="width:100%"><tbody>' +
            (v.todosAlunos || []).map(a => '<tr class="linha-al" data-nome="' + esc(String(a.nome).toLowerCase()) + '"><td><input type="checkbox" class="fl" value="' + a.id + '" id="fl-' + a.id + '"' + ((u.alunos || []).includes(a.id) ? ' checked' : '') + '></td><td style="text-align:left"><label for="fl-' + a.id + '">' + esc(a.nome) + '</label></td><td>' + esc(nomeTurma(turma(a.turmaId))) + '</td></tr>').join('') + '</tbody></table></div>';
        }
        h = '<div class="cartao" style="display:flex;flex-direction:column;gap:12px"><h2>' + (novo ? 'Novo usuário' : 'Editar usuário') + '</h2><div class="duas-col"><label class="campo">E-mail (é o login)<input id="uEmail" type="email" value="' + esc(u.id) + '" ' + (novo ? '' : 'readonly') + ' placeholder="nome@email.com"></label><label class="campo">Nome<input id="uNome" value="' + esc(u.nome || '') + '"></label></div>' +
          '<label class="campo">Tipo de acesso<select id="uPapel" data-chg="papel">' + Object.keys(PAPEIS).map(k => '<option value="' + k + '"' + (k === u.papel ? ' selected' : '') + '>' + PAPEIS[k] + '</option>').join('') + '</select></label>' + extra +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" data-act="salvarUsuario">Salvar</button><a class="btn" href="#/admin/usuarios">Cancelar</a>' + (!novo && u.id !== S.user.email ? '<button class="btn perigo" data-act="apagarUsuario" data-u="' + esc(u.id) + '">Remover acesso</button>' : '') + '</div>' +
          '<p class="sub">A pessoa entra no diário com este e-mail: clicando em "Primeiro acesso" para criar a senha, ou com "Entrar com Google".</p></div>';
      } else {
        h = '<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="btn pri" href="#/admin/usuarios/novo/professor">+ Professor(a)</a><a class="btn pri" href="#/admin/usuarios/novo/responsavel">+ Responsável</a><a class="btn" href="#/admin/usuarios/novo/admin">+ Coordenação</a></div>' +
          '<div class="tab-info" style="grid-template-columns:1.2fr 1.4fr 1fr 1.6fr 80px"><div class="h">Nome</div><div class="h">E-mail</div><div class="h">Acesso</div><div class="h">Vínculos</div><div class="h"></div>' +
          v.perfis.map(p => '<div>' + esc(p.nome || '') + '</div><div style="word-break:break-all">' + esc(p.id) + '</div><div>' + PAPEIS[p.papel] + '</div><div class="sub">' + (p.papel === 'professor' ? (p.atribuicoes || []).map(x => { const [t, d] = x.split('|'); return esc(nomeTurma(turma(t))) + ' ' + (DM[d] ? DM[d].s : ''); }).join(', ') : p.papel === 'responsavel' ? (p.alunos || []).length + ' aluno(s)' : 'acesso total') + '</div><div><a class="btn peq" href="#/admin/usuarios/' + encodeURIComponent(p.id) + '">Editar</a></div>').join('') + '</div>';
      }
    }
    if (v.sec === 'importar') {
      const pk = S.pacote;
      h = '<p>Importe o arquivo <b>.json</b> gerado a partir das planilhas da escola (turmas, alunos, dias de aula, faltas, atividades, notas e conteúdos). Se a turma, o aluno ou o diário já existirem, os dados são atualizados, sem duplicar.</p>' +
        '<label class="btn pri" for="arqImport" style="align-self:flex-start">Escolher arquivo de importação</label><input id="arqImport" type="file" accept=".json,application/json" class="sr" data-chg="importar">';
      if (pk) {
        const porTurma = pk.turmas.slice().sort((a, b) => a.serie - b.serie || String(a.letra).localeCompare(b.letra)).map(t => {
          const dd = pk.diarios[t.id + '|ing'] || {}, na = pk.alunos.filter(a => a.turmaId === t.id).length;
          const et = [1, 2, 3, 4].map(e => { const d = (dd.dias || {})[e] || {}; const n = Object.keys(d).length; return n ? e + 'ª: ' + n + ' dias' : ''; }).filter(Boolean).join(' · ');
          return '<div><b>' + esc(nomeTurma(t)) + '</b></div><div>' + na + '</div><div class="sub">' + (et || '—') + '</div>';
        }).join('');
        h += '<div class="cartao" style="display:flex;flex-direction:column;gap:10px"><h3>Prévia do arquivo</h3>' +
          '<div class="kpis"><div class="kpi">Turmas<b>' + pk.turmas.length + '</b></div><div class="kpi">Alunos<b>' + pk.alunos.length + '</b></div><div class="kpi">Diários<b>' + Object.keys(pk.diarios).length + '</b></div><div class="kpi">Registros de notas e faltas<b>' + Object.keys(pk.notas).length + '</b></div></div>' +
          '<div class="tab-info" style="grid-template-columns:120px 70px 1fr"><div class="h">Turma</div><div class="h">Alunos</div><div class="h">Dias de aula por etapa</div>' + porTurma + '</div>' +
          (pk.avisos && pk.avisos.length ? '<details><summary>' + pk.avisos.length + ' observação(ões) da conversão</summary><ul class="sub">' + pk.avisos.map(a => '<li>' + esc(a) + '</li>').join('') + '</ul></details>' : '') +
          '<h3>Professor(a) destes diários (opcional)</h3><div class="duas-col"><label class="campo">E-mail de login do professor<input id="impEmail" type="email" placeholder="professor@email.com"></label><label class="campo">Nome<input id="impNome" value="' + esc((pk.professor || {}).nome || '') + '"></label></div>' +
          '<p class="sub" style="margin:0">Se informar o e-mail, o professor já fica cadastrado com acesso a todas as turmas deste arquivo.</p>' +
          (MODO === 'demo' ? '<label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="impLimpar" checked> Apagar as turmas e alunos de exemplo da demonstração antes de importar</label>' : '') +
          '<button class="btn ok" style="align-self:flex-start;min-height:48px" data-act="importar">Importar agora</button><div id="impProg" class="sub" role="status"></div></div>';
      }
    }
    return { unica: '<h1>PAINEL DA ESCOLA</h1>' + menu + '<h2>' + SECOES[v.sec] + '</h2>' + h };
  }
};

// ------------------------------------------------------------------ ações
function baixar(nome, linhas) {
  const csv = '﻿' + linhas.map(l => l.map(c => { const s = String(c == null ? '' : c); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a'); a.href = url; a.download = nome.replace(/[^\wÀ-ú .-]/g, '') + '.csv'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const ACT = {
  async sair() { location.hash = '#/'; await S.store.sair(); },
  materia(el) { setMateria(el.dataset.k); desenhar(); },
  resetDemo() { S.store.resetarDemo(); location.hash = '#/'; location.reload(); },
  imprimir() { window.print(); },
  hor(el) { const v = S.v, n = Math.max(0, Math.min(6, +el.dataset.n)); salvar('diarios/' + v.chave, 'horario.' + el.dataset.w, n); garantirProf(v); },
  dia(el) { const v = S.v; salvar('diarios/' + v.chave, 'dias.' + el.dataset.e + '.' + el.dataset.k, +el.dataset.n); garantirProf(v); },
  preencher() {
    const v = S.v, dd = diarioDe(v), add = {}, T = C.hoje();
    for (let dt = new Date(C.INICIO); dt <= C.FIM && dt <= T; dt.setDate(dt.getDate() + 1)) {
      if (!C.letivo(dt)) continue; const e = C.etapaDe(dt); if (travada(e)) continue;
      const n = +((dd.horario || {})[C.horarioDe(dt)] || 0), k = C.iso(dt);
      if (n && getIn(dd, 'dias.' + e + '.' + k) === undefined) setIn(add, e + '.' + k, n);
    }
    if (!Object.keys(add).length) return toast('Nada para marcar: os dias até hoje já estão marcados.');
    salvarObj('diarios/' + v.chave, { dias: add }); garantirProf(v); toast('Dias marcados pelo horário.');
  },
  limparEtapa(el) {
    const v = S.v, e = el.dataset.e, dd = diarioDe(v), z = {};
    Object.keys(getIn(dd, 'dias.' + e) || {}).forEach(k => { z[k] = 0; });
    if (!Object.keys(z).length) return;
    if (!el.dataset.ok) { el.dataset.ok = '1'; el.textContent = 'Confirmar?'; return; }
    salvarObj('diarios/' + v.chave, { dias: { [e]: z } });
  },
  falta(el) { const v = S.v, k = el.dataset.k, a = el.dataset.a, p = 'notas/' + v.chave + '|' + a, f = 'faltas.' + v.e + '.' + k; salvar(p, f, !getIn(v.docs[p], f)); },
  async copiarCont() {
    const v = S.v, alvo = document.getElementById('copiaPara').value, e = v.e, src = getIn(diarioDe(v), 'conteudo.' + e) || {};
    const chave = alvo + '|' + v.d, atual = (await S.store.get('diarios/' + chave)) || {}, add = {};
    Object.keys(src).forEach(k => { if (src[k] && src[k].txt && !getIn(atual, 'conteudo.' + e + '.' + k + '.txt')) add[k] = src[k]; });
    if (!Object.keys(add).length) return toast('Nada novo para copiar.');
    try { await S.store.set('diarios/' + chave, Object.assign(base('diarios/' + chave), { conteudo: { [e]: add } })); toast(Object.keys(add).length + ' conteúdo(s) copiado(s) para ' + nomeTurma(turma(alvo)) + '.'); }
    catch (err) { toast('Não foi possível copiar (etapa fechada ou sem permissão).'); }
  },
  csvFreq() {
    const v = S.v, dd = diarioDe(v), cols = colsFor(dd, v.e);
    const linhas = [['Nº', 'Estudante'].concat(cols.map(c => C.fmt(c.dt) + (c.n > 1 ? ' ' + (c.i + 1) + 'ª' : '')), ['Faltas'])];
    v.alunos.forEach(a => { const n = notaDoc(v, a); linhas.push([a.numero, a.nome].concat(cols.map(c => !ativo(a, c.dt) ? (a.motivo || '-') : !dada(c) ? '' : getIn(n, 'faltas.' + v.e + '.' + c.key) ? 'F' : '.'), [freqAluno(n, cols, v.e, a).faltas])); });
    baixar('Frequencia ' + nomeTurma(v.tt) + ' ' + DM[v.d].c + ' ' + v.e + 'a etapa', linhas);
  },
  csvAval() {
    const v = S.v, dd = diarioDe(v), e = v.e;
    const at = [0, 1, 2, 3, 4, 5, 6, 7].map(j => getIn(dd, 'ativ.' + e + '.' + j) || {});
    const linhas = [['Nº', 'Estudante'].concat(at.map((a, j) => 'A' + (j + 1) + (a.desc ? ' ' + a.desc : '') + (a.val ? ' (' + a.val + ')' : '')), ['Soma', 'Rec.', 'Nota etapa', '1ª', '2ª', '3ª', '4ª', 'Ano'])];
    v.alunos.forEach(a => { const n = notaDoc(v, a); linhas.push([a.numero, a.nome].concat(at.map((x, j) => getIn(n, 'notas.' + e + '.' + j) || ''), [nf(somaNotas(n, e)), getIn(n, 'rec.' + e) || '', nf(notaEtapa(n, e))], [1, 2, 3, 4].map(x => nf(notaEtapa(n, x))), [nf(totalAno(n))])); });
    linhas.push([]); linhas.push(['Data', 'Conteúdo', 'BNCC']);
    const ct = getIn(dd, 'conteudo.' + e) || {}; Object.keys(ct).sort().forEach(k => linhas.push([C.fmt(C.deIso(k)), ct[k].txt || '', ct[k].bncc || '']));
    baixar('Avaliacoes ' + nomeTurma(v.tt) + ' ' + DM[v.d].c + ' ' + e + 'a etapa', linhas);
  },
  csvBoletim() {
    const v = S.v, e = v.e, linhas = [['Nº', 'Estudante'].concat(DISC.map(d => d.c), ['Frequência', 'Situação'])];
    v.alunos.forEach(a => { const r = resumoAluno(a, v.diarios, k => v.notas[k + '|' + a.id]); linhas.push([a.numero, a.nome].concat(DISC.map(d => { const n = v.notas[d.k + '|' + a.id]; return n ? nf(e ? notaEtapa(n, e) : situacao(n).res) : ''; }), [pct(r.fp), e ? '' : r.geral])); });
    baixar('Boletim ' + nomeTurma(v.tt) + ' ' + (e ? e + 'a etapa' : 'final'), linhas);
  },
  async fechar(el) { const e = el.dataset.e; S.fechadas[e] = !S.fechadas[e]; await S.store.set('config/etapas', { fechadas: { [e]: S.fechadas[e] } }); toast(S.fechadas[e] ? 'Fechado.' : 'Reaberto.'); desenhar(); },
  async paleta(el) { S.escola.corCapa = el.dataset.a; S.escola.corDestaque = el.dataset.b; aplicarTema(); await S.store.set('config/escola', { corCapa: el.dataset.a, corDestaque: el.dataset.b }); desenhar(); },
  async tirarLogo() { S.escola.logo = ''; await S.store.set('config/escola', { logo: '' }); desenhar(); },
  async novaTurma() {
    const s = +document.getElementById('nSerie').value, l = document.getElementById('nLetra').value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    const id = s + l; if (S.turmas.some(t => t.id === id)) return toast('Essa turma já existe.');
    await S.store.set('turmas/' + id, { serie: s, letra: l, obs: '' }); S.turmas.push({ id, serie: s, letra: l, obs: '' }); toast('Turma ' + nomeTurma(turma(id)) + ' criada.'); route();
  },
  async turmasPadrao() {
    for (const [id, serie, letra] of PADRAO_TURMAS) if (!turma(id)) { await S.store.set('turmas/' + id, { serie, letra, obs: '' }); S.turmas.push({ id, serie, letra, obs: '' }); }
    toast('Turmas criadas.'); route();
  },
  async apagarTurma(el) { if (!el.dataset.ok) { el.dataset.ok = '1'; el.textContent = 'Confirmar?'; return; } await S.store.del('turmas/' + el.dataset.t); S.turmas = S.turmas.filter(t => t.id !== el.dataset.t); route(); },
  async novoAluno() { const v = S.v, id = idNovo(), n = v.alunos.reduce((m, a) => Math.max(m, +a.numero || 0), 0) + 1; await S.store.set('alunos/' + id, { turmaId: v.tid, numero: n, nome: '', entrada: '', saida: '', motivo: '' }); await route(); const el = document.getElementById('ao-' + id); if (el) el.focus(); },
  async colarAlunos() {
    const v = S.v, nomes = document.getElementById('colar').value.split('\n').map(s => s.trim().toUpperCase()).filter(Boolean);
    let n = v.alunos.reduce((m, a) => Math.max(m, +a.numero || 0), 0);
    for (const nome of nomes) await S.store.set('alunos/' + idNovo(), { turmaId: v.tid, numero: ++n, nome, entrada: '', saida: '', motivo: '' });
    toast(nomes.length + ' aluno(s) adicionado(s).'); route();
  },
  async apagarAluno(el) { if (!el.dataset.ok) { el.dataset.ok = '1'; el.textContent = 'Confirmar?'; return; } await S.store.del('alunos/' + el.dataset.a); route(); },
  async salvarUsuario() {
    const v = S.v, email = document.getElementById('uEmail').value.trim().toLowerCase(), papel = document.getElementById('uPapel').value;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('Informe um e-mail válido.');
    const p = { papel, nome: document.getElementById('uNome').value.trim() };
    if (papel === 'professor') { p.atribuicoes = Array.from(document.querySelectorAll('input.at:checked')).map(x => x.value); p.turmas = [...new Set(p.atribuicoes.map(x => x.split('|')[0]))]; p.registro = (document.getElementById('uReg') || {}).value || ''; }
    if (papel === 'responsavel') { p.alunos = Array.from(document.querySelectorAll('input.fl:checked')).map(x => x.value); const todos = v.todosAlunos || []; p.turmasFilhos = [...new Set(p.alunos.map(id => (todos.find(a => a.id === id) || {}).turmaId).filter(Boolean))]; }
    await S.store.replace('perfis/' + email, p);
    if (papel === 'professor') await Promise.all(p.atribuicoes.map(ch => S.store.set('diarios/' + ch, Object.assign(base('diarios/' + ch), { prof: email, profNome: p.nome, profRegistro: p.registro }))));
    toast('Usuário salvo.'); location.hash = '#/admin/usuarios';
  },
  async importar(el) {
    const pk = S.pacote; if (!pk) return;
    el.disabled = true;
    const prog = document.getElementById('impProg'), passo = (t) => { if (prog) prog.textContent = t; };
    const email = (document.getElementById('impEmail').value || '').trim().toLowerCase(), nome = document.getElementById('impNome').value.trim();
    const prof = pk.professor || {};
    try {
      let n = 0;
      const limpar = document.getElementById('impLimpar');
      if (MODO === 'demo' && limpar && limpar.checked) { S.store.limparExemplos(); S.turmas = []; }
      for (const t of pk.turmas) { await S.store.set('turmas/' + t.id, { serie: t.serie, letra: t.letra }); if (!turma(t.id)) S.turmas.push({ id: t.id, serie: t.serie, letra: t.letra, obs: '' }); }
      passo('Turmas criadas. Gravando alunos…');
      for (const a of pk.alunos) { const { id, ...d } = a; await S.store.set('alunos/' + id, d); if (++n % 20 === 0) passo('Alunos: ' + n + ' de ' + pk.alunos.length); }
      passo('Gravando diários…');
      for (const [ch, d] of Object.entries(pk.diarios)) await S.store.set('diarios/' + ch, Object.assign({}, d, { profNome: nome || prof.nome || '', profRegistro: prof.registro || '' }, email ? { prof: email } : {}));
      n = 0; const tot = Object.keys(pk.notas).length;
      for (const [id, d] of Object.entries(pk.notas)) { await S.store.set('notas/' + id, d); if (++n % 25 === 0) passo('Notas e faltas: ' + n + ' de ' + tot); }
      if (email) {
        const atual = (await S.store.get('perfis/' + email)) || {};
        const atrib = [...new Set((atual.atribuicoes || []).concat(Object.keys(pk.diarios)))];
        await S.store.set('perfis/' + email, { papel: atual.papel || 'professor', nome: nome || atual.nome || prof.nome || '', registro: prof.registro || atual.registro || '', atribuicoes: atrib, turmas: [...new Set(atrib.map(x => x.split('|')[0]))] });
      }
      S.pacote = null; toast('Importação concluída.', 5000); location.hash = '#/admin/turmas';
    } catch (e) { console.error(e); passo('A importação parou: ' + (e.message || e) + '. Pode clicar de novo; o que já foi gravado não se duplica.'); el.disabled = false; }
  },
  async apagarUsuario(el) { if (!el.dataset.ok) { el.dataset.ok = '1'; el.textContent = 'Confirmar remoção?'; return; } await S.store.del('perfis/' + el.dataset.u); toast('Acesso removido.'); location.hash = '#/admin/usuarios'; }
};
function garantirProf(v) {
  const dd = diarioDe(v);
  if (isProf() && (dd.prof !== S.user.email || dd.profNome !== S.perfil.nome)) salvarObj('diarios/' + v.chave, { prof: S.user.email, profNome: S.perfil.nome || '', profRegistro: S.perfil.registro || '' }, false);
}
const CHG = {
  turmaAlunos(el) { location.hash = '#/admin/alunos/' + el.value; },
  async papel(el) {
    const v = S.v;
    v.edit.papel = el.value; v.edit.nome = document.getElementById('uNome').value; if (!v.edit.id) v.edit.novoEmail = document.getElementById('uEmail').value;
    if (el.value === 'responsavel' && !v.todosAlunos) v.todosAlunos = (await S.store.query('alunos')).sort(ordemAlunos);
    desenhar();
    if (v.edit.novoEmail) document.getElementById('uEmail').value = v.edit.novoEmail;
  },
  importar(el) {
    const f = el.files && el.files[0]; if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const pk = JSON.parse(rd.result);
        if (!Array.isArray(pk.turmas) || !Array.isArray(pk.alunos) || typeof pk.diarios !== 'object' || typeof pk.notas !== 'object') throw new Error('formato');
        S.pacote = pk; desenhar();
      } catch (e) { toast('Este arquivo não é um arquivo de importação do diário.'); }
    };
    rd.readAsText(f);
  },
  logo(el) {
    const f = el.files && el.files[0]; if (!f) return;
    const img = new Image(), rd = new FileReader();
    rd.onload = () => { img.onload = async () => { const m = 300, k = Math.min(1, m / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); const url = c.toDataURL('image/png'); S.escola.logo = url; await S.store.set('config/escola', { logo: url }); toast('Logo atualizada.'); desenhar(); }; img.src = rd.result; };
    rd.readAsDataURL(f);
  }
};

document.addEventListener('click', e => {
  const m = e.target.closest('[data-menu]');
  document.querySelectorAll('.menu.aberto').forEach(x => { if (!m || x !== m.parentElement) x.classList.remove('aberto'); });
  if (m) { m.parentElement.classList.toggle('aberto'); return; }
  const t = e.target.closest('[data-act]');
  if (t && ACT[t.dataset.act]) { e.preventDefault(); ACT[t.dataset.act](t, e); }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.chg && CHG[t.dataset.chg]) return CHG[t.dataset.chg](t);
  if (!t.dataset.path) return;
  let val = t.type === 'checkbox' ? t.checked : t.value;
  if (t.dataset.upper) { val = val.toUpperCase(); t.value = val; }
  if (t.dataset.int) val = parseInt(val, 10) || 0;
  if (t.dataset.tema) { setIn(S.escola, t.dataset.f, val); aplicarTema(); }
  if (t.dataset.path.startsWith('turmas/')) { const tt = turma(t.dataset.path.split('/')[1]); if (tt) setIn(tt, t.dataset.f, val); }
  salvar(t.dataset.path, t.dataset.f, val, !t.dataset.noredraw && !t.dataset.tema);
  if (S.v && S.v.chave && t.dataset.path.startsWith('diarios/')) garantirProf(S.v);
});
document.addEventListener('input', e => {
  const t = e.target; if (!t.dataset.filtro) return;
  const q = t.value.trim().toLowerCase();
  document.querySelectorAll('.linha-al').forEach(r => { r.style.display = !q || r.dataset.nome.includes(q) ? '' : 'none'; });
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.querySelectorAll('.menu.aberto').forEach(x => x.classList.remove('aberto'));
  const t = e.target;
  if (e.key === 'Enter' && t.classList && t.classList.contains('cel') && t.tagName === 'INPUT') {
    e.preventDefault();
    const td = t.closest('td'), tr = td && td.parentElement, idx = Array.from(tr.children).indexOf(td), prox = tr.nextElementSibling;
    const alvo = prox && prox.children[idx] && prox.children[idx].querySelector('input');
    t.dispatchEvent(new Event('change', { bubbles: true }));
    if (alvo) setTimeout(() => { const el = document.getElementById(alvo.id); if (el) el.focus(); }, 10);
  }
});
window.addEventListener('hashchange', route);

// ------------------------------------------------------------------ login
function telaLogin(msg = '') {
  const demo = MODO === 'demo';
  const dir = demo
    ? '<h1>Entrar (demonstração)</h1><p>Escolha como quer testar o diário. Cada perfil vê só o que é dele.</p>' +
      '<button class="btn pri" style="min-height:56px;flex-direction:column;gap:2px" data-login="escola@demo">Escola / coordenação<br><small style="font-weight:400">vê e configura tudo</small></button>' +
      '<button class="btn" style="min-height:56px;flex-direction:column;gap:2px" data-login="professor@demo">Professor(a) de Inglês<br><small style="font-weight:400">todas as turmas, do 1º ao 9º ano</small></button>' +
      '<button class="btn" style="min-height:56px;flex-direction:column;gap:2px" data-login="responsavel@demo">Responsável<br><small style="font-weight:400">vê o boletim do filho</small></button>' +
      '<p class="sub">Para usar de verdade, com login e dados online, siga o LEIA-ME e preencha o arquivo js/config.js.</p>'
    : '<h1>Entrar no diário</h1>' + (msg ? '<div class="aviso erro">' + esc(msg) + '</div>' : '') +
      '<form id="fLogin"><label class="campo">E-mail<input id="lEmail" type="email" autocomplete="username" required></label><label class="campo">Senha<input id="lSenha" type="password" autocomplete="current-password" minlength="6" required></label>' +
      '<button class="btn pri" type="submit" style="min-height:48px">Entrar</button></form>' +
      '<button class="btn" data-login-google="1" style="min-height:44px">Entrar com Google</button>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn peq" data-login-novo="1">Primeiro acesso (criar senha)</button><button class="btn peq" data-login-esqueci="1">Esqueci a senha</button></div>' +
      '<p class="sub">Use o e-mail cadastrado pela escola. Professores e responsáveis precisam ser cadastrados pela coordenação antes do primeiro acesso.</p>';
  app.innerHTML = (demo ? '<div class="faixa-demo">MODO DEMONSTRAÇÃO: os dados ficam só neste navegador.</div>' : '') +
    '<div class="login"><div class="folhas"><section class="pagina capa-esq">' + '<div class="logo-circ"><img src="' + LOGO_PADRAO + '" alt="Logo da escola"></div><div style="font-size:72px;font-weight:700;line-height:1">' + C.ANO + '</div><div style="color:#c9daf8;letter-spacing:4px">DIÁRIO DE CLASSE ONLINE</div></section>' + espiral() + '<section class="pagina" style="justify-content:center">' + dir + '</section></div></div>';
  app.querySelectorAll('[data-login]').forEach(b => b.addEventListener('click', () => S.store.entrarDemo(b.dataset.login)));
  const f = document.getElementById('fLogin');
  if (f) f.addEventListener('submit', async e => { e.preventDefault(); try { await S.store.entrar(document.getElementById('lEmail').value.trim(), document.getElementById('lSenha').value); } catch (er) { telaLogin(erroAuth(er)); } });
  const g = app.querySelector('[data-login-google]'); if (g) g.addEventListener('click', async () => { try { await S.store.entrarGoogle(); } catch (er) { telaLogin(erroAuth(er)); } });
  const n = app.querySelector('[data-login-novo]'); if (n) n.addEventListener('click', async () => {
    const em = document.getElementById('lEmail').value.trim(), s = document.getElementById('lSenha').value;
    if (!em || s.length < 6) return telaLogin('Digite seu e-mail e escolha uma senha com pelo menos 6 caracteres, depois clique em "Primeiro acesso".');
    try { await S.store.cadastrar(em, s); } catch (er) { telaLogin(erroAuth(er)); }
  });
  const r = app.querySelector('[data-login-esqueci]'); if (r) r.addEventListener('click', async () => {
    const em = document.getElementById('lEmail').value.trim(); if (!em) return telaLogin('Digite seu e-mail e clique em "Esqueci a senha".');
    try { await S.store.recuperarSenha(em); telaLogin('Enviamos um link para criar uma nova senha no seu e-mail.'); } catch (er) { telaLogin(erroAuth(er)); }
  });
}
function erroAuth(e) {
  const c = e && e.code || '';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'E-mail ou senha incorretos.';
  if (c.includes('email-already-in-use')) return 'Este e-mail já tem senha. Use "Entrar" ou "Esqueci a senha".';
  if (c.includes('weak-password')) return 'A senha precisa ter pelo menos 6 caracteres.';
  if (c.includes('too-many-requests')) return 'Muitas tentativas. Aguarde alguns minutos.';
  if (c.includes('popup')) return 'A janela do Google foi fechada antes de concluir.';
  return e.message || 'Não foi possível entrar.';
}
function telaSimples(titulo, html) {
  app.innerHTML = '<div class="login"><div class="folhas"><section class="pagina" style="justify-content:center;max-width:620px;margin:0 auto">' + '<h1>' + titulo + '</h1>' + html + '</section></div></div>';
}

// ------------------------------------------------------------------ início
async function iniciar() {
  try { S.store = await criarStore(); }
  catch (e) { telaSimples('Não foi possível conectar', '<div class="aviso erro">Verifique a internet e o arquivo js/config.js. (' + esc(e.message) + ')</div>'); return; }
  S.store.onAuth(async u => {
    S.user = u; S.perfil = null; S.filhos = null;
    if (!u) return telaLogin();
    if (!u.verificado) {
      telaSimples('Confirme seu e-mail', '<p>Enviamos um link de confirmação para <b>' + esc(u.email) + '</b>. Abra o e-mail, clique no link e depois volte aqui.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" id="jaConfirmei">Já confirmei</button><button class="btn" id="reenviar">Reenviar e-mail</button><button class="btn perigo" id="sairV">Sair</button></div>');
      document.getElementById('jaConfirmei').onclick = async () => { if (await S.store.recarregar()) location.reload(); else toast('Ainda não confirmado. Verifique também a caixa de spam.'); };
      document.getElementById('reenviar').onclick = async () => { await S.store.reenviarVerificacao(); toast('E-mail reenviado.'); };
      document.getElementById('sairV').onclick = () => S.store.sair();
      return;
    }
    app.innerHTML = '<div class="carregando">Carregando o diário…</div>';
    S.perfil = await S.store.get('perfis/' + u.email);
    if (!S.perfil) {
      telaSimples('Acesso ainda não liberado', '<p>O e-mail <b>' + esc(u.email) + '</b> não está cadastrado no diário desta escola.</p><p>Peça à coordenação para cadastrar seu e-mail como professor(a) ou responsável.</p><button class="btn" id="sairP">Sair</button>');
      document.getElementById('sairP').onclick = () => S.store.sair();
      return;
    }
    let [escola, et, turmas] = await Promise.all([S.store.get('config/escola'), S.store.get('config/etapas'), S.store.query('turmas')]);
    if (!escola && isAdmin()) { escola = { nome: 'INSTITUTO EDUCACIONAL NOSSO LAR', endereco: '', corCapa: '#1f3a6b', corDestaque: '#ffd75e', logo: '', pontosEtapa: 25, mediaPct: 60, freqMin: 75, seriesExtras: {} }; await S.store.set('config/escola', escola); }
    if (!et && isAdmin()) { et = { fechadas: {} }; await S.store.set('config/etapas', et); }
    S.escola = escola || { nome: 'Diário de Classe' }; S.fechadas = (et && et.fechadas) || {}; S.turmas = turmas;
    aplicarTema();
    if (isResp()) await carregarFilhos(); else lerMateria();
    route();
  });
}
iniciar();
