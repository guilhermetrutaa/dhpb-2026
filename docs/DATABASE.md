# DHPB 2026 — Database Schema & Operations

Este documento mapeia todas as coleções, subcoleções, modelos de dados e operações do Firestore nos dois projetos Firebase da aplicação.

---

## 1. Topologia dos Bancos de Dados

O DHPB utiliza **duas instâncias separadas do Google Cloud Firestore**:
1. **Instância Principal (`dhpb-main` / `NEXT_PUBLIC_FIREBASE_*`):** Dados acadêmicos, participantes, equipes, provas e resultados.
2. **Instância de Suporte (`dhpb-suporte` / `NEXT_PUBLIC_SUPPORT_FIREBASE_*`):** Tickets de atendimento, mensagens e respostas automáticas.

---

## 2. Esquema do Banco Principal

### 2.1. Coleção `users`
Documento: `users/{uid}` (Criado no cadastro pelo Firebase Auth, ou pelo admin em `POST /api/admin/auth/create-user`)

| Campo | Tipo | Descrição |
|---|---|---|
| `nome` | string | Primeiro nome do usuário |
| `sobrenome` | string | Sobrenome do usuário |
| `email` | string | E-mail da conta |
| `tipo` | string | `'estudante'`, `'professor'` ou `'corretor'` (spec 044 — comissão da fase 4, criada em `/correcao`) |
| `nomeCompleto` | string (opcional) | Nome completo como digitado. Spec 044: é o campo que casa a conta com um dos 7 corretores |
| `avatar` | string | Nome do arquivo SVG do avatar (ex: `'avatar.svg'` ou `'joaopessoa.svg'`) |
| `createdAt` | string (ISO) | Data de criação da conta |
| `documentoURL` | string (opcional) | URL do comprovante de vínculo no Cloudinary (apenas professores) |
| `documentoPublicId` | string (opcional) | Public ID do Cloudinary para futuro cleanup |
| `documentoResourceType` | string (opcional) | `'image'` ou `'raw'` (PDF) |
| `documentoStatus` | string (opcional) | `'pendente'`, `'aprovado'` ou `'recusado'` |
| `documentoTipo` | string (opcional) | `'contracheque'`, `'termo_posse'`, `'carteira_trabalho'`, etc. |
| `documentoRecusadoMotivo`| string (opcional) | Motivo da recusa preenchido pelo administrador |

#### Subcoleção `users/{uid}/questionarios/{edicaoId}`
* Guarda as respostas do Questionário Socioeconômico e Cultural individual do participante na edição informada.

#### Subcoleção `users/{uid}/participacoes/{edicaoId}`
* Guarda o vínculo do usuário com equipes daquela edição: `{ equipeId: string, papel: string }`.

---

### 2.2. Coleção `edicoes`
Documento: `edicoes/{edicaoId}`

| Campo | Tipo | Descrição |
|---|---|---|
| `nome` | string | Nome da edição (ex: `"4º DHPB - 2026"`) |
| `status` | string | Status geral da edição (ex: `"ativa"`) |
| `manualFinalistaUrl` | string (opcional) | Spec 050: URL do PDF do manual do finalista (Cloudinary), enviado em `/admin/final` |
| `autorizacaoViagemUrl` | string (opcional) | Spec 051: URL do Word de autorização de viagem (Cloudinary), enviado em `/admin/final`. A Sala de Equipe mostra o download só com `presencaFinalConfirmada` |
| `resultadoFinalPublicado` | boolean (opcional) | Spec 050: só `true` libera o encaminhamento (FINALISTA / não classificado) na Sala de Equipe. Ausente ou `false` = ninguém vê, mesmo com a Fase 4 `finalizada` |
| `salasFinalPlano` | object (opcional) | Spec 064: `{ medio, fundamental }`, quantas salas cada grupo usa. A soma é no máximo 12 |
| `notaFinalLiberada` | boolean (opcional) | Admin em `/admin/final`: se a Sala de Equipe mostra a prova no Df |
| `notasSala` | map (opcional) | Spec 073: `{ [equipeId]: number }` notas da final lançadas em `/admin/notas-final` (tempo real). Não altera `df` |
| `createdAt` | string (ISO) | Timestamp de criação |

