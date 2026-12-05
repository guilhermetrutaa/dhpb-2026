// Check mínimo (specs 065 e 067). Rodar: node src/lib/provaFinal.test.mjs
import assert from 'node:assert'
import { codigoDoItem, codigoDoNome, corrigirQ1, leituraPorOrdem, montarVeredito, normalizarCodigo, sugerirParteA, TETO_Q1 } from './provaFinal.js'
import { CRITERIOS, notaCriterio, pendentesQ2, somarQ2, TETO_Q2 } from './criteriosFinal.js'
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

assert.equal(normalizarCodigo(' n qqq'), 'N-QQQ')
assert.deepEqual(corrigirQ1(certo, chave), { erros: [], invalidos: [], texto: 4.5, anexo: 2, pontos: 6.5 })

const troca = { ...certo, 2: { codigo: 'N-WWW' }, 3: { codigo: 'N-QQQ' } }
const r1 = corrigirQ1(troca, chave)
assert.deepEqual(r1.erros.map((e) => e.tipo), ['lugar', 'lugar'])
assert.equal(r1.pontos, 3.5)

const r2 = corrigirQ1({ ...certo, 1: {}, A2: { codigo: 'C-CUL' }, 3: { codigo: 'N-EEE' } }, chave)
assert.equal(r2.erros.filter((e) => e.tipo === 'vazio').length, 1)
assert.equal(r2.erros.filter((e) => e.tipo === 'lugar').length, 2)
assert.equal(r2.pontos, 2.5)

assert.deepEqual(corrigirQ1({ ...certo, 1: { codigo: 'C-XXX' } }, chave).invalidos, [{ posicao: '1', campo: 'codigo', codigo: 'C-XXX' }])
assert.equal(corrigirQ1({ ...certo, 2: { codigo: 'F-AAA' } }, chave).invalidos[0].codigo, 'F-AAA')
assert.equal(corrigirQ1({ ...certo, 1: { codigo: 'C-CU1' } }, chave).pontos, 6.5)
assert.equal(corrigirQ1({ ...certo, A1: { codigo: 'N-EEF' } }, chave).anexo, 2)

const repetido = { ...certo, A3: { codigo: 'N-EEE' } }
const r3 = corrigirQ1(repetido, chave)
assert.equal(r3.anexo, 2)
assert.equal(r3.erros.filter((e) => e.detalhe.includes('repetido')).length, 1)

const gabaritoCheio = {}
const leituraCheia = {}
const artistas = []
const conceitos = []
for (let i = 1; i <= 16; i++) {
  const id = `t${i}`
  gabaritoCheio[i] = id
  artistas.push({ id, rotulo: id, nome: `N-T${i}X` })
  leituraCheia[i] = { codigo: `N-T${i}X` }
}
for (let i = 1; i <= 12; i++) {
  const id = `x${i}`
  conceitos.push({ id, rotulo: id, codigo: `C-X${i}Z` })
  leituraCheia[`A${i}`] = { codigo: `C-X${i}Z` }
}
const cheia = corrigirQ1(leituraCheia, { artistas, conceitos, gabarito: gabaritoCheio })
assert.equal(cheia.pontos, TETO_Q1)
assert.equal(cheia.texto, 24)
assert.equal(cheia.anexo, 12)
assert.equal(cheia.erros.length, 0)

const v1 = montarVeredito(null, 'e1', 'q1', { pontos: 36 })
assert.equal(v1.status, 'aguardando-questoes')
assert.equal(notaDoVeredito(v1), null)
const v2 = montarVeredito(v1, 'e1', 'q2', { pontos: 64 })
assert.equal(v2.status, 'fechado')
assert.equal(v2.notaFinal, 100)
assert.equal(v2.questoes.q1.pontos, 36)
assert.equal(montarVeredito(v2, 'e1', 'q1', { pontos: 30 }).notaFinal, 94)
assert.equal(montarVeredito({ rubrica: 'outra', questoes: { q2: { pontos: 9 } } }, 'e1', 'q1', { pontos: 1 }).status, 'aguardando-questoes')

const criteriosCt = Object.fromEntries(CRITERIOS.map((c) => [c.id, 'ct']))
const criteriosDt = Object.fromEntries(CRITERIOS.map((c) => [c.id, 'dt']))
assert.equal(somarQ2({ parteA: { artista: true, obra: true }, criterios: criteriosCt, conceitos: 3 }), TETO_Q2)
assert.equal(somarQ2({ parteA: { artista: false, obra: false }, criterios: criteriosDt, conceitos: 0 }), 0)
assert.equal(somarQ2({ parteA: { artista: true, obra: false }, criterios: criteriosDt, conceitos: 0 }), 7)
assert.equal(notaCriterio('b31', 'cp'), 2.25)
assert.equal(notaCriterio('b32', 'dp'), 1.25)
assert.equal(notaCriterio('b52', 'n'), 4)
assert.equal(pendentesQ2({}).length, 12)
assert.equal(pendentesQ2({ parteA: { artista: true, obra: true }, criterios: criteriosCt, conceitos: 3 }).length, 0)
assert.equal(pendentesQ2({ parteA: { artista: false, obra: false }, criterios: criteriosDt, conceitos: 0 }).length, 0)

const chaveNomes = {
  artistas: [
    { id: 'anayde', rotulo: 'Anayde Beiriz', nome: 'N-P46' },
    { id: 'catia', rotulo: 'Cátia de França', nome: 'N-PM6' },
    { id: 'adelia', rotulo: 'Adélia de França', nome: 'N-HYM' },
  ],
  conceitos: [
    { id: 'cultura', rotulo: 'Cultura', codigo: 'C-AXB' },
    { id: 'invisibilidade', rotulo: 'Invisibilidade', codigo: 'C-49M' },
  ],
}
assert.equal(codigoDoNome(chaveNomes, 'Cultura'), 'C-AXB')
assert.equal(codigoDoNome(chaveNomes, '  anayde beiriz '), 'N-P46')
assert.equal(codigoDoNome(chaveNomes, 'Anayde'), 'N-P46')
assert.equal(codigoDoNome(chaveNomes, 'França'), null)
assert.equal(codigoDoNome(chaveNomes, 'C-AXB'), null)
assert.equal(codigoDoItem(chaveNomes, 'cultura'), 'C-AXB')
assert.equal(codigoDoItem(chaveNomes, 'anayde'), 'N-P46')
assert.deepEqual(leituraPorOrdem(['C-AXB', '', 'n p46']), { 1: { codigo: 'C-AXB' }, 3: { codigo: 'N-P46' } })
assert.equal(leituraPorOrdem(['C-CUL']).A1, undefined)
assert.deepEqual(
  sugerirParteA({ artista: 'Anayde Beiriz', obra: 'Auto-retrato' }, { artista: 'Anayde Beiriz', obra2: 'O auto retrato', obra3: 'Outra' }),
  { artista: true, obra: true }
)
assert.deepEqual(sugerirParteA({ artista: 'Zé Ramalho', obra: '' }, { artista: 'Anayde Beiriz', obra2: 'Uma obra', obra3: 'Outra' }), {})

console.log('provaFinal ok')
