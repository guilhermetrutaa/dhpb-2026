# Spec: Notas da final por sala (tempo real)

| Campo | Valor |
|---|---|
| Slug | `073-notas-final-sala-tempo-real` |
| Status | aprovada (pedido em 05/12/2026) |
| Firebase | principal |

## Problema / valor

Banca antiga da final (adesivos / Q1–Q2 / veredito) fica de fora. Organização lança nota da final por sala numa página compartilhada; várias pessoas editam ao mesmo tempo e veem a nota assim que outra grava. Referência de desempenho: só até a fase 4 (`df − diProvaFinal`).

## Atores

- [x] Admin principal (`admin-authenticated`)

## Escopo negativo

Não altera `/correcao-final`, `bancaFinal`, `provaFinal`, `encerrarFinal`, `df`/`diProvaFinal`/`notaProvaFinal` no write path, `membro-index`, `AuthContext`, `firebase.js`, `escolas-pb.json`.

## As-is vs to-be

| Regra | No código hoje | Depois desta spec |
|---|---|---|
| Nota da final na banca | `/correcao-final` → veredito → `df` | Página `/admin/notas-final` grava só `edicoes/{id}.notasSala.{equipeId}` |
| Visão por sala | HTML/PDF de salas | Mesma divisão `salaFinal`, inputs ao vivo |

## Firestore

**Leituras:** `edicoes` `orderBy(createdAt) limit(20)`; `equipes` `where edicaoId + aprovadoAte==fase_final limit(500)`; `onSnapshot` em `edicoes/{edicaoId}` (mapa `notasSala`).

**Writes:** `updateDoc` em `edicoes/{id}` com path `notasSala.{equipeId}` (número 0–100) ou `deleteField()`. Sem tocar `df` / `membro-index` / `aprovadoAte`.

## Required reading

1. `docs/PROJECT_CONTEXT.md`
2. `docs/CONSTITUTION.md`
3. `src/lib/notasSala.js`
4. `src/app/admin/notas-final/page.jsx`
5. `src/lib/salasFinal.js` (`agruparPorSala`)

## Critérios de aceite

- [ ] Admin autenticado abre `/admin/notas-final`, vê salas → nomes → campo de nota
- [ ] Coluna “Até a fase 4” = `df − diProvaFinal`; não lê correções da final
- [ ] Dois browsers: blur numa nota atualiza a outra via `onSnapshot`
- [ ] Link em `/admin/final`
- [ ] Self-check em `notasSala.js` (NODE_ENV ≠ production)
- [ ] `npm run build` código 0
- [ ] `docs/DATABASE.md` + matriz `PROJECT_CONTEXT` atualizados

## Princípios da constitution aplicáveis

Free Tier (queries filtradas + listener num doc), isolamento Firebase principal, sem wrappers novos, diff mínimo.
