import assert from 'node:assert'
import { linhasLevantamento, levantamentoPortfolio, pdfLevantamentoPortfolio } from './levantamentoPortfolio.js'

const entrega = {
  status: 'entregue',
  portfolio: { nomeArtista: 'Cátia de França', tituloObra2: 'Canção', tituloObra3: '' , link3: 'https://obra.example/3' },
}
const eq = {
  id: 'abc<1>',
  nome: 'Alfa & Cia',
  salaFinal: { numero: 2 },
  respostas: {
    tarefa_fase4: entrega,
    tarefa: { ...entrega },
  },
}
const lev = levantamentoPortfolio(eq)
assert.equal(lev.divergente, false)
assert.equal(lev.ficha.artista, 'Cátia de França')
assert.equal(lev.ficha.obra2, 'Canção')
assert.equal(lev.ficha.obra3, 'https://obra.example/3')

const divergente = levantamentoPortfolio({
  id: 'd',
  nome: 'Beta',
  respostas: {
    tarefa_fase4: { status: 'entregue', portfolio: { nomeArtista: 'Ana' } },
    tarefa_outra: { status: 'entregue', portfolio: { nomeArtista: 'Bia' } },
  },
})
assert.equal(divergente.divergente, true)
assert.equal(divergente.ficha.artista, 'Ana')

const linhas = linhasLevantamento([
  eq,
  { id: 'z', nome: 'Zeta', salaFinal: { numero: 1 }, respostas: { tarefa_x: { status: 'rascunho', portfolio: { nomeArtista: 'Zé' } } } },
  { id: 's', nome: 'Sem', respostas: {} },
  {
    id: 'd',
    nome: 'Duas',
    salaFinal: { numero: 2 },
    respostas: {
      tarefa_fase4: { status: 'entregue', portfolio: { nomeArtista: 'Ana' } },
      tarefa_outra: { status: 'entregue', portfolio: { nomeArtista: 'Bia' } },
    },
  },
])
assert.deepEqual(linhas.map((b) => b.titulo), ['Sala 1', 'Sala 2', 'Sem sala'])
assert.deepEqual(linhas[0].equipes.map((e) => e.nome), ['Zeta'])
assert.equal(linhas[0].equipes[0].aviso, 'rascunho')
assert.deepEqual(linhas[1].equipes.map((e) => e.nome), ['Alfa & Cia', 'Duas'])
assert.equal(linhas[1].equipes[0].artista, 'Cátia de França')
assert.equal(linhas[1].equipes[0].obra2, 'Canção')
assert.equal(linhas[1].equipes[0].obra3, 'https://obra.example/3')
assert.match(linhas[1].equipes[1].aviso, /Fontes diferentes/)
assert.equal(linhas[2].equipes[0].nome, 'Sem')

const pdf = pdfLevantamentoPortfolio([eq, { id: 'z', nome: 'Zeta', salaFinal: { numero: 1 } }])
assert.ok(pdf.getNumberOfPages() >= 2)
assert.ok(pdf.output('arraybuffer').byteLength > 100)

console.log('levantamentoPortfolio ok')
