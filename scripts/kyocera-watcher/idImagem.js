import { spawn, spawnSync } from 'node:child_process'
import { createInterface } from 'node:readline'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { deflateSync } from 'node:zlib'
import { getDocument, OPS } from 'pdfjs-dist/legacy/build/pdf.mjs'

const MAX_DIST = 5
const FOLGA = 3
const AQUI = dirname(fileURLToPath(import.meta.url))

const PROMPT = `A imagem é só a linha do topo de uma prova. Ela contém a palavra ID, depois um código de cerca de 20 letras e números, depois a palavra SALA e um número.
Copie exatamente o código que fica entre ID e SALA. Não invente caractere.
Responda só JSON: {"id":""}
Se não houver código, devolva id vazio.`

function crc32(buf) {
  let c = ~0
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i]
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1))
  }
  return ~c >>> 0
}

function chunk(tipo, data) {
  const t = Buffer.from(tipo)
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])))
  return Buffer.concat([len, t, data, crc])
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
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

function distancia(texto, alvo) {
  const n = alvo.length
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  let melhor = prev[n]
  for (let i = 1; i <= texto.length; i++) {
    const cur = [0]
    for (let j = 1; j <= n; j++) {
      const troca = texto[i - 1] === alvo[j - 1] ? 0 : 1
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + troca)
    }
    prev = cur
    if (cur[n] < melhor) melhor = cur[n]
  }
  return melhor
}

function porPonta(texto, ids) {
  const miolo = String(texto || '').replace(/^.*?\bID\b/i, '').replace(/\bSALA\b.*$/i, '')
  const partes = miolo.split(/[^a-z0-9]+/i).map((p) => p.toLowerCase()).filter((p) => p.length >= 4)
  if (partes.length < 2) return ''
  const ini = partes[0]
  const fim = partes[partes.length - 1]
  const achou = []
  for (const id of ids) {
    const alvo = String(id).toLowerCase()
    if (alvo.startsWith(ini) && alvo.endsWith(fim)) achou.push(String(id))
  }
  return achou.length === 1 ? achou[0] : ''
}

/** Escolhe o ID finalista que cabe no texto lido. '' se nada for claro. */
export function escolherId(texto, ids) {
  const colado = String(texto || '').toLowerCase().replace(/[^a-z0-9]/g, '')
  if (colado.length < 10) return ''
  const fontes = [colado, [...colado].reverse().join('')]
  let melhor = null
  let segundo = Infinity
  for (const id of ids) {
    const alvo = String(id).toLowerCase()
    let d = Infinity
    for (const fonte of fontes) d = Math.min(d, distancia(fonte, alvo))
    if (!melhor || d < melhor.d) {
      segundo = melhor ? Math.min(segundo, melhor.d) : segundo
      melhor = { id: String(id), d }
    } else if (d < segundo) segundo = d
  }
  if (melhor && melhor.d <= MAX_DIST && segundo >= melhor.d + FOLGA) return melhor.id
  return porPonta(texto, ids)
}

