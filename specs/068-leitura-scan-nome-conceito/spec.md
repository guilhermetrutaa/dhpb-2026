# Spec: Leitura do scan por nome e conceito

| Campo | Valor |
|---|---|
| Slug | `068-leitura-scan-nome-conceito` |
| Status | implementada |
| Firebase | nenhum |

A IA transcreve. O site pontua. Autorizado em 03/12/2026.

## Problema / valor

O scan da final deve preencher a questão 1 e a parte A da questão 2. O adesivo entra pelo nome do artista ou pelo conceito, não pelo código `N-`/`C-`. A parte A só vira "sim" quando o texto lido coincide com o portfólio da equipe.

## Atores

- [x] Corretor — envia o scan em `/correcao-final` e confere.

## Decisões

- Uma página por vez, na ordem da prova. Imagem até 1200 px, JPEG 0,7. Pedido de no máximo 600 tokens.
- A caixa não tem número. A IA devolve os códigos `N-`/`C-` na ordem em que aparecem. O primeiro código ocupa a lacuna 1, o 17º ocupa A1. Caixa vazia vem como string vazia para não deslocar as seguintes.
- O gabarito de cada lacuna é o código do nome ou do conceito daquela posição (`codigoDoItem`).
- Parte A: artista contra `portfolio.nomeArtista`; obra contra `tituloObra2` ou `tituloObra3`. Sem correspondência segura, o campo fica em branco.
- A redação da questão 2 não é enviada à IA.

## Escopo negativo

Não muda a nota (36 + 64), o veredito, o `df`, a rubrica da parte B nem a lista de corretores.

## As-is vs to-be

| Regra | Antes | Depois |
|---|---|---|
| Leitura do adesivo | Código `N-`/`C-`, páginas em paralelo, 2048 tokens | Nome ou conceito, uma página por vez, 600 tokens |
| Parte A | Só o professor | Scan marca sim quando bate com o portfólio |

## Firestore

Nenhuma leitura ou escrita nova. A parte A lida não vai ao banco até o envio, que já existia.

## Required reading

1. `docs/PROJECT_CONTEXT.md`
2. `src/app/api/correcao-final/ler/route.js`
3. `src/lib/provaFinal.js`
4. `src/app/correcao-final/page.jsx`

## Critérios de aceite

- [x] "Cultura" vira o código do conceito; "C-AXB" não vira nada; "França" sozinha não escolhe entre as duas
- [x] Parte A só devolve `true` no acerto
- [x] `node src/lib/provaFinal.test.mjs` passa
- [ ] Conferir um scan real na tela (depende da Groq e do horário da chave)

## Princípios da constitution aplicáveis

Segredo da chave continua no servidor. Nenhuma query nova.
