# DHPB 2026 — Regras de Negócio do Sistema

Este documento consolida as regras de negócio identificadas no código-fonte, separadas rigorosamente por nível de confirmação.

---

## 1. Regras Confirmadas pelo Código

### 1.1. Formação e Composição de Equipes
* **Composição Obrigatória:** Uma equipe completa é formada por **4 membros**:
  * 1 Professor Orientador (conta tipo `professor` com comprovante aprovado).
  * 1 Estudante Responsável (criador ou indicado na equipe).
  * 2 Estudantes Ajudantes.
* **Acesso à Sala de Equipe:** o botão aparece com **4 ou mais** membros ativos (equipes com 5 no array também entram). `/sala-de-equipe` e `/questao` só exigem o usuário como membro ativo.
* **Restrição de Instituição e Nível:** Os estudantes da equipe devem pertencer à mesma escola e à mesma modalidade/nível de ensino (`fundamental` ou `medio`).
* **Unicidade de Estudantes:** Um estudante só pode participar de **uma única equipe** por edição. Essa regra é garantida no código pela coleção `membro-index` via chave `base64(email)_edicaoId`.
* **Multi-Orientação de Professores:** Um professor pode orientar e criar **múltiplas equipes** na mesma edição.
* **Alteração de Nome da Equipe:**
  * Permitida apenas para o Professor Orientador ou Estudante Responsável.
  * Sujeita a um **cooldown de 25 dias** (`ultimoNomeEditadoEm`).
  * Bloqueada se qualquer fase da edição já tiver sido iniciada (status diferente de `pendente`).
  * Verificação rigorosa contra duplicidade usando `nomeLower`.

### 1.2. Questionários Obrigatórios
* **Questionário Individual (Socioeconômico):**
  * Modal exibido na primeira tentativa de acesso a uma edição em `/home` ou `/home-professor`.
  * Salvo em `users/{uid}/questionarios/{edicaoId}`.
  * O preenchimento é pré-requisito mandatório para criar ou entrar em equipes.
* **Questionário da Equipe:**
  * Modal exibido na Sala de Equipe (`/sala-de-equipe`) após a equipe estar completa.
  * Salvo em `equipes/{equipeId}.questionarioEquipe`.
  * Precisa ser respondido apenas uma vez por qualquer um dos membros ativos.

### 1.3. Fases e Provas Online
* **Estrutura da Competição:** 4 Fases Online + 1 Fase Final Presencial.
* **Bloqueio de Acesso à Prova:**
  * Acesso liberado apenas se a fase estiver com status `aberta` ou `correcao`.
  * A equipe deve estar aprovada/liberada para aquela fase (`aprovadoAte`).
* **Regras de Questões:**
  * O `numero` é da prova inteira e não reinicia em 1 a cada fase (fase 1: 1–9 com a tarefa; fase 2: 10–17; e assim por diante). O admin digita o número à mão; não há teto 1–10.
  * Cada questão possui alternativas com pesos distintos.
  * **Rascunho:** Pode ser salvo com trava temporal de 60 segundos (`rascunhoBloqueado`).
  * **Entrega Definitiva:** Ao clicar em "Entregar questão", a resposta é travada permanentemente. Não é permitido alterar a alternativa após a entrega. Exceção admin (spec 027): a aba Respostas de `/admin/firestore` pode editar ou excluir `entregue`, recalculando `ni`/`di`/`df`; exclusão reabre a questão/tarefa para a equipe.
  * **Anti-Concorrência:** Transação atômica (`runTransaction`) impede que dois alunos entreguem a mesma questão quase simultaneamente e dupliquem a pontuação.

