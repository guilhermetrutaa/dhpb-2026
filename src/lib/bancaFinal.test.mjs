import assert from 'node:assert/strict'
import { avaliarBanca, professorFinal, terceiroDe } from './bancaFinal.js'

const nota = (q1, itemB, q2 = itemB) => ({ q1: { pontos: q1 }, q2: { pontos: q2, itemB } })

assert.equal(professorFinal('Maria Glayds Souza', '').id, 'glayds')
assert.equal(professorFinal('Lício Andrade', ''), null)
assert.equal(professorFinal('Glayds e Leonardo', ''), null)

assert.equal(terceiroDe(['glayds', 'leonardo']), 'maxsuel')
assert.equal(terceiroDe(['fabricio', 'cristina']), 'glayds')

const par = { glayds: nota(30, 28, 40), leonardo: nota(30, 40, 50) }
const media = avaliarBanca(par, 1)
assert.equal(media.status, 'fechado')
assert.equal(media.notaFinal, 75)
assert.equal(media.terceira, null)

const aberto = avaliarBanca({ glayds: nota(30, 28, 40) }, 2)
assert.equal(aberto.status, 'aguardando-par')
assert.equal(aberto.notaFinal, null)

const diverge = { glayds: nota(20, 28, 48), leonardo: nota(20, 50, 70) }
const espera = avaliarBanca(diverge, 4)
assert.equal(espera.status, 'aguardando-terceira')
assert.equal(espera.terceira, 'maxsuel')

const comTerceiro = { ...diverge, maxsuel: nota(20, 40, 55) }
const final = avaliarBanca(comTerceiro, 4)
assert.equal(final.status, 'fechado')
assert.equal(final.notaFinal, 82.5)

console.log('bancaFinal ok')
