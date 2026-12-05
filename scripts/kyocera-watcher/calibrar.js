import { spawn } from 'node:child_process'
import { createReadStream, existsSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { lerMascara } from './regras.js'
import { aplicarTarja } from './tarja.js'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const PROVA = path.join(AQUI, '.prova-teste.pdf')
const PREVIA = path.join(AQUI, 'previa.pdf')
const MASCARA = path.join(AQUI, 'mascara.json')
const PAGINA = path.join(AQUI, 'calibrar.html')
const VENDOR = path.join(AQUI, 'node_modules', 'pdfjs-dist', 'build')
const MAX = 40_000_000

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

function abrir(url) {
  spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref()
}

function servirArquivo(res, arquivo, tipo) {
  if (!existsSync(arquivo) || !statSync(arquivo).isFile()) {
    res.writeHead(404)
    res.end()
    return
  }
  res.writeHead(200, { 'content-type': tipo, 'content-disposition': 'inline' })
  createReadStream(arquivo).pipe(res)
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1')
  try {
    if (req.method === 'GET' && url.pathname === '/') {
      if (!existsSync(PAGINA)) return json(res, 500, { erro: 'calibrar.html não encontrado' })
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      createReadStream(PAGINA).pipe(res)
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
      servirArquivo(res, PROVA, 'application/pdf')
      return
    }
    if (req.method === 'GET' && url.pathname === '/previa.pdf') {
      servirArquivo(res, PREVIA, 'application/pdf')
      return
    }
    if (req.method === 'GET' && url.pathname === '/mascara') {
      if (!existsSync(MASCARA)) return json(res, 404, { erro: 'Sem máscara salva' })
      const mascara = lerMascara(readFileSync(MASCARA, 'utf8'))
      if (!mascara) return json(res, 404, { erro: 'Máscara inválida' })
      return json(res, 200, mascara)
    }
    if (req.method === 'POST' && url.pathname === '/pdf') {
      const buf = await lerCorpo(req, MAX)
      if (!buf.subarray(0, 5).toString('latin1').startsWith('%PDF-')) {
        return json(res, 400, { erro: 'Não é PDF' })
      }
      writeFileSync(PROVA, buf)
      if (existsSync(PREVIA)) unlinkSync(PREVIA)
      return json(res, 200, { ok: true, bytes: buf.length })
    }
    if (req.method === 'POST' && url.pathname === '/previa') {
      const mascara = lerMascara((await lerCorpo(req, 100_000)).toString('utf8'))
      if (!mascara) return json(res, 400, { erro: 'Retângulo inválido' })
      if (!existsSync(PROVA)) return json(res, 400, { erro: 'Abra a prova teste antes' })
      try {
        const { pdf } = await aplicarTarja(readFileSync(PROVA), mascara)
        writeFileSync(PREVIA, pdf)
      } catch (err) {
        return json(res, 400, { erro: err.message || 'Não foi possível aplicar a tarja' })
      }
      return json(res, 200, { ok: true, url: `/previa.pdf?t=${Date.now()}` })
    }
    if (req.method === 'POST' && url.pathname === '/mascara') {
      const mascara = lerMascara((await lerCorpo(req, 100_000)).toString('utf8'))
      if (!mascara) return json(res, 400, { erro: 'Retângulo inválido' })
      writeFileSync(MASCARA, JSON.stringify(mascara, null, 2))
      return json(res, 200, { ok: true, pagina: mascara.pagina, caminho: MASCARA })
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
if (!existsSync(PAGINA)) {
  console.error('Falta calibrar.html na pasta scripts/kyocera-watcher')
  process.exit(1)
}

const portaPedida = Number(process.env.CALIBRAR_PORTA) || 0
server.listen(portaPedida, '127.0.0.1', () => {
  const porta = server.address().port
  const endereco = `http://127.0.0.1:${porta}`
  console.log(endereco)
  if (process.env.CALIBRAR_ABRIR !== '0') abrir(endereco)
  if (existsSync(MASCARA)) {
    const m = lerMascara(readFileSync(MASCARA, 'utf8'))
    console.log(m ? `Máscara atual: página ${m.pagina}, ${m.retangulos.length} retângulo(s)` : 'Máscara atual inválida; calibre de novo.')
  }
})
