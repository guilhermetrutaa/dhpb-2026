# Tasks: Correção da prova final — Questão 1

| ID | Task | Arquivos | Pronto quando | Risco Firestore |
|---|---|---|---|---|
| T1 | Regra pura + check | `src/lib/provaFinal.js`, `src/lib/provaFinal.test.mjs` | `node src/lib/provaFinal.test.mjs` imprime `provaFinal ok` | 0 |
| T2 | Chave real + rota GET | `src/app/api/correcao-final/chave.js`, `.../chave/route.js` | 401 sem token, 403 antes do horário | 0 |
| T3 | Leitura por IA | `src/app/api/correcao-final/ler/route.js` | Devolve `posicoes` em JSON | 0 |
| T4 | Tela do corretor | `src/app/correcao-final/page.jsx` | Envio grava veredito `fechado` | 2 reads + 1 transação por prova |
| T5 | Docs | `docs/*` | Schema e regra descritos | 0 |

## Ordem

T1 → T2 → T3 → T4 → T5

## Fora (próximas specs)

- Questão 2 (entra em `QUESTOES_ATIVAS`).
- Banca em par (`CORRECOES_POR_PROVA = 2` via `decidirVeredito`).
- Valores definitivos de `n` e teto.

## Validation

- [ ] Critérios de `spec.md` (fluxo de tela pendente de teste manual com conta de corretor)
- [x] Checklist de `docs/CONSTITUTION.md`
- [x] `npm run build` no lote final
