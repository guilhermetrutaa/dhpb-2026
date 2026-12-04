import { spawn } from 'node:child_process'
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { lerMascara } from './regras.js'
import { aplicarTarja } from './tarja.js'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const PROVA = path.join(AQUI, '.prova-teste.pdf')
const PREVIA = path.join(AQUI, 'previa.pdf')
const MASCARA = path.join(AQUI, 'mascara.json')
const VENDOR = path.join(AQUI, 'node_modules', 'pdfjs-dist', 'build')
const MAX = 40_000_000

const HTML = `<!doctype html>
<meta charset="utf-8">
<title>Calibrar tarja</title>
<style>
  body { font-family: sans-serif; margin: 24px; background: #111; color: #fff; }
  button, label.botao { background: #82181A; color: #fff; border: 2px solid #540f11; padding: 8px 12px; font-weight: 700; cursor: pointer; }
  button.sec { background: #242424; border-color: #444; }
  #palco { position: relative; display: inline-block; margin-top: 16px; background: #fff; }
  #marca { position: absolute; left: 0; top: 0; cursor: crosshair; }
  p { max-width: 720px; line-height: 1.4; }
</style>
<h1>Tarja da página 1</h1>
<p>Solte a prova teste. Arraste um retângulo em cima do nome. A tarja sai só na primeira página. Desenhe maior que o texto.</p>
<p>
  <label class="botao">Abrir PDF<input id="arquivo" type="file" accept="application/pdf" hidden></label>
  <button id="previa" type="button">Ver tarja</button>
  <button id="usar" type="button">Usar esta máscara</button>
  <button id="desfazer" class="sec" type="button">Desfazer</button>
  <button id="ant" class="sec" type="button">Página anterior</button>
  <button id="prox" class="sec" type="button">Próxima página</button>
  <span id="info"></span>
</p>
<div id="palco"><canvas id="pagina"></canvas><canvas id="marca"></canvas></div>
<script type="module">
import * as pdfjs from '/vendor/pdf.min.mjs'
pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.mjs'

const pagina = document.getElementById('pagina')
const marca = document.getElementById('marca')
const ctx = marca.getContext('2d')
const info = document.getElementById('info')
let pdf, num = 1, largura = 0, altura = 0, retangulos = [], arraste = null

function desenhar() {
  ctx.clearRect(0, 0, marca.width, marca.height)
  ctx.fillStyle = 'rgba(0,0,0,.85)'
  const lista = arraste ? retangulos.concat([arraste]) : retangulos
  for (const r of lista) ctx.fillRect(r.x * marca.width, r.y * marca.height, r.w * marca.width, r.h * marca.height)
}

async function mostrar() {
  const page = await pdf.getPage(num)
  const base = page.getViewport({ scale: 1 })
  if (num === 1) { largura = base.width; altura = base.height }
  const escala = Math.min(1.4, 900 / base.width)
  const vista = page.getViewport({ scale: escala })
  for (const c of [pagina, marca]) { c.width = vista.width; c.height = vista.height }
  await page.render({ canvasContext: pagina.getContext('2d'), viewport: vista }).promise
  desenhar()
  info.textContent = 'Página ' + num + ' de ' + pdf.numPages + (num === 1 ? ' — marque o nome aqui' : ' — sem tarja')
}

function ponto(ev) {
  const box = marca.getBoundingClientRect()
  return {
    x: Math.min(1, Math.max(0, (ev.clientX - box.left) / box.width)),
    y: Math.min(1, Math.max(0, (ev.clientY - box.top) / box.height)),
  }
}

marca.addEventListener('mousedown', (ev) => {
  if (num !== 1 || !pdf) return
  arraste = { ...ponto(ev), w: 0, h: 0, x0: 0, y0: 0 }
  const p = ponto(ev)
  arraste.x0 = p.x
  arraste.y0 = p.y
  arraste.x = p.x
  arraste.y = p.y
})
marca.addEventListener('mousemove', (ev) => {
  if (!arraste) return
  const p = ponto(ev)
  arraste.x = Math.min(arraste.x0, p.x)
  arraste.y = Math.min(arraste.y0, p.y)
  arraste.w = Math.abs(p.x - arraste.x0)
  arraste.h = Math.abs(p.y - arraste.y0)
  desenhar()
})
function soltar() {
  if (!arraste) return
  if (arraste.w > 0.005 && arraste.h > 0.005) retangulos.push({ x: arraste.x, y: arraste.y, w: arraste.w, h: arraste.h })
  arraste = null
  desenhar()
}
marca.addEventListener('mouseup', soltar)
marca.addEventListener('mouseleave', soltar)

document.getElementById('arquivo').addEventListener('change', async (ev) => {
  const file = ev.target.files[0]
  if (!file) return
  const res = await fetch('/pdf', { method: 'POST', body: file })
  if (!res.ok) { info.textContent = 'Não salvou o PDF'; return }
  const buf = await file.arrayBuffer()
  pdf = await pdfjs.getDocument({ data: buf }).promise
  num = 1
  retangulos = []
  await mostrar()
})
document.getElementById('ant').onclick = async () => { if (pdf && num > 1) { num--; await mostrar() } }
document.getElementById('prox').onclick = async () => { if (pdf && num < pdf.numPages) { num++; await mostrar() } }
document.getElementById('desfazer').onclick = () => { retangulos.pop(); desenhar() }

function corpo() {
  return { pagina: 1, largura, altura, retangulos }
}
async function mandar(url) {
  if (!retangulos.length) { info.textContent = 'Marque o nome antes'; return }
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo()) })
  const data = await res.json().catch(() => ({}))
  info.textContent = data.mensagem || data.erro || res.status
}
document.getElementById('previa').onclick = () => mandar('/previa')
document.getElementById('usar').onclick = () => mandar('/mascara')
</script>`