function chaveEnv(nome) {
  if (process.env[nome]) return process.env[nome]
  try {
    const env = readFileSync(join(AQUI, '..', '..', '.env.local'), 'utf8')
    const linha = env.split(/\r?\n/).find((l) => l.startsWith(`${nome}=`))
    return linha ? linha.slice(nome.length + 1).trim().replace(/^["']|["']$/g, '') : ''
  } catch {
    return ''
  }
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

function linhaDoId(bmp, deBaixo = false) {
  const { w, h, preto } = bmp
  const taxa = (y) => {
    let n = 0
    for (let x = 0; x < w; x += 3) if (preto(x, y)) n++
    return n / Math.ceil(w / 3)
  }
  const faixa = (a, b) => (b - a >= 16 && b - a <= 80 ? { a: Math.max(0, a - 8), b: Math.min(h, b + 8) } : null)
  if (!deBaixo) {
    const y1 = Math.ceil(h * 0.2)
    let y = 0
    while (y < y1) {
      if (taxa(y) < 0.004) {
        y++
        continue
      }
      const a = y
      while (y < y1 && taxa(y) >= 0.004) y++
      const rec = faixa(a, y)
      if (rec) return rec
    }
    return null
  }
  const y0 = Math.floor(h * 0.8)
  let y = h - 1
  while (y > y0) {
    if (taxa(y) < 0.004) {
      y--
      continue
    }
    const b = y + 1
    while (y > y0 && taxa(y) >= 0.004) y--
    const rec = faixa(y + 1, b)
    if (rec) return rec
  }
  return null
}

function pngDaFaixa(bmp, rec, espelhar, girar = false) {
  const { w, preto } = bmp
  const alt = rec.b - rec.a
  let x0 = 0
  let x1 = w - 1
  const coluna = (x) => {
    for (let yy = 0; yy < alt; yy += 2) if (preto(x, rec.a + yy)) return true
    return false
  }
  while (x0 < w && !coluna(x0)) x0++
  while (x1 > x0 && !coluna(x1)) x1--
  const largura = x1 - x0 + 1
  const escala = 3
  const margem = 16
  const ow = (largura + margem * 2) * escala
  const oh = (alt + margem * 2) * escala
  const cru = Buffer.alloc(ow * oh, 255)
  let tinta = 0
  for (let yy = 0; yy < alt; yy++) {
    for (let x = 0; x < largura; x++) {
      const sx = espelhar || girar ? x1 - x : x0 + x
      const sy = girar ? rec.b - 1 - yy : rec.a + yy
      if (!preto(sx, sy)) continue
      tinta++
      for (let dy = 0; dy < escala; dy++) {
        for (let dx = 0; dx < escala; dx++) {
          cru[(margem * escala + yy * escala + dy) * ow + (margem * escala + x * escala + dx)] = 0
        }
      }
    }
  }
  if (tinta * escala * escala > (ow * oh) / 2) {
    for (let i = 0; i < cru.length; i++) cru[i] = 255 - cru[i]
  }
  return pngCinza(ow, oh, cru)
}

async function paginas(bytes) {
  const doc = await getDocument({
    data: new Uint8Array(bytes),
    useWorkerFetch: false,
    isEvalSupported: false,
    disableFontFace: true,
  }).promise
  try {
    const ordem = []
    if (doc.numPages >= 2) ordem.push(2)
    if (doc.numPages >= 3) ordem.push(3)
    if (doc.numPages >= 1) ordem.push(1)
    const bitmaps = []
    for (const n of ordem) {
      const page = await doc.getPage(n)
      const ops = await page.getOperatorList()
      for (let i = 0; i < ops.fnArray.length; i++) {
        if (ops.fnArray[i] !== OPS.paintImageXObject) continue
        const img = await new Promise((resolve) => page.objs.get(ops.argsArray[i][0], resolve))
        bitmaps.push(bitmapDaPagina(img))
        break
      }
    }
    return bitmaps
  } finally {
    await doc.destroy()
  }
}

function textoDoJson(bruto) {
  const ini = String(bruto || '').indexOf('{')
  const fim = String(bruto || '').lastIndexOf('}')
  if (ini < 0 || fim <= ini) return ''
  try {
    return String(JSON.parse(String(bruto).slice(ini, fim + 1)).id || '')
  } catch {
    return ''
  }
}

async function pedirGemini(png, key) {
  const modelo = process.env.GEMINI_VISION_MODEL || chaveEnv('GEMINI_VISION_MODEL') || 'gemini-2.5-flash'
  let ultimo = 'gemini'
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`, {
      method: 'POST',
      signal: AbortSignal.timeout(45_000),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: PROMPT },
            { inline_data: { mime_type: 'image/png', data: png.toString('base64') } },
          ],
        }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json' },
      }),
    })
    if (res.status === 429 || res.status >= 500) {
      ultimo = `gemini ${res.status}`
      await new Promise((r) => setTimeout(r, 8_000 * (tentativa + 1)))
      continue
    }
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(`gemini ${res.status} ${String(err?.error?.message || '').slice(0, 160)}`)
    }
    const data = await res.json()
    return textoDoJson(data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join(''))
  }
  throw new Error(ultimo)
}

async function pedirGroq(png) {
  const key = chaveEnv('GROQ_API_KEY')
  if (!key) throw new Error('GROQ_API_KEY ausente')
  let ultimo = 'visão'
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal: AbortSignal.timeout(45_000),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b',
        temperature: 0,
        max_completion_tokens: 200,
        response_format: { type: 'json_object' },
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: PROMPT },
            { type: 'image_url', image_url: { url: `data:image/png;base64,${png.toString('base64')}` } },
          ],
        }],
      }),
    })
    if (res.status === 429 || res.status >= 500) {
      ultimo = `visão ${res.status}`
      await new Promise((r) => setTimeout(r, 8_000 * (tentativa + 1)))
      continue
    }
    if (!res.ok) throw new Error(`visão ${res.status}`)
    const data = await res.json()
    return textoDoJson(data?.choices?.[0]?.message?.content || '')
  }
  throw new Error(ultimo)
}

let ocrProc = null
let ocrLeitura = null
let ocrEspera = null

function pythonDoOcr() {
  const local = join(process.env.LOCALAPPDATA || '', 'Programs', 'Python', 'Python313', 'python.exe')
  if (existsSync(local)) return { exe: local, args: ['-u', join(AQUI, 'ocr_linha.py')] }
  return { exe: 'py', args: ['-3.13', '-u', join(AQUI, 'ocr_linha.py')] }
}

function garantirOcr() {
  if (ocrProc && ocrProc.exitCode == null) return true
  const { exe, args } = pythonDoOcr()
  ocrProc = spawn(exe, args, { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true })
  ocrLeitura = createInterface({ input: ocrProc.stdout })
  ocrLeitura.on('line', (linha) => {
    const espera = ocrEspera
    ocrEspera = null
    if (espera) espera(String(linha || '').trim())
  })
  ocrProc.on('exit', () => {
    ocrProc = null
    if (ocrEspera) {
      const espera = ocrEspera
      ocrEspera = null
      espera('')
    }
  })
  return true
}

function ocrRapid(png) {
  const pasta = mkdtempSync(join(tmpdir(), 'dhpb-id-'))
  const arquivo = join(pasta, 'faixa.png')
  writeFileSync(arquivo, png)
  return new Promise((resolve) => {
    const acabar = (texto) => {
      clearTimeout(timer)
      rmSync(pasta, { recursive: true, force: true })
      resolve(texto)
    }
    const timer = setTimeout(() => acabar(''), 45_000)
    try {
      garantirOcr()
      ocrEspera = acabar
      ocrProc.stdin.write(`${arquivo}\n`)
    } catch {
      acabar('')
    }
  })
}

function ocrWindows(png) {
  const pasta = mkdtempSync(join(tmpdir(), 'dhpb-id-'))
  const arquivo = join(pasta, 'faixa.png')
  try {
    writeFileSync(arquivo, png)
    const r = spawnSync(
      'powershell.exe',
      ['-NoProfile', '-File', join(AQUI, 'ocr-linha.ps1'), arquivo],
      { encoding: 'utf8', timeout: 20_000, windowsHide: true },
    )
    if (r.status !== 0) return ''
    return String(r.stdout || '').trim()
  } catch {
    return ''
  } finally {
    rmSync(pasta, { recursive: true, force: true })
  }
}

async function lerFaixa(png) {
  const rapid = await ocrRapid(png)
  if (rapid.replace(/[^a-z0-9]/gi, '').length >= 12) return rapid
  const local = ocrWindows(png)
  if (local.replace(/[^a-z0-9]/gi, '').length >= 12) return local
  const gemini = chaveEnv('GEMINI_API_KEY')
  if (!gemini) return pedirGroq(png)
  try {
    return await pedirGemini(png, gemini)
  } catch (err) {
    if (!/gemini 402/.test(err.message)) throw err
    return pedirGroq(png)
  }
}

/** Lê o ID no topo da imagem, entre ID e SALA. Devolve { id, texto, erro }. */
export async function lerIdNaImagem(bytes, ids) {
  const lista = [...ids]
  if (!lista.length) return { id: '', texto: '' }
  const lidos = []
  try {
    const bitmaps = await paginas(bytes)
    for (const bmp of bitmaps) {
      const tentativas = [
        [linhaDoId(bmp, false), false],
        [linhaDoId(bmp, true), true],
      ]
      for (const [rec, girar] of tentativas) {
        if (!rec) continue
        let texto = ''
        try {
          texto = await lerFaixa(pngDaFaixa(bmp, rec, false, girar))
        } catch (err) {
          return { id: '', texto: lidos.join(' | '), erro: err.message }
        }
        if (texto) lidos.push(texto)
        const id = lista.find((item) => item === texto) || escolherId(texto, lista)
        if (id) return { id, texto: lidos.join(' | ') }
      }
    }
    return { id: '', texto: lidos.join(' | ') }
  } catch (err) {
    return { id: '', texto: lidos.join(' | '), erro: err.message }
  }
}
