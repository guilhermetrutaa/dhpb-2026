# Plan: ID da equipe nas páginas da prova final

Traduz `spec.md` para o stack atual. O .docx continua montado no navegador com JSZip.

## Arquivos

| Arquivo | Motivo |
|---|---|
| `src/lib/provasFinalDocx.js` | Cabeçalho `w:titlePg`: 1ª página sem o bloco; demais páginas com ID, sala e nome |
| `src/lib/provasFinalDocx.test.mjs` | Três layouts: sem cabeçalho, com cabeçalho, com 1ª página diferente |
| `src/app/admin/final/page.jsx` | Frase depois do ZIP |
| `docs/BUSINESS_RULES.md` | Frase da prova impressa |

## Queries

Nenhuma.

## Writes a preservar

Nenhum. Não toca equipe, nota nem dual-write.

## Auth e UI

O botão e o input `.docx` permanecem. Sem `useSearchParams`. Sem Cloudinary.

## Risco Spark

Zero reads e zero writes novos.

## Docs a atualizar

`docs/BUSINESS_RULES.md`, a frase de "Provas da final".
