import { jsPDF } from 'jspdf'
import { agruparPorSala } from './salasFinal.js'

const FAIXAS = ['A–E', 'F–J', 'K–O', 'P–T', 'U–Z']
const ALTO_PROF = 22
const ALTO_EQ_PROF = 18
const ALTO_ASSINATURA = 34

function faixaDe(nome) {
  const letra = String(nome || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().charAt(0).toUpperCase()
  const code = letra.charCodeAt(0)
  if (code < 65 || code > 90) return ''
  return FAIXAS[Math.min(Math.floor((code - 65) / 5), FAIXAS.length - 1)]
}

/** Professores da final em faixas A–E, F–J… Cada faixa começa numa página. */
export function paginasChamada(equipes) {
  const { professores, semProfessor } = professoresDaChamada(equipes)
  const porFaixa = new Map(FAIXAS.map((faixa) => [faixa, []]))
  const outros = []
  for (const professor of professores) {
    const faixa = faixaDe(professor.nome)
    if (porFaixa.has(faixa)) porFaixa.get(faixa).push(professor)
    else outros.push(professor)
  }
  const grupos = [...porFaixa.entries()]
    .filter(([, lista]) => lista.length)
    .map(([faixa, lista]) => ({ titulo: `Professores ${faixa}`, pessoas: lista }))
  if (outros.length) grupos.push({ titulo: 'Professores — outros', pessoas: outros })
  if (semProfessor.length) grupos.push({ titulo: 'Sem professor orientador', pessoas: [{ nome: '', equipes: semProfessor }] })

  const paginas = []
  for (const grupo of grupos) {
    let pag = { titulo: grupo.titulo, continua: false, itens: [] }
    let y = 0
    const quebra = () => {
      paginas.push(pag)
      pag = { titulo: grupo.titulo, continua: true, itens: [] }
      y = 0
    }
    const cabe = (h) => {
      if (y > 0 && y + h > UTIL) quebra()
    }
    for (const pessoa of grupo.pessoas) {
      const equipesDaPessoa = pessoa.equipes || []
      cabe(ALTO_PROF + (equipesDaPessoa.length ? ALTO_EQ_PROF : 0) + ALTO_ASSINATURA)
      if (pessoa.nome) {
        pag.itens.push({ tipo: 'prof', nome: pessoa.nome })
        y += ALTO_PROF
      }
      for (const eq of equipesDaPessoa) {
        cabe(ALTO_EQ_PROF)
        pag.itens.push({ tipo: 'equipe', nome: eq.nome || '' })
        y += ALTO_EQ_PROF
      }
      cabe(ALTO_ASSINATURA)
      pag.itens.push({ tipo: 'assinatura' })
      y += ALTO_ASSINATURA
    }
    if (pag.itens.length) paginas.push(pag)
  }
  return paginas
}

export function pdfChamada(equipes) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const paginas = paginasChamada(equipes)
  const topo = (titulo, continua) => {
    doc.setFillColor(130, 24, 26)
    doc.rect(0, 0, W, 36, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.text(continua ? `${titulo}  ·  continuação` : titulo, 48, 24)
    doc.setTextColor(17, 17, 17)
  }
  if (!paginas.length) {
    topo('Lista de chamada — final', false)
    return doc
  }
  paginas.forEach((pag, i) => {
    if (i > 0) doc.addPage()
    topo(pag.titulo, pag.continua)
    let y = TOPO
    for (const item of pag.itens) {
      if (item.tipo === 'prof') {
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(13)
        doc.setTextColor(130, 24, 26)
        doc.text(String(item.nome), 48, y)
        y += ALTO_PROF
      } else if (item.tipo === 'equipe') {
        doc.setDrawColor(17, 17, 17)
        doc.rect(56, y - 10, 11, 11)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(11)
        doc.setTextColor(17, 17, 17)
        doc.text(String(item.nome), 76, y)
        y += ALTO_EQ_PROF
      } else {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(10)
        doc.setTextColor(80, 80, 80)
        doc.text('Assinatura', 48, y)
        doc.setDrawColor(17, 17, 17)
        doc.line(110, y, W - 48, y)
        y += ALTO_ASSINATURA
      }
    }
  })
  return doc
}

function professorAtivo(eq) {
  return (eq.membros || []).find((m) => m.status === 'ativo' && m.papel === 'professor_orientador')
}

function chave(prof) {
  const uid = String(prof?.uid || '').trim()
  if (uid) return uid
  return `nome:${String(prof?.nome || '').trim().toLocaleLowerCase('pt')}`
}

/** Professores da final, A–Z, com as equipes que orientam. */
export function professoresDaChamada(equipes) {
  const porChave = new Map()
  const sem = []
  for (const eq of equipes || []) {
    const prof = professorAtivo(eq)
    if (!prof) {
      sem.push(eq)
      continue
    }
    const id = chave(prof)
    if (!porChave.has(id)) porChave.set(id, { nome: prof.nome || 'Professor', equipes: [] })
    const item = porChave.get(id)
    if (!item.equipes.some((e) => e.id === eq.id)) item.equipes.push(eq)
  }
  const lista = [...porChave.values()]
    .map((p) => ({
      nome: p.nome,
      equipes: p.equipes.slice().sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt')),
    }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt'))
  return { professores: lista, semProfessor: sem.sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt')) }
}

const ALTURA = 842
const TOPO = 56
const FUNDO = 48
const UTIL = ALTURA - TOPO - FUNDO
const ALTO_EQUIPE = 26
const ALTO_ALUNO = 22

function alunosAtivos(eq) {
  return (eq.membros || [])
    .filter((m) => m.status === 'ativo' && m.papel !== 'professor_orientador')
    .slice()
    .sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt'))
}

/** Uma sala nunca divide página com outra. A mesma sala pode ocupar várias folhas. */
export function paginasPresenca(equipes) {
  const paginas = []
  for (const bloco of agruparPorSala(equipes)) {
    const titulo = bloco.numero ? `Sala ${bloco.numero}` : 'Sem sala'
    let pag = { titulo, continua: false, itens: [] }
    let y = 0
    const quebra = () => {
      paginas.push(pag)
      pag = { titulo, continua: true, itens: [] }
      y = 0
    }
    const cabe = (h) => {
      if (y > 0 && y + h > UTIL) quebra()
    }
    for (const eq of bloco.equipes) {
      const alunos = alunosAtivos(eq)
      cabe(ALTO_EQUIPE + (alunos.length ? ALTO_ALUNO : 0))
      pag.itens.push({ tipo: 'equipe', nome: eq.nome || '' })
      y += ALTO_EQUIPE
      for (const m of alunos) {
        cabe(ALTO_ALUNO)
        pag.itens.push({ tipo: 'aluno', nome: m.nome || '' })
        y += ALTO_ALUNO
      }
    }
    paginas.push(pag)
  }
  return paginas.filter((p) => p.itens.length)
}

export function pdfPresencaSalas(equipes) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const paginas = paginasPresenca(equipes)
  const desenharTopo = (titulo, continua) => {
    doc.setFillColor(130, 24, 26)
    doc.rect(0, 0, W, 36, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.text(continua ? `${titulo}  ·  continuação` : titulo, 48, 24)
    doc.setTextColor(17, 17, 17)
  }
  if (!paginas.length) {
    desenharTopo('Lista de presença — final', false)
    return doc
  }
  paginas.forEach((pag, i) => {
    if (i > 0) doc.addPage()
    desenharTopo(pag.titulo, pag.continua)
    let y = TOPO
    for (const item of pag.itens) {
      if (item.tipo === 'equipe') {
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(12)
        doc.setTextColor(130, 24, 26)
        doc.text(String(item.nome), 48, y)
        y += ALTO_EQUIPE
      } else {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(11)
        doc.setTextColor(17, 17, 17)
        const nome = doc.splitTextToSize(String(item.nome), 190)[0]
        doc.text(nome, 64, y)
        const fimNome = 64 + doc.getTextWidth(nome) + 10
        doc.setDrawColor(170)
        doc.line(Math.min(fimNome, W - 80), y + 2, W - 48, y + 2)
        y += ALTO_ALUNO
      }
    }
  })
  return doc
}
