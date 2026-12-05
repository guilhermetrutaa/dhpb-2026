# Plan: Pendrive na correção final

Traduz `spec.md` para o stack atual. O watcher roda no PC, lê o texto do PDF
com `pdfjs-dist` e reutiliza as rotas de scan que já existem.

## Arquivos

| Arquivo | Motivo |
|---|---|
| `scripts/kyocera-watcher/pendrive.js` | Varre o pendrive, espera estabilizar, lê o ID, valida, renomeia, tarja, sobe e relata |
| `scripts/kyocera-watcher/idPdf.js` | Lê o ID no cabeçalho das páginas pela camada de texto, sem IA |
| `scripts/kyocera-watcher/check.js` | Testes do leitor de ID e da tarja |
| `src/app/api/correcao-final/scans/equipes/route.js` | Lista finalistas para o watcher com `x-api-key` |
| `src/lib/scansFinalServidor.js` | Lê `equipes/{id}` e valida finalista/sala no servidor |
| `src/app/api/correcao-final/scans/assinatura/route.js` | Passa a validar finalista e sala antes de assinar |
| `src/app/api/correcao-final/scans/route.js` | Mesma validação antes de registrar |
| `package.json` | Script `scan:pendrive` |
| `docs/PENDRIVE-SCAN.md` | Operação, estrutura, códigos de falha e custo zero |

## Queries

- Uma `runQuery` em `equipes` com `where('aprovadoAte','==','fase_final')`,
  `limit(500)`, pela service account, na rota `/scans/equipes`.
- Uma leitura de `equipes/{equipeId}` na assinatura e outra na confirmação.
- Nenhuma varredura de coleção.

## Writes a preservar

- `PATCH correcoes/final/scans/{equipeId}` continua sendo o único write novo.
- Nenhum write em `equipes`, `df`, `membro-index` ou `aprovadoAte`.
- O original não vai ao Cloudinary; só o PDF tarjado.

## Auth e UI

- As rotas novas e alteradas exigem `x-api-key: SCAN_INGEST_KEY`.
- `/correcao-final` não muda: já lê `correcoes/final/scans/{equipeId}`.
- A calibração continua local em `npm run scan:calibrar`.

## Risco Spark

- 1 query filtrada por ciclo de atualização da lista de finalistas (a cada
  30 minutos) + 2 leituras de doc por upload.
- Nenhum listener e nenhuma varredura.

## Docs a atualizar

- `docs/PENDRIVE-SCAN.md` (novo)
- `docs/KYOCERA-SCAN.md` (link para o fluxo do pendrive)
- `docs/PROJECT_CONTEXT.md` (spec 071 e arquivos)
- `docs/DATABASE.md` (query de finalistas e validação)
