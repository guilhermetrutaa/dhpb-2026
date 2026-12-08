# Plan: Certificado de medalha sem liberar nota

Traduz `spec.md` para o stack **atual** (Next.js 16 App Router, Firebase Spark). Não escolhe stack nova.

## Arquivos

| Arquivo | Motivo |
|---|---|
| `src/app/sala-de-equipe/page.jsx` | Remover `notaFinalLiberada` do gate do botão |
| `specs/065-correcao-prova-final-q1/spec.md` | Emendar regra: certificado ≠ liberação de nota |

## Queries

Nenhuma.

## Writes a preservar

Nenhum write nesta feature.

## Auth e UI

Sem mudança de auth. Clique do botão já existente permanece (`/certificado` ou `/certificado-medalha`).

## Risco Spark

0 reads / 0 writes.

## Docs a atualizar

Só emenda na spec 065 (frase da cerimônia). Sem mudança de schema/rota em `/docs`.
