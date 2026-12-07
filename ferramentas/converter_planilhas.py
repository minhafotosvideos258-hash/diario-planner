"""Converte as planilhas de Inglês da escola para o formato de importação do Diário Planner.
Uso: python3 -I converter.py <pasta das planilhas> <saida.json> [aulas_por_dia_etapas_1a3]
"""
import sys, os, glob, re, json, datetime, unicodedata
import openpyxl

PASTA, SAIDA = sys.argv[1], sys.argv[2]
GEM = int(sys.argv[3]) if len(sys.argv) > 3 else 2
GEM_INI = 1  # anos iniciais: 1 aula por dia (a confirmar)
ANO = 2026
ETAPAS = {1: ((2, 4), (4, 24)), 2: ((4, 27), (7, 6)), 3: ((7, 7), (9, 30)), 4: ((10, 1), (12, 16))}
NAO_AULA = re.compile(r'recesso|feriado', re.I)

def s(v): return '' if v is None else str(v).strip()
def norm(n): return ' '.join(unicodedata.normalize('NFC', n).upper().split())
def isdt(v): return isinstance(v, (datetime.datetime, datetime.date))
def etapa_de(d):
    for e, (a, b) in ETAPAS.items():
        if datetime.date(ANO, *a) <= d <= datetime.date(ANO, *b): return e
    return 0
def iso(d): return d.strftime('%Y-%m-%d')
def num(v):
    if isdt(v): return None, 'data no lugar da nota (%s)' % v.strftime('%d/%m')
    t = s(v).replace(',', '.')
    if not t or set(t) <= set('*'): return None, None
    try:
        x = float(t)
        return ('%g' % x).replace('.', ','), None
    except ValueError:
        return None, 'valor não numérico (%s)' % t

DATA_TXT = re.compile(r'^\s*(\d{1,2})\s*/\s*(\d{1,2})(?:\s*/\s*\d{2,4})?\s*(?:\(\s*2º\s*Bimestre\s*\))?\s*[-–=/]?\s*(.*)$', re.S)

out = {'turmas': [], 'alunos': [], 'diarios': {}, 'notas': {}, 'professor': {}}
avisos = []
turmas_vistas = {}

def turma_id(serie, letra): return f'{serie}{letra}'
# 1º e 2º ano têm turmas A e B; do 3º ao 9º a turma é única (sem letra)
def letra_da(serie, letra): return letra if serie <= 2 else ''
def add_turma(serie, letra):
    letra = letra_da(serie, letra)
    tid = turma_id(serie, letra)
    if tid not in turmas_vistas:
        turmas_vistas[tid] = {'id': tid, 'serie': serie, 'letra': letra}
        out['turmas'].append(turmas_vistas[tid])
    return tid

alunos_por_turma = {}   # tid -> {nomeNorm: aluno}
def aluno(tid, numero, nome):
    m = alunos_por_turma.setdefault(tid, {})
    k = norm(nome)
    if k not in m:
        a = {'id': f'{tid}-{len(m)+1:02d}', 'turmaId': tid, 'numero': numero, 'nome': ' '.join(nome.split()).upper(), 'entrada': '', 'saida': '', 'motivo': ''}
        m[k] = a; out['alunos'].append(a)
    return m[k]

def diario(tid):
    ch = tid + '|ing'
    return out['diarios'].setdefault(ch, {'chave': ch, 'turmaId': tid, 'disc': 'ing', 'horario': {}, 'dias': {}, 'conteudo': {}, 'ativ': {}, 'obs': ''})
def nota(tid, a):
    ch = tid + '|ing'
    return out['notas'].setdefault(ch + '|' + a['id'], {'chave': ch, 'turmaId': tid, 'disc': 'ing', 'alunoId': a['id'], 'notas': {}, 'rec': {}, 'faltas': {}, 'faltasSemData': {}, 'parecer': {}})

# Correções confirmadas pela escola (06/12/2026)
CORRIGE_DATA = {('7', 1, '02/11'): (4, 2), ('7', 1, '09/11'): (11, 2)}  # (dia, mês)
# notas digitadas erradas na planilha: (turma, etapa, nº do aluno, atividade 0-7) -> nota
CORRIGE_NOTA = {('8', 4, 1, 0): '9,5'}
FORCA_ETAPA = {('8', '2026-02-02'): 1, ('3', '2026-02-02'): 1}

