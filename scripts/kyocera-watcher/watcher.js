import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, readSync, renameSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { emailConfigurado, puxarEmail } from './email.js'
import { aplicarTarja } from './tarja.js'
import { MAX_BYTES, cabecalhoPdf, idDoArquivo, lerMascara, passoEstavel, temEof } from './regras.js'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const ESPERA_EOF_MS = 180_000
const POLL_MS = 2_000

function lerEnv(arquivo) {
  if (!existsSync(arquivo)) return
  for (const linha of readFileSync(arquivo, 'utf8').split('\n')) {
    const t = linha.trim()
    if (!t || t.startsWith('#')) continue
    const i = t.indexOf('=')
    if (i < 1) continue
    const k = t.slice(0, i).trim()
    let v = t.slice(i + 1).trim()
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1)
    if (process.env[k] == null || process.env[k] === '') process.env[k] = v
  }
}

lerEnv(path.join(AQUI, '.env'))

const entrada = process.env.PASTA_ENTRADA
if (!entrada || !process.env.SITE_URL || !process.env.SCAN_INGEST_KEY) {
  console.error('Falta PASTA_ENTRADA, SITE_URL ou SCAN_INGEST_KEY no .env')
  process.exit(1)
}

const base = path.dirname(entrada)
const processando = path.join(base, 'processando')
const enviados = path.join(base, 'enviados')
const falhas = path.join(base, 'falhas')
for (const dir of [entrada, processando, enviados, falhas]) mkdirSync(dir, { recursive: true })

const mascaraPath = path.join(AQUI, 'mascara.json')
const visto = new Map()
const ocupados = new Set()
let cicloOcupado = false

function mover(arquivo, dir, nome) {
  const destino = path.join(dir, nome)
  renameSync(arquivo, existsSync(destino) ? path.join(dir, `${Date.now()}-${nome}`) : destino)
}

function lerPonta(arquivo) {
  const fd = openSync(arquivo, 'r+')
  try {
    const size = statSync(arquivo).size
    const head = Buffer.alloc(Math.min(5, size))
    if (head.length) readSync(fd, head, 0, head.length, 0)
    const n = Math.min(2048, size)
    const tail = Buffer.alloc(n)
    if (n) readSync(fd, tail, 0, n, Math.max(0, size - n))
    return { head, tail }
  } finally {
    closeSync(fd)
  }
}

