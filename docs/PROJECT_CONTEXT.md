# DHPB 2026 — Project Context (Agent Quickstart)

> **Contexto de inicialização rápida para Coding Agents (Cursor, Claude Code, Codex, Gemini).**
> Leia este arquivo antes de planejar ou executar alterações. Ele contém a topologia essencial do sistema, matriz de consulta de arquivos e regras inegociáveis de segurança e custos.

---

## 1. O que é o Projeto

O **DHPB (Desafio em História da Paraíba)** é uma plataforma web para uma olimpíada acadêmica estadual realizada pelo **IFPB**.
* **Público:** ~8.000 a 10.000 estudantes e professores da Paraíba.
* **Escopo:** Inscrição, formação de equipes (3 alunos + 1 professor de História), realização de 4 fases de provas online (questões objetivas com mídias e tarefas interativas), ranking com ações afirmativas (cotas), emissão de certificados e chat de suporte em tempo real com IA e atendentes humanos.
* **Restrição Crítica:** Operação no **Firebase Spark Free Tier** (50k reads/20k writes diários) e **Cloudinary Free Tier** (25 créditos mensais).

---

## 2. Stack Tecnológica

| Camada | Tecnologia | Detalhes Cruciais para o Agente |
|---|---|---|
| **Framework** | Next.js 16.2.6 (App Router) + React 19.2.4 | Turbopack. Todas as páginas usam `'use client'`. Páginas com `useSearchParams` **exigem** `<Suspense>`. |
| **Estilização** | Tailwind CSS v4 + Poppins | Cores: Vinho/Bordô `#82181A` (hover `#631214`), Fundo `#ffffff`. |
| **Banco Principal** | Firebase Web SDK v12 | Firestore (Olimpíada: users, equipes, fases, questoes, ranking). Long polling ativo (`experimentalForceLongPolling: true`). |
| **Banco de Suporte** | Firebase Instance Separada | Firestore isolado apenas para o chat (`chamados`, `mensagens`). NUNCA misturar com o banco principal. |
| **Backend Helpers** | `firestore-rest.js` + `jose` + Identity Toolkit REST | Chat: REST no projeto de suporte. Auth admin da olimpíada: `src/lib/admin/main-auth-rest.js` (`MAIN_SERVICE_ACCOUNT` / `MAIN_SERVICE_ACCOUNT_BASE64`), rotas `/api/admin/auth/*`. Sem `firebase-admin` nessas rotas (evita 500 no Vercel). Nunca misturar com `SUPPORT_SERVICE_ACCOUNT`. |
| **Mídia** | Cloudinary | Renderização **sempre** via helper `@/lib/cloudinary` (`optimizeCloudinaryUrl`). |
| **Dados Estáticos** | `public/escolas-pb.json` | 5.240 escolas da PB cacheadas localmente (**0 leituras no Firestore** no cadastro/busca). |

---

## 3. Matriz de Navegação e Leitura para Agentes

### 3.1. Arquivos de Leitura Obrigatória ANTES de Iniciar uma Tarefa
* `docs/PROJECT_CONTEXT.md` (este documento) — Visão geral e restrições.
* `docs/CONSTITUTION.md` — Regras inegociáveis de engenharia e custos.
* Se a mudança altera comportamento: a pasta ativa em `specs/<nnn-slug>/` (spec → plan → tasks) e `docs/SDD_ADOPTION_PLAN.md`.
* Se docs e código divergirem, o **código vence**. Não alinhar código ao doc sem spec.