def add_conteudo(dd, d, txt, origem, e_arq=None):
    fix = CORRIGE_DATA.get((dd['turmaId'], e_arq, d.strftime('%d/%m')))
    if fix: d = datetime.date(ANO, fix[1], fix[0])
    e = FORCA_ETAPA.get((dd['turmaId'], iso(d))) or etapa_de(d)
    if e and e_arq and not (e_arq <= e <= e_arq + 2):
        avisos.append(f'{origem}: conteúdo com data {d.strftime("%d/%m")} ("{" ".join(txt.split())[:45]}") cairia na {e}ª etapa — data parece digitada errada; não importado'); return
    if not e:
        avisos.append(f'{origem}: data {d.strftime("%d/%m")} fora das etapas — ignorada'); return
    txt = ' '.join(txt.split())
    if txt and NAO_AULA.search(txt) and len(txt) < 30:
        avisos.append(f'{origem}: {d.strftime("%d/%m")} "{txt}" não é aula — ignorado'); return
    dd['dias'].setdefault(str(e), {}).setdefault(iso(d), None)
    if txt:
        c = dd['conteudo'].setdefault(str(e), {}).setdefault(iso(d), {'txt': '', 'bncc': ''})
        partes = [p for p in c['txt'].split(' / ') if p]
        if txt not in partes: partes.append(txt)
        c['txt'] = ' / '.join(partes)

arquivos = sorted(glob.glob(os.path.join(PASTA, '*.xlsx')))
# ---------- Anos finais: avaliações primeiro (alunos), depois frequência
for p in arquivos:
    n = os.path.basename(p).strip()
    m = re.match(r'(\d)#U00ba ANO', n); serie = int(m.group(1))
    if serie < 6 or 'AVALIA' not in n: continue
    e = int(re.search(r'(\d)#U00aa', n).group(1))
    ws = openpyxl.load_workbook(p, data_only=True).worksheets[0]
    letra = s(ws.cell(5, 1).value).split('-')[-1].strip() or 'A'
    tid = add_turma(serie, letra); dd = diario(tid); org = f'{serie}º ano, {e}ª etapa (avaliações)'
    out['professor'] = {'nome': s(ws.cell(1, 13).value).title(), 'registro': s(ws.cell(2, 13).value)}
    # atividades: valores na linha 12, descrições nas linhas 5-8
    for j in range(8):
        val, _ = num(ws.cell(12, 4 + j).value)
        r, (dc, vc) = (5 + j % 4), ((5, 11) if j < 4 else (14, 21))
        desc = s(ws.cell(r, dc).value).strip('*').strip()
        if val or desc:
            dd['ativ'].setdefault(str(e), {})[str(j)] = {'desc': desc.capitalize() if desc.isupper() else desc, 'val': val or ''}
    for r in range(13, ws.max_row + 1):
        nome = s(ws.cell(r, 2).value)
        if not nome.strip('*') or nome.startswith('ASS'): continue
        numero = int(float(s(ws.cell(r, 1).value) or 0)) or len(alunos_por_turma.get(tid, {})) + 1
        a = aluno(tid, numero, nome); nd = nota(tid, a)
        for j in range(8):
            val, prob = num(ws.cell(r, 4 + j).value)
            if prob and (tid, e, numero, j) in CORRIGE_NOTA: val, prob = CORRIGE_NOTA[(tid, e, numero, j)], None
            if prob: avisos.append(f'{org}: {a["nome"]} – atividade {j+1}: {prob}. Não importado; corrija no planner.')
            if val is not None: nd['notas'].setdefault(str(e), {})[str(j)] = val
        rec, _ = num(ws.cell(r, 13).value)
        if rec and rec != '0': nd['rec'][str(e)] = rec
        f = s(ws.cell(r, 14).value)
        if f and f not in ('0', '0.0') and f.replace('.0', '').isdigit(): nd['_faltasPlanilha_' + str(e)] = int(float(f))
    # conteúdos: coluna AA (texto com data) ou Z (data) + AA (texto)
    for r in range(4, ws.max_row + 1):
        z, aa = ws.cell(r, 26).value, ws.cell(r, 27).value
        if s(aa).startswith('_') or s(z).startswith('ASS'): continue
        if isdt(aa): add_conteudo(dd, aa.date(), '', org, e); continue
        t = s(aa)
        if not t.strip('*.'): continue
        mm = DATA_TXT.match(t)
        if mm:
            d, mes, resto = int(mm.group(1)), int(mm.group(2)), mm.group(3)
            resto = re.sub(r'^\d{1,2}/\d{1,2}(/\d{2,4})?\s*[-–=]?\s*', '', resto.strip())  # data repetida
            try: dt = datetime.date(ANO, mes, d)
            except ValueError: avisos.append(f'{org}: data inválida em "{t[:30]}"'); continue
            add_conteudo(dd, dt, resto.strip(' -–='), org, e)
        elif isdt(z):
            add_conteudo(dd, z.date(), t, org, e)

