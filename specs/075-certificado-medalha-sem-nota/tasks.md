# Tasks: Certificado de medalha sem liberar nota

| ID | Task | Arquivos | Pronto quando | Risco Firestore |
|---|---|---|---|---|
| T1 | Emendar frase da cerimônia na 065 | `specs/065-correcao-prova-final-q1/spec.md` | Texto diz que certificado depende só de `premiacao` | 0 |
| T2 | Tirar `notaFinalLiberada` do gate do botão | `src/app/sala-de-equipe/page.jsx` | Condição = `isFinalist && premiacao && !== 'pendente'` | 0 |

## Ordem

T1 → T2

## Validation

- [x] Critérios de `spec.md`
- [x] Checklist de `docs/CONSTITUTION.md`
- [x] `npm run build` no lote final
