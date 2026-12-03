# Spec: Correção da prova final — Questão 2

| Campo | Valor |
|---|---|
| Slug | `067-correcao-prova-final-q2` |
| Status | implementada (plano confirmado em 03/12/2026). A aba da rubrica abre junto com a chave, depois do fim da prova |
| Firebase | principal |

Substitui a fórmula da Questão 1 da spec 065 (desconto sobre 100). O veredito da 065 já previa a Q2 em `QUESTOES_ATIVAS`.

## Problema / valor

A prova final vale 100 pontos: Questão 1 (adesivos, 36) e Questão 2 (texto, 64). A Questão 1 continua no scan. A Questão 2 é corrigida na mesma tela, com a rubrica do espelho, no desenho da correção do portfólio.

## Atores

- [ ] Estudante — só o efeito: nota no `df` quando o veredito fecha, oculta até `notaFinalLiberada`.
- [ ] Professor (`documentoStatus`)
- [x] Admin principal — "Encerrar correção" já lê o veredito fechado.
- [ ] Atendente (`SUPPORT_ADMIN_EMAILS`)
- [x] Corretor — um dos 7 de `CORRETORES`. A banca da Questão 2 ainda não foi nomeada; a lista não muda nesta spec.

## Decisões

- **Questão 1:** 1,5 por lacuna (1–16) cujo adesivo é o do gabarito (máx. 24). 1 por adesivo do anexo que não entra no texto (máx. 12). Ordem do anexo não importa. Item repetido no anexo conta uma vez. Código ilegível bloqueia o envio. Lacuna vazia ou adesivo trocado vale 0 naquela posição, sem desconto extra.
- **Questão 2, parte A:** nome do artista certo = 7 ou 0. Uma obra relevante (uma das duas do portfólio) = 7 ou 0.
- **Questão 2, parte B:** os cinco níveis do portfólio (100/75/50/25/0 do peso) em cada subcritério. Pesos: apresentação 2; formação 2; análise da obra 4; recorte 3; cenário 5; condições de produção 4; análise crítica 6; problematização 8; coesão 4.
- **Conceitos:** 0, 1, 2 ou 3 (Micro-história, Biografia, Identidade) valem 0, 4, 8 ou 12.
- **Teto:** parte B 50, Questão 2 64, prova 100. O 3.2 do espelho ("5,0 ppts") entra como 5; 3+5+4 = 12.
- **Banca:** 1 correção por questão. Reenvio substitui a questão, não a outra. Sem par, sem 3ª correção, sem campus.
- **Tela:** `/correcao-final`, duas abas. Questão 2 mostra só o ID e, à esquerda, `nomeArtista`, `tituloObra2` e `tituloObra3` do portfólio. Sem escola, sem foto, sem o texto manuscrito (fica no papel). Sem "IA = 0".
- **Veredito:** `QUESTOES_ATIVAS = ['q1','q2']`. `df` só quando as duas têm `pontos` (regra já existente de `montarVeredito` + `planoEncerrar`).

## Escopo negativo

Não altera `/correcao` do portfólio, `correcoes/fase4`, `chave.js`, `encerrarFinal.js`, `questao`, `criar-equipe`, `montagem-equipe`, `AuthContext`, `firebase.js`, `firestore-rest.js`, `escolas-pb.json`, `membro-index`, `aprovadoAte`, chat. Sem guardar imagem. Sem ler o texto da Questão 2 por IA. Sem lista nova de corretores.

## As-is vs to-be

| Regra | No código hoje | Depois desta spec |
|---|---|---|
| Nota da Q1 | Desconto sobre 100 | Soma até 36 |
| Q2 | Não existe | Rubrica até 64 na mesma tela |
| Veredito | Fecha só com a Q1 | Fecha com Q1 e Q2 |
| Doc da correção | `set` só com `q1` | `q1` e `q2` reescritos juntos |

## Firestore

**Leituras:** as da 065, mais `where('q2.corretorId','==', id)` + `limit(300)` ao abrir o quadro. O `getDoc` da equipe já traz o portfólio.

**Writes:** a mesma transação. Lê o doc de correção e grava `q1` e `q2` no mesmo `set` (sem merge), para uma questão não apagar a outra. `df` só com veredito `fechado`.

## Required reading

1. `docs/PROJECT_CONTEXT.md`
2. `docs/CONSTITUTION.md`
3. `specs/065-correcao-prova-final-q1/spec.md`
4. `src/lib/provaFinal.js`
5. `src/app/correcao-final/page.jsx`
6. `src/lib/criterios.js`

## Critérios de aceite

- [x] Q1 certa nas 16 lacunas e nos 12 do anexo = 36; código desconhecido bloqueia o envio
- [x] Q2 com tudo no máximo = 64; `pendentesQ2` bloqueia o envio enquanto faltar critério, parte A ou conceitos
- [x] Enviar só uma questão deixa o veredito `aguardando-questoes` (o `df` só grava com status `fechado`, regra já da transação)
- [x] Reenviar uma questão não apaga a outra (a transação relê o doc e reescreve as duas)
- [ ] A tela da Q2 mostra artista e as duas obras, e não mostra escola (código pronto; o quadro só abre depois de `PROVA_FINAL_LIBERA_EM`, conferido em 03/12 com a conta da Glayds: a página entra e recusa a chave)
- [x] `node src/lib/provaFinal.test.mjs` passa
- [x] Cota Spark: a query nova tem `where` e `limit`
- [x] `npm run build` código 0
- [x] Docs em `/docs` atualizados

## Princípios da constitution aplicáveis

- Free Tier: uma query filtrada a mais por sessão; a transação continua sendo uma por envio.
- Segredos: gabarito continua só no servidor.
- Isolamento: só `@/lib/firebase`.
- Atomicidade: correção e veredito na mesma transação. `membro-index` intocado.
- `'use client'` e `<Suspense>` já cobrem a página.
