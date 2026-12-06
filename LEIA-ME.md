# Diário de Classe Online — passo a passo

Este pacote é o sistema completo do diário. Ele tem três tipos de acesso:

| Acesso | O que vê e faz |
|---|---|
| **Escola / coordenação** | Tudo: configura a escola, cria turmas, alunos e usuários, fecha etapas, vê boletins, alertas e atas do Conselho de Classe. |
| **Professor(a)** | Só as turmas e matérias atribuídas a ele. Escolhe a matéria, abre a série, marca os dias de aula, lança frequência, notas, recuperação, conteúdos (com BNCC) e pareceres. |
| **Responsável** | Só os próprios filhos: boletim com notas, faltas, frequência, situação, pareceres e conteúdos lecionados. |

Os dados ficam no **Firebase** (serviço do Google). As regras de segurança (`firestore.rules`) garantem no servidor que cada pessoa só lê e grava o que é dela. Não é só a tela que esconde.

---

## 1. Testar antes (modo demonstração)

Enquanto o arquivo `js/config.js` estiver vazio, o diário abre em **modo demonstração**. Os dados ficam apenas no navegador, e há três perfis de teste: escola, professor e responsável.

## 2. Criar o projeto no Firebase (uma vez, uns 20 minutos)

1. Acesse **console.firebase.google.com** com a conta Google da escola. Use uma conta institucional, não pessoal.
2. Clique em **Adicionar projeto**. Dê um nome (ex.: `diario-escola`) e conclua. O Google Analytics pode ficar desligado.
3. Na página do projeto, clique no ícone **Web `</>`** para registrar um app. Dê um nome e clique em **Registrar**.
4. O Firebase vai mostrar um bloco `firebaseConfig = { apiKey: ..., authDomain: ..., ... }`. **Copie esses valores para o arquivo `js/config.js`**, campo por campo.

## 3. Ativar o login

1. No menu da esquerda, vá em **Criação › Authentication › Vamos começar**.
2. Na aba **Método de login**, ative:
   - **E-mail/senha**;
   - **Google**, se quiser o botão "Entrar com Google".

## 4. Criar o banco de dados

1. Vá em **Criação › Firestore Database › Criar banco de dados**.
2. Escolha o local **southamerica-east1 (São Paulo)** e o **modo de produção**.
3. Abra a aba **Regras**, apague o que estiver lá e **cole todo o conteúdo do arquivo `firestore.rules`**. Clique em **Publicar**.

## 5. Cadastrar o primeiro administrador (a coordenação)

Ninguém consegue entrar até existir o primeiro administrador. Faça isso uma vez, direto no Firebase:

1. Em **Firestore Database › Dados**, clique em **Iniciar coleção**.
2. ID da coleção: `perfis`.
3. ID do documento: **o e-mail da coordenação, todo em minúsculas** (ex.: `coordenacao@escola.com.br`).
4. Adicione os campos:
   - `papel` (string) = `admin`
   - `nome` (string) = `Coordenação`
5. Salve.

## 6. Colocar o site no ar

**Opção A — Firebase Hosting (recomendada, gratuita):**
1. Instale o Node.js (nodejs.org).
2. No terminal, dentro desta pasta, rode:
   ```
   npm install -g firebase-tools
   firebase login
   firebase use --add          (escolha o projeto criado)
   firebase deploy
   ```
3. O endereço do diário aparece no final, no formato `https://diario-escola.web.app`.

**Opção B — Netlify Drop (sem terminal):**
1. Acesse **app.netlify.com/drop** e arraste esta pasta inteira.
2. Copie o endereço gerado (ex.: `https://nome.netlify.app`).
3. No Firebase, vá em **Authentication › Configurações › Domínios autorizados**, clique em **Adicionar domínio** e cole esse endereço, sem `https://`.

As regras de segurança, nesta opção, continuam sendo as do passo 4.3.

## 7. Primeiro uso (coordenação)