### 1.4. Sistema de Pontuação e Ranqueamento (Fórmula $Df$)
* **Nota bruta da fase ($N_i$):** 0 a 100 (`notaMaxima` é o teto, não o divisor do $d_i$). Fases 1–3: até 80 nas questões (itens 0 / 2 / 8 / 10) + até 20 na tarefa.
* **Cálculo do desempenho da fase ($d_i$):** $d_i = n_i \times peso_i$. Pesos oficiais: 1, 2, 4, 8, 16. Valores arredondados na 2ª casa decimal.
* **Desempenho Final ($Df$):** soma dos $d_i$, máximo 3100.
* **Correção de cadastro (spec 025):** se alternativas foram gravadas na escala antiga (0/1/4/5), o admin corrige as questões no console para 0/2/8/10 e depois simula/confirma o recálculo na aba Equipes do dashboard. Só respostas `entregue` entram; a tarefa não é dobrada. Entregas novas já usam o `peso` cadastrado na alternativa.
* **Crédito recorte 13 (spec 028):** gabarito do recorte 13 da tarefa Flávio Tavares ficou errado após o fechamento da 1ª fase. O admin simula/confirma na aba Equipes +1 só em equipes completas (4+) que já entregaram e erraram o item; quem acertou não ganha extra. Gabarito no código não muda. Idempotente (`recorte13Bonificado`).
* **Crédito Viagem no Tempo (spec 039):** o gabarito da fase 2 saiu errado na data da imagem 2 (Teatro Minerva) e no local da imagem 7 (Praia Bela). O admin simula/confirma na aba Equipes +1,00 por item, para quem fez 0,00 naquele componente (0,25/0,50/0,75/1,00 não entram). Só equipes completas (4+) com a tarefa `entregue`; o outro componente da imagem não interfere, então uma equipe pode receber 2,00. Gabarito no código não muda. Idempotente (`imagem2AnoBonificado`, `imagem7LocalBonificado`).
* **Nota fixa da tarefa da fase 3 (spec 043):** o admin simula/confirma na aba Equipes peso 20 na tarefa da 3ª fase (Galeria de Enigmas), no lugar da nota calculada. Só quem já entregou; rascunho e quem não enviou ficam de fora. Questões da fase não mudam. Idempotente (peso já 20 não grava de novo).
* **Tarefa Portfólio Artístico (fase 4, spec 042):** rota `/tarefas/portfolio-artistico`. A equipe preenche cabeçalho + 6 seções (mínimo 2 caracteres por texto; imagens JPG/PNG até 3 MB e 3000×3000 px), escolhe 1 de 4 designs e vê a prévia em 5 abas. Pode entregar com campos incompletos (com aviso). A entrega é imutável; na entrega o `peso` é `0` e passa a ser a nota da banca (spec 044). Depois da entrega, "Baixar PDF" gera no navegador um cartaz de 2 páginas A4, frente e verso, com todas as seções (specs 048 e 060). Vídeo e áudio entram como link.
* **ZIP dos finalistas (spec 062):** na `/correcao`, só a corretora Glayds vê o botão para baixar num ZIP os PDFs de todas as equipes com `aprovadoAte === 'fase_final'` (1 query filtrada no clique; geração no navegador).
* **Correção do Portfólio Artístico (fase 4, spec 044):** rota `/correcao`, fora do admin e acessível só por link, com login/cadastro próprio (`tipo: 'corretor'` em `users/{uid}`).
  * **47 critérios** em 12 blocos, pesos fixos somando **100 pontos** (spec 047, planilha `Avaliação_dos_Banners_DHPB.xlsx`). Título 6, reflexão histórica 4 (bloco novo), gramática 6; o resto dos subtotais permanece. Cada nível vale uma fração do peso: Concordo Totalmente `1,00` · Parcialmente `0,75` · Neutro `0,50` · Discordo Parcialmente `0,25` · Discordo Totalmente `0`. Regra do Excel: item com imagem produzida por IA vale **0** em qualquer nível; critério sem responder bloqueia o envio. Correção e veredito sem `rubrica: 'banners-2026-10'` são ignorados — a banca refaz. O `peso` já gravado na equipe só muda quando um veredito novo fecha.
  * **7 corretores** com campus proibido: Glayds (Campina Grande), Leonardo (Picuí), Maxsuel (Monteiro), Lício (Cabedelo), Stênio, Fabrício e Cristina (João Pessoa). Ninguém corrige portfólio do próprio campus.
  * **Distribuição:** determinística (mesma entrada → mesmo resultado), 2 corretores por portfólio, equilibrada por menor carga. Equipes só entram com `status: 'entregue'`; a equipe de teste fica fora.
  * **3ª correção:** disparada quando as 2 notas divergem **20 pontos ou mais**. O sistema designa sozinho um 3º corretor (mesma regra de campus, nunca um dos dois primeiros).
  * **Veredito:** com 2 notas, média simples. Com 3, **descarta a menor e tira a média das 2 maiores** (80, 55 e 70 → 75). Fecha automático, sem passo manual. Com o 3º já designado e ainda sem nota, o sistema **espera** — não fecha com as 2.
  * A nota final vira o `peso` da resposta e soma em `ni`/`di`/`df` por transação; idempotente (nota igual não grava).
  * **Campus (spec 046):** a distribuição e a 3ª correção usam a mesma fonte — município oficial de `escolas-pb.json` por `escolaId`, com `cidade` como reserva. Sem município conhecido, sem restrição, e o admin vê o aviso antes de confirmar.
  * **Acesso (spec 046):** o nome do cadastro define o corretor e **também a aba**. Cada professor só vê e só escreve a fila dele; não existe aba de colega na tela. A nota é gravada com o email da conta logada (`autorUid`), não com o nome da aba.
  * **Rascunho (spec 046, chave da spec 047):** fica no `localStorage` do próprio navegador, chaveado por rubrica + equipe + corretor, e só vai ao Firestore no clique em "Enviar Correção". Rascunho da rubrica anterior não abre. Trocar de computador perde o rascunho não enviado.