#### Subcoleção `edicoes/{edicaoId}/fases/{faseId}`
Documento representativo da Fase da Olimpíada (mantido leve):

| Campo | Tipo | Descrição |
|---|---|---|
| `nome` | string | Nome da fase (ex: `"1ª Fase Online"`) |
| `dataInicio` | string (ISO/date) | Data de abertura da fase |
| `dataFim` | string (ISO/date) | Data de encerramento da fase |
| `status` | string | `'pendente'`, `'aberta'`, `'finalizada'`, `'correcao'` |
| `peso` | number | Peso da fase no $d_i$ (oficiais 4º DHPB: 1, 2, 4, 8, 16) |
| `notaMaxima` | number | Teto da nota bruta $n_i$ (100). Não divide o $d_i$ |
| `notaCorte` | number (opcional) | Spec 050: menor nota da equipe classificada ao avançar desta fase (estilo SISU). Gravada por `/admin/ranking` ao confirmar a transição. `ni` nas fases 1→2 e 2→3; `df` nas fases 3→4 e 4→final. **Não exibida** na Sala de Equipe (coluna removida) |
| `provaPdfUrl` | string (opcional) | Link do caderno de prova em PDF |
| `gabaritoPdfUrl` | string (opcional) | Link do gabarito em PDF |
| `questoesIndex` | array | Lista leve com `[{ id: string, numero: number }]` para paginação rápida |
| `tarefa` | object (opcional) | `{ titulo: string, pontuacao: number }` |
| `tarefaUrl` | string (opcional) | Path interno da atividade (ex: `/tarefas/migalhas-flavio-tavares`) |
| `questoes` | array (legado) | Array espelhado de questões mantido para retrocompatibilidade |

#### Subcoleção `edicoes/{edicaoId}/fases/{faseId}/questoes/{questaoId}`
Documento individual com o conteúdo completo de cada questão:

| Campo | Tipo | Descrição |
|---|---|---|
| `numero` | number | Número ordinal da questão na prova da edição (contínuo entre fases; não reinicia em 1) |
| `instrucao` | string (HTML) | Enunciado e instruções da questão |
| `comentario` | string (HTML) | Gabarito comentado para fase de correção |
| `alternativas` | array | Lista de alternativas: `[{ letra: "A", texto: string, peso: number }]` |
| `documentos` | array | Fontes históricas associadas: `[{ titulo, subtitulo, origem, creditos, blocos: [{ tipo: 'texto'|'imagem'|'video'|'pdf'|'musica', conteudo: string }] }]` |
| `createdAt` / `updatedAt` | string (ISO) | Datas de auditoria |

---

### 2.3. Coleção `equipes`
Documento: `equipes/{equipeId}`

