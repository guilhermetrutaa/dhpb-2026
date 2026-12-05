import assert from 'node:assert'
import { htmlLevantamentoPortfolio, levantamentoPortfolio } from './levantamentoPortfolio.js'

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

const html = htmlLevantamentoPortfolio([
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
const sala1 = html.indexOf('<h2>Sala 1</h2>')
const sala2 = html.indexOf('<h2>Sala 2</h2>')
const sem = html.indexOf('<h2>Sem sala</h2>')
assert.ok(sala1 < html.indexOf('Zeta') && html.indexOf('Zeta') < sala2)
assert.ok(sala2 < html.indexOf('Alfa &amp; Cia') && html.indexOf('Alfa &amp; Cia') < html.indexOf('Duas') && html.indexOf('Duas') < sem)
assert.ok(html.includes('abc&lt;1&gt;'))
assert.ok(html.includes('Cátia de França'))
assert.ok(html.includes('Canção'))
assert.ok(html.includes('https://obra.example/3'))
assert.ok(html.includes('Fontes diferentes'))
assert.ok(html.includes('rascunho'))
assert.ok(html.includes('>Sem<'))
assert.ok(html.includes('<th>Nota</th>'))
assert.ok(html.includes('aria-label="Nota de Alfa &amp; Cia"'))

console.log('levantamentoPortfolio ok')
