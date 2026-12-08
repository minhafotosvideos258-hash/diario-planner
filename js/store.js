// Camada de dados: o mesmo conjunto de funções funciona com o Firebase (online)
// ou com o navegador (modo demonstração).
import { FIREBASE_CONFIG } from './config.js';
import { iso, letivo, horarioDe, hoje, D } from './calendario.js';

export const MODO = FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey ? 'firebase' : 'demo';
const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';

function deepMerge(a, b) {
  const out = Array.isArray(a) ? a.slice() : Object.assign({}, a || {});
  for (const k of Object.keys(b || {})) {
    const v = b[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) out[k] = deepMerge(out[k] && typeof out[k] === 'object' ? out[k] : {}, v);
    else out[k] = v;
  }
  return out;
}

export async function criarStore() { return MODO === 'firebase' ? fbStore() : demoStore(); }

// ---------------------------------------------------------------- Firebase
async function fbStore() {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js')
  ]);
  const app = initializeApp(FIREBASE_CONFIG);
  const auth = A.getAuth(app);
  const db = F.getFirestore(app);
  const ref = p => F.doc(db, ...p.split('/'));
  let atual = null;
  return {
    modo: 'firebase',
    onAuth(cb) {
      A.onAuthStateChanged(auth, u => {
        atual = u;
        cb(u ? { email: (u.email || '').toLowerCase(), verificado: u.emailVerified, provedor: u.providerData[0] && u.providerData[0].providerId } : null);
      });
    },
    entrar: (e, s) => A.signInWithEmailAndPassword(auth, e, s),
    async cadastrar(e, s) { const c = await A.createUserWithEmailAndPassword(auth, e, s); await A.sendEmailVerification(c.user); },
    entrarGoogle: () => A.signInWithPopup(auth, new A.GoogleAuthProvider()),
    sair: () => A.signOut(auth),
    reenviarVerificacao: () => atual && A.sendEmailVerification(atual),
    recuperarSenha: e => A.sendPasswordResetEmail(auth, e),
    async recarregar() { if (atual) { await atual.reload(); await atual.getIdToken(true); } return atual ? atual.emailVerified : false; },
    async get(p) {
      try { const s = await F.getDoc(ref(p)); return s.exists() ? s.data() : null; }
      catch (e) { if (e.code === 'permission-denied') return null; throw e; }
    },
    set: (p, data) => F.setDoc(ref(p), data, { merge: true }),
    replace: (p, data) => F.setDoc(ref(p), data),
    del: p => F.deleteDoc(ref(p)),
    async query(col, filtros = []) {
      const q = F.query(F.collection(db, col), ...filtros.map(f => F.where(f[0], f[1], f[2])));
      const s = await F.getDocs(q);
      return s.docs.map(d => Object.assign({ id: d.id }, d.data()));
    }
  };
}

// ------------------------------------------------------- Modo demonstração
const KEY = 'diario-escolar-demo-v2';  // v2: turmas 1º A/B, 2º A/B e 3º ao 9º
function lerDemo() {
  try { localStorage.removeItem('diario-escolar-demo-v1'); sessionStorage.removeItem('diario-escolar-demo-v1-user'); } catch (e) {} try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch (e) {} return null; }
function gravarDemo(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} }

