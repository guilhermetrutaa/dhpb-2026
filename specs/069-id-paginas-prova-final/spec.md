# Spec: ID da equipe nas páginas da prova final

| Campo | Valor |
|---|---|
| Slug | `069-id-paginas-prova-final` |
| Status | implementada |
| Firebase | nenhum |

## Problema / valor

Na correção, uma folha solta precisa dizer de qual equipe é a prova. O botão "Provas da final" grava ID e sala no topo de cada página, menos na primeira. O nome da equipe fica só na 2ª página.

## Atores

- [ ] Estudante
- [ ] Professor (`documentoStatus`)
- [x] Admin principal
- [ ] Atendente (`SUPPORT_ADMIN_EMAILS`)

## Escopo negativo

Não altera capas, salas, correção, `aprovadoAte`, ranking nem `membro-index`. Não cria query. A 1ª página do .docx não recebe ID, nome nem sala.

## As-is vs to-be

| Regra | No código hoje | Depois desta spec |
|---|---|---|
| Identificação no .docx | Um bloco (ID, sala, nome) acima da primeira imagem | 1ª página sem esse bloco. Da 2ª em diante, cabeçalho com ID e sala. Nome só na 2ª página |
| Arquivo | Um .docx por equipe, pasta `sala-NN` | Igual |

## Firestore

**Leituras:** as que `/admin/final` já faz. Nenhuma query nova.

**Writes:** nenhum. Impacto em `df` / `membro-index` / `aprovadoAte`: nenhum.

## Required reading

1. `docs/PROJECT_CONTEXT.md`
2. `docs/CONSTITUTION.md`
3. `docs/BUSINESS_RULES.md` (final presencial)
4. `src/lib/provasFinalDocx.js`
5. `src/app/admin/final/page.jsx`

## Critérios de aceite

- [x] Da 2ª página em diante, cabeçalho com ID e sala em Courier 11 pt. Nome da equipe só na 2ª página
- [x] 1ª página sem ID, nome e sala
- [x] Cota Spark: nenhuma query nova
- [x] `npm run build` código 0
- [x] `node src/lib/provasFinalDocx.test.mjs` ok

## Princípios da constitution aplicáveis

Nenhum acesso Firebase. Diff só no gerador do .docx e na frase da tela.
