import { jsPDF } from 'jspdf'
import { agruparPorSala } from './salasFinal.js'

function texto(valor) {
  return String(valor ?? '').replace(/\s+/g, ' ').trim()
}

function fichaDe(portfolio) {
  const p = portfolio && typeof portfolio === 'object' && !Array.isArray(portfolio) ? portfolio : {}
  return {
    artista: texto(p.nomeArtista),
    obra2: texto(p.tituloObra2) || texto(p.link2),
    obra3: texto(p.tituloObra3) || texto(p.link3),
  }
}

function vazia(ficha) {
  return !ficha.artista && !ficha.obra2 && !ficha.obra3
}

function assinatura(ficha) {
  return `${ficha.artista}\0${ficha.obra2}\0${ficha.obra3}`
}

/** Entrega do portfólio usada na correção da final. Fontes iguais contam uma vez. */
export function levantamentoPortfolio(eq) {
  const fontes = []
  const respostas = eq?.respostas
  if (respostas && typeof respostas === 'object' && !Array.isArray(respostas)) {
    for (const [chave, valor] of Object.entries(respostas)) {
      if (!valor || typeof valor !== 'object' || Array.isArray(valor)) continue
      const ficha = fichaDe(valor.portfolio)
      if (vazia(ficha)) continue
      fontes.push({ chave, status: texto(valor.status), ficha })
    }
  }
  const raiz = fichaDe(eq?.portfolio)
  if (!vazia(raiz)) fontes.push({ chave: 'equipe.portfolio', status: '', ficha: raiz })

  const unicas = []
  for (const fonte of fontes) {
    if (!unicas.some((item) => assinatura(item.ficha) === assinatura(fonte.ficha))) unicas.push(fonte)
  }
  const preferida = unicas.find((item) => item.status === 'entregue' && item.chave.startsWith('tarefa_'))
    || unicas.find((item) => item.chave.startsWith('tarefa_'))
    || unicas[0]
    || null
  return {
    ficha: preferida?.ficha || { artista: '', obra2: '', obra3: '' },
    status: preferida?.status || '',
    divergente: unicas.length > 1,
    fontes: unicas,
  }
}

function avisoDe(lev) {
  if (lev.divergente) return `Fontes diferentes: ${lev.fontes.map((f) => f.chave).join(', ')}`
  if (lev.status && lev.status !== 'entregue') return lev.status
  return ''
}

export function linhasLevantamento(equipes) {
  return agruparPorSala(equipes).map((bloco) => ({
    titulo: bloco.numero ? `Sala ${bloco.numero}` : 'Sem sala',
    equipes: bloco.equipes.map((eq) => {
      const lev = levantamentoPortfolio(eq)
      return {
        nome: eq.nome || '',
        id: eq.id,
        artista: lev.ficha.artista,
        obra2: lev.ficha.obra2,
        obra3: lev.ficha.obra3,
        aviso: avisoDe(lev),
      }
    }),
  }))
}

const MARGEM = 28
const CABECALHO = 36
const COLS = [
  { k: 'nome', w: 108, rotulo: 'Equipe' },
  { k: 'id', w: 72, rotulo: 'ID' },
  { k: 'artista', w: 128, rotulo: 'Artista' },
  { k: 'obra2', w: 168, rotulo: 'Obra representativa' },
  { k: 'obra3', w: 168, rotulo: 'Obra sob análise' },
  { k: 'n1', w: 46, rotulo: 'Nota 1' },
  { k: 'n2', w: 46, rotulo: 'Nota 2' },
  { k: 'n3', w: 46, rotulo: 'Nota 3' },
]
const LINHA_TXT = 10
const PAD = 5
const MIN_LINHA = 28
const NOTAS = new Set(['n1', 'n2', 'n3'])

function textosCelula(eq, col) {
  if (NOTAS.has(col.k)) return []
  const base = String(eq[col.k] || '').trim() || '—'
  if (col.k === 'artista' && eq.aviso) return [base, eq.aviso]
  return [base]
}

export function pdfLevantamentoPortfolio(equipes) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  const W = doc.internal.pageSize.getWidth()
  const H = doc.internal.pageSize.getHeight()
  const tabelaW = COLS.reduce((s, c) => s + c.w, 0)
  const x0 = (W - tabelaW) / 2
  const yMax = H - 24

  const wrap = (txt, w) => doc.splitTextToSize(String(txt), w - PAD * 2)
  const alturaLinha = (eq) => {
    let linhas = 1
    for (const col of COLS) {
      const n = textosCelula(eq, col).reduce((acc, t) => acc + wrap(t, col.w).length, 0)
      if (n > linhas) linhas = n
    }
    return Math.max(MIN_LINHA, PAD * 2 + linhas * LINHA_TXT)
  }

  const topo = (titulo, continua) => {
    doc.setFillColor(130, 24, 26)
    doc.rect(0, 0, W, CABECALHO, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.text(continua ? `${titulo}  ·  continuação` : titulo, MARGEM, 23)
    doc.setFontSize(8)
    doc.setFont('helvetica', 'normal')
    doc.text('Nota 1 / 2 / 3: um professor cada', W - MARGEM, 23, { align: 'right' })
    let x = x0
    let y = CABECALHO
    const hHead = 22
    doc.setFillColor(130, 24, 26)
    doc.rect(x0, y, tabelaW, hHead, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    for (const col of COLS) {
      doc.rect(x, y, col.w, hHead)
      doc.text(col.rotulo, x + PAD, y + 14)
      x += col.w
    }
    return y + hHead
  }

  const desenharLinha = (eq, y, h) => {
    let x = x0
    doc.setDrawColor(180)
    doc.setTextColor(17, 17, 17)
    for (const col of COLS) {
      doc.rect(x, y, col.w, h)
      if (!NOTAS.has(col.k)) {
        const partes = textosCelula(eq, col)
        let ty = y + PAD + 8
        partes.forEach((parte, i) => {
          doc.setFont('helvetica', i === 1 ? 'italic' : 'normal')
          doc.setFontSize(i === 1 ? 7 : 8)
          doc.setTextColor(i === 1 ? 130 : 17, i === 1 ? 24 : 17, i === 1 ? 26 : 17)
          for (const ln of wrap(parte, col.w)) {
            doc.text(ln, x + PAD, ty)
            ty += LINHA_TXT
          }
        })
      }
      x += col.w
    }
  }

  const blocos = linhasLevantamento(equipes)
  let primeira = true
  for (const bloco of blocos) {
    let y = primeira ? topo(bloco.titulo, false) : (doc.addPage(), topo(bloco.titulo, false))
    primeira = false
    for (const eq of bloco.equipes) {
      const h = alturaLinha(eq)
      if (y + h > yMax) {
        doc.addPage()
        y = topo(bloco.titulo, true)
      }
      desenharLinha(eq, y, h)
      y += h
    }
  }
  if (primeira) topo('Portfólios das finalistas', false)
  return doc
}
