# Spec: Lista de salas da final

| Campo | Valor |
|---|---|
| Slug | `067-lista-salas-final` |
| Status | implementada |
| Firebase | nenhum |

## Problema / valor

A comissão precisa de um arquivo da divisão já gravada: quais equipes estão em cada sala, e o par nome ↔ ID de cada finalista.

## Atores

- [ ] Estudante
- [ ] Professor (`documentoStatus`)
- [x] Admin principal
- [ ] Atendente (`SUPPORT_ADMIN_EMAILS`)

## Escopo negativo

Não altera divisão, `salaFinal`, `aprovadoAte`, ranking, correção nem `membro-index`. O botão de CSV do Even3 saiu. Não cria query. Não inclui a equipe excluída do ranking.

## As-is vs to-be

| Regra | No código hoje | Depois desta spec |
|---|---|---|
| Arquivo da divisão | CSV do Even3 (pessoa a pessoa) e capas (só ID e sala) | HTML: uma tabela por sala (nome, ID, escola) e um índice nome ↔ ID ↔ sala |
| Equipe sem sala | — | Bloco "Sem sala" e sala "—" no índice |
| Ordem | Agrupar na tela já ordena | Mesma ordem: sala numérica, sem sala no fim, nome alfabético dentro da sala e no índice |

## Firestore

**Leituras:** as que a página já faz. Nenhuma query nova.

**Writes:** nenhum. Impacto em `df` / `membro-index` / `aprovadoAte`: nenhum.

## Required reading

1. `docs/PROJECT_CONTEXT.md`
2. `docs/CONSTITUTION.md`
3. `src/app/admin/final/page.jsx`
4. `src/lib/salasFinal.js`
5. `src/lib/tamanhosCamisa.js` (`htmlTamanhos` — mesmo tipo de download)

## Critérios de aceite

- [x] Botão "Lista de salas" na seção de salas baixa `salas-final.html`
- [x] Arquivo agrupa por sala e traz índice nome ↔ ID
- [x] Equipe sem sala aparece
- [x] Nome com `&` sai escapado
- [x] Cota Spark: nenhuma query nova
- [x] `npm run build` código 0
- [ ] Docs: sem mudança de rota ou schema

## Princípios da constitution aplicáveis

Free Tier (0 reads novos); escopo cirúrgico; SDD.
