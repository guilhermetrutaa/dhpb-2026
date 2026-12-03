// Check mínimo (spec 065). Rodar: node src/lib/provaFinal.test.mjs
import assert from 'node:assert'
import { corrigirQ1, montarVeredito, normalizarCodigo } from './provaFinal.js'
import { notaDoVeredito } from './encerrarFinal.js'

const chave = {
  artistas: [
    { id: 'a', rotulo: 'A', nome: 'N-QQQ' },
    { id: 'b', rotulo: 'B', nome: 'N-WWW' },
    { id: 'z', rotulo: 'Z', nome: 'N-EEE' },
  ],
  conceitos: [
    { id: 'cult', rotulo: 'Cultura', codigo: 'C-CUL' },
    { id: 'mem', rotulo: 'Memória', codigo: 'C-MEM' },
  ],
  gabarito: { 1: 'cult', 2: 'a', 3: 'b' },
}
const certo = {
  1: { codigo: 'C-CUL' },
  2: { codigo: 'N-QQQ' },
  3: { codigo: 'N-WWW' },
  A1: { codigo: 'N-EEE' },
  A2: { codigo: 'C-MEM' },
}
const p = { teto: 100, pen: { lugar: 3, vazio: 2 } }

assert.equal(normalizarCodigo(' n qqq'), 'N-QQQ')
assert.deepEqual(corrigirQ1(certo, chave, p), { erros: [], invalidos: [], pontos: 100 })

const troca = { ...certo, 2: { codigo: 'N-WWW' }, 3: { codigo: 'N-QQQ' } }
const r1 = corrigirQ1(troca, chave, p)
assert.deepEqual(r1.erros.map((e) => e.tipo), ['lugar', 'lugar'])
assert.equal(r1.pontos, 100 - 2 * 3)

const r2 = corrigirQ1({ ...certo, 1: {}, A2: { codigo: 'C-CUL' }, 3: { codigo: 'N-EEE' } }, chave, p)
assert.equal(r2.erros.filter((e) => e.tipo === 'vazio').length, 1)
assert.equal(r2.erros.filter((e) => e.tipo === 'lugar').length, 2)

assert.deepEqual(corrigirQ1({ ...certo, 1: { codigo: 'C-XXX' } }, chave, p).invalidos, [{ posicao: '1', campo: 'codigo', codigo: 'C-XXX' }])
assert.equal(corrigirQ1({ ...certo, 2: { codigo: 'F-AAA' } }, chave, p).invalidos[0].codigo, 'F-AAA')
assert.equal(corrigirQ1({}, chave, { teto: 1, pen: p.pen }).pontos, 0)

const v1 = montarVeredito(null, 'e1', 'q1', { pontos: 84 })
assert.equal(v1.status, 'fechado')
assert.equal(notaDoVeredito(v1), 84)
const v2 = montarVeredito(v1, 'e1', 'q1', { pontos: 70 }, ['q1', 'q2'])
assert.equal(v2.status, 'aguardando-questoes')
assert.equal(notaDoVeredito(v2), null)
assert.equal(montarVeredito(v2, 'e1', 'q2', { pontos: 20 }, ['q1', 'q2']).notaFinal, 90)
assert.equal(montarVeredito({ rubrica: 'outra', questoes: { q2: { pontos: 9 } } }, 'e1', 'q1', { pontos: 1 }, ['q1', 'q2']).status, 'aguardando-questoes')

console.log('provaFinal ok')