1. Abra o endereço do diário, digite o e-mail da coordenação e uma senha e clique em **Primeiro acesso (criar senha)**.
2. Confirme o e-mail pelo link recebido. Volte e clique em **Já confirmei**.
3. Em **Painel da escola**:
   - **Dados da escola:** nome da unidade, endereço, logo, cores, pontos por etapa (padrão 25), média (60%), frequência mínima (75%) e nomes das abas extras.
   - **Turmas:** crie as turmas (ex.: 1º ano A, 1º ano B, 6º ano…).
   - **Alunos:** escolha a turma e cole a lista de nomes, um por linha. Para transferidos ou remanejados, preencha a data de saída e a situação.
   - **Usuários e acessos:**
     - **Professor(a):** e-mail, nome, registro e as turmas × matérias que ele leciona.
     - **Responsável:** e-mail, nome e os filhos (busque pelo nome do aluno).
     - **Coordenação:** outros administradores.
   - **Fechamento de etapas:** ao encerrar uma etapa, feche-a. Os professores não conseguem mais alterá-la, e a coordenação ainda pode corrigir.

## 8. Acesso de professores e responsáveis

Envie o endereço do diário. Cada pessoa:
- digita **o mesmo e-mail que a escola cadastrou**, escolhe uma senha e clica em **Primeiro acesso**;
- confirma o e-mail;
- ou simplesmente clica em **Entrar com Google**, se o e-mail cadastrado for uma conta Google.

Quem não estiver cadastrado vê a mensagem "Acesso ainda não liberado".

## 9. Como o professor usa

1. Na capa, **escolhe a matéria** (se tiver só uma, ela já vem escolhida).
2. Clica na **aba colorida da série**. Ela abre direto na capa da matéria; se a série tiver turma A e B, ele escolhe a turma.
3. No **Calendário de aulas**, marca os dias em que deu aula:
   - 1 clique = 1 aula;
   - 2 cliques = geminadas;
   - 3 cliques = 3 aulas;
   - 4º clique desmarca.
   
   Ou preenche o horário semanal e usa **Marcar pelo horário até hoje**.
4. Em **Frequência**, só aparecem os dias marcados. Aulas geminadas têm duas colunas, com faltas separadas. É um clique para marcar **F**.
5. Em **Avaliações e conteúdo**:
   - atividades e valores (a soma deve fechar os pontos da etapa);
   - notas;
   - **REC.** da etapa (vale a maior nota entre a soma e a recuperação);
   - conteúdo de cada aula, com código **BNCC**;
   - botão para copiar os conteúdos para outra turma da mesma série.
6. **Pareceres:** texto por aluno e etapa, que aparece no boletim da família.
7. **Recuperação final e situação:** nota da recuperação final e situação de cada aluno.
8. **Alertas:** alunos perto do limite de faltas, notas abaixo da média, aulas sem conteúdo e soma de pontos errada.
9. **Imprimir** (A4 deitado, com cabeçalho da escola e linhas de assinatura) e **Baixar Excel** em cada página.

## Custos

O plano gratuito do Firebase (Spark) inclui 50 mil leituras e 20 mil gravações por dia e 1 GB de dados. Isso costuma bastar para uma escola de porte pequeno ou médio. Se um dia passar disso, o Firebase avisa, e dá para mudar para o plano por uso (Blaze), que cobra centavos.

## Segurança e LGPD

O diário guarda dados de crianças e adolescentes. Recomendações:
- Use uma conta Google **institucional** da escola como dona do projeto Firebase e ative a verificação em duas etapas nela.
- Dê o acesso de **coordenação** só a quem realmente precisa.
- Informe as famílias, no termo de matrícula, que notas e frequência ficam disponíveis no diário online.
- Remova o acesso (Painel › Usuários › Remover acesso) de quem sair da escola.
- Ao fechar cada etapa, baixe os boletins em Excel como cópia de segurança.

## Para o próximo ano letivo

O calendário fica no arquivo `js/calendario.js`: datas, feriados, recessos, sábados letivos, reposições e etapas. Para 2027, atualize esse arquivo com o novo calendário. Recomenda-se criar um projeto Firebase novo para cada ano, ou pedir a um técnico para separar os anos no banco.

## Arquivos

```
index.html          página do diário
css/app.css         visual do planner (abas, cores, impressão, celular)
js/app.js           telas e regras do diário
js/calendario.js    calendário letivo 2026
js/store.js         conexão com o Firebase (e modo demonstração)
js/config.js        ← cole aqui a configuração do seu projeto Firebase
firestore.rules     regras de segurança (cole no Firebase, passo 4.3)
firebase.json       configuração para publicar no Firebase Hosting
```
