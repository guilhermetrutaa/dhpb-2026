import assert from 'node:assert/strict'
import {
  AVALIADORES,
  CARDS_ANEXO,
  CARDS_LACUNAS,
  TETO_Q1,
  mediaProfessores,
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

assert.equal(mediaProfessores(40, 60), 50)
assert.equal(mediaProfessores(40, null), 40)
assert.equal(mediaProfessores(null, null), null)

const soQ1 = vereditoVisual(30, null, null)
assert.equal(soQ1.semProfessores, true)
assert.equal(soQ1.notaFinal, 30)

const soma = vereditoVisual(30, 40, 60)
assert.equal(soma.q2, 50)
assert.equal(soma.notaFinal, 80)

assert.equal(vereditoVisual(36, 70, 70).notaFinal, 100)
assert.equal(notaPublicada({ guilherme: 28 }, 12, 8), 38)
assert.equal(notaPublicada({ guilherme: 28 }, null, null), 28)
console.log('provaVisual ok')