# ---------- Frequência: datas do cabeçalho (geminadas = data repetida) e faltas por data
for p in arquivos:
    n = os.path.basename(p).strip()
    m = re.match(r'(\d)#U00ba ANO', n); serie = int(m.group(1))
    if serie < 6 or 'FREQU' not in n: continue
    e = int(re.search(r'(\d)#U00aa', n).group(1))
    ws = openpyxl.load_workbook(p, data_only=True).worksheets[0]
    letra = s(ws.cell(2, 4).value).split('-')[-1].strip() or 'A'
    tid = add_turma(serie, letra); dd = diario(tid); org = f'{serie}º ano, {e}ª etapa (frequência)'
    cols = [(c, ws.cell(4, c).value.date()) for c in range(4, 77) if isdt(ws.cell(4, c).value)]
    fora = [d for _, d in cols if etapa_de(d) != e]
    if fora:
        avisos.append(f'{org}: o cabeçalho tem datas de outra etapa ({", ".join(sorted({d.strftime("%d/%m") for d in fora}))}) — cabeçalho ignorado; faltas contadas sem data')
        cols = []
    cont = {}
    colkey = {}
    for c, d in cols:
        i = cont.get(d, 0); cont[d] = i + 1; colkey[c] = f'{iso(d)}#{i}'
    for d, k in cont.items():
        dd['dias'].setdefault(str(e), {})[iso(d)] = k if e == 4 else max(k, GEM)
    nomes = alunos_por_turma.get(tid, {})
    for r in range(6, ws.max_row + 1):
        nome = s(ws.cell(r, 2).value)
        if not nome.strip('*'): continue
        a = nomes.get(norm(nome))
        if not a: avisos.append(f'{org}: aluno "{nome}" não está nas avaliações — ignorado'); continue
        nd = nota(tid, a)
        for c in range(4, 77):
            if s(ws.cell(r, c).value).upper() == 'F':
                if c in colkey: nd['faltas'].setdefault(str(e), {})[colkey[c]] = True
                else: nd['faltasSemData'][str(e)] = nd['faltasSemData'].get(str(e), 0) + 1

# dias sem quantidade definida (vindos só do conteúdo) = aulas por dia informadas
for dd in out['diarios'].values():
    for e, dias in dd['dias'].items():
        for k, v in list(dias.items()):
            if v is None: dias[k] = GEM
# confere faltas da planilha de avaliações x frequência
for nd in out['notas'].values():
    for e in '1234':
        fp = nd.pop('_faltasPlanilha_' + e, None)
        tem = len(nd['faltas'].get(e, {})) + nd['faltasSemData'].get(e, 0)
        if fp and fp != tem:
            nd['faltasSemData'][e] = nd['faltasSemData'].get(e, 0) + (fp - tem)