function seedDemo() {
  const docs = {};
  const put = (p, d) => { docs[p] = d; };
  put('config/escola', {
    nome: 'INSTITUTO EDUCACIONAL NOSSO LAR', endereco: 'Endereço da unidade de ensino',
    corCapa: '#1f3a6b', corDestaque: '#ffd75e', logo: '', pontosEtapa: 25, mediaPct: 60, freqMin: 75, seriesExtras: {}
  });
  put('config/etapas', { fechadas: { '1': true, '2': true, '3': true } });
  // Turmas da escola: 1º e 2º ano têm A e B; do 3º ao 9º, turma única
  [['1A', 1, 'A'], ['1B', 1, 'B'], ['2A', 2, 'A'], ['2B', 2, 'B'], ['3', 3, ''], ['4', 4, ''], ['5', 5, ''], ['6', 6, ''], ['7', 7, ''], ['8', 8, ''], ['9', 9, '']]
    .forEach(([id, s, l]) => put('turmas/' + id, { serie: s, letra: l, obs: '' }));
  const alunos6A = [];
  for (let i = 1; i <= 12; i++) {
    const id = 'demo6-' + i;
    alunos6A.push(id);
    put('alunos/' + id, { turmaId: '6', numero: i, nome: 'ALUNO EXEMPLO ' + String(i).padStart(2, '0'), entrada: '', saida: '', motivo: '' });
  }
  docs['alunos/demo6-12'].saida = '2026-11-03'; docs['alunos/demo6-12'].motivo = 'TR';
  for (let i = 1; i <= 8; i++) put('alunos/demo7-' + i, { turmaId: '7', numero: i, nome: 'ALUNO EXEMPLO ' + String(i).padStart(2, '0'), entrada: '', saida: '', motivo: '' });
  const TODAS = ['1A', '1B', '2A', '2B', '3', '4', '5', '6', '7', '8', '9'];
  put('perfis/escola@demo', { papel: 'admin', nome: 'Coordenação (demonstração)' });
  put('perfis/professor@demo', { papel: 'professor', nome: 'Professor(a) de Inglês (demonstração)', registro: 'Registro nº 000000', atribuicoes: TODAS.map(t => t + '|ing'), turmas: TODAS });
  put('perfis/responsavel@demo', { papel: 'responsavel', nome: 'Responsável (demonstração)', alunos: ['demo6-1'], turmasFilhos: ['6'] });
  // Diário de exemplo: 6º A – Língua Inglesa, segunda (2 geminadas) e quarta (1)
  const dias = { '1': {}, '2': {}, '3': {}, '4': {} }, conteudo = { '4': {} };
  const fim = new Date(Math.min(hoje(), D(12, 16)));
  for (let dt = new Date(D(2, 4)); dt <= fim; dt.setDate(dt.getDate() + 1)) {
    if (!letivo(dt)) continue;
    const n = { 1: 2, 3: 1 }[horarioDe(dt)] || 0;
    if (!n) continue;
    const e = dt <= D(4, 24) ? 1 : dt <= D(7, 6) ? 2 : dt <= D(9, 30) ? 3 : 4;
    dias[e][iso(dt)] = n;
  }
  const exemplos = ['Simple Present – frases afirmativas', 'Vocabulário: rotina diária', 'Leitura e interpretação de texto'];
  Object.keys(dias['4']).slice(0, 3).forEach((d, i) => { conteudo['4'][d] = { txt: exemplos[i], bncc: i === 2 ? 'EF06LI07' : '' }; });
  put('diarios/6|ing', {
    chave: '6|ing', turmaId: '6', disc: 'ing', prof: 'professor@demo', horario: { '1': 2, '3': 1 }, dias, conteudo,
    ativ: {
      '1': { '0': { desc: 'Avaliação bimestral', val: '10' }, '1': { desc: 'Trabalho', val: '10' }, '2': { desc: 'Participação', val: '5' } },
      '2': { '0': { desc: 'Avaliação bimestral', val: '10' }, '1': { desc: 'Trabalho', val: '10' }, '2': { desc: 'Participação', val: '5' } },
      '3': { '0': { desc: 'Avaliação bimestral', val: '10' }, '1': { desc: 'Trabalho', val: '10' }, '2': { desc: 'Participação', val: '5' } },
      '4': { '0': { desc: 'Avaliação bimestral', val: '10' }, '1': { desc: 'Feira de Robótica', val: '8' }, '2': { desc: 'Trabalho bimestral', val: '5' }, '3': { desc: 'Cadernos / participação', val: '2' } }
    },
    obs: ''
  });
  const notas = [[8, 9, 4.5], [7, 8, 5], [5, 6, 3], [9.5, 10, 4], [6, 7, 4], [4, 5, 2], [8, 8, 5], [7.5, 9, 4], [6.5, 7, 3], [9, 9, 5], [3, 4, 2], [7, 7, 4]];
  alunos6A.forEach((id, i) => {
    const nt = { '1': {}, '2': {}, '3': {}, '4': {} };
    ['1', '2', '3'].forEach(e => { nt[e] = { '0': String(notas[i][0]), '1': String(notas[i][1]), '2': String(notas[i][2]) }; });
    nt['4'] = { '0': String(Math.max(0, notas[i][0] - 1)) };
    const faltas = { '4': {} };
    if (i === 1 || i === 5) Object.keys(dias['4']).slice(1, i === 5 ? 6 : 2).forEach(d => { faltas['4'][d + '#0'] = true; });
    put('notas/6|ing|' + id, { chave: '6|ing', turmaId: '6', disc: 'ing', alunoId: id, notas: nt, faltas, rec: i === 10 ? { '3': '15' } : {}, parecer: {} });
  });
  return { docs };
}