| Campo | Tipo | Descrição |
|---|---|---|
| `edicaoId` | string | ID da edição correspondente |
| `nome` | string | Nome visível da equipe |
| `nomeLower` | string | Nome em minúsculo (usado para checagem rigorosa de duplicidade) |
| `nomeNormalized` | string | Nome sem acentos e caracteres especiais |
| `escola` | string | Nome da instituição de ensino |
| `escolaId` | string | Código INEP da escola |
| `tipoEscola` | string | `'municipal'`, `'estadual'`, `'federal'`, `'particular'`, `'publica'` |
| `modalidade` | string | `'fundamental'`, `'medio'`, `'eja'`, `'eja_fundamental'`, `'eja_medio'` |
| `criadorUid` | string | UID do criador da equipe |
| `criadorNome` | string | Nome completo do criador |
| `criadorEmail` | string | E-mail do criador |
| `membros` | array | Lista de membros: `[{ uid, nome, email, papel, status: 'ativo' }]` |
| `orientadorUids` | array | Array de UIDs dos orientadores (para queries com `array-contains`) |
| `df` | number | Desempenho Final consolidado da equipe ($\sum n_i \times \text{peso}_i$, máximo 3100) |
| `aprovadoAte` | string (opcional) | Qual fase a equipe está liberada (ex: `'fase1'`, `'fase2'`, `'fase3'`, `'fase4'`) |
| `questionarioEquipe` | object (opcional) | Respostas do questionário coletivo da equipe |
| `presencaFinalConfirmada` | boolean (opcional) | Spec 050: equipe finalista confirmou presença na final (gravado por membro ativo na Sala de Equipe). Spec 055: o botão fecha em 11/11/2026 às 23:59, horário de Fortaleza |
| `presencaFinalConfirmadaEm` | string (ISO) (opcional) | Spec 050: momento da confirmação de presença |
| `presencaFinalConfirmadaPor` | string (opcional) | Spec 050: e-mail do membro que confirmou a presença |
| `convocacaoExtra` | boolean (opcional) | Spec 056: equipe colocada na final pelo admin. O botão de presença abre em 13/11/2026 às 8:00 (Fortaleza). A camisa só aparece depois da confirmação |
| `tamanhosCamisa` | object (opcional) | Spec 053: envio único após `presencaFinalConfirmada`, visível a partir de 12/11/2026 00:00 (Fortaleza). `{ membros: [{ uid, nome, papel, tamanho: 'P'\|'M'\|'G'\|'GG' }], respondidoPor, respondidoPorNome, respondidoEm }`. O professor orientador grava o tamanho só na primeira equipe (spec 055) |
| `salaFinal` | object (opcional) | Spec 064: `{ numero, grupo: 'medio'\|'fundamental', manual }`. Médio ocupa as salas 1..x; fundamental, x+1..x+y |
| `notaProvaFinal` | number (opcional) | Spec 064: nota 0–100 da prova presencial, gravada só no encerramento |
| `diProvaFinal` | number (opcional) | Spec 064: `notaProvaFinal × 16`, somado ao `df`. `calcularEquipe` preserva esse valor |
| `premiacao` | string (opcional) | `'ouro'`, `'prata'`, `'bronze'` ou `'cristal'`. Spec 064 grava pela colocação; a tela de medalhas ainda pode alterar à mão |
| `ultimoNomeEditadoEm` | string (ISO) | Timestamp da última alteração de nome (cooldown de 25 dias) |
| `createdAt` | string (ISO) | Data de criação |

#### Subcoleção `equipes/{equipeId}/respostas/{questaoId}`
| Campo | Tipo | Descrição |
|---|---|---|
| `alternativa` | string | Alternativa selecionada (ex: `'A'`, `'B'`) |
| `status` | string | `'rascunho'` ou `'entregue'` |
| `peso` | number | Pontuação obtida com a alternativa |
| `faseId` | string | ID da fase |
| `numero` | number | Número da questão |
| `atualizadoEm` | string/timestamp | Momento da gravação |
| `atualizadoPor` | string | Nome ou e-mail do integrante que gravou |

Aba Respostas de `/admin/firestore` (spec 027): o admin busca a equipe pelo nome, lê `equipes/{equipeId}/respostas` (`limit(80)`) agrupado pelas fases da edição e pode editar/excluir. Override de `entregue` só nesse painel; dual-write (subcoleção + `equipes.respostas` + `pontuacoes` + `df`) obrigatório. Excluir remove o documento e o campo do mapa — a equipe pode reenviar.

Documento de tarefa interativa: `equipes/{equipeId}/respostas/tarefa_{faseId}` (espelho legado também em `equipes.respostas.tarefa` e `equipes.respostas.tarefa_{faseId}`).