function json(res, status, corpo) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(corpo))
}

function lerCorpo(req, limite) {
  return new Promise((resolve, reject) => {
    const pedacos = []
    let total = 0
    req.on('data', (c) => {
      total += c.length
      if (total > limite) {
        reject(Object.assign(new Error('grande'), { code: 'GRANDE' }))
        req.destroy()
        return
      }
      pedacos.push(c)
    })
    req.on('end', () => resolve(Buffer.concat(pedacos)))
    req.on('error', reject)
  })
}

function abrir(arquivo) {
  spawn('cmd', ['/c', 'start', '', arquivo], { detached: true, stdio: 'ignore' }).unref()
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  try {
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(HTML)
      return
    }
    if (req.method === 'GET' && url.pathname.startsWith('/vendor/')) {
      const rel = decodeURIComponent(url.pathname.slice('/vendor/'.length))
      const raiz = path.resolve(VENDOR)
      const arquivo = path.resolve(raiz, rel)
      if (arquivo !== raiz && !arquivo.startsWith(raiz + path.sep)) {
        res.writeHead(403)
        res.end()
        return
      }
      if (!existsSync(arquivo) || !statSync(arquivo).isFile()) {
        res.writeHead(404)
        res.end('rode npm install em scripts/kyocera-watcher')
        return
      }
      const tipo = arquivo.endsWith('.mjs') || arquivo.endsWith('.js') ? 'text/javascript' : 'application/octet-stream'
      res.writeHead(200, { 'content-type': tipo })
      createReadStream(arquivo).pipe(res)
      return
    }
    if (req.method === 'GET' && url.pathname === '/prova.pdf') {
      if (!existsSync(PROVA)) return json(res, 404, { erro: 'Sem prova teste' })
      res.writeHead(200, { 'content-type': 'application/pdf' })
      createReadStream(PROVA).pipe(res)
      return
    }
    if (req.method === 'POST' && url.pathname === '/pdf') {
      const buf = await lerCorpo(req, MAX)
      if (!buf.subarray(0, 5).toString('latin1').startsWith('%PDF-')) return json(res, 400, { erro: 'Não é PDF' })
      writeFileSync(PROVA, buf)
      return json(res, 200, { ok: true, bytes: buf.length })
    }
    if (req.method === 'POST' && (url.pathname === '/previa' || url.pathname === '/mascara')) {
      const mascara = lerMascara((await lerCorpo(req, 100_000)).toString('utf8'))
      if (!mascara) return json(res, 400, { erro: 'Retângulo inválido' })
      if (!existsSync(PROVA)) return json(res, 400, { erro: 'Abra a prova teste antes' })
      if (url.pathname === '/mascara') {
        writeFileSync(MASCARA, JSON.stringify(mascara, null, 2))
        return json(res, 200, { mensagem: 'Máscara salva. Os próximos scans usam esta tarja.' })
      }
      const { pdf } = await aplicarTarja(readFileSync(PROVA), mascara)
      writeFileSync(PREVIA, pdf)
      abrir(PREVIA)
      return json(res, 200, { mensagem: 'Prévia aberta. Confira a capa e as outras páginas.' })
    }
    res.writeHead(404)
    res.end()
  } catch (err) {
    if (err.code === 'GRANDE') return json(res, 413, { erro: 'Arquivo grande demais' })
    console.error(err)
    json(res, 500, { erro: err.message || 'falha' })
  }
})

if (!existsSync(VENDOR)) {
  console.error('Falta pdfjs. Na pasta scripts/kyocera-watcher rode: npm install')
  process.exit(1)
}

server.listen(0, '127.0.0.1', () => {
  const porta = server.address().port
  const endereco = `http://127.0.0.1:${porta}`
  console.log(endereco)
  abrir(endereco)
  if (existsSync(MASCARA)) console.log('Máscara atual', statSync(MASCARA).size, 'bytes')
})