async function postJson(rota, body) {
  const res = await fetch(`${process.env.SITE_URL.replace(/\/$/, '')}${rota}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.SCAN_INGEST_KEY },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, data }
}

async function subir(buf, ass, nome) {
  const form = new FormData()
  form.append('file', new Blob([buf], { type: 'application/pdf' }), nome)
  form.append('api_key', ass.apiKey)
  form.append('timestamp', String(ass.timestamp))
  form.append('public_id', ass.publicId)
  form.append('signature', ass.signature)
  const res = await fetch(`https://api.cloudinary.com/v1_1/${ass.cloudName}/raw/upload`, { method: 'POST', body: form })
  const data = await res.json().catch(() => ({}))
  return { ok: res.ok, status: res.status, data }
}

async function enviar(arquivo, id, nome) {
  let mascara
  try { mascara = lerMascara(readFileSync(mascaraPath, 'utf8')) } catch { mascara = null }
  if (!mascara) {
    console.error(nome, 'sem mascara valida — nao enviado')
    return mover(arquivo, falhas, nome)
  }
  let tarjado
  let paginas
  try {
    const saida = await aplicarTarja(readFileSync(arquivo), mascara)
    tarjado = saida.pdf
    paginas = saida.paginas
  } catch (err) {
    console.error(nome, err.message)
    return mover(arquivo, falhas, nome)
  }
  console.log(nome, paginas, 'pagina(s)')
  if (tarjado.length > MAX_BYTES) {
    console.error(nome, 'acima de 10 MB')
    return mover(arquivo, falhas, nome)
  }
  let assinatura
  try {
    assinatura = await postJson('/api/correcao-final/scans/assinatura', { equipeId: id, bytes: tarjado.length })
  } catch (err) {
    console.error(nome, 'rede', err.message)
    return mover(arquivo, entrada, nome)
  }
  if (!assinatura.ok) {
    console.error(nome, 'assinatura', assinatura.status)
    return mover(arquivo, assinatura.status >= 500 ? entrada : falhas, nome)
  }
  let up
  try {
    up = await subir(tarjado, assinatura.data, nome)
  } catch (err) {
    console.error(nome, 'upload', err.message)
    return mover(arquivo, entrada, nome)
  }
  if (!up.ok) {
    console.error(nome, 'cloudinary', up.status)
    return mover(arquivo, up.status >= 500 ? entrada : falhas, nome)
  }
  let conf
  try {
    conf = await postJson('/api/correcao-final/scans', {
      equipeId: id,
      publicId: assinatura.data.publicId,
      bytes: tarjado.length,
    })
  } catch (err) {
    console.error(nome, 'confirma', err.message)
    return mover(arquivo, entrada, nome)
  }
  if (!conf.ok) {
    console.error(nome, 'confirma', conf.status)
    return mover(arquivo, conf.status >= 500 ? entrada : falhas, nome)
  }
  const carimbo = new Date().toISOString().replace(/[:.]/g, '-')
  mover(arquivo, enviados, `${id}-${carimbo}.pdf`)
  console.log(nome, 'enviado')
}

async function avaliar(nome) {
  if (ocupados.has(nome)) return
  const arquivo = path.join(entrada, nome)
  let st
  try { st = statSync(arquivo) } catch { return }
  const prev = visto.get(nome)
  const passo = passoEstavel(prev, st.size, st.mtimeMs)
  const desde = prev && passo.estavel > 0 ? prev.desde : Date.now()
  visto.set(nome, { ...passo, desde })
  if (!passo.libera) return

  const id = idDoArquivo(nome)
  if (!id) return mover(arquivo, falhas, nome)

  let ponta
  try {
    ponta = lerPonta(arquivo)
  } catch (err) {
    if (err.code === 'EBUSY' || err.code === 'EPERM' || err.code === 'EACCES') return
    throw err
  }
  if (!cabecalhoPdf(ponta.head)) return mover(arquivo, falhas, nome)
  if (!temEof(ponta.tail)) {
    if (Date.now() - desde > ESPERA_EOF_MS) {
      console.error(nome, 'sem %%EOF depois de 3 min')
      return mover(arquivo, falhas, nome)
    }
    return
  }

  const noProcesso = path.join(processando, nome)
  renameSync(arquivo, noProcesso)
  visto.delete(nome)
  ocupados.add(nome)
  try {
    await enviar(noProcesso, id, nome)
  } finally {
    ocupados.delete(nome)
  }
}

async function ciclo() {
  if (cicloOcupado) return
  cicloOcupado = true
  try {
    const nomes = readdirSync(entrada).filter((n) => n.toLowerCase().endsWith('.pdf') && !n.startsWith('~'))
    const vivos = new Set(nomes)
    for (const k of visto.keys()) if (!vivos.has(k)) visto.delete(k)
    for (const nome of nomes) await avaliar(nome)
  } catch (err) {
    console.error('[watcher]', err.message)
  } finally {
    cicloOcupado = false
  }
}

console.log('Vigiando', entrada)
// ponytail: poll 2s, O(n) na pasta. Upgrade: fs.watch se a pasta passar de milhares de arquivos.
setInterval(ciclo, POLL_MS)
ciclo()

if (emailConfigurado()) {
  console.log('Lendo e-mail de', process.env.IMAP_USER)
  // ponytail: conecta de novo a cada 20s. Upgrade: uma conexão IMAP aberta.
  setInterval(() => puxarEmail(entrada), 20_000)
  puxarEmail(entrada)
} else {
  console.log('E-mail desligado. Preencha IMAP_HOST, IMAP_USER e IMAP_PASS no .env do watcher.')
}
