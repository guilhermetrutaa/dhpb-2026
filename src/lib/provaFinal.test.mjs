// Check mínimo (spec 065). Rodar: node src/lib/provaFinal.test.mjs
import assert from 'node:assert'
import { corrigirQ1, montarVeredito, normalizarCodigo } from './provaFinal.js'
import { notaDoVeredito } from './encerrarFinal.js'

const chave = {
  artistas: [
    { id: 'a', rotulo: 'A', foto: 'F-AAA', nome: 'N-QQQ' },
    { id: 'b', rotulo: 'B', foto: 'F-BBB', nome: 'N-WWW' },
    { id: 'z', rotulo: 'Z', foto: 'F-ZZZ', nome: 'N-EEE' },
  ],
  conceitos: [
    { id: 'cult', rotulo: 'Cultura', codigo: 'C-CUL' },
    { id: 'mem', rotulo: 'Memória', codigo: 'C-MEM' },
  ],
  gabarito: { 1: 'cult', 2: 'a', 3: 'b' },
}
const certo = {
  1: { conceito: 'C-CUL' },
  2: { foto: 'F-AAA', nome: 'N-QQQ' },
  3: { foto: 'F-BBB', nome: 'N-WWW' },
  A1: { foto: 'F-ZZZ', nome: 'N-EEE' },
  A2: { conceito: 'C-MEM' },
}
const p = { teto: 100, pen: { associacao: 5, lugar: 3, vazio: 2 } }

assert.equal(normalizarCodigo(' f aaa'), 'F-AAA')
assert.deepEqual(corrigirQ1(certo, chave, p), { erros: [], invalidos: [], pontos: 100 })

// nome trocado entre 2 e 3: 2 associações + 2 nomes fora do lugar
const trocaNome = { ...certo, 2: { foto: 'F-AAA', nome: 'N-WWW' }, 3: { foto: 'F-BBB', nome: 'N-QQQ' } }
const r1 = corrigirQ1(trocaNome, chave, p)
assert.equal(r1.erros.filter((e) => e.tipo === 'associacao').length, 2)
assert.equal(r1.erros.filter((e) => e.tipo === 'lugar').length, 2)
assert.equal(r1.pontos, 100 - 2 * 5 - 2 * 3)

// par inteiro trocado de lugar: associação ok, 4 adesivos fora do lugar
const trocaPar = { ...certo, 2: certo[3], 3: certo[2] }
const r2 = corrigirQ1(trocaPar, chave, p)
assert.deepEqual(r2.erros.map((e) => e.tipo), ['lugar', 'lugar', 'lugar', 'lugar'])

// lacuna vazia, foto sem nome, item do texto no anexo, sobra no texto
const r3 = corrigirQ1({ ...certo, 1: {}, 2: { foto: 'F-AAA' }, A2: { conceito: 'C-CUL' }, 3: { foto: 'F-ZZZ', nome: 'N-EEE' } }, chave, p)
assert.equal(r3.erros.filter((e) => e.tipo === 'vazio').length, 2)
assert.equal(r3.erros.filter((e) => e.tipo === 'lugar').length, 3)

// associação errada no anexo conta
assert.equal(corrigirQ1({ ...certo, A1: { foto: 'F-ZZZ', nome: 'N-QQQ' } }, chave, p).erros.some((e) => e.tipo === 'associacao' && e.posicao === 'A1'), true)

// código inexistente vira inválido; nota nunca negativa
assert.deepEqual(corrigirQ1({ ...certo, 1: { conceito: 'C-XXX' } }, chave, p).invalidos, [{ posicao: '1', campo: 'conceito', codigo: 'C-XXX' }])
assert.equal(corrigirQ1({}, chave, { teto: 1, pen: p.pen }).pontos, 0)

// veredito: fecha só com todas as questões ativas, e o encerrar aceita
const v1 = montarVeredito(null, 'e1', 'q1', { pontos: 84 })
assert.equal(v1.status, 'fechado')
assert.equal(notaDoVeredito(v1), 84)
const v2 = montarVeredito(v1, 'e1', 'q1', { pontos: 70 }, ['q1', 'q2'])
assert.equal(v2.status, 'aguardando-questoes')
assert.equal(notaDoVeredito(v2), null)
assert.equal(montarVeredito(v2, 'e1', 'q2', { pontos: 20 }, ['q1', 'q2']).notaFinal, 90)
assert.equal(montarVeredito({ rubrica: 'outra', questoes: { q2: { pontos: 9 } } }, 'e1', 'q1', { pontos: 1 }, ['q1', 'q2']).status, 'aguardando-questoes')

console.log('provaFinal ok')
