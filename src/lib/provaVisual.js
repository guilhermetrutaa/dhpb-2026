// Protótipo visual da Q1 (spec 074). Texto da prova + cards. Sem gabarito no cliente.

export const AVALIADORES = [
  { id: 'guilherme', nome: 'Guilherme' },
  { id: 'arthur', nome: 'Arthur' },
  { id: 'danilo', nome: 'Danilo' },
  { id: 'dafne', nome: 'Dafne' },
]

export const PT_LACUNA = 1.5
export const PT_ANEXO = 1
export const TETO_Q1 = 36

/** @typedef {{ id: string, rotulo: string, codigo: string, tipo: 'lacuna'|'anexo' }} CardProva */

/** @type {CardProva[]} */
export const CARDS_LACUNAS = [
  { id: '1', rotulo: 'CULTURA', codigo: 'C-AXB', tipo: 'lacuna' },
  { id: '2', rotulo: 'INVISIBILIDADE', codigo: 'C-49M', tipo: 'lacuna' },
  { id: '3', rotulo: 'ANAYDE BEIRIZ', codigo: 'N-P46', tipo: 'lacuna' },
  { id: '4', rotulo: 'BIOGRAFIA', codigo: 'C-78G', tipo: 'lacuna' },
  { id: '5', rotulo: 'MARINÊS', codigo: 'N-YUD', tipo: 'lacuna' },
  { id: '6', rotulo: 'RESISTÊNCIA', codigo: 'C-GPG', tipo: 'lacuna' },
  { id: '7', rotulo: 'ANTÔNIO BARROS', codigo: 'N-927', tipo: 'lacuna' },
  { id: '8', rotulo: 'CÁTIA DE FRANÇA', codigo: 'N-PM6', tipo: 'lacuna' },
  { id: '9', rotulo: 'TOMÁS SANTA ROSA', codigo: 'N-EWV', tipo: 'lacuna' },
  { id: '10', rotulo: 'LUÍS NUNES', codigo: 'N-KVY', tipo: 'lacuna' },
  { id: '11', rotulo: 'PATRIMÔNIO', codigo: 'C-NY7', tipo: 'lacuna' },
  { id: '12', rotulo: 'FLÁVIO TAVARES', codigo: 'N-GVY', tipo: 'lacuna' },
  { id: '13', rotulo: 'SHIKO', codigo: 'N-DPU', tipo: 'lacuna' },
  { id: '14', rotulo: 'ELIZABETH MARINHEIRO', codigo: 'N-5BT', tipo: 'lacuna' },
  { id: '15', rotulo: 'FONTES HISTÓRICAS', codigo: 'C-BZE', tipo: 'lacuna' },
  { id: '16', rotulo: 'DECOLONIAL', codigo: 'C-9QD', tipo: 'lacuna' },
]

/** Anexo: ordem de leitura da grade (exemplo da foto). Em prova real a ordem muda por equipe. */
export const CARDS_ANEXO = [
  { id: 'A1', rotulo: 'ZÉ RAMALHO', codigo: 'N-23A', tipo: 'anexo' },
  { id: 'A2', rotulo: 'FRANKLEYSON BRASILEIRO', codigo: 'N-Y9P', tipo: 'anexo' },
  { id: 'A3', rotulo: 'ADÉLIA DE FRANÇA', codigo: 'N-HYM', tipo: 'anexo' },
  { id: 'A4', rotulo: 'PAULO PONTES', codigo: 'N-8FK', tipo: 'anexo' },
  { id: 'A5', rotulo: 'ALINE CARDOSO', codigo: 'N-6Y3', tipo: 'anexo' },
  { id: 'A6', rotulo: 'ALICE VINAGRE', codigo: 'N-YQ9', tipo: 'anexo' },
  { id: 'A7', rotulo: 'AUGUSTO DO ANJOS', codigo: 'N-2XV', tipo: 'anexo' },
  { id: 'A8', rotulo: 'AMELINHA THEORGA', codigo: 'N-53G', tipo: 'anexo' },
  { id: 'A9', rotulo: 'CHICO CÉSAR', codigo: 'N-RVK', tipo: 'anexo' },
  { id: 'A10', rotulo: 'REPRESENTAÇÕES', codigo: 'C-79J', tipo: 'anexo' },
  { id: 'A11', rotulo: 'MEMÓRIA', codigo: 'C-RMC', tipo: 'anexo' },
  { id: 'A12', rotulo: 'IDENTIDADE', codigo: 'C-FG4', tipo: 'anexo' },
]

export const TODOS_CARDS = [...CARDS_LACUNAS, ...CARDS_ANEXO]

