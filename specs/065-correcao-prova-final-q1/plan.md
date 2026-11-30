# Plan: Correção da prova final — Questão 1

| Arquivo | Motivo |
|---|---|
| `src/lib/provaFinal.js` | `corrigirQ1`, `montarVeredito`, constantes. Puro, sem chave real |
| `src/lib/provaFinal.test.mjs` | Check com chave falsa |
| `src/app/api/correcao-final/chave.js` | Chave real (códigos + gabarito). Só servidor |
| `src/app/api/correcao-final/chave/route.js` | GET: token + trava de horário |
| `src/app/api/correcao-final/ler/route.js` | POST: token + Groq vision → códigos por posição |
| `src/app/correcao-final/page.jsx` | Tela do corretor |

## Queries

`getDoc(equipes/{id})`, `getDoc(correcoes/final/vereditos/{id})`. Nenhuma query de coleção.

## Writes a preservar

`runTransaction`: `correcoes/final/correcoes/{id}` e `correcoes/final/vereditos/{id}` (`set` sem merge, doc inteiro). Nada em `equipes`.

## Auth e UI

Sessão Firebase da `/correcao`; `identificarCorretor` exige um dos 7. Rotas de API exigem `Authorization: Bearer <idToken>` validado por `verificarTokenFirebase`. Regras do console: `correcoes/final/**` gravável só por `ehCorretor()` (registrado em KNOWN_ISSUES).

## Risco Spark

~120 provas × (2 reads + 2 writes). Desprezível.

## Docs a atualizar

`DATABASE.md`, `BUSINESS_RULES.md`, `PROJECT_CONTEXT.md` §3.2, `KNOWN_ISSUES.md`.
