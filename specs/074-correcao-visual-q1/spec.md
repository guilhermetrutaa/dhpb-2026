# Spec: Correção visual Q1 (protótipo paralelo)

| Campo | Valor |
|---|---|
| Slug | `074-correcao-visual-q1` |
| Status | rascunho (aguarda aprovação humana) |
| Firebase | principal |

## Problema / valor

Quatro avaliadores (Guilherme, Arthur, Danilo, Dafne) marcam certo/errado nos adesivos no layout da prova impressa. Coordenação vê o banco de notas, soma uma nota dos professores e publica no ranking oficial. Fica **paralelo** a `/correcao-final` (banca antiga permanece).

## Atores

- [x] Avaliador visual (conta Firebase + `users.papel == 'avaliador-visual'`)
- [x] Admin / coordenação (publica nota)

## Escopo negativo

Não altera `/correcao-final`, `bancaFinal`, Q2 da prova final, `membro-index`, `AuthContext` (só reutiliza auth), `firebase.js`, `escolas-pb.json`, spec 073 (`notasSala`) salvo leitura. Sem `lucide-react` (sem dep nova).

## Decisões que precisam de “ok” antes do write em `df`

1. **Nota por avaliador (Q1):** lacuna certa = 1,5; anexo certo = 1; errado = 0; teto 36.
2. **Nota publicada:** `notaFinal = min(100, Q1 + Q2)`.  
   - Q1 = primeira nota preenchida entre Guilherme/Arthur/Danilo/Dafne (mesma correção; sem média entre os 4; teto 36).  
   - Q2 = média(`notaProf1`, `notaProf2`) da questão 2.  
   - Sem limiar de divergência e sem 3ª nota.
3. **Publicar:** `runTransaction` em `equipes/{id}` via `planoEncerrar` (mesma regra de `/correcao-final`). Só admin.
4. **Login:** 4 contas criadas no Firebase Auth Console; doc `users/{uid}` com `papel: 'avaliador-visual'` e `avaliadorId: guilherme|arthur|danilo|dafne`.
5. **Rotas:** `/prova` (lista), `/prova/[id]`, `/banco-notas`, `/ranking-prova` (não mexe no ranking público existente até publish gravar `df`).

## As-is vs to-be

| Regra | Hoje | Depois |
|---|---|---|
| Correção Q1 | `/correcao-final` (banca) | + protótipo visual paralelo |
| `df` da final | veredito banca ou admin | também via Publicar em `/banco-notas` |
| Layout da prova | formulário de códigos | texto + cards hover |

## Firestore

**Leituras:** `equipes` `where('aprovadoAte','==','fase_final') limit(500)`; `users/{uid}`; `onSnapshot` `correcoes/visual/por-equipe/{equipeId}` e `correcoes/visual/resultados/{equipeId}`.

**Writes:**  
- Avaliador: `set` card em `correcoes/visual/por-equipe/{equipeId}/avaliadores/{avaliadorId}` (mapa `cards`).  
- Admin: `runTransaction` → `correcoes/visual/resultados/{equipeId}` + `planoEncerrar` em `equipes/{id}` quando `publicado=true`.

Impacto em `df`: sim, só no botão Publicar (admin).

## Required reading

1. `docs/PROJECT_CONTEXT.md`
2. `docs/CONSTITUTION.md`
3. `src/lib/encerrarFinal.js`
4. `src/lib/provaFinal.js`
5. `src/app/api/correcao-final/chave.js`
6. `src/lib/firebase.js`

## Critérios de aceite

- [ ] `/prova` lista finalistas do Firestore (não mock)
- [ ] `/prova/[id]` replica texto + 16 lacunas + 12 anexo; hover verde/vermelho; pontos 1,5 / 1
- [ ] Seletor Guilherme|Arthur|Danilo|Dafne grava por avaliador
- [ ] `/banco-notas` mostra 4 notas + input professores + Publicar
- [ ] Publicar atualiza `df`/`notaProvaFinal` via `planoEncerrar` e aparece no ranking
- [ ] `/correcao-final` intacto
- [ ] `npm run build` código 0
- [ ] `docs/DATABASE.md` + matriz PROJECT_CONTEXT

## Princípios da constitution aplicáveis

Free Tier (queries filtradas), atomicidade `df` (transação), sem dep nova, diff mínimo, dual-write legado preservado.