/** Trechos intercalados com cardId. null = só texto. */
export const BLOCOS_TEXTO = [
  {
    pagina: 1,
    titulo: 'Para além das datas oficiais: quem constrói a Paraíba?',
    partes: [
      { texto: 'Pessoal, prestem atenção aqui no quadro. Quando abrimos os livros didáticos tradicionais para estudar a História da Paraíba, parece que o nosso estado foi construído apenas por coronéis, governadores e datas de batalhas. Mas a História, hoje, nos ensina a olhar por outras perspectivas. Para entender quem nós somos, precisamos mergulhar na ' },
      { cardId: '1' },
      { texto: ', entendida não apenas como folclore, mas como o conjunto de práticas, lutas e expressões simbólicas de um povo. Por muito tempo, a historiografia oficial promoveu a ' },
      { cardId: '2' },
      { texto: ' de sujeitos fundamentais, especialmente mulheres, artistas populares que não faziam parte das elites políticas. Quando nos debruçamos sobre a trajetória de vida de figuras como ' },
      { cardId: '3' },
      { texto: ', intelectual e poetisa que desafiou os padrões conservadores da Parahyba, percebemos que estudar uma ' },
      { cardId: '4' },
      { texto: ' individual é uma janela poderosa para compreender as tensões morais e políticas de toda uma época. E se falamos de romper padrões e construir uma identidade própria, precisamos olhar para a multiplicidade das artes paraibanas. Pensem na força de ' },
      { cardId: '5' },
      { texto: ', que levou a sanfona e a voz da mulher nordestina para o Brasil inteiro, transformando o forró em um espaço de afirmação e ' },
      { cardId: '6' },
      { texto: ' contra o preconceito regional. Na mesma linha, não podemos esquecer a parceria criativa de ' },
    ],
  },
  {
    pagina: 2,
    titulo: null,
    partes: [
      { cardId: '7' },
      { texto: ', compositor que transformou o cotidiano do povo paraibano em poesia cantada, dando vida e sentimento a sua obra, como também fez ' },
      { cardId: '8' },
      { texto: ', que misturou literatura, ritmos regionais e críticas, provando que a Paraíba não é um lugar parado no tempo.' },
      { texto: '\n\nEssa renovação estética também passou pelas artes visuais e pelo teatro. No século XX, o modernismo brasileiro ganhou traços paraibanos através da cenografia e das ilustrações de ' },
      { cardId: '9' },
      { texto: ' enquanto versos modernos sobre a fundação da Paraíba se tornaram um marco com ' },
      { cardId: '10' },
      { texto: ' cujo trabalho hoje integra o nosso ' },
      { cardId: '11' },
      { texto: ' material e imaterial. Nas artes plásticas, os traços e as cores de ' },
      { cardId: '12' },
      { texto: ' traduzem as angústias, o misticismo e a história social do nosso povo, dialogando com a linguagem contemporânea e urbana dos quadrinhos e murais de ' },
      { cardId: '13' },
      { texto: ' que leva o sertão e o caos urbano para o mundo. Por fim, alunos, lembrem-se de que fazer História exige método. Tudo o que esses artistas produziram, uma letra de música, uma tela, um projeto ou um ensaio crítico da imortal ' },
    ],
  },
  {
    pagina: 3,
    titulo: null,
    partes: [
      { cardId: '14' },
      { texto: ' na academia literária, funciona para nós, historiadores, como ' },
      { cardId: '15' },
      { texto: '. São esses vestígios que nos permitem questionar as versões únicas do passado, adotando uma postura crítica e ' },
      { cardId: '16' },
      { texto: ', que valoriza os saberes locais e garante que a história paraibana continue viva, pulsante e em constante transformação.' },
    ],
  },
]

export function pontosDoCard(card, status) {
  if (status !== 'verde') return 0
  return card.tipo === 'anexo' ? PT_ANEXO : PT_LACUNA
}

/** `marcacoes` = { [cardId]: 'verde'|'vermelho' } */
export function somarMarcacoes(marcacoes) {
  let total = 0
  for (const card of TODOS_CARDS) {
    total += pontosDoCard(card, marcacoes?.[card.id])
  }
  return Math.round(total * 100) / 100
}

export function correcaoCompleta(marcacoes) {
  return TODOS_CARDS.every((c) => marcacoes?.[c.id] === 'verde' || marcacoes?.[c.id] === 'vermelho')
}

/** Os 4 corretores = mesma nota da Q1: primeira preenchida. Sem média entre eles. */
export function notaCorretores(notasPorAvaliador) {
  for (const a of AVALIADORES) {
    const bruto = notasPorAvaliador?.[a.id]
    if (bruto == null || bruto === '') continue
    const n = Number(bruto)
    if (Number.isFinite(n)) return Math.round(n * 100) / 100
  }
  return 0
}

/** Q2 = média dos dois professores (só os preenchidos). */
export function mediaProfessores(notaProf1, notaProf2) {
  const vals = [notaProf1, notaProf2]
    .map((v) => (v == null || v === '' ? null : Number(v)))
    .filter((n) => Number.isFinite(n))
  if (!vals.length) return null
  return Math.round((vals.reduce((s, n) => s + n, 0) / vals.length) * 100) / 100
}

/**
 * Q1 = corretores · Q2 = média(prof1, prof2) · final = Q1 + Q2 (teto 100).
 */
export function vereditoVisual(notaCorretor, notaProf1, notaProf2) {
  const q1 = Number(notaCorretor) || 0
  const q2 = mediaProfessores(notaProf1, notaProf2)
  const temQ2 = q2 != null
  return {
    q1,
    q2,
    notaProf1: notaProf1 == null || notaProf1 === '' ? null : Number(notaProf1),
    notaProf2: notaProf2 == null || notaProf2 === '' ? null : Number(notaProf2),
    semProfessores: !temQ2,
    notaFinal: Math.round(Math.min(100, Math.max(0, q1 + (q2 || 0))) * 100) / 100,
  }
}

export function notaPublicada(notasPorAvaliador, notaProf1, notaProf2) {
  return vereditoVisual(notaCorretores(notasPorAvaliador), notaProf1, notaProf2).notaFinal
}

export function cardPorId(id) {
  return TODOS_CARDS.find((c) => c.id === id) || null
}