### 3.2. Consulta por Área Específica
| Se você vai modificar... | Consulte obrigatoriamente | Arquivos de código relacionados |
|---|---|---|
| **Provas, Fases e Questões** | `docs/DATABASE.md` e `docs/BUSINESS_RULES.md` | `src/app/questao/page.jsx`, `src/app/resumo-fase/page.jsx`, `src/app/documento/page.jsx`, `src/app/admin/questoes/page.jsx`, `src/app/admin/questoes/visualizar/page.jsx` |
| **Correção da fase 4 (banca)** | `docs/BUSINESS_RULES.md` §1.4 e `specs/044-correcao-portfolio/` | `src/app/correcao/page.jsx`, `src/lib/criterios.js`, `src/lib/correcao.js`, `src/lib/correcao-firestore.js`, `src/app/tarefas/portfolio-artistico/PortfolioWall.jsx` |
| **Equipes e Participantes** | `docs/BUSINESS_RULES.md` e `docs/DATABASE.md` | `src/app/criar-equipe/page.jsx`, `src/app/montagem-equipe/page.jsx`, `src/app/sala-de-equipe/page.jsx`, `src/app/cadastro-escola/page.jsx` |
| **Autenticação e Permissões** | `docs/AUTHENTICATION.md` | `src/context/AuthContext.jsx`, `src/app/login/page.jsx`, `src/app/cadastro/page.jsx`, `src/app/recuperar-senha/page.jsx`, `src/app/admin/page.jsx`, `src/app/api/admin/auth/*` |
| **Ranking, Medalhas e Certificados** | `docs/BUSINESS_RULES.md` | `src/app/admin/ranking/page.jsx`, `src/app/admin/medalhas/page.jsx`, `src/app/admin/final/page.jsx`, `src/app/certificado/page.jsx`, `src/app/certificado-medalha/page.jsx` |
| **Encaminhamento pós-Fase 4 (final)** | `specs/050-finalizacao-fase4-encaminhamento/`, `specs/051-docs-presenca-final/`, `specs/053-tamanhos-camisa-final/`, `specs/055-prazo-presenca-convocacao/`, `specs/056-ajustar-finalistas/` | `src/app/sala-de-equipe/page.jsx`, `src/app/admin/final/page.jsx`, `src/lib/encaminhamentoFinal.js`, `src/lib/tamanhosCamisa.js`, `src/lib/prazoFinal.js`, `src/lib/convocacaoFinal.js` |
| **Correção da prova final** | `specs/065-correcao-prova-final-q1/`, `specs/067-correcao-prova-final-q2/`, `specs/068-leitura-scan-nome-conceito/`, `specs/069-scan-kyocera-correcao/`, `specs/071-scan-pendrive-correcao/`, `docs/PENDRIVE-SCAN.md` e `docs/DATABASE.md` §2.5 | `src/app/correcao-final/page.jsx`, `src/app/correcao-final/q2.jsx`, `src/lib/provaFinal.js`, `src/lib/scansFinal.js`, `src/lib/scansFinalServidor.js`, `src/lib/criteriosFinal.js`, `src/app/api/correcao-final/chave.js`, `src/app/api/correcao-final/ler/route.js`, `src/app/api/correcao-final/scans/route.js`, `src/app/api/correcao-final/scans/equipes/route.js`, `scripts/kyocera-watcher/pendrive.js`, `scripts/kyocera-watcher/idPdf.js`, `src/lib/encerrarFinal.js`, `src/app/sala-de-equipe/page.jsx` (Df oculto até `notaFinalLiberada`), `src/app/admin/final/page.jsx` |
| **Notas da final por sala (tempo real)** | `specs/073-notas-final-sala-tempo-real/`, `docs/DATABASE.md` §2.2 (`notasSala`) | `src/app/admin/notas-final/page.jsx`, `src/lib/notasSala.js`, link em `src/app/admin/final/page.jsx` |
| **Chat e Suporte** | `docs/INTEGRATIONS.md` e `docs/DATABASE.md` | `src/components/support/*`, `src/hooks/useSupportChat.js`, `src/app/api/support/*`, `src/app/admin/suporte/page.jsx` |
| **Upload de Mídias e Imagens** | `docs/INTEGRATIONS.md` e `docs/CODE_CONVENTIONS.md` | `src/lib/cloudinary.js`, `src/app/enviar-documento/page.jsx`, `src/app/admin/documentos/page.jsx` |
| **Admin / dados / questionários** | `docs/DATABASE.md` e `docs/AUTHENTICATION.md` | `src/app/admin/dashboard/page.jsx`, `src/app/admin/firestore/page.jsx`, `src/app/admin/firestore/ops.js`, `src/app/admin/firestore/respostas-tab.jsx`, `src/app/admin/questionarios/page.jsx`, `src/app/api/admin/auth/*`, `src/lib/admin/main-auth-rest.js` |
| **Páginas institucionais** | `docs/CODE_CONVENTIONS.md` | `src/app/page.jsx`, `src/app/sobre/page.jsx`, `src/app/regulamento/page.jsx`, `src/app/calendario/page.jsx`, `src/app/biblioteca/page.jsx`, `src/app/contato/page.jsx`, `src/app/provas-antigas/**`, `src/app/sistema-de-pontuacao/page.jsx` |

