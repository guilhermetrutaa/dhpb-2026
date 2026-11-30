# Spec: Correção da prova final — Questão 1 (adesivos)

| Campo | Valor |
|---|---|
| Slug | `065-correcao-prova-final-q1` |
| Status | aprovada (plano confirmado em 30/11/2026). Valores de `n` e teto pendentes da comissão |
| Firebase | principal |

Substitui o bloco 3 da spec 064 (`/correcao-final`). A rubrica Likert prevista lá não se aplica: a Questão 1 é objetiva.

## Problema / valor

Cada equipe recebe a prova e 3 cartelas de adesivos (foto + nome de 18 personalidades, 10 conceitos). Na Questão 1 cola, em 16 lacunas do texto, 9 personalidades (foto + nome) e 7 conceitos. O que sobra (9 personalidades + 3 conceitos) vai para o anexo "Elementos não utilizados" (12 caixas).

A comissão quer corrigir rápido: cada adesivo tem um código impresso; a IA lê o scan, o corretor confere e o sistema subtrai `n` por erro.

## Atores

- [ ] Estudante — só o efeito: nota no `df` depois do encerramento (bloco 4 da 064).
- [ ] Professor (`documentoStatus`)
- [x] Admin principal — encerra a correção em `/admin/final` (já existe).
- [ ] Atendente (`SUPPORT_ADMIN_EMAILS`)
- [x] Corretor — um dos 7 de `CORRETORES` (`src/lib/correcao.js`), login da `/correcao`.

## Decisões

- **Códigos:** `F-xxx` (foto), `N-xxx` (nome), `C-xxx` (conceito). Alfabeto sem 0/O/1/I/L. Foto e nome do mesmo artista têm códigos **diferentes**; o par só existe na chave do servidor. Mesmo kit para todas as equipes.
- **Prova:** a comissão numera as lacunas (1–16) e as caixas do anexo (A1–A12) no Word, para ancorar a leitura da IA.
- **Leitura:** IA (Groq vision) pré-preenche; o corretor confere e edita antes de enviar.
- **Banca:** 1 correção fecha o veredito. Qualquer um dos 7 corrige qualquer ID; as pilhas são divididas fisicamente.
- **Segredo:** chave e gabarito ficam em arquivo só do servidor. A rota da chave exige token Firebase, `PROVA_FINAL_LIBERA_EM` (padrão 05/12/2026 12:00 -03:00) e `PROVA_FINAL_GABARITO=1`. Sem essa variável a rota responde 403: ninguém lê o gabarito até ordem explícita (30/11/2026).
- **Imagens:** não são guardadas. Nada de Cloudinary nem Firestore.
- **Anonimato de tela:** o corretor vê só o ID da capa.
- **Itens:** 18 artistas (Zé Ramalho mantido, decisão de 30/11/2026) e 10 conceitos. Sobram 9 artistas + 3 conceitos para as 12 caixas do anexo; todas ocupadas.
- **Soma no `df` ao enviar (decisão de 30/11/2026, revoga "a nota não entra no `df` a cada veredito" da 064):** quando o corretor envia e o veredito fecha, a mesma transação grava `notaProvaFinal`, `diProvaFinal` e `df` via `planoEncerrar` (idempotente; reenvio troca a nota sem somar duas vezes). Só soma se a soma dos pesos das fases online for 15. O "Encerrar correção" do admin vira conferência.
- **Equipe não vê a nota até a cerimônia:** flag `edicoes/{id}.notaFinalLiberada`, ligada pelo admin em `/admin/final`. Até lá a `sala-de-equipe` mostra o Df **sem** `diProvaFinal`, sem linha da prova final e sem botão de certificado de medalha.
- **Visual:** `/correcao-final` imita a `/correcao` (fundo escuro, quadro com colunas, modal meio a meio).

## Regra de pontuação

Por posição (lacunas 1–16 e anexo A1–A12):

| Erro | Quando |
|---|---|
| `associacao` | Foto e nome na mesma posição são de artistas diferentes (lacuna ou anexo) |
| `lugar` | Por adesivo: item numa lacuna que não é a dele (inclui conceito em lacuna de artista e vice-versa), item usado no texto colado no anexo |
| `vazio` | Lacuna do texto sem adesivo |

`pontos = max(0, TETO_Q1 − PEN.associacao·nAssoc − PEN.lugar·nLugar − PEN.vazio·nVazio)`

