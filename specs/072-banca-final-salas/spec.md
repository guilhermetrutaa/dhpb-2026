# Spec: Banca da prova final por salas

| Campo | Valor |
|---|---|
| Slug | `072-banca-final-salas` |
| Status | aprovada (pedido em 05/12/2026) |
| Firebase | principal |

## Problema / valor

Cada prova da final é corrigida por dois professores. Se o item B da Questão 2 divergir 20 pontos ou mais, um terceiro professor corrige e a nota da equipe é a média entre a maior das duas primeiras e a terceira.

## Atores

- [x] Corretor — Glayds, Leonardo, Maxsuel, Stênio, Fabrício, Cristina. Lício permanece só na fase 4.

## Decisões

- Duplas: salas 1–4 Glayds e Leonardo; 5–8 Maxsuel e Stênio; 9–12 Fabrício e Cristina.
- O terceiro da dupla 1–4 é Maxsuel, da 5–8 é Fabrício, da 9–12 é Glayds.
- Abaixo de 20 no item B: média das duas notas totais. Com o terceiro: média da maior das duas com a nota dele.
- A tela divide o PDF do pendrive e os critérios. A fileira automática mostra a Questão 1 lida dos adesivos do PDF e o item A. O item B não é preenchido pela máquina.
- O professor pode ajustar a leitura antes de enviar.

## Escopo negativo

Não altera `/correcao` da fase 4, `CORRETORES`, `questao`, `criar-equipe`, `montagem-equipe`, `admin/ranking`, `AuthContext`, `firebase.js`, `firestore-rest.js`, `escolas-pb.json`.

## Required reading

1. `docs/PROJECT_CONTEXT.md`
2. `docs/CONSTITUTION.md`
3. `src/lib/bancaFinal.js`
4. `src/app/correcao-final/page.jsx`
5. `src/lib/provaFinal.js`
6. `src/lib/criteriosFinal.js`

## Critérios de aceite

- [ ] Professor vê só as quatro salas da dupla e a fila de terceira correção
- [ ] Prova de outra sala não abre
- [ ] Nota no `df` só com veredito `fechado`
- [ ] `node src/lib/bancaFinal.test.mjs` passa
- [ ] `npm run build` código 0
