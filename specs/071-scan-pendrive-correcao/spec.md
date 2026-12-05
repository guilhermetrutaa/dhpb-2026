# Spec: Pendrive na correção final

| Campo | Valor |
|---|---|
| Slug | `071-scan-pendrive-correcao` |
| Status | implementada |
| Firebase | principal |

## Problema / valor

A prova final chega em PDF. O fluxo atual da Kyocera exige o ID no nome do arquivo e uma pasta fixa no PC. O pendrive já vem organizado por sala. O watcher deve ler o ID impresso no próprio PDF, renomear o arquivo, tarjar a página 1 e subir só a cópia tarjada.

## Atores

- [x] Admin principal (calibra a tarja e opera o pendrive)
- [x] Corretor (vê o PDF tarjado em `/correcao-final`)
- [ ] Estudante
- [ ] Professor (`documentoStatus`)
- [ ] Atendente (`SUPPORT_ADMIN_EMAILS`)

## Escopo negativo

Nota, `df`, gabarito, Groq, `q2.jsx`, `firebase.js`, `AuthContext`, ranking, `membro-index`. O watcher não junta PDFs, não divide prova e não altera a prova original. O botão "Enviar fotos / scan" continua sendo só para leitura de códigos.

## As-is vs to-be

| Regra | Hoje | Depois desta spec |
|---|---|---|
| Origem | Kyocera grava em `C:\DHPB\scans\entrada` | Pendrive com `FINAL_DHPB` e `SALA1..SALA12` |
| ID | Nome do arquivo `{ID}.pdf` | Lido da camada de texto do PDF; nome do arquivo é fallback manual |
| Renomeação | Manual na Kyocera | O watcher renomeia para `{ID}.pdf` no pendrive |
| Tarja | `mascara.json` calibrada | Mesma máscara, aplicada antes do upload |
| Original | Fica no PC | Fica no pendrive renomeado e em `C:\DHPB\scans\pendrive\processados` |
| Falha | Vai para `falhas` | Fica no pendrive e entra no relatório; retenta quando fizer sentido |

## Firestore

**Leituras:** uma consulta `equipes` com `where('aprovadoAte', '==', 'fase_final')`, limite 500, pela service account. Uma leitura do doc da equipe na assinatura e outra na confirmação, para validar finalista e sala.

**Writes:** o mesmo PATCH em `correcoes/final/scans/{equipeId}` do fluxo atual. Nenhum write em `df`, `membro-index` ou `aprovadoAte`.

## Rotas

- `GET /api/correcao-final/scans/equipes` — lista finalistas para o watcher. Exige `x-api-key`.
- `POST /api/correcao-final/scans/assinatura` — passa a validar finalista e, se vier `sala`, a sala da equipe.
- `POST /api/correcao-final/scans` — mesma validação antes de registrar.

## Watcher

`npm run scan:pendrive` procura unidades com `FINAL_DHPB` ou `SALA1`, espera o PDF estabilizar, lê o texto, identifica o ID, valida a sala, renomeia, arquiva o original, aplica a tarja e sobe o tarjado. `--once` processa uma vez; `--dry-run` gera prévias e relatório sem subir nem renomear.

O ID é lido da camada de texto. Se o PDF for só imagem, o watcher lê a faixa do topo com visão e só aceita um ID de finalista. O nome `{ID}.pdf` continua sendo o fallback manual. O nome automático da Kyocera (`doc` + números) não é ID. O relatório fica em `C:\DHPB\scans\pendrive\relatorio.html`.

## Required reading

1. `docs/PROJECT_CONTEXT.md`
2. `docs/CONSTITUTION.md`
3. `docs/DATABASE.md`
4. `docs/INTEGRATIONS.md`
5. `src/app/api/correcao-final/scans/route.js`
6. `src/app/api/correcao-final/scans/assinatura/route.js`
7. `scripts/kyocera-watcher/watcher.js`
8. `scripts/kyocera-watcher/tarja.js`
9. `scripts/kyocera-watcher/regras.js`

## Critérios de aceite

- [ ] Um PDF em `SALA{n}` com ID finalista é renomeado para `{ID}.pdf` e sobe tarjado
- [x] ID de equipe de outra sala, não finalista ou divergente do nome não sobe
- [x] PDF sem texto e sem nome de ID fica no relatório como falha, sem upload
- [ ] PDF sem texto renomeado para `{ID}.pdf` sobe usando o nome como fallback
- [ ] O original fica no pendrive e em `processados/SALA{n}/{ID}.pdf`
- [ ] Rodar de novo com o mesmo PDF não duplica o upload
- [x] `--dry-run` não sobe, não renomeia e gera prévia tarjada
- [x] Sem `mascara.json` válida, nada sobe
- [x] `npm run build` código 0
- [x] Docs em `/docs` atualizados

## Princípios da constitution aplicáveis

Spark: uma consulta filtrada, sem varredura. Segredos (`SCAN_INGEST_KEY`, `CLOUDINARY_API_SECRET`, `MAIN_SERVICE_ACCOUNT`) só no servidor. Cloudinary com teto de 10 MB. O original nunca vai ao Cloudinary. O watcher roda no PC; não adiciona serviço pago.
