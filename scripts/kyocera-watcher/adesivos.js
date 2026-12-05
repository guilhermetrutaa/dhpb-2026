// Adesivo = retângulo preto com o nome em cima e o código N- ou C- embaixo.
// O texto impresso da prova e o quadrado vazio do anexo não entram.

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'
import * as pdfWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs'
import { codigosDasLinhas, ocrSpace, parteADasLinhas } from '../../src/lib/ocrProva.js'

globalThis.pdfjsWorker = pdfWorker

const AQUI = dirname(fileURLToPath(import.meta.url))

function crc32(buf) {
  let c = ~0
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return ~c >>> 0
}

function pngCinza(largura, altura, cru) {
  const rows = Buffer.alloc((largura + 1) * altura)
  for (let y = 0; y < altura; y++) {
    rows[(largura + 1) * y] = 0
    cru.copy(rows, (largura + 1) * y + 1, y * largura, (y + 1) * largura)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(largura, 0)
  ihdr.writeUInt32BE(altura, 4)
  ihdr[8] = 8
  const tipo = (nome, dados) => {
    const t = Buffer.from(nome)
    const len = Buffer.alloc(4)
    len.writeUInt32BE(dados.length)
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(Buffer.concat([t, dados])))
    return Buffer.concat([len, t, dados, crc])
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    tipo('IHDR', ihdr),
    tipo('IDAT', deflateSync(rows)),
    tipo('IEND', Buffer.alloc(0)),
  ])
}

function bitmapDaPagina(img) {
  const w = img.width
  const h = img.height
  const data = img.data
  const packed = data.length < w * h
  const stride = Math.ceil(w / 8)
  const preto = packed
    ? (x, y) => ((data[y * stride + (x >> 3)] >> (7 - (x & 7))) & 1) === 0
    : (x, y) => {
        const i = (y * w + x) * (data.length >= w * h * 3 ? 3 : 1)
        const r = data[i]
        const g = data.length >= w * h * 3 ? data[i + 1] : r
        const b = data.length >= w * h * 3 ? data[i + 2] : r
        return r * 0.3 + g * 0.59 + b * 0.11 < 128
      }
  return { w, h, preto }
}

function dilatar(ink, mw, mh, raio) {
  const h = new Uint8Array(mw * mh)
  const v = new Uint8Array(mw * mh)
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      let on = 0
      for (let dx = -raio; dx <= raio && !on; dx++) {
        const xx = x + dx
        if (xx >= 0 && xx < mw && ink[y * mw + xx]) on = 1
      }
      h[y * mw + x] = on
    }
  }
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      let on = 0
      for (let dy = -raio; dy <= raio && !on; dy++) {
        const yy = y + dy
        if (yy >= 0 && yy < mh && h[yy * mw + x]) on = 1
      }
      v[y * mw + x] = on
    }
  }
  return v
}

/** Retângulos pretos grandes. Coordenadas na imagem original. */
export function acharAdesivos(bmp) {
  const passo = 2
  const mw = Math.floor(bmp.w / passo)
  const mh = Math.floor(bmp.h / passo)
  const ink = new Uint8Array(mw * mh)
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      if (bmp.preto(Math.min(bmp.w - 1, x * passo), Math.min(bmp.h - 1, y * passo))) ink[y * mw + x] = 1
    }
  }
  const dil = dilatar(ink, mw, mh, 4)
  const visto = new Uint8Array(mw * mh)
  const caixas = []
  const pilha = []
  for (let i = 0; i < dil.length; i++) {
    if (!dil[i] || visto[i]) continue
    let x0 = mw
    let x1 = 0
    let y0 = mh
    let y1 = 0
    let area = 0
    let pretos = 0
    pilha.push(i)
    visto[i] = 1
    while (pilha.length) {
      const p = pilha.pop()
      const x = p % mw
      const y = (p - x) / mw
      area++
      if (ink[p]) pretos++
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
      if (x > 0 && dil[p - 1] && !visto[p - 1]) { visto[p - 1] = 1; pilha.push(p - 1) }
      if (x + 1 < mw && dil[p + 1] && !visto[p + 1]) { visto[p + 1] = 1; pilha.push(p + 1) }
      if (y > 0 && dil[p - mw] && !visto[p - mw]) { visto[p - mw] = 1; pilha.push(p - mw) }
      if (y + 1 < mh && dil[p + mw] && !visto[p + mw]) { visto[p + mw] = 1; pilha.push(p + mw) }
    }
    const bw = x1 - x0 + 1
    const bh = y1 - y0 + 1
    const fill = pretos / (bw * bh)
    const ypx = y0 * passo
    if (bw < 90 || bh < 22 || bh > 160 || bw / bh < 1.3 || bw / bh > 8 || fill < 0.42) continue
    if (ypx < bmp.h * 0.04 || (y1 + 1) * passo > bmp.h * 0.9) continue
    caixas.push({ x: x0 * passo, y: ypx, w: bw * passo, h: bh * passo, fill: Math.round(fill * 100) })
  }
  const linhas = []
  for (const caixa of caixas.sort((a, b) => a.y - b.y || a.x - b.x)) {
    const linha = linhas.find((item) => Math.abs(item.y - caixa.y) < 40)
    if (linha) linha.itens.push(caixa)
    else linhas.push({ y: caixa.y, itens: [caixa] })
  }
  return linhas.flatMap((linha) => linha.itens.sort((a, b) => a.x - b.x))
}

