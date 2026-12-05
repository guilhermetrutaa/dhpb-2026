import assert from 'node:assert/strict'
import {
  AVALIADORES,
  CARDS_ANEXO,
  CARDS_LACUNAS,
  LIMIAR_DIVERGENCIA,
  TETO_Q1,
  mediaAvaliadores,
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

const soLacunas = Object.fromEntries(CARDS_LACUNAS.map((c) => [c.id, 'verde']))
assert.equal(somarMarcacoes(soLacunas), 24)

assert.equal(mediaAvaliadores({ guilherme: 30, arthur: 30, danilo: 30, dafne: 30 }), 30)

const ok = vereditoVisual(30, 40)
assert.equal(ok.divergente, false)
assert.equal(ok.notaFinal, 35)

const div = vereditoVisual(10, 40)
assert.equal(div.divergente, true)
assert.equal(div.precisaTerceira, true)
assert.equal(div.notaFinal, null)

const fecha = vereditoVisual(10, 40, 50)
assert.equal(fecha.precisaTerceira, false)
assert.equal(fecha.notaFinal, 45) // (max(10,40)+50)/2

assert.equal(notaPublicada({ guilherme: 10, arthur: 10, danilo: 10, dafne: 10 }, 40, 50), 45)
console.log('provaVisual ok')
