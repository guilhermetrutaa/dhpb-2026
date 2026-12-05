// Banca da prova final: 6 professores, 3 duplas de salas, 3ª correção no item B.
// PURO. A nota que entra no `df` sai de `avaliarBanca`.

import { round2 } from './recalcularPontuacao.js'

export const LIMIAR_ITEM_B = 20

export const DUPLAS = [
  { salas: [1, 2, 3, 4], professores: ['glayds', 'leonardo'] },
  { salas: [5, 6, 7, 8], professores: ['maxsuel', 'stenio'] },
  { salas: [9, 10, 11, 12], professores: ['fabricio', 'cristina'] },
]

export const PROFESSORES_FINAL = [
  { id: 'glayds', nome: 'Glayds', salas: [1, 2, 3, 4] },
  { id: 'leonardo', nome: 'Leonardo', salas: [1, 2, 3, 4] },
  { id: 'maxsuel', nome: 'Maxsuel', salas: [5, 6, 7, 8] },
  { id: 'stenio', nome: 'Stênio', salas: [5, 6, 7, 8] },
  { id: 'fabricio', nome: 'Fabrício', salas: [9, 10, 11, 12] },
  { id: 'cristina', nome: 'Cristina', salas: [9, 10, 11, 12] },
]

const normalizar = (s) =>
  String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .toLowerCase()

/** Uma palavra do nome da conta. Dois professores no mesmo nome: null. Lício não entra. */
export function professorFinal(nome, email) {
  const palavras = new Set(normalizar(nome || email).split(/\s+/).filter(Boolean))
  const achados = PROFESSORES_FINAL.filter((p) => palavras.has(normalizar(p.nome)))
  return achados.length === 1 ? achados[0] : null
}

export function duplaDaSala(sala) {
  const n = Number(sala)
  return DUPLAS.find((d) => d.salas.includes(n)) || null
}

/** O primeiro professor da dupla seguinte. Nunca é um dos dois que já corrigiram. */
export function terceiroDe(professores) {
  const idx = DUPLAS.findIndex((d) => professores.every((id) => d.professores.includes(id)))
  const dupla = DUPLAS[(idx < 0 ? 0 : idx + 1) % DUPLAS.length]
  return dupla.professores[0]
}

function completa(correcao) {
  return typeof correcao?.q1?.pontos === 'number' && typeof correcao?.q2?.pontos === 'number' && typeof correcao?.q2?.itemB === 'number'
}

function totalDe(correcao) {
  return round2(correcao.q1.pontos + correcao.q2.pontos)
}

/**
 * `porCorretor` = { [id]: { q1: { pontos }, q2: { pontos, itemB } } }.
 * Diferença do item B abaixo de 20: média das duas notas.
 * Diferença de 20 ou mais: espera o terceiro e faz a média entre a maior das duas e a terceira.
 */
export function avaliarBanca(porCorretor, sala) {
  const dupla = duplaDaSala(sala)
  if (!dupla) return { status: 'sala-sem-banca', notaFinal: null, terceira: null, dupla: [] }
  const mapa = porCorretor || {}
  const [a, b] = dupla.professores
  if (!completa(mapa[a]) || !completa(mapa[b])) {
    return { status: 'aguardando-par', notaFinal: null, terceira: null, dupla: dupla.professores }
  }
  const ta = totalDe(mapa[a])
  const tb = totalDe(mapa[b])
  if (Math.abs(mapa[a].q2.itemB - mapa[b].q2.itemB) >= LIMIAR_ITEM_B) {
    const terceira = terceiroDe(dupla.professores)
    if (!completa(mapa[terceira])) {
      return { status: 'aguardando-terceira', notaFinal: null, terceira, dupla: dupla.professores }
    }
    return {
      status: 'fechado',
      notaFinal: round2((Math.max(ta, tb) + totalDe(mapa[terceira])) / 2),
      terceira,
      dupla: dupla.professores,
    }
  }
  return { status: 'fechado', notaFinal: round2((ta + tb) / 2), terceira: null, dupla: dupla.professores }
}