### 3.3. Arquivos Críticos (NÃO ALTERAR SEM ANÁLISE RIGOROSA)
1. `src/lib/firebase.js`: Configuração do banco principal com persistência e long polling (necessário para redes escolares).
2. `src/context/AuthContext.jsx`: Gerenciamento global de sessão e cache de usuário com TTL.
3. `src/lib/support/server/firestore-rest.js`: Helper nativo REST para Service Account.
4. `src/app/questao/page.jsx`: Lógica de prova e submissão atômica (`runTransaction`).
5. `public/escolas-pb.json`: Base estática que impede explosão de custos no Firestore.

### 3.4. Diretórios que Devem ser Evitados / Não Modificados
* `.system_generated/`, `.git/`: Metadados internos e de versionamento.
* `.cursor/` exceto `.cursor/rules/` (governança SDD do projeto).
* `public/escolas-pb.json`: Não editar manualmente; gerado a partir do CSV oficial do INEP.

### 3.5. Artefatos SDD
* Processo: `docs/SDD_ADOPTION_PLAN.md`.
* Templates: `specs/_templates/` → copiar para `specs/<nnn-slug>/`.
* Rules: `.cursor/rules/dhpb-sdd.mdc` e `.cursor/rules/dhpb-constitution.mdc`.

### 3.6. Skills always-on (todo prompt)
Skills em `.agents/skills/` com rules Cursor `alwaysApply: true` — entram em **todo e qualquer prompt**, sem precisar digitar `/caveman` ou `/ponytail`:

| Skill | Rule | Papel | Off |
|---|---|---|---|
| **caveman** | `.cursor/rules/caveman.mdc` | Prosa curta (menos tokens). Níveis: lite/full/ultra/wenyan-* | `stop caveman` / `normal mode` |
| **ponytail** | `.cursor/rules/ponytail.mdc` | Código mínimo (YAGNI / stdlib / native first) | `stop ponytail` / `normal mode` |

Lock: `skills-lock.json`. Fonte: `npx skills add` (juliusbrussee/caveman, dietrichgebert/ponytail). Caveman = como fala; ponytail = o que escreve — combinam.

---

## 4. Regras que NUNCA Devem ser Quebradas

1. **Zero Full Scans no Firestore:** Nunca faça `getDocs(collection(...))` sem `where()` ou `limit()`. A busca de escolas é sempre local no JSON estático.
2. **Subcoleções Desacopladas:** Questões ficam em `fases/{fId}/questoes/{qId}` e respostas em `equipes/{eqId}/respostas/{qId}`. Nunca volte a embutir todas as questões ou respostas no documento pai.
3. **Imagens Otimizadas:** Toda tag `<img>` de mídia do Cloudinary deve usar `optimizeCloudinaryUrl(url)` para injetar `f_auto,q_auto,w_820`.
4. **Isolamento de Bancos:** O chat de suporte NUNCA lê nem grava no Firebase principal.
5. **Anti-Concorrência:** Submissão de respostas e pontuações usam `runTransaction` ou `increment()`.
6. **Integridade de Build:** Todo trabalho deve compilar com código 0 em `npm run build`.

---

## 5. Comandos do Projeto

```bash
npm run dev    # Inicia servidor local de desenvolvimento
npm run build  # Compila e valida todas as rotas estáticas/dinâmicas
npm run lint   # Checagem de regras ESLint
```