| Campo | Tipo | Descrição |
|---|---|---|
| `tipo` | string | `'tarefa'` |
| `status` | string | `'rascunho'` ou `'entregue'` |
| `peso` | number | Pontos da tarefa nesta entrega (`pontosTarefa`, acertos até `fase.tarefa.pontuacao`) |
| `faseId` | string | ID da fase |
| `associacoes` | object | Mapa `{ "1": "O", "2": "T", ... }` número → letra (tarefa recortes) |
| `imagens` | object (opcional) | Spec 030: mapa `{ "1": { ano, lat, lng, status: 'rascunho' }, ... }` da tarefa Viagem no Tempo |
| `prateleiras` | object (opcional) | Spec 031: `{ "1": [id, …], "2": [id, …], "3": [id, …] }` da tarefa Charadas (capacidades 7 / 7 / 6) |
| `enigmas` | object (opcional) | Spec 037: `{ "e01": { valor: 1 \| 2 }, … }` — caminho escolhido. **Não existe gabarito**: as duas alternativas são legítimas e valem 1 ou 2 pontos. Só os 10 enigmas abertos pontuam (máx. 20) |
| `sorteio` | string | Spec 037: semente da ordem das alternativas no DVD. Vem do rascunho; sem ele deriva do `equipeId`. Garante que cada equipe veja o par 1/2 em lados diferentes |
| `pontosResolucao` | number | Spec 037: etapa 1 — soma dos valores escolhidos (0 a 20) |
| `pontosEstante` | number | Spec 037: etapa 2 — slots na posição certa (0 a 20). A nota é a média simples das duas etapas |
| `recorte13Bonificado` | boolean (opcional) | Spec 028: crédito admin de +1 no recorte 13; impede segundo clique |
| `imagem2AnoBonificado` | boolean (opcional) | Spec 039: crédito admin de +1,00 por erro de gabarito na data da imagem 2 da Viagem no Tempo; impede segundo clique |
| `imagem7LocalBonificado` | boolean (opcional) | Spec 039: crédito admin de +1,00 por erro de gabarito no local da imagem 7 da Viagem no Tempo; impede segundo clique |
| `design` | string (opcional) | Spec 042: tema do Portfólio Artístico (`rosa` \| `verde` \| `azul` \| `bege`) |
| `portfolio` | object (opcional) | Spec 042: textos (`titulo`, `legenda1`, `nomeArtista`, `trajetoria`, `tituloObra2`, `link2`, `legenda2`, `apresentacao`, `tituloObra3`, `link3`, `legenda3`, `analise`, `reflexao`, `creditos`, `referencias`) e imagens (`capa`, `img1`, `img2`, `img3`, `imgEquipe`: `{ url, publicId }` do Cloudinary em `dhpb/portfolios/{equipeId}`). Na entrega grava `peso: 0`; a nota da banca substitui esse `peso` (spec 044) |
| `corrigidoEm` | string (ISO) (opcional) | Spec 044: momento em que o veredito da banca foi fechado |
| `corrigidoPor` | string (opcional) | Spec 044: corretor que fechou o veredito |
| `atualizadoEm` | string (ISO) | Momento da gravação |
| `atualizadoPor` | string | Nome ou e-mail do integrante que gravou |

#### Subcoleção `equipes/{equipeId}/pontuacoes/{faseId}`
| Campo | Tipo | Descrição |
|---|---|---|
| `ni` | number | Nota bruta da equipe na fase (soma dos pesos das questões entregues) |
| `di` | number | Desempenho da fase: $n_i \times \text{peso}$ |

---

### 2.4. Coleção `membro-index`
Documento: `membro-index/{base64(email)_edicaoId}`
* **Finalidade:** Trava atômica de unicidade no Firestore. Garante que um estudante não possa ingressar em duas equipes na mesma edição simultaneamente.
* Payload gravado por `criar-equipe` e pelo admin (`/admin/firestore`, spec 022): `{ equipeId, papel, uid }`. A chave canônica usa e-mail **lowercased**; exclusão/troca também tenta a chave sem lowercase (inconsistência legada).
* Professor orientador em várias equipes: o index 1:1 **não** é sobrescrito ao adicionar outra equipe (spec 015 / 022).

---

### 2.5. Coleção `correcoes` (spec 044, revisada na 046)
Banco **principal**. Guarda a correção da tarefa Portfólio Artístico (fase 4). Criada pela página `/correcao`; o admin gera a distribuição em `/admin/dashboard` (aba Equipes → "Simular distribuição da correção").

