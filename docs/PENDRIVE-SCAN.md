# Pendrive da prova final — ler ID, renomear, tarjar e subir

O watcher do pendrive faz o caminho completo, sem digitar ID na mão:

```text
pendrive
  FINAL_DHPB/SALA1..SALA12/*.pdf
  SALA1..SALA12/*.pdf
        │
        ▼
  espera o PDF estabilizar
  lê o ID no cabeçalho do próprio PDF
  confere se a equipe é finalista e se a sala bate
  renomeia para {ID}.pdf no pendrive
  aplica a tarja da página 1
        │
        ├──► Cloudinary: só o PDF tarjado
        └──► Firestore: correcoes/final/scans/{ID}
                    │
                    ▼
            /correcao-final mostra o PDF tarjado
```

O original fica no pendrive, renomeado, e uma cópia vai para
`C:\DHPB\scans\pendrive\processados\SALA{n}\{ID}.pdf`.

## Custo

Zero a mais. A leitura do ID usa a camada de texto do PDF, que já vem no
arquivo, com `pdfjs-dist` rodando no PC. Não chama IA, não manda o PDF para
fora e não precisa de serviço novo. O upload usa o Cloudinary e o Firestore
que o site já tem.

## O que precisa estar pronto

1. A máscara calibrada: `npm run scan:calibrar` e **Salvar máscara**.
   O arquivo fica em `scripts/kyocera-watcher/mascara.json`.
2. O site acessível. Em desenvolvimento, `npm run dev`; em produção, a URL
   publicada. O watcher chama as rotas do site para validar e assinar.
3. O `.env` do watcher (`scripts/kyocera-watcher/.env`) com:
   - `SITE_URL` — por exemplo `http://localhost:3000/` ou a URL de produção
   - `SCAN_INGEST_KEY` — a mesma chave do servidor
   - opcional: `PASTA_PENDRIVE` — por exemplo `E:\`
   - opcional: `PASTA_DADOS` — padrão `C:\DHPB\scans\pendrive`

Sem `PASTA_PENDRIVE`, o watcher procura `FINAL_DHPB` ou `SALA1` nas unidades
`D:` até `Z:`.

## Como rodar

Na raiz do projeto:

```powershell
npm run scan:pendrive
```

Deixe o terminal aberto. Ele vigia o pendrive a cada 5 segundos. Também é
possível rodar uma vez e sair:

```powershell
npm run scan:pendrive -- --once
```

Para conferir sem renomear, sem subir e sem registrar:

```powershell
npm run scan:pendrive -- --once --dry-run
```

As prévias tarjadas ficam em `C:\DHPB\scans\pendrive\previas\{ID}.pdf`.

Para apontar para uma pasta específica (útil em teste):

```powershell
npm run scan:pendrive -- --once --pasta "E:\FINAL_DHPB"
```

## Estrutura aceita no pendrive

O watcher olha um nível de pastas:

```text
E:\
  FINAL_DHPB\
    SALA1\*.pdf
    SALA2\*.pdf
    ...
    SALA12\*.pdf
    *.pdf            (PDF solto: não confere a sala)
  SALA1\*.pdf
  SALA2\*.pdf
  ...
  SALA12\*.pdf
```

Cada PDF tem de ser uma prova inteira de uma equipe. O watcher não junta,
não divide e não altera o original.

## Como o ID é lido

1. Se o nome do arquivo já for `{ID}.pdf`, esse ID manda. É o override manual.
2. Senão, o watcher lê o cabeçalho de todas as páginas e procura o ID junto
   do rótulo `ID`. A prova padrão repete `ID ... SALA ...` no alto das páginas
   2 a 7, então o ID é encontrado mesmo quando a página 1 não o traz.
3. O ID lido tem de estar na lista de equipes com `aprovadoAte = fase_final`.
   Se não estiver, o arquivo não sobe.

PDF que é só imagem, sem camada de texto, lê a linha do topo (o código entre
`ID` e `SALA`) com o RapidOCR. Se essa leitura não trouxer um código, tenta o OCR
do Windows e, ainda vazio, a mesma faixa vai para o Gemini e, sem crédito, para o Groq. O ID lido precisa ser de uma finalista. Se a leitura não
fechar, renomeie o arquivo para `{ID}.pdf` e rode de novo.

O vigilante só sobe o PDF. Os adesivos, o artista e a obra são lidos quando o
professor abre a prova e clica em Ler PDF.

## Validações antes do upload

| Regra | Onde |
|---|---|
| ID existe e é finalista | Watcher e rotas do servidor |
| `salaFinal.numero` bate com a pasta `SALA{n}` | Watcher e rotas do servidor |
| PDF tem `%PDF-` e `%%EOF` | Watcher |
| Máscara válida para o tamanho da página | Watcher |
| PDF tarjado tem até 10 MB | Watcher e servidor |
| Só o tarjado vai ao Cloudinary | Watcher |

As rotas `POST /api/correcao-final/scans/assinatura` e
`POST /api/correcao-final/scans` conferem a equipe de novo no Firestore. A
lista de finalistas vem de `GET /api/correcao-final/scans/equipes`, todas
com `x-api-key`.

## Relatório

Depois de cada ciclo:

- `C:\DHPB\scans\pendrive\relatorio.html`
- `C:\DHPB\scans\pendrive\relatorio.csv`

Status:

| Status | Significado |
|---|---|
| `enviado` | PDF tarjado subiu e o Firestore foi atualizado |
| `previa` | Rodou com `--dry-run`; nada subiu |
| `ignorado` | Mesmo arquivo já tinha subido (ledger do pendrive) |
| `falha` | Veja o código na coluna seguinte |

## Códigos de falha

| Código | O que fazer |
|---|---|
| `id_nao_lido` | A faixa do topo não fechou um ID; renomeie para `{ID}.pdf` |
| `equipe_desconhecida` | O ID lido não é de equipe finalista |
| `nao_finalista` | O ID do nome do arquivo não está na final |
| `sala_divergente` | O PDF está em `SALA{n}`, mas a equipe é de outra sala |
| `id_conflitante` | O PDF tem mais de um ID finalista no cabeçalho |
| `mascara_ausente` | Rode `npm run scan:calibrar` e salve a máscara |
| `pdf_incompleto` | O arquivo ainda está sendo copiado ou veio truncado |
| `pdf_invalido` | Não começa com `%PDF-` |
| `pdf_ilegivel` | O PDF está corrompido |
| `acima_10mb` | O tarjado passou de 10 MB; escaneie em 200 dpi |
| `tarja_falhou` | A máscara não bate com o tamanho da página |
| `rede`, `assinatura`, `upload`, `confirmacao` | Falha de rede ou do servidor; o watcher tenta de novo |

Falhas permanentes não são repetidas a cada ciclo. Se o arquivo mudar, ele
entra de novo. Falhas de rede são repetidas a cada 30 segundos.

## Rodar de novo sem duplicar

O watcher grava `.dhpb-enviados.json` na raiz do pendrive com o ID, o tamanho
e a data de modificação de cada PDF já enviado. Se o mesmo arquivo aparecer
de novo, ele é ignorado. Se o arquivo mudar, ele sobe de novo e substitui o
scan anterior daquela equipe.

Para forçar o reenvio de tudo, apague o `.dhpb-enviados.json` do pendrive.

## O fluxo antigo continua

`npm run scan:watch` (Kyocera/SMB ou e-mail) continua funcionando. Ele ainda
exige o nome `{ID}.pdf` e usa a mesma máscara. O fluxo do pendrive é separado
e pode ser validado sem desligar o antigo.
