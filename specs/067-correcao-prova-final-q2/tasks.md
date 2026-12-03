# Tasks: Correção da prova final — Questão 2

| ID | Task | Arquivos | Pronto quando | Risco Firestore |
|---|---|---|---|---|
| T1 | Nota da Q1 até 36 e Q2 na lista de questões ativas | `src/lib/provaFinal.js`, `src/lib/provaFinal.test.mjs` | O check imprime `provaFinal ok` | 0 |
| T2 | Rubrica da Q2 | `src/lib/criteriosFinal.js`, `src/lib/provaFinal.test.mjs` | Tudo no máximo = 64 | 0 |
| T3 | Abas e gravação | `src/app/correcao-final/page.jsx`, `src/app/correcao-final/q2.jsx` | Uma questão não apaga a outra; veredito abre até as duas | 1 query filtrada por sessão; 1 transação por envio |
| T4 | Docs | `docs/BUSINESS_RULES.md`, `docs/DATABASE.md`, `docs/PROJECT_CONTEXT.md`, `docs/KNOWN_ISSUES.md` | Espelho 36+64 descrito | 0 |

## Ordem

T1 → T2 → T3 → T4

## Fora

- Lista nova de corretores da Questão 2 (troca em `CORRETORES` quando a comissão mandar os nomes).
- Banca em par.
- Guardar o scan ou ler o texto da Questão 2 por IA.

## Validation

- [x] Critérios de `spec.md` cobertos pelo check (`node src/lib/provaFinal.test.mjs`): Q1 cheia = 36, Q2 cheia = 64, veredito abre com uma questão
- [x] Checklist de `docs/CONSTITUTION.md` (Free Tier com `where`+`limit`; sem segredo novo; transação única; `membro-index` intocado)
- [x] `npm run build` código 0
- [ ] Fluxo de tela com conta da comissão (login da `/correcao`)