Código ilegível ou inexistente na chave bloqueia o envio: o corretor corrige o código ou apaga (vazio).

### Pendências da comissão

- Valor de `n` (`PEN`) e o teto da Q1 (`TETO_Q1`). Provisório: `n = 1`, teto 100.
- Foto certa com nome errado: hoje conta `associacao` + `lugar` (2n). Pode virar só `associacao`.
- Lacuna vazia penaliza? Hoje sim (`PEN.vazio = n`).
- Associação errada no anexo conta? Hoje sim.

## Veredito e Questão 2

`questoes.q1 = { pontos, erros, leitura, corretorId }`. `QUESTOES_ATIVAS = ['q1']`. `status: 'fechado'` + `notaFinal` (soma) só quando todas as questões ativas estiverem presentes. Quando a Q2 entrar, vereditos só com q1 voltam a ficar abertos e o encerramento bloqueia.

## Escopo negativo

Não altera `/correcao` do portfólio, `correcoes/fase4`, rubrica `banners-2026-10`, `encerrarFinal.js` (só reusa), `questao`, `criar-equipe`, `montagem-equipe`, `AuthContext`, `firebase.js`, `firestore-rest.js`, `escolas-pb.json`, `membro-index`, `aprovadoAte`, chat. Sem QR, sem banca em par, sem Questão 2.

## As-is vs to-be

| Regra | No código hoje | Depois desta spec |
|---|---|---|
| `/correcao-final` | Não existe | ID da capa → fotos → IA → conferência → envio |
| `correcoes/final/vereditos` | Lido pelo encerrar, ninguém escreve | Escrito pela correção, rubrica `prova-final-2026` |
| Gabarito | Só no papel | Arquivo só do servidor, liberado após a prova |
| Nota no `df` | Só no "Encerrar correção" do admin | No envio do corretor (veredito fechado e pesos = 15); encerrar confere |
| Df na sala da equipe | `equipe.df` | `df − diProvaFinal` até `notaFinalLiberada`; depois, `df` + linha "Prova Final" |
| Certificado de medalha | Aparece quando há `premiacao` | Também exige `notaFinalLiberada` |

## Firestore

**Leituras:** por prova, `getDoc(equipes/{id})` + `getDoc(correcoes/final/vereditos/{id})`. Uma query das fases da edição (`limit(20)`) por sessão do corretor. Uma query `where('q1.corretorId','==',id)` + `limit(300)` para a coluna "Corrigidas por mim". A `sala-de-equipe` já lia o doc da edição: 0 reads novos.

**Writes:** um `runTransaction` por envio: `correcoes/final/correcoes/{id}`, `correcoes/final/vereditos/{id}` e, com veredito fechado, `equipes/{id}` (`notaProvaFinal`, `diProvaFinal`, `df`). `membro-index` / `aprovadoAte`: nenhum. Admin: `updateDoc(edicoes/{id}, { notaFinalLiberada })`.

## Required reading

1. `docs/PROJECT_CONTEXT.md`
2. `docs/CONSTITUTION.md`
3. `specs/064-final-presencial/spec.md`
4. `src/lib/encerrarFinal.js`
5. `src/lib/correcao.js`

## Critérios de aceite

- [ ] Corretor vê só o ID; conta fora dos 7 não corrige
- [ ] IA pré-preenche as posições; corretor edita qualquer uma
- [ ] Erros e nota recalculam ao vivo; código desconhecido bloqueia o envio
- [ ] Envio grava veredito `fechado` que o "Encerrar correção" aceita
- [x] Chave não está no bundle do cliente (grep em `.next/static` vazio) e a rota recusa antes de `PROVA_FINAL_LIBERA_EM`
- [x] `node src/lib/provaFinal.test.mjs` passa
- [x] Cota Spark: nenhuma query nova sem filtro no path do participante
- [x] `npm run build` código 0
- [x] Docs em `/docs` atualizados

## Princípios da constitution aplicáveis

- Free Tier: 2 reads e 1 transação por prova.
- Segredos: `GROQ_API_KEY` só em `src/app/api/*`. Gabarito fora do bundle.
- Isolamento: só `@/lib/firebase`. `verificarTokenFirebase` valida token do projeto principal, sem tocar o banco de suporte.
- Atomicidade: correção + veredito na mesma transação.
- `'use client'` e `<Suspense>` na página nova.
