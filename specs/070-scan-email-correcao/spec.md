# Spec: Scan da prova por e-mail

| Campo | Valor |
|---|---|
| Slug | `070-scan-email-correcao` |
| Status | implementada |
| Firebase | nenhum |

## Problema / valor

A Kyocera não alcança a pasta SMB deste PC na rede do IFPB. O scan vai para uma caixa de e-mail. O watcher baixa o PDF para `C:\DHPB\scans\entrada` e segue o fluxo da spec 069 (tarja, Cloudinary, correção final).

## Atores

- [x] Admin principal

## Escopo negativo

Não altera pontuação, `df`, gabarito, chat, Firebase nem rotas do site. Não lê e-mail no Vercel. A senha fica só no `.env` local do watcher.

## As-is vs to-be

| Regra | No código hoje | Depois desta spec |
|---|---|---|
| Entrada do PDF | Pasta SMB | Pasta SMB ou anexo de e-mail com o ID da capa |
| E-mail sem ID | — | Ignorado, continua não lido |
| Anexo maior que 10 MB | — | Fica no e-mail, não entra na pasta |

## Firestore

Nenhuma leitura ou escrita nova. Quem grava o scan continua sendo a rota da spec 069.

## Required reading

1. `docs/PROJECT_CONTEXT.md`
2. `docs/CONSTITUTION.md`
3. `specs/069-scan-kyocera-correcao/spec.md`
4. `scripts/kyocera-watcher/watcher.js`
5. `scripts/kyocera-watcher/regras.js`

## Critérios de aceite

- [x] Anexo `{id}.pdf`, ou assunto com um único ID, cai em `entrada/{id}.pdf`
- [x] Outros e-mails não lidos permanecem não lidos
- [x] Cota Spark: nenhuma query nova
- [x] `node scripts/kyocera-watcher/check.js` imprime `check ok`
- [x] `docs/KYOCERA-SCAN.md` descreve o e-mail

## Princípios da constitution aplicáveis

Segredo IMAP só no PC. O PDF tarjado continua indo ao Cloudinary pelo watcher, sem passar pela função da Vercel.
