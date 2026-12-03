# Plan: Correção da prova final — Questão 2

Traduz `spec.md` para o stack atual.

## Arquivos

| Arquivo | Motivo |
|---|---|
| `src/lib/provaFinal.js` | Nota da Q1 até 36; `QUESTOES_ATIVAS` com `q2` |
| `src/lib/criteriosFinal.js` | Rubrica da Q2. Reusa os níveis de `criterios.js` |
| `src/lib/provaFinal.test.mjs` | Check das duas notas e do veredito |
| `src/app/correcao-final/page.jsx` | Abas, transação que preserva `q1` e `q2`, coluna das duas |
| `src/app/correcao-final/q2.jsx` | Painel da rubrica |

## Queries

`where('q2.corretorId','==', corretorId)` + `limit(300)`, junto da query da Q1 que já existe. `getDoc` da equipe e do veredito ao abrir o ID.

## Writes a preservar

`runTransaction`: lê correção, veredito e equipe; `set` do doc inteiro de correção (as duas questões) e do veredito. `df` só com veredito fechado, via `planoEncerrar`. Sem `membro-index`.

## Auth e UI

Sessão da `/correcao`. `identificarCorretor` continua exigindo um dos 7. `<Suspense>` já envolve a página.

## Risco Spark

Uma query a mais por sessão do corretor. ~120 provas × 1 transação por questão.

## Docs a atualizar

`DATABASE.md` §2.5, `BUSINESS_RULES.md` (final presencial), `PROJECT_CONTEXT.md` §3.2, `KNOWN_ISSUES.md` §1.14 (o teto deixou de ser pendente).