# ---------- Anos iniciais: só nomes (e turmas)
for p in arquivos:
    n = os.path.basename(p).strip()
    m = re.match(r'(\d)#U00ba ANO', n); serie = int(m.group(1))
    if serie > 5 or 'BOLETIM' in n.upper() or 'BOLETINS' in n.upper(): continue
    ws = openpyxl.load_workbook(p, data_only=True).worksheets[0]
    letra = s(ws.cell(1, 18).value).split('-')[-1].strip()
    letra = letra if serie <= 2 else ''
    tid = add_turma(serie, letra)
    dd = diario(tid); e = 1; org = f'{serie}º ano {letra}, 1ª etapa'
    descs = {}
    for r in range(4, 9):
        for nc, dc in ((17, 18), (19, 20)):
            try: k = int(float(s(ws.cell(r, nc).value)))
            except ValueError: continue
            descs[k - 1] = s(ws.cell(r, dc).value).strip('*').strip()
    lista = [descs[k] for k in sorted(descs) if descs[k]]
    descs = dict(enumerate(lista))
    for j in range(8):
        val, _ = num(ws.cell(4, 4 + j).value)
        if val or descs.get(j):
            dd['ativ'].setdefault('1', {})[str(j)] = {'desc': descs.get(j, ''), 'val': val or ''}
    for j in (8, 9):
        if num(ws.cell(4, 4 + j).value)[0]: avisos.append(f'{org}: atividade {j+1} existe na planilha, mas o diário tem 8 colunas de atividade — não importada')
    for r in range(5, ws.max_row + 1):
        nome = s(ws.cell(r, 2).value)
        if not nome.strip('*') or nome.upper().startswith(('ASS', 'ALUNO')): continue
        try: numero = int(float(s(ws.cell(r, 1).value)))
        except ValueError: continue
        a = aluno(tid, numero, nome); nd = nota(tid, a)
        for j in range(8):
            val, prob = num(ws.cell(r, 4 + j).value)
            if prob: avisos.append(f'{org}: {a["nome"]} – atividade {j+1}: {prob}. Não importado.')
            if val is not None: nd['notas'].setdefault('1', {})[str(j)] = val
        rec, _ = num(ws.cell(r, 15).value)
        if rec and rec != '0': nd['rec']['1'] = rec
    for r in range(10, ws.max_row + 1):
        for dc, tc in ((17, 18), (19, 20)):
            d, t = ws.cell(r, dc).value, s(ws.cell(r, tc).value).strip('*').strip()
            if isdt(d):
                add_conteudo(dd, d.date(), t, org, 1)
    for ed in dd['dias'].values():
        for k in ed:
            if ed[k] is None: ed[k] = GEM_INI

# todas as turmas da escola, mesmo sem planilha (ex.: 5º e 9º ano)
for serie, letra in ((1, 'A'), (1, 'B'), (2, 'A'), (2, 'B'), (3, ''), (4, ''), (5, ''), (6, ''), (7, ''), (8, ''), (9, '')):
    add_turma(serie, letra)
# horário semanal deduzido das datas (dia da semana mais frequente e nº de aulas)
from collections import Counter
for dd in out['diarios'].values():
    cnt = Counter()
    for dias in dd['dias'].values():
        for k, n in dias.items():
            cnt[(datetime.date.fromisoformat(k).isoweekday() % 7, n)] += 1
    if cnt:
        (wd, n), _ = cnt.most_common(1)[0]
        if 1 <= wd <= 5: dd['horario'] = {str(wd): n}
out['avisos'] = avisos
json.dump(out, open(SAIDA, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

# ---------- resumo
print('PROFESSOR:', out['professor'])
for t in sorted(out['turmas'], key=lambda t: (t['serie'], t['letra'])):
    tid = t['id']; dd = out['diarios'].get(tid + '|ing', {})
    na = len(alunos_por_turma.get(tid, {}))
    linha = [f"{t['serie']}º{(' ' + t['letra']) if t['letra'] else ''}: {na} alunos"]
    for e in '1234':
        dias = dd.get('dias', {}).get(e, {})
        if not dias and not dd.get('ativ', {}).get(e): continue
        aulas = sum(dias.values()); nc = len(dd.get('conteudo', {}).get(e, {}))
        notas = sum(1 for k, nd in out['notas'].items() if nd['turmaId'] == tid and nd['notas'].get(e))
        falt = sum(len(nd['faltas'].get(e, {})) + nd['faltasSemData'].get(e, 0) for nd in out['notas'].values() if nd['turmaId'] == tid)
        sd = sum(nd['faltasSemData'].get(e, 0) for nd in out['notas'].values() if nd['turmaId'] == tid)
        ativ = ', '.join(f"{a['desc']} ({a['val']})" for a in dd.get('ativ', {}).get(e, {}).values())
        linha.append(f"  {e}ª etapa: {len(dias)} dias / {aulas} aulas ({min(dias) [8:]+'/'+min(dias)[5:7] if dias else '-'} a {max(dias)[8:]+'/'+max(dias)[5:7] if dias else '-'}), conteúdos em {nc} dias, notas de {notas} alunos, {falt} faltas ({sd} sem data) | {ativ}")
    print('\n'.join(linha))
print('\nAVISOS:'); print('\n'.join('- ' + a for a in avisos))