function faixaPng(bmp, caixas) {
  const cortes = caixas.map((caixa) => {
    const x0 = Math.max(0, caixa.x)
    const y0 = Math.max(0, caixa.y)
    const w = Math.min(bmp.w - x0, caixa.w)
    const h = Math.min(bmp.h - y0, caixa.h)
    const cru = Buffer.alloc(w * h, 255)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!bmp.preto(x0 + x, y0 + y)) cru[y * w + x] = 0
      }
    }
    return { w, h, cru }
  })
  const gap = 16
  const w = Math.max(...cortes.map((c) => c.w))
  const h = cortes.reduce((s, c) => s + c.h, 0) + gap * Math.max(0, cortes.length - 1)
  const cru = Buffer.alloc(w * h, 255)
  let y = 0
  for (const c of cortes) {
    for (let row = 0; row < c.h; row++) c.cru.copy(cru, (y + row) * w, row * c.w, row * c.w + c.w)
    y += c.h + gap
  }
  return pngCinza(w, h, cru)
}

function chaveOcr() {
  if (process.env.OCR_SPACE_API_KEY) return process.env.OCR_SPACE_API_KEY
  try {
    const env = readFileSync(join(AQUI, '..', '..', '.env.local'), 'utf8')
    const linha = env.split(/\r?\n/).find((l) => l.startsWith('OCR_SPACE_API_KEY='))
    return linha ? linha.slice('OCR_SPACE_API_KEY='.length).trim().replace(/^["']|["']$/g, '') : ''
  } catch {
    return ''
  }
}

function topoPng(bmp) {
  const y1 = Math.floor(bmp.h * 0.42)
  const passo = 2
  const w = Math.ceil(bmp.w / passo)
  const h = Math.ceil(y1 / passo)
  const cru = Buffer.alloc(w * h, 255)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (bmp.preto(Math.min(bmp.w - 1, x * passo), Math.min(bmp.h - 1, y * passo))) cru[y * w + x] = 0
    }
  }
  return pngCinza(w, h, cru)
}

async function pedirPagina(png) {
  const key = chaveOcr()
  if (!key) throw new Error('OCR_SPACE_API_KEY ausente')
  const linhas = await ocrSpace(`data:image/png;base64,${png.toString('base64')}`, key)
  return codigosDasLinhas(linhas)
}

async function bitmaps(bytes) {
  const doc = await getDocument({
    data: new Uint8Array(bytes),
    useWorkerFetch: false,
    isEvalSupported: false,
    disableFontFace: true,
  }).promise
  try {
    const saida = []
    for (let n = 1; n <= doc.numPages && n <= 8; n++) {
      const page = await doc.getPage(n)
      const ops = await page.getOperatorList()
      for (let i = 0; i < ops.fnArray.length; i++) {
        if (ops.fnArray[i] !== OPS.paintImageXObject) continue
        const img = await new Promise((resolve) => page.objs.get(ops.argsArray[i][0], resolve))
        saida.push(bitmapDaPagina(img))
        break
      }
    }
    return saida
  } finally {
    await doc.destroy()
  }
}

/** Lê os códigos na ordem da prova e, se achar, o artista e a obra da questão 2. */
export async function lerAdesivos(bytes) {
  const paginas = await bitmaps(bytes)
  const codigos = []
  const parteA = {}
  const key = chaveOcr()
  let formas = 0
  let viuAdesivo = false
  for (const bmp of paginas) {
    const caixas = acharAdesivos(bmp)
    if (caixas.length) {
      viuAdesivo = true
      for (let i = 0; i < caixas.length; i += 4) {
        const grupo = caixas.slice(i, i + 4)
        const lidos = await pedirPagina(faixaPng(bmp, grupo))
        if (lidos.length === grupo.length) {
          codigos.push(...lidos)
          continue
        }
        for (const caixa of grupo) {
          const um = await pedirPagina(faixaPng(bmp, [caixa]))
          codigos.push(um[0] || '')
        }
      }
      continue
    }
    if (!viuAdesivo || !key || formas >= 2 || (parteA.artista && parteA.obra)) continue
    formas++
    try {
      const linhas = await ocrSpace(`data:image/png;base64,${topoPng(bmp).toString('base64')}`, key)
      const lido = parteADasLinhas(linhas)
      if (lido.artista && !parteA.artista) parteA.artista = lido.artista
      if (lido.obra && !parteA.obra) parteA.obra = lido.obra
    } catch {
      /* página sem o formulário não impede os adesivos */
    }
  }
  return { codigos: codigos.slice(0, 28), parteA }
}