function demoStore() {
  let dados = lerDemo();
  if (!dados) { dados = seedDemo(); gravarDemo(dados); }
  // demonstrações antigas: troca o nome provisório pelo nome padrão
  const esc0 = dados.docs['config/escola'];
  if (esc0 && esc0.nome === 'NOME DA UNIDADE DE ENSINO') { esc0.nome = 'INSTITUTO EDUCACIONAL NOSSO LAR'; gravarDemo(dados); }
  let cb = null;
  const sess = () => { try { return sessionStorage.getItem(KEY + '-user'); } catch (e) { return null; } };
  const setSess = v => { try { if (v) sessionStorage.setItem(KEY + '-user', v); else sessionStorage.removeItem(KEY + '-user'); } catch (e) {} };
  let user = sess();
  const avisar = () => cb && cb(user ? { email: user, verificado: true } : null);
  return {
    modo: 'demo',
    onAuth(f) { cb = f; setTimeout(avisar, 0); },
    entrarDemo(email) { user = email; setSess(email); avisar(); },
    async entrar() { throw new Error('No modo demonstração, escolha um dos perfis de teste.'); },
    async cadastrar() { throw new Error('Cadastro disponível só na versão online.'); },
    async entrarGoogle() { throw new Error('Login Google disponível só na versão online.'); },
    async sair() { user = null; setSess(null); avisar(); },
    async reenviarVerificacao() {}, async recuperarSenha() {}, async recarregar() { return true; },
    resetarDemo() { dados = seedDemo(); gravarDemo(dados); },
    limparExemplos() { const d = {}; for (const k of Object.keys(dados.docs)) if (k.startsWith('config/') || k.startsWith('perfis/')) d[k] = dados.docs[k]; dados.docs = d; gravarDemo(dados); },
    async get(p) { const d = dados.docs[p]; return d ? JSON.parse(JSON.stringify(d)) : null; },
    async set(p, d) { dados.docs[p] = deepMerge(dados.docs[p] || {}, JSON.parse(JSON.stringify(d))); gravarDemo(dados); },
    async replace(p, d) { dados.docs[p] = JSON.parse(JSON.stringify(d)); gravarDemo(dados); },
    async del(p) { delete dados.docs[p]; gravarDemo(dados); },
    async query(col, filtros = []) {
      const out = [];
      for (const p of Object.keys(dados.docs)) {
        const [c, id] = [p.slice(0, p.indexOf('/')), p.slice(p.indexOf('/') + 1)];
        if (c !== col) continue;
        const d = dados.docs[p];
        if (filtros.every(f => f[1] === 'in' ? f[2].includes(d[f[0]]) : f[1] === 'array-contains' ? (d[f[0]] || []).includes(f[2]) : d[f[0]] === f[2])) out.push(Object.assign({ id }, JSON.parse(JSON.stringify(d))));
      }
      return out;
    }
  };
}
