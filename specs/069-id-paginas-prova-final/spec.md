# Spec: ID da equipe nas páginas da prova final

| Campo | Valor |
|---|---|
| Slug | `069-id-paginas-prova-final` |
| Status | implementada |
| Firebase | nenhum |

## Problema / valor

Na correção, uma folha solta precisa dizer de qual equipe é a prova. O botão "Provas da final" põe o nome da equipe acima da imagem, só na 1ª página. Da 2ª em diante, o cabeçalho traz ID e sala.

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
| Identificação no .docx | Um bloco (ID, sala, nome) acima da primeira imagem | 1ª página: só o nome, acima da imagem. Da 2ª em diante: cabeçalho com ID e sala |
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

- [x] 1ª página: só o nome da equipe, acima da imagem. Da 2ª em diante, cabeçalho com ID e sala
- [x] 1ª página sem ID e sem sala
- [x] Cota Spark: nenhuma query nova
- [x] `npm run build` código 0
- [x] `node src/lib/provasFinalDocx.test.mjs` ok

## Princípios da constitution aplicáveis

Nenhum acesso Firebase. Diff só no gerador do .docx e na frase da tela.