| Caminho | Campos | Descrição |
|---|---|---|
| `correcoes/fase4/distribuicao/atual` | `versao`, `atribuido` (`{ [equipeId]: [corretorId, …] }`), `carga` (`{ [corretorId]: n }`), `geradoEm` | Doc único. 2 corretores por equipe; 3 quando houve 3ª correção. Idempotente: regerar sobrescreve `atribuido` |
| `correcoes/fase4/correcoes/{equipeId}` | `rubrica` (`banners-2026-10`), `equipeId`, `enviados` (array de `corretorId` que já enviaram), `notas` (`{ [corretorId]: 0–100 }`), `criteriosPorCorretor` (`{ [corretorId]: { [criterioId]: nivel } }`), `zeradosPorCorretor` (`{ [corretorId]: [criterioId] }`), `autorUid` (email da conta do **último** envio), `atualizadoEm` | **Um doc por equipe**, não por corretor. Doc com outra `rubrica`, ou sem o campo, é ignorado (spec 047). Escrito por `runTransaction` com `mesclarCorrecao` e `set` **sem merge** (o doc inteiro), porque o merge do Firestore soma mapas mas **substitui arrays** — era por isso que `enviados` e os 47 critérios eram sobrescritos a cada envio e o segundo corretor apagava o registro do primeiro. A query da aba (`where('enviados','array-contains', corretorId)` + `limit`) é só cache de exibição; o fechamento do veredito lê o doc inteiro dentro da transação, senão o 2º corretor não enxerga a nota do 1º e o par nunca fecha. Doc sem `criteriosPorCorretor` é resquitado da spec 044 (só teste) e reescrito do zero |
| `correcoes/fase4/vereditos/{equipeId}` | `rubrica` (`banners-2026-10`), `status` (`aguardando-par` \| `aguardando-terceira` \| `fechado`), `atribuido`, `terceira`, `terceiraNome`, `divergencia`, `notas` (`[{ corretorId, nota }]`), `notaFinal`, `delta`, `atualizadoEm` | Resultado da banca, decidido por `decidirVeredito` (função pura). Veredito de outra rubrica é ignorado. `notaFinal` é a nota gravada no `peso` da resposta |

Leituras da `/correcao`: 1 `onSnapshot` da distribuição (documento único, para o 3º corretor nomeado ver a fila sem F5), 1 `getDoc` por equipe da fila e 1 query filtrada das correções. Sem full scan, sem `collectionGroup` e sem listener de coleção.

Escritas: 1 transação por envio (`salvarCorrecao`), 1 `setDoc` por veredito e, quando fecha, 1 transação em `equipes/{id}` (`gravarNota`, spec 044). O rascunho fica no `localStorage` (`correcao-rascunho:{equipeId}:{corretorId}`) e não vai ao banco até o clique em "Enviar".

Conta do corretor: `users/{uid}` com `tipo: 'corretor'`, `nomeCompleto` e `email`. `nomeCompleto` é o que casa o acesso com um dos 7 corretores (`identificarCorretor` na página) e **é a aba**: o professor só vê e só escreve o que é dele (spec 046). A sessão revalida no Firebase Auth, não confia em `localStorage`.

#### Prova final presencial (specs 065 e 067)

| Caminho | Campos | Descrição |
|---|---|---|
| `correcoes/final/correcoes/{equipeId}` | `equipeId`, `rubrica` (`prova-final-2026`), `porCorretor.{id}.q1` e `porCorretor.{id}.q2` (os mesmos campos de antes, mais `q2.itemB`), `atualizadoEm` | Um doc por equipe. Cada professor grava a própria entrada. `q1.leitura` usa posições `1`…`16` e `A1`…`A12` |
| `correcoes/final/vereditos/{equipeId}` | `equipeId`, `rubrica`, `status` (`aguardando-par` \| `aguardando-terceira` \| `fechado` \| `sala-sem-banca`), `notaFinal` (0–100 ou `null`), `terceira` (id do 3º professor ou `null`), `sala`, `atualizadoEm` | `fechado` quando os dois da dupla enviaram Q1 e Q2. Se o item B diverge 20 ou mais, espera o terceiro e a nota é a média entre a maior das duas e a terceira. Lido pelo "Encerrar correção" (`notaDoVeredito` só aceita `fechado`) |

