import assert from 'node:assert/strict'
import {
  AVALIADORES,
  CARDS_ANEXO,
  CARDS_LACUNAS,
  TETO_Q1,
  notaCorretores,
  notaPublicada,
  somarMarcacoes,
  vereditoVisual,
} from './provaVisual.js'

assert.equal(CARDS_LACUNAS.length, 16)
assert.equal(CARDS_ANEXO.length, 12)
assert.equal(AVALIADORES.length, 4)

const tudoVerde = Object.fromEntries([...CARDS_LACUNAS, ...CARDS_ANEXO].map((c) => [c.id, 'verde']))
assert.equal(somarMarcacoes(tudoVerde), TETO_Q1)

assert.equal(notaCorretores({ guilherme: 30, arthur: 36 }), 30)

const soQ1 = vereditoVisual(30, null)
assert.equal(soQ1.semProfessores, true)
assert.equal(soQ1.notaFinal, 30)

const soma = vereditoVisual(30, 40)
assert.equal(soma.q1, 30)
assert.equal(soma.q2, 40)
assert.equal(soma.notaFinal, 70)

assert.equal(vereditoVisual(36, 70).notaFinal, 100)
assert.equal(notaPublicada({ guilherme: 28 }, 12), 40)
assert.equal(notaPublicada({ guilherme: 28 }, null), 28)
console.log('provaVisual ok')
