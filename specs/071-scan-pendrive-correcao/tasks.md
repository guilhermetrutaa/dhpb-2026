# Tasks: Pendrive na correção final

| ID | Task | Arquivos | Pronto quando | Risco Firestore |
|---|---|---|---|---|
| T1 | Validar finalista e sala no servidor | `src/lib/scansFinalServidor.js`, `src/app/api/correcao-final/scans/assinatura/route.js`, `src/app/api/correcao-final/scans/route.js` | Assinatura e confirmação recusam equipe não finalista ou sala divergente | 2 reads por upload |
| T2 | Listar finalistas para o watcher | `src/app/api/correcao-final/scans/equipes/route.js` | `GET` com `x-api-key` devolve `{ id, nome, sala, grupo }` | 1 query `limit(500)` |
| T3 | Ler o ID pela camada de texto | `scripts/kyocera-watcher/idPdf.js`, `scripts/kyocera-watcher/check.js` | Teste acha o ID no cabeçalho e ignora palavras do corpo | 0 |
| T4 | Watcher do pendrive | `scripts/kyocera-watcher/pendrive.js`, `package.json` | `--once --dry-run` gera prévia e relatório sem subir | 0 |
| T5 | Relatório e idempotência | `scripts/kyocera-watcher/pendrive.js` | `relatorio.html`/`.csv`; ledger evita reenvio | 0 |
| T6 | Docs | `docs/PENDRIVE-SCAN.md`, `docs/KYOCERA-SCAN.md`, `docs/PROJECT_CONTEXT.md`, `docs/DATABASE.md` | Operação e códigos de falha documentados | 0 |

## Ordem

T1 → T2 → T3 → T4 → T5 → T6

## Validation

- [x] `node check.js` (leitor de ID + tarja)
- [x] `--once --dry-run` com PDF real e servidor de teste
- [x] `npm run build` código 0
- [ ] Teste real com pendrive e site em produção