Escrita: 1 `runTransaction` por envio em `/correcao-final` (os dois docs, `set` sem merge, com `q1` e `q2` preservados; com veredito fechado e pesos online = 15, também `equipes/{id}.notaProvaFinal`, `.diProvaFinal` e `.df` via `planoEncerrar`). `edicoes/{id}.notaFinalLiberada` (boolean, admin em `/admin/final`) controla se a `sala-de-equipe` mostra a prova no Df e o certificado de medalha. Leitura: `getDoc` da equipe e do veredito pelo ID da capa. Duas queries `where('q1.corretorId','==',id)` e `where('q2.corretorId','==',id)`, cada uma com `limit(300)`, para a coluna "Corrigidas por mim". Rascunho no `localStorage` (`correcao-final-rascunho:…` na Q1, `correcao-final-q2:…` na Q2). Os códigos dos adesivos e o gabarito não ficam no Firestore: estão em `src/app/api/correcao-final/chave.js` (só servidor). A rubrica da Q2 está em `src/lib/criteriosFinal.js`.

#### Scan da prova (specs 069 e 071)

| Caminho | Campos | Descrição |
|---|---|---|
| `correcoes/final/scans/{equipeId}` | `equipeId`, `publicId`, `bytes`, `recebidoEm`, `adesivos`, `parteA` | Um doc por equipe. O PDF (tarjado, só o nome da página 1) fica no Cloudinary em `publicId`. `adesivos` é o JSON dos códigos `N-`/`C-` lidos no PC, na ordem da prova. `parteA` é o JSON `{ artista, obra }` lido no cabeçalho da questão 2. Escrito por PATCH REST com `MAIN_SERVICE_ACCOUNT` a partir de `POST /api/correcao-final/scans`. Leitura só no `GET` da mesma rota, também pela service account, quando o corretor abre aquele ID. Sem query de coleção. Não entra em `df`. |

O watcher do pendrive (spec 071) lê `GET /api/correcao-final/scans/equipes`, uma query filtrada em `equipes` com `where('aprovadoAte','==','fase_final')`, `limit(500)`, pela service account. As rotas de assinatura e de confirmação releem `equipes/{equipeId}` para conferir finalista e `salaFinal.numero`. Nenhum write novo em `equipes`.

---

## 3. Esquema do Banco de Suporte

### 3.1. Coleção `chamados`
Documento: `chamados/{chamadoId}`

| Campo | Tipo | Descrição |
|---|---|---|
| `uid` | string | UID do usuário que abriu o chat |
| `nome` | string | Nome do participante |
| `email` | string | E-mail do participante |
| `status` | string | `'novo'`, `'aguardando_atendente'`, `'em_atendimento'`, `'aguardando_usuario'`, `'resolvido'`, `'arquivado'` |
| `categoria` | string | `'inscricao'`, `'regulamento'`, `'equipes'`, `'fases'`, `'acesso'`, `'certificados'`, `'tecnico'`, `'outros'` |
| `prioridade` | string | `'baixa'`, `'media'`, `'alta'` |
| `atendente` | string (opcional) | Nome do atendente responsável |
| `resumo` | string (opcional) | Resumo gerado pela IA no momento da transferência |
| `criadoEm` | timestamp | Momento da abertura |
| `atualizadoEm` | timestamp | Última mensagem |
| `finalizadoEm` | timestamp (opcional)| Momento do encerramento |
| `avaliacaoCSAT` | object (opcional) | `{ nota: 0-5, justificativa: string, data: timestamp }` |
| `telegramPrivadoMsgIds`| array (opcional) | IDs de mensagens enviadas para limpeza |

#### Subcoleção `chamados/{chamadoId}/mensagens/{msgId}`
| Campo | Tipo | Descrição |
|---|---|---|
| `autor` | string | `'usuario'`, `'ia'` ou `'admin'` |
| `texto` | string | Conteúdo textual da mensagem |
| `timestamp` | timestamp | Hora do envio |
| `imagemUrl` | string (opcional) | Anexo enviado via Cloudinary de suporte |

### 3.2. Coleção `respostas_rapidas`
Documento: `respostas_rapidas/{id}`
* Base de conhecimento de FAQs e atalhos rápidos dos atendentes humanos: `{ titulo, texto, categoria, sugestao, pergunta }`.
