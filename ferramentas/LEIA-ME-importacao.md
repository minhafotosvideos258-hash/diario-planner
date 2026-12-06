# Importação das planilhas da escola

`converter_planilhas.py` lê as planilhas do Google (baixadas em Excel) de Frequência e de
Avaliações e Conteúdos e gera um arquivo `.json` para o **Painel da escola › Importar dados**.

```
pip install openpyxl
python3 converter_planilhas.py <pasta com os .xlsx> importacao.json 2
```
(o último número é a quantidade de aulas por dia quando a planilha não informa; anos iniciais usam 1)

O resumo impresso mostra, por turma e etapa: alunos, dias de aula, conteúdos, notas e faltas,
além dos avisos (datas digitadas erradas, notas inválidas, faltas sem data).

**Atenção:** o arquivo gerado contém nomes de alunos. Nunca coloque esse arquivo no GitHub.
Correções específicas de uma escola ficam nas tabelas `CORRIGE_DATA` e `FORCA_ETAPA` no início do script.
