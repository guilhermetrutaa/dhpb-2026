// Rubrica da Questão 2 da prova final (spec 067).
// Os cinco níveis são os do portfólio. Este arquivo não altera `criterios.js`.

import { NIVEL_POR_ID } from './criterios.js'

export const TETO_Q2 = 64
export const PONTOS_CONCEITOS = [0, 4, 8, 12]

export const PARTE_A = [
  { id: 'artista', texto: 'Indicação correta do nome do artista.', pontos: 7 },
  { id: 'obra', texto: 'Indicação de uma obra relevante do artista (uma das duas analisadas no portfólio).', pontos: 7 },
]

export const BLOCOS = [
  { id: 'apresentacao', rotulo: '1. Apresentação do artista' },
  { id: 'trajetoria', rotulo: '2. Trajetória e produção' },
  { id: 'contexto', rotulo: '3. Contexto histórico' },
  { id: 'conceitos', rotulo: '4. Domínio conceitual' },
  { id: 'identidades', rotulo: '5. Identidades paraibanas' },
]

const C = (id, bloco, texto, peso) => ({ id, bloco, texto, peso })

export const CRITERIOS = [
  C('b1', 'apresentacao', 'Apresentação clara e objetiva do sujeito histórico escolhido, situando seu lugar de fala e sua relevância cultural.', 2),
  C('b21', 'trajetoria', 'Formação e influências: apresentação coerente do percurso (formação, deslocamentos e experiências), sem cair em mera listagem de datas.', 2),
  C('b22', 'trajetoria', 'Análise da obra: exame de obras específicas ou do conjunto da produção, demonstrando como a estética e a temática dialogam com o contexto.', 4),
  C('b31', 'contexto', 'Recorte espaço-temporal: localização no tempo e no espaço.', 3),
  C('b32', 'contexto', 'Cenário amplo: conexão entre o cenário político, social e cultural da época.', 5),
  C('b33', 'contexto', 'Condições de produção do artista.', 4),
  C('b51', 'identidades', 'Análise crítica: avaliação aprofundada da relação entre a trajetória do artista e a cultura local.', 6),
  C('b52', 'identidades', 'Problematização: capacidade de demonstrar como o artista reforça, subverte ou questiona estereótipos e narrativas sobre a Paraíba.', 8),
  C('b53', 'identidades', 'Coesão e norma culta: clareza, fluidez e boa estruturação textual, mesmo com pequenos desvios ortográficos.', 4),
]

export const CRITERIO_POR_ID = Object.fromEntries(CRITERIOS.map((c) => [c.id, c]))
export const CRITERIOS_DO_BLOCO = (bloco) => CRITERIOS.filter((c) => c.bloco === bloco)

export function notaCriterio(id, nivel) {
  const criterio = CRITERIO_POR_ID[id]
  if (!criterio) return 0
  const fator = NIVEL_POR_ID[nivel]?.fator
  if (fator === undefined) return 0
  return Math.round(criterio.peso * fator * 100) / 100
}

/** 0, 1, 2 ou 3 conceitos articulados. Fora dessa escala devolve `null` (ainda não marcado). */
export function notaConceitos(n) {
  const i = Number(n)
  if (!Number.isInteger(i) || i < 0 || i > 3) return null
  return PONTOS_CONCEITOS[i]
}

/**
 * `parteA` = { artista?: boolean, obra?: boolean }.
 * `criterios` = { id: nivel }. `conceitos` = 0..3.
 */
export function somarQ2({ parteA = {}, criterios = {}, conceitos } = {}) {
  let total = 0
  for (const item of PARTE_A) if (parteA[item.id] === true) total += item.pontos
  for (const c of CRITERIOS) total += notaCriterio(c.id, criterios[c.id])
  const conceitosPts = notaConceitos(conceitos)
  if (conceitosPts) total += conceitosPts
  return Math.round(total * 100) / 100
}

/** Ids sem resposta. Vazio = pode enviar. */
export function pendentesQ2({ parteA = {}, criterios = {}, conceitos } = {}) {
  const faltam = PARTE_A.filter((item) => typeof parteA[item.id] !== 'boolean').map((item) => item.id)
  for (const c of CRITERIOS) if (!NIVEL_POR_ID[criterios[c.id]]) faltam.push(c.id)
  if (notaConceitos(conceitos) == null) faltam.push('conceitos')
  return faltam
}
