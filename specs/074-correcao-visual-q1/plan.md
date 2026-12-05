# Plan: Correção visual Q1

## Arquivos

| Arquivo | Motivo |
|---|---|
| `src/lib/provaVisual.js` | Texto Q1 + cards + soma |
| `src/lib/provaVisual.test.mjs` | Self-check pontuação |
| `src/app/prova/page.jsx` | Lista finalistas |
| `src/app/prova/[id]/page.jsx` | Layout + hover + avaliador |
| `src/app/banco-notas/page.jsx` | Admin + publicar |
| `src/app/ranking-prova/page.jsx` | Ranking publicado |
| `docs/DATABASE.md` | Schema `correcoes/visual` |
| `docs/PROJECT_CONTEXT.md` | Matriz §3.2 |

## Queries

Lista: `where aprovadoAte==fase_final limit(500)`. Listeners só em docs da equipe aberta / resultados.

## Writes a preservar

`planoEncerrar` + dual-write de `equipes` intactos. Banca `/correcao-final` não lida.

## Auth e UI

Login Firebase email/senha. `papel` em `users`. Sem Lucide.

## Risco Spark

4 avaliadores × ~121 equipes × ~28 cards ≈ writes sob demanda (só no clique). Lista 1 query limit 500.

## Docs a atualizar

DATABASE + PROJECT_CONTEXT.
