// OCR.space da prova final: códigos N-/C- e os campos da questão 2.

import { aproximarCodigo } from './provaFinal.js'
// Mesmos códigos de src/app/api/correcao-final/chave.js. Sem hífen o OCR lê "C AXB";
// a lista impede que "NOME" vire N-OME.
const VALIDOS = new Set([
  'N-927', 'N-RVK', 'N-2XV', 'N-GVY', 'N-Y9P', 'N-8FK', 'N-DPU', 'N-6Y3', 'N-YQ9', 'N-53G',
  'N-5BT', 'N-HYM', 'N-PM6', 'N-YUD', 'N-KVY', 'N-EWV', 'N-P46', 'N-23A',
  'C-78G', 'C-FG4', 'C-AXB', 'C-9QD', 'C-BZE', 'C-49M', 'C-RMC', 'C-NY7', 'C-79J', 'C-GPG',
])

const CODIGO = /\b([NC])[\s.\-–—·]*([A-Z0-9]{3})\b/g

export function juntarCaixas(s) {
  const texto = String(s || '').replace(/\s+/g, ' ').trim()
  const partes = texto.split(' ')
  if (partes.length < 4) return texto
  const letras = partes.filter((p) => p.length === 1).length
  if (letras < partes.length * 0.6) return texto
  return texto.split(/\s{2,}/).map((bloco) => bloco.replace(/ /g, '')).join(' ')
}

export function linhasDoOcr(resultado) {
  const linhas = resultado?.TextOverlay?.Lines
  if (Array.isArray(linhas) && linhas.length) {
    const palavras = []
    for (const l of linhas) {
      const palavrasDaLinha = Array.isArray(l.Words) ? l.Words : []
      if (!palavrasDaLinha.length && l.LineText) {
        palavras.push({ x: 0, y: Number(l.MinTop) || 0, t: String(l.LineText).trim() })
      }
      for (const w of palavrasDaLinha) {
        const t = String(w.WordText || '').trim()
        if (t) palavras.push({ x: Number(w.Left) || 0, y: Number(w.Top) || Number(l.MinTop) || 0, t })
      }
    }
    palavras.sort((a, b) => a.y - b.y || a.x - b.x)
    const faixas = []
    for (const p of palavras) {
      const ultima = faixas.at(-1)
      if (ultima && p.y - ultima.y < 22) ultima.itens.push(p)
      else faixas.push({ y: p.y, itens: [p] })
    }
    return faixas.map((f) => f.itens.sort((a, b) => a.x - b.x).map((p) => p.t).join(' ')).filter(Boolean)
  }
  return String(resultado?.ParsedText || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
}

export function codigosDasLinhas(linhas) {
  const saida = []
  for (const linha of linhas) {
    CODIGO.lastIndex = 0
    let m
    while ((m = CODIGO.exec(String(linha).toUpperCase()))) {
      const codigo = aproximarCodigo(`${m[1]}-${m[2]}`, VALIDOS)
      if (codigo) saida.push(codigo)
    }
  }
  return saida.slice(0, 28)
}

function campoDepois(linhas, rotulo, ate) {
  const i = linhas.findIndex((l) => l.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(rotulo))
  if (i < 0) return ''
  const bloco = []
  const mesma = linhas[i].replace(new RegExp(`.*?${rotulo}\\s*:?\\s*`, 'i'), '').trim()
  if (mesma.replace(/[^A-Za-zÀ-ÿ]/g, '').length >= 2) bloco.push(mesma)
  for (let j = i + 1; j < linhas.length; j++) {
    const t = linhas[j].trim()
    const plano = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    if (ate && plano.includes(ate)) break
    if (/quest[aã]o|reda[cç]/i.test(t)) break
    if (t.replace(/[^A-Za-zÀ-ÿ0-9]/g, '').length >= 1) bloco.push(t)
    if (bloco.length >= 4) break
  }
  return juntarCaixas(bloco.join(' '))
}

function legivel(s) {
  const letras = (String(s).match(/[A-Za-zÀ-ÿ]/g) || []).length
  const outros = (String(s).match(/[^A-Za-zÀ-ÿ\s]/g) || []).length
  return letras >= 6 && outros === 0
}

export function parteADasLinhas(linhas) {
  const parteA = {}
  const artista = campoDepois(linhas, 'nome do artista', 'obra analisada')
  const obra = campoDepois(linhas, 'obra analisada', '')
  if (legivel(artista)) parteA.artista = artista.slice(0, 200)
  if (legivel(obra)) parteA.obra = obra.slice(0, 200)
  return parteA
}

export async function ocrSpace(dataUrl, apiKey, engine = '2') {
  const body = new URLSearchParams()
  body.set('base64Image', dataUrl)
  body.set('language', 'por')
  body.set('OCREngine', String(engine))
  body.set('isOverlayRequired', 'true')
  body.set('scale', 'true')
  const res = await fetch('https://api.ocr.space/parse/image', {
    method: 'POST',
    headers: { apikey: apiKey },
    body,
    signal: AbortSignal.timeout(60_000),
  })
  const data = await res.json().catch(() => ({}))
  const erro = [].concat(data.ErrorMessage || [], data.ErrorDetails || []).filter(Boolean).join(' ')
  if (!res.ok || data.IsErroredOnProcessing) throw new Error(`ocr ${res.status} ${erro.slice(0, 160)}`)
  return linhasDoOcr(data.ParsedResults?.[0])
}
