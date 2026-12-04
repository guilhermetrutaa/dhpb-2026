# Spec: Scan da Kyocera na correção final

| Campo | Valor |
|---|---|
| Slug | `069-scan-kyocera-correcao` |
| Status | implementada |
| Firebase | principal |

## Problema / valor

A prova final chega em papel. O corretor hoje sobe fotos no navegador e o arquivo não fica guardado. A Kyocera passa a gravar um PDF por equipe. O nome da equipe, só na primeira página, sai coberto por uma tarja antes de qualquer um ver a prova no site.

## Atores

- [ ] Estudante
- [ ] Professor (`documentoStatus`)
- [x] Admin principal (calibra a tarja no PC da prova)
- [ ] Atendente (`SUPPORT_ADMIN_EMAILS`)
- [x] Corretor (vê o PDF tarjado em `/correcao-final`)

## Escopo negativo

Nota, `df`, gabarito, Groq, `q2.jsx`, `firebase.js`, `AuthContext`, `questao`, ranking, `membro-index`. O botão "Enviar fotos / scan" permanece. A tarja não lê texto. O script não junta páginas nem separa duas equipes que tenham ido no mesmo trabalho de scan.

## As-is vs to-be

| Regra | No código hoje | Depois desta spec |
|---|---|---|
| Scan da prova | Fotos só no navegador, mandadas à IA | Um PDF por equipe, tarjado na página 1, visível na coluna esquerda |
| Nome da equipe no scan | Visível na foto | Coberto no arquivo que sobe. Sem máscara, o arquivo não sobe |
| Várias equipes | O corretor escolhe o ID | Um trabalho da Kyocera = um PDF = um ID. O próximo trabalho é outra equipe |
| Onde o PDF mora | Em lugar nenhum | Cloudinary (raw). O Firestore só guarda o ponteiro |

## Firestore

**Leituras:** `GET` do doc `correcoes/final/scans/{equipeId}` pela service account, quando o corretor abre aquele ID. Sem query de coleção, sem listener.

**Writes:** 1 PATCH REST nesse doc por scan (upsert). Impacto em `df` / `membro-index` / `aprovadoAte`: nenhum.

Campos: `equipeId`, `publicId`, `bytes`, `recebidoEm`.

## Required reading

1. `docs/PROJECT_CONTEXT.md`
2. `docs/CONSTITUTION.md`
3. `docs/DATABASE.md`
4. `docs/INTEGRATIONS.md`
5. `src/app/correcao-final/page.jsx`
6. `src/app/api/correcao-final/chave.js`

## Critérios de aceite

- [ ] Um PDF cujo nome é o ID da capa, com a máscara calibrada, sobe tarjado e aparece na coluna esquerda daquele ID
- [ ] Sem `mascara.json` válida, o PDF vai para `falhas/` e não chega ao site
- [ ] A tarja sai só na página 1
- [ ] `x-api-key` errada não assina nem confirma upload
- [ ] Arquivo sem `%PDF-` ou sem `%%EOF` não sobe
- [ ] Cota Spark: nenhuma query nova sem filtro
- [ ] `npm run build` código 0
- [ ] Docs em `/docs` atualizados (rota e schema)

## Princípios da constitution aplicáveis

Spark: um doc por ID, sem varredura. Segredos (`SCAN_INGEST_KEY`, `CLOUDINARY_API_SECRET`) só nas rotas. Sem `firebase-admin` nessa escrita (REST com `MAIN_SERVICE_ACCOUNT`). Cloudinary com teto de 10 MB. O PDF original não entra no preset unsigned.
