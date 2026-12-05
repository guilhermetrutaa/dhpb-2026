import assert from 'node:assert'
import { paginasChamada, paginasPresenca, professoresDaChamada } from './chamadaFinal.js'

const equipes = [
  { id: '2', nome: 'Beta', membros: [{ uid: 'b', nome: 'Bruno', papel: 'professor_orientador', status: 'ativo' }] },
  { id: '1', nome: 'Alfa', membros: [{ uid: 'a', nome: 'Ana', papel: 'professor_orientador', status: 'ativo' }, { uid: 'x', nome: 'Inativo', papel: 'professor_orientador', status: 'inativo' }] },
  { id: '3', nome: 'Zeta', membros: [{ uid: 'a', nome: 'Ana', papel: 'professor_orientador', status: 'ativo' }] },
  { id: '4', nome: 'Sem', membros: [{ uid: 'e', nome: 'Aluno', papel: 'aluno', status: 'ativo' }] },
  ...['C', 'D', 'E', 'F'].map((letra, i) => ({
    id: `p${i}`,
    nome: `Eq ${letra}`,
    membros: [{ uid: letra, nome: letra, papel: 'professor_orientador', status: 'ativo' }],
  })),
]

const { professores, semProfessor } = professoresDaChamada(equipes)
assert.deepEqual(professores.map((p) => p.nome), ['Ana', 'Bruno', 'C', 'D', 'E', 'F'])
assert.deepEqual(professores[0].equipes.map((eq) => eq.nome), ['Alfa', 'Zeta'])
assert.deepEqual(semProfessor.map((eq) => eq.nome), ['Sem'])

const chamada = paginasChamada(equipes)
assert.deepEqual(chamada.map((p) => p.titulo), ['Professores A–E', 'Professores F–J', 'Sem professor orientador'])
assert.deepEqual(chamada[0].itens.filter((i) => i.tipo === 'prof').map((i) => i.nome), ['Ana', 'Bruno', 'C', 'D', 'E'])
assert.deepEqual(chamada[1].itens.filter((i) => i.tipo === 'prof').map((i) => i.nome), ['F'])
assert.ok(chamada[0].itens.some((i) => i.tipo === 'equipe' && i.nome === 'Alfa'))
assert.ok(chamada[0].itens.some((i) => i.tipo === 'equipe' && i.nome === 'Zeta'))
assert.ok(chamada[0].itens.some((i) => i.tipo === 'assinatura'))
assert.ok(chamada[2].itens.some((i) => i.nome === 'Sem'))
assert.ok(!chamada.some((p) => p.itens.some((i) => i.nome === 'Inativo')))

const presenca = paginasPresenca([
  { id: 'z', nome: 'Zeta', salaFinal: { numero: 1 }, membros: [{ nome: 'Caio', papel: 'aluno', status: 'ativo' }] },
  {
    id: 'a',
    nome: 'Alfa',
    salaFinal: { numero: 1 },
    membros: [
      { nome: 'Bia', papel: 'aluno', status: 'ativo' },
      { nome: 'Ana', papel: 'aluno', status: 'ativo' },
      { nome: 'Lia', papel: 'responsavel', status: 'ativo' },
      { nome: 'Prof', papel: 'professor_orientador', status: 'ativo' },
      { nome: 'Saiu', papel: 'aluno', status: 'inativo' },
    ],
  },
  { id: 'b', nome: 'Beta', salaFinal: { numero: 2 }, membros: [{ nome: 'Davi', papel: 'aluno', status: 'ativo' }] },
  { id: 's', nome: 'Fora' },
])
const nomes = (pag) => pag.itens.map((item) => item.nome)
assert.deepEqual(presenca.map((p) => p.titulo), ['Sala 1', 'Sala 2', 'Sem sala'])
assert.deepEqual(nomes(presenca[0]), ['Alfa', 'Ana', 'Bia', 'Lia', 'Zeta', 'Caio'])
assert.deepEqual(nomes(presenca[1]), ['Beta', 'Davi'])
assert.ok(!nomes(presenca[0]).includes('Prof'))
assert.ok(!nomes(presenca[0]).includes('Saiu'))

const muitos = Array.from({ length: 40 }, (_, i) => ({ nome: `Aluno ${String(i).padStart(2, '0')}`, papel: 'aluno', status: 'ativo' }))
const longo = paginasPresenca([
  { id: 'a', nome: 'Alfa', salaFinal: { numero: 1 }, membros: muitos },
  { id: 'b', nome: 'Beta', salaFinal: { numero: 2 }, membros: [{ nome: 'Davi', papel: 'aluno', status: 'ativo' }] },
])
const corte = longo.findIndex((p) => p.titulo === 'Sala 2')
assert.ok(corte > 1)
assert.ok(longo.slice(0, corte).every((p) => p.titulo === 'Sala 1'))
assert.ok(longo[1].continua)
assert.equal(longo[corte].continua, false)

console.log('chamadaFinal ok')
