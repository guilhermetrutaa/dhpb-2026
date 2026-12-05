# Kyocera TASKalfa 6004i — scan da prova até a pasta

Leva um PDF de 7 páginas, com o ID da capa no nome do arquivo, para `C:\DHPB\scans\entrada`. O watcher deste PC tarja o nome e sobe o arquivo. Cópia, fax e toner ficam de fora.

Se a prova chega por pendrive, use `docs/PENDRIVE-SCAN.md`: o watcher de lá lê o ID do próprio PDF e renomeia sozinho. Este documento continua valendo para SMB e e-mail.

Fontes: Operation Guide da TASKalfa 6004i e Command Center RX User Guide da série 7004i/6004i. A 6004i envia pasta por SMBv3.

## 1. Pasta, usuário e IP do PC

1. Crie as pastas:
   - `C:\DHPB\scans\entrada` — só esta entra no compartilhamento
   - `C:\DHPB\scans\processando`
   - `C:\DHPB\scans\enviados` — original, com o nome da equipe; não compartilhe
   - `C:\DHPB\scans\falhas`
2. Crie um usuário local só para a impressora (Configurações → Contas → Outros usuários). Anote o nome e a senha. Não use a conta de administrador do dia a dia.
3. Clique com o botão direito em `entrada` → Propriedades → Compartilhamento → Compartilhamento avançado. Marque "Compartilhar esta pasta". Nome do compartilhamento: `entrada`. Permissões: o usuário da impressora com Alterar. Tire "Todos" se estiver com controle total.
4. Na aba Segurança, dê a esse usuário permissão de Modificar na pasta. Compartilhamento e Segurança são duas travas. As duas precisam deixar gravar.
5. Rede do Windows em Privada, não Pública. Descoberta de rede ligada.
6. IP de agora: no PowerShell, `ipconfig`. Use o IPv4 do adaptador que está na mesma rede da impressora (Wi-Fi ou Ethernet). O MAC está em `ipconfig /all`, linha "Endereço Físico".
7. IP fixo: no roteador, reserve esse MAC para sempre receber o mesmo IPv4 (reserva DHCP). Anote o número. Só fixe o IP na placa de rede se o roteador não tiver reserva — e escolha um endereço fora da faixa que o roteador distribui, para não haver dois donos do mesmo IP.

O caminho que a Kyocera usa é o nome do compartilhamento (`entrada`), não `C:\DHPB\scans\entrada`.

## 2. Command Center RX

1. No painel da 6004i: tecla Home → […] → Status / Report de rede, ou System Menu → Report → Status Page. Anote o IPv4 da impressora.
2. No navegador do PC, abra `https://<ip-da-impressora>`. O certificado é o da própria máquina: em Chrome, Avançado → Prosseguir.
3. Login com o administrador da impressora (não é o usuário do Windows). Sem esse login o livro de endereços não abre para edição.

## 3. Livro de endereços (SMB)

Address Book → Machine Address Book → Add.

| Campo | O que colocar |
|---|---|
| Name | `Provas DHPB` |
| Host Name | IPv4 do PC. Use o IP, não o nome do computador |
| Port Number | `445` |
| Path | `entrada` — só o nome do compartilhamento |
| Login User Name | `NOME-DO-PC\usuario` (o nome do computador, barra invertida, o usuário local) |
| Login Password | a senha desse usuário |

Test. A máquina tenta gravar na pasta. Se o teste passar, Submit.

No painel, cada equipe ainda exige o nome do arquivo: Enviar → Funções → File Name Entry. Digite só o ID da capa (cabe em 32 caracteres; o ID da capa tem 20). Deixe desligados Job No. e Date and Time. Se a data entrar no nome, o arquivo deixa de ser `{ID}.pdf` e vai para `falhas`.

Padrão da máquina, uma vez: Home → […] → System Menu → Function Settings → Function Defaults, nos itens de Send/Store:

- File Format: High Comp. PDF, Compression Ratio Priority (as 7 páginas precisam caber em 10 MB)
- File Separation: Off (ligado, a Kyocera parte a prova em vários arquivos)
- Color Selection: Grayscale ou Black & White
- Scan Resolution: 200×200 dpi
- PDF/A e criptografia: Off

## 4. Atalho na tela (One Touch)

