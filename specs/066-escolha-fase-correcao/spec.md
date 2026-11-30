# Spec: Escolha da fase na correção

| Campo | Valor |
|---|---|
| Slug | `066-escolha-fase-correcao` |
| Status | implementada |
| Firebase | nenhum |

## Problema / valor

O login da comissão (`/correcao`) anunciava só a Fase 4. O corretor entra uma vez e escolhe Fase 4 (portfólio) ou prova final.

## Atores

- [x] Professor da comissão corretora (conta `tipo: corretor`)

## Escopo negativo

Não muda rubrica, veredito, nota, `df` nem a lista de corretores. Não cria rota nova.

## As-is vs to-be

| Regra | No código hoje | Depois desta spec |
|---|---|---|
| Entrada | Login diz "Fase 4" e cai direto no quadro da fase 4 | Login diz as duas fases; depois de entrar, uma tela oferece Fase 4 e Prova final |
| Troca | Só digitando a URL | Botão "Trocar fase" nos dois quadros volta para a escolha |

## Firestore

Nenhuma leitura ou escrita nova.

## Required reading

1. `docs/PROJECT_CONTEXT.md`
2. `docs/CONSTITUTION.md`
3. `src/app/correcao/page.jsx`
4. `src/app/correcao-final/page.jsx`

## Critérios de aceite

- [x] Sem sessão, `/correcao` mostra o login mencionando as duas fases
- [x] Com sessão, `/correcao` mostra a escolha; "Fase 4" abre o quadro; "Prova final" vai para `/correcao-final`
- [x] "Trocar fase" volta para a escolha
- [x] Cota Spark: nenhuma query nova
- [x] Fluxo conferido no navegador com sessão da comissão: escolha → prova final → trocar fase → fase 4 → trocar fase
- [ ] `npm run build` código 0 (dev compilou; build de produção não rodou nesta mudança)

## Princípios da constitution aplicáveis

Nenhum dado novo. `'use client'` já cobre as duas páginas.
