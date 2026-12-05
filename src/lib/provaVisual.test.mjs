import assert from 'node:assert/strict'
import {
  AVALIADORES,
  CARDS_ANEXO,
  CARDS_LACUNAS,
  LIMIAR_DIVERGENCIA,
  TETO_Q1,
  notaCorretores,
  notaPublicada,
  somarMarcacoes,
  vereditoVisual,
} from './provaVisual.js'

assert.equal(CARDS_LACUNAS.length, 16)
assert.equal(CARDS_ANEXO.length, 12)
assert.equal(AVALIADORES.length, 4)
assert.equal(LIMIAR_DIVERGENCIA, 20)

const tudoVerde = Object.fromEntries([...CARDS_LACUNAS, ...CARDS_ANEXO].map((c) => [c.id, 'verde']))
assert.equal(somarMarcacoes(tudoVerde), TETO_Q1)

assert.equal(notaCorretores({ guilherme: 30, arthur: 36 }), 30)

const soCorretor = vereditoVisual(30, null)
assert.equal(soCorretor.semProfessores, true)
assert.equal(soCorretor.notaFinal, 30)

const ok = vereditoVisual(30, 40)
assert.equal(ok.divergente, false)
assert.equal(ok.notaFinal, 35)

const div = vereditoVisual(10, 40)
assert.equal(div.precisaTerceira, true)
assert.equal(div.notaFinal, null)

assert.equal(vereditoVisual(10, 40, 50).notaFinal, 45)
assert.equal(notaPublicada({ guilherme: 10 }, 40, 50), 45)
assert.equal(notaPublicada({ guilherme: 28 }, null), 28)
console.log('provaVisual ok')