* **Eliminação e aprovação (Admin Ranking):** o admin gera preview e grava `aprovadoAte`.
  * Fase 1 → 2: $N_1 \ge 25{,}00$; sem teto de vagas.
  * Fase 2 → 3: $N_2 \ge 50{,}00$; sem teto de vagas.
  * Fase 3 → 4: até 125 ampla concorrência + 125 reservadas à rede pública, pelo $Df$ acumulado.
  * Fase 4 → final: até 120; 60 do ranking geral; completa mínimo de 60 públicas; resto na ordem geral.
  * Desempate: $N_3$, depois $N_2$, depois $N_1$. Empate persistente na linha de corte: todas avançam.
  * Rede pública: `municipal`, `estadual`, `federal`, `publica`.
* **Final presencial (spec 064):** em `/admin/final`, o admin divide as finalistas em salas (médio e fundamental separados; pública e particular juntas; a mesma escola evita repetir sala) e baixa a lista de salas em HTML. O QR de chegada não é gerado no site. Capas da prova levam só o ID e a sala. "Provas da final" pede o .docx do layout e baixa um ZIP com uma prova por equipe. A 1ª página não leva ID, nome nem sala. Da 2ª página em diante, o cabeçalho traz ID e sala em Courier 11 pt. O nome da equipe aparece só na 2ª página. O acesso da comissão é um só, em `/correcao` (spec 066): depois de entrar, o corretor escolhe Fase 4 ou prova final. A correção da final (`/correcao-final`, specs 065 e 067) mostra só o ID da capa. Questão 1: cada caixa recebe um adesivo, nome (`N-`) ou conceito (`C-`), sem foto. A IA lê os códigos dos adesivos na ordem da página (não há número impresso na caixa) e o site coloca o primeiro na lacuna 1, seguindo até o anexo. O gabarito de cada lacuna é o código do nome ou do conceito que deve estar ali. Na questão 2, lê o nome e a obra. O site marca a parte A como sim só quando o texto bate com o portfólio da equipe. O corretor confere e a nota soma 1,5 por lacuna certa (máx. 24) e 1 por adesivo do anexo que não entra no texto (máx. 12; a ordem não importa; item repetido conta uma vez). Questão 2 é a rubrica na mesma tela: parte A sim ou não (7 + 7) e parte B na escala do portfólio, mais conceitos 0/4/8/12, máximo 64. O veredito só fecha com as duas questões; até lá o `df` não muda. Itens: 18 personalidades (inclui Zé Ramalho, que vai para o anexo) e 10 conceitos. Ao fechar o veredito, o envio do corretor já soma `di = nota × 16` no `df` (se a soma dos pesos online for 15; reenvio troca a nota, não soma de novo). A equipe não vê: até o admin ligar "Liberar nota da final" (`edicoes.notaFinalLiberada`), a sala de equipe mostra o Df sem a prova e esconde o certificado de medalha. O "Encerrar correção" do admin confere os vereditos `prova-final-2026` e grava `di = nota × 16` no `df` (`notaProvaFinal` / `diProvaFinal`) só do que ainda faltar. Se a soma não for 15, nada é gravado. Encerrar de novo não soma outra vez. O ZIP de certificados usa os cortes do edital (10 / 25 / 50), editáveis, e grava `premiacao`.

---

## 2. Regras Inferidas pelo Código

* **Ambiente de Desenvolvimento (Localhost Bypass):**
  * O componente `OneSignal.jsx` e os modais de bloqueio de notificação (`NotificationBlockerModal`) detectam `localhost` e pulam a exigência de ativação de notificações push para não travar o desenvolvimento local.
* **Formatos de Mídia e Documentos:**
  * Documentos de questões aceitam múltiplos blocos heterogêneos (`texto`, `imagem`, `video`, `pdf`, `musica`).
  * Vídeos do YouTube são convertidos automaticamente para a URL de embed padrão (`/embed/`).

---

## 3. Regras que Precisam de Confirmação Humana

* **Critérios de Emissão de Medalhas:** Em `/admin/medalhas` e `/certificado-medalha`, confirmar se a nota de corte para Ouro, Prata e Bronze é definida manualmente pelo admin ou segue percentil estatístico fixo.