O One Touch guarda o destino, não o nome da equipe. O formato PDF fica no padrão do passo anterior.

No painel: Home → […] → System Menu → Function Settings → One-Touch Key → Add/Edit One Touch Key. Escolha um número vazio → Add/Edit → nome `Provas DHPB` → o contato SMB criado acima → OK.

No Command Center RX o mesmo cadastro está em Address Book → One Touch Key.

Na hora da prova: Home → Send → a tecla Provas DHPB. Coloque as 7 folhas de uma equipe. Funções → File Name Entry = ID da capa. Inicie. A equipe seguinte é outro trabalho, com outro ID.

## 5. Calibrar a tarja

A tarja é a mesma para todas as provas: cobre o nome da equipe e deixa o ID visível. Na prova padrão ela fica na página 1.

1. Na raiz do projeto, rode `npm run scan:calibrar`. O navegador abre em `http://127.0.0.1:<porta>`.
2. Envie um PDF real de prova. O arquivo fica só neste PC, em `scripts/kyocera-watcher/.prova-teste.pdf`; nada é enviado ao site.
3. Navegue até a página que leva a tarja e arraste sobre o nome da equipe. Dá para marcar mais de um retângulo, um por linha ou por trecho.
4. Clique em **Ver prévia tarjada** e confira o resultado. Ajuste até o nome sumir e o ID continuar legível.
5. Clique em **Salvar máscara**. Isso grava `scripts/kyocera-watcher/mascara.json`, o arquivo que o watcher usa.
6. Se o layout ou o tamanho da página mudar, calibre de novo. A máscara guarda a página e as dimensões; PDF com tamanho diferente vai para `falhas`.

Para testar sem abrir o navegador no PowerShell: `$env:CALIBRAR_PORTA='4173'; $env:CALIBRAR_ABRIR='0'; npm run scan:calibrar`.

## 6. Teste e erros

Teste: um scan. O PDF aparece em `C:\DHPB\scans\entrada` com o nome do ID. Com `npm run scan:watch` rodando e a máscara já calibrada (`npm run scan:calibrar`), o original vai para `enviados` e o site recebe a cópia tarjada.

Códigos do manual (envio SMB):

| Código | O manual manda conferir |
|---|---|
| 1101 | Host Name. IP errado, PC desligado ou fora da rede da impressora |
| 1102 | Login User Name, Login Password, Host Name e Path. Usuário local entra como `NOME-DO-PC\usuario` |
| 1103 | Path e a permissão da pasta compartilhada. O usuário precisa poder gravar |

Fora da tabela, o que mais trava esta máquina:

- Firewall do Windows. Rede Privada. Permitir "Compartilhamento de Arquivo e Impressora", porta 445. Não desligue o firewall inteiro.
- SMB1. A 6004i fala SMBv3. Deixe o SMB1 do Windows desligado. Se alguma política da rede só aceita SMB1, o scan não entra; não ligue SMB1 para contornar.
- Path com `C:\` ou com barra no fim. O campo Path é só `entrada`.
- Nome do PC no Host Name, sem DNS. Troque pelo IPv4 reservado.
- Duas equipes no mesmo trabalho. Vira um PDF só, no ID da primeira. Comece outro scan para a próxima.

## 7. Pelo e-mail, quando o SMB não alcança o PC

A impressora manda o PDF para uma caixa. O mesmo `npm run scan:watch` baixa o anexo para `C:\DHPB\scans\entrada`. O nome do arquivo na Kyocera continua sendo só o ID da capa.

No `.env` do watcher (`scripts/kyocera-watcher/.env`):

```
IMAP_HOST=imap.gmail.com
IMAP_PORT=993
IMAP_USER=seu-email@gmail.com
IMAP_PASS=senha-de-app
```

Gmail: ative IMAP nas configurações da caixa. Em Segurança da conta Google, com verificação em duas etapas ligada, crie uma senha de app e use essa senha em `IMAP_PASS`. A senha normal da conta não entra.

Na Kyocera: Enviar → E-mail → o mesmo endereço de `IMAP_USER`. Funções → File Name Entry = ID da capa. Job No. e Date and Time ficam desligados.

E-mail sem esse ID fica não lido e o script não mexe nele. Anexo acima de 10 MB também fica na caixa. O watcher olha a caixa a cada 20 segundos, só mensagens não lidas dos últimos 2 dias.
