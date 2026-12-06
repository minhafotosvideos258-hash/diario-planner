# Diário Planner — diário de classe online

Diário de classe em formato de planner, com abas coloridas por série, para escolas de Ensino Fundamental.
Acessos separados para **escola/coordenação**, **professor(a)** e **responsável**, com dados no Firebase.

- Como publicar para uma escola: veja **LEIA-ME.md**.
- Configuração de cada escola: copie `js/config.exemplo.js` para `js/config.js` e preencha com o projeto Firebase da escola. O `config.js` não vai para o GitHub.
- Sem `config.js` preenchido, o sistema abre em **modo demonstração** (dados de exemplo, só no navegador).

## Estrutura
| Arquivo | O que é |
|---|---|
| `index.html` | página do diário |
| `css/app.css` | visual do planner, impressão e celular |
| `js/app.js` | telas e regras do diário |
| `js/calendario.js` | calendário letivo (hoje: 2026) |
| `js/store.js` | conexão com o Firebase e modo demonstração |
| `firestore.rules` | regras de segurança por perfil |

## Próximas versões (planejado)
- Calendário letivo configurável pela escola no painel
- Importação das planilhas que a escola já usa
- Exportação no formato das planilhas da escola

## Regra de ouro
Nunca colocar dados reais de alunos (nomes, notas, faltas) neste repositório.

© 2026 Luciene Medeiros — todos os direitos reservados (ver LICENSE).
