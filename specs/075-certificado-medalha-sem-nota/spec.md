# Spec: Certificado de medalha sem liberar nota

| Campo | Valor |
|---|---|
| Slug | `075-certificado-medalha-sem-nota` |
| Status | implementada |
| Firebase | nenhum |

## Problema / valor

Finalistas com `premiacao` já definida em `/admin/medalhas` não veem o botão de certificado na sala de equipe porque a spec 065 amarra o botão a `notaFinalLiberada`. A comissão quer liberar o certificado de medalha sem liberar a nota da prova final.

## Atores

- [x] Estudante
- [x] Professor (`documentoStatus`)
- [x] Admin principal
- [ ] Atendente (`SUPPORT_ADMIN_EMAILS`)

## Escopo negativo

Não altera: `notaFinalLiberada`, tabela de notas / Df / linha da prova final, `/admin/medalhas`, ranking, pontuação, `aprovadoAte`, rotas `/certificado` e `/certificado-medalha`.

## As-is vs to-be

| Regra | No código hoje | Depois desta spec |
|---|---|---|
| Botão de certificado de medalha/finalista na sala | Exige `isFinalist && notaFinalLiberada && premiacao && !== 'pendente'` | Exige `isFinalist && premiacao && !== 'pendente'` (sem `notaFinalLiberada`) |
| Nota da prova final na sala | Oculta até `notaFinalLiberada` | Sem mudança (spec 065) |

## Firestore

**Leituras:** nenhuma nova.

**Writes:** nenhum.

## Required reading

1. `docs/PROJECT_CONTEXT.md`
2. `docs/CONSTITUTION.md`
3. `src/app/sala-de-equipe/page.jsx`
4. `specs/065-correcao-prova-final-q1/spec.md`

## Critérios de aceite

- [x] Finalista com `premiacao` definida e `notaFinalLiberada === false` vê o botão; notas continuam sem prova final
- [x] Finalista com `premiacao` ausente ou `pendente` não vê o botão
- [x] Cota Spark: nenhuma query nova
- [x] `npm run build` código 0
- [x] Spec 065 emendada na frase da cerimônia

## Princípios da constitution aplicáveis

Free Tier (zero reads/writes novos). Diff mínimo.
