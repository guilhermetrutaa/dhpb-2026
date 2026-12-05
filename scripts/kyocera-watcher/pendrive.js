import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { lerIdNaImagem } from './idImagem.js'
import { lerIdDoPdf } from './idPdf.js'
import { MAX_BYTES, cabecalhoPdf, idDoArquivo, lerMascara, passoEstavel, temEof } from './regras.js'
import { aplicarTarja } from './tarja.js'

const AQUI = path.dirname(fileURLToPath(import.meta.url))
const MASCARA = path.join(AQUI, 'mascara.json')
const LEDGER = '.dhpb-enviados.json'
const ATUALIZA_FINALISTAS_MS = 30 * 60_000

const args = process.argv.slice(2)
const once = args.includes('--once')
const dryRun = args.includes('--dry-run')
const indicePasta = args.findIndex((a) => a === '--pasta' || a.startsWith('--pasta='))
let pastaFixa = ''
if (indicePasta >= 0) {
  const bruto = args[indicePasta].includes('=')
    ? args[indicePasta].slice(args[indicePasta].indexOf('=') + 1)
    : args[indicePasta + 1] || ''
  if (!bruto) {
    console.error('--pasta precisa de um caminho.')
    process.exit(1)
  }
  pastaFixa = path.resolve(bruto)
}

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

const INTERVALO_MS = Math.max(2000, Number(process.env.SCAN_INTERVALO_MS) || 5000)
const RETRY_MS = Math.max(10000, Number(process.env.SCAN_RETENTAR_MS) || 30000)
const DADOS = path.resolve(
  process.env.PASTA_DADOS ||
    (process.platform === 'win32' ? 'C:\\DHPB\\scans\\pendrive' : path.join(os.tmpdir(), 'dhpb-pendrive'))
)

const site = String(process.env.SITE_URL || '').replace(/\/$/, '')
const chave = String(process.env.SCAN_INGEST_KEY || '')
if (!site || !chave) {
  console.error('Falta SITE_URL ou SCAN_INGEST_KEY no .env do watcher.')
  process.exit(1)
}

const visto = new Map()
const tentativas = new Map()
const ocupados = new Set()
const resultados = []
let cicloOcupado = false
let finais = null
let finaisEm = 0
let raizAtual = null
let ledger = {}
let mascara = null

const ehDir = (p) => {
  try {
    return statSync(p).isDirectory()
  } catch {
    return false
  }
}

const dormir = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function carregarLedger(raiz) {
  try {
    return JSON.parse(readFileSync(path.join(raiz, LEDGER), 'utf8')) || {}
  } catch {
    return {}
  }
}

function salvarLedger() {
  if (!raizAtual) return
  try {
    writeFileSync(path.join(raizAtual, LEDGER), JSON.stringify(ledger, null, 2))
  } catch (err) {
    console.error('[pendrive] ledger', err.message)
  }
}

function jaEnviado(registro, st) {
  return !!(
    registro &&
    Number(registro.bytes) === st.size &&
    Math.abs(Number(registro.mtimeMs) - st.mtimeMs) < 2000
  )
}

function acharRaiz() {
  if (pastaFixa) return pastaFixa
  const doEnv = process.env.PASTA_PENDRIVE
  if (doEnv) return path.resolve(doEnv)
  for (let c = 68; c <= 90; c++) {
    const raiz = `${String.fromCharCode(c)}:\\`
    if (!ehDir(raiz)) continue
    if (ehDir(path.join(raiz, 'FINAL_DHPB'))) return raiz
    for (let n = 1; n <= 12; n++) {
      if (ehDir(path.join(raiz, `SALA${n}`))) return raiz
    }
    // Pendrive com uma pasta acima, por exemplo E:\DHPB\FINAL_DHPB.
    let filhos = []
    try {
      filhos = readdirSync(raiz, { withFileTypes: true })
    } catch {
      continue
    }
    for (const filho of filhos) {
      if (!filho.isDirectory()) continue
      const sub = path.join(raiz, filho.name)
      if (ehDir(path.join(sub, 'FINAL_DHPB'))) return sub
      for (let n = 1; n <= 12; n++) {
        if (ehDir(path.join(sub, `SALA${n}`))) return sub
      }
    }
  }
  return null
}

function alvosDaRaiz(raiz) {
  if (!ehDir(raiz)) return []
  const alvos = []
  const vistos = new Set()
  const adicionar = (dir, sala) => {
    const abs = path.resolve(dir)
    if (vistos.has(abs)) return
    vistos.add(abs)
    alvos.push({ dir: abs, sala })
  }
  const base = path.basename(raiz)
  const salaPropria = /^SALA\s*(\d{1,2})$/i.exec(base)
  const dentroDeFinal = base.toUpperCase() === 'FINAL_DHPB'
  const lerSalas = (dir) => {
    for (const nome of readdirSync(dir)) {
      const m = /^SALA\s*(\d{1,2})$/i.exec(nome)
      if (m && ehDir(path.join(dir, nome))) adicionar(path.join(dir, nome), Number(m[1]))
    }
  }

  if (salaPropria) {
    adicionar(raiz, Number(salaPropria[1]))
  } else if (dentroDeFinal) {
    lerSalas(raiz)
    adicionar(raiz, null)
  } else {
    const final = path.join(raiz, 'FINAL_DHPB')
    if (ehDir(final)) {
      lerSalas(final)
      adicionar(final, null)
    }
    lerSalas(raiz)
    if (!alvos.length && readdirSync(raiz).some((n) => /\.pdf$/i.test(n))) adicionar(raiz, null)
  }
  return alvos
}

function pdfsDaPasta(dir) {
  return readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile() && /\.pdf$/i.test(e.name) && !e.name.startsWith('~') && !e.name.startsWith('.'))
    .map((e) => path.join(dir, e.name))
}

async function postJson(rota, body) {
  const res = await fetch(`${site}${rota}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': chave },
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

async function carregarFinalistas() {
  const res = await fetch(`${site}/api/correcao-final/scans/equipes`, { headers: { 'x-api-key': chave } })
  const data = await res.json().catch(() => ({}))
  if (!res.ok || !Array.isArray(data.equipes)) throw new Error(`lista de finalistas ${res.status}`)
  return new Map(data.equipes.map((equipe) => [equipe.id, equipe]))
}

function resultado(status, dados) {
  return {
    quando: new Date().toISOString(),
    arquivo: dados.arquivo,
    sala: dados.sala,
    id: dados.id || '',
    equipe: dados.equipe || '',
    status,
    codigo: dados.codigo || '',
    detalhe: dados.detalhe || '',
    retentavel: !!dados.retentavel,
  }
}

function falha(codigo, detalhe, dados = {}) {
  return resultado('falha', { ...dados, codigo, detalhe })
}

async function processar(arquivo, sala, st) {
  const nome = path.basename(arquivo)
  const base = { arquivo, sala }
  const nomeId = idDoArquivo(nome)

  if (nomeId && !finais.has(nomeId)) {
    return falha('nao_finalista', `ID ${nomeId} do nome do arquivo não está na final`, base)
  }
  if (nomeId && !dryRun && jaEnviado(ledger[nomeId], st)) {
    return resultado('ignorado', { ...base, id: nomeId, equipe: finais.get(nomeId)?.nome || '', codigo: 'ja_enviado' })
  }

  let bytes
  try {
    bytes = readFileSync(arquivo)
  } catch (err) {
    return falha('leitura', err.message, { ...base, id: nomeId, retentavel: true })
  }
  if (!cabecalhoPdf(bytes)) return falha('pdf_invalido', 'sem %PDF-', { ...base, id: nomeId })
  if (!temEof(bytes.subarray(Math.max(0, bytes.length - 2048)))) {
    return falha('pdf_incompleto', 'sem %%EOF', { ...base, id: nomeId, retentavel: true })
  }

  let id = nomeId
  if (!id) {
    let candidatos
    try {
      candidatos = await lerIdDoPdf(bytes)
    } catch (err) {
      return falha('pdf_ilegivel', err.message, base)
    }
    const conhecidos = [...new Set(candidatos.filter((c) => finais.has(c)))]
    if (conhecidos.length === 1) {
      id = conhecidos[0]
    } else if (conhecidos.length > 1) {
      return falha('id_conflitante', conhecidos.join(', '), base)
    } else if (candidatos.length) {
      return falha('equipe_desconhecida', `ID lido: ${[...new Set(candidatos)].join(', ')}`, base)
    } else {
      const visto = await lerIdNaImagem(bytes, finais.keys())
      if (visto.erro && !visto.id) {
        return falha('id_nao_lido', visto.erro, { ...base, retentavel: true })
      }
      if (!visto.id) {
        return falha('id_nao_lido', visto.texto ? `OCR: ${visto.texto}` : 'PDF sem texto; renomeie para {ID}.pdf', base)
      }
      id = visto.id
    }
  }

  const equipe = finais.get(id)
  if (sala != null && Number(equipe.sala) !== Number(sala)) {
    return falha('sala_divergente', `pasta SALA${sala}, equipe na sala ${equipe.sala || '—'}`, {
      ...base,
      id,
      equipe: equipe.nome,
    })
  }
  if (!nomeId && !dryRun && jaEnviado(ledger[id], st)) {
    return resultado('ignorado', { ...base, id, equipe: equipe.nome, codigo: 'ja_enviado' })
  }
  if (!mascara) {
    return falha('mascara_ausente', 'rode npm run scan:calibrar', {
      ...base,
      id,
      equipe: equipe.nome,
      retentavel: true,
    })
  }

  let tarjado
  try {
    tarjado = await aplicarTarja(bytes, mascara)
  } catch (err) {
    return falha('tarja_falhou', err.message, { ...base, id, equipe: equipe.nome })
  }
  if (tarjado.pdf.length > MAX_BYTES) {
    return falha('acima_10mb', `${tarjado.pdf.length} bytes`, { ...base, id, equipe: equipe.nome })
  }

  if (dryRun) {
    const previa = path.join(DADOS, 'previas', `${id}.pdf`)
    try {
      mkdirSync(path.dirname(previa), { recursive: true })
      writeFileSync(previa, tarjado.pdf)
    } catch (err) {
      return falha('previa_falhou', err.message, { ...base, id, equipe: equipe.nome, retentavel: true })
    }
    return resultado('previa', { ...base, id, equipe: equipe.nome, codigo: 'dry-run', detalhe: previa })
  }

  let aviso = ''
  let atual = arquivo
  const destino = path.join(path.dirname(arquivo), `${id}.pdf`)
  if (path.resolve(arquivo) !== path.resolve(destino)) {
    try {
      if (existsSync(destino)) rmSync(destino, { force: true })
      renameSync(arquivo, destino)
      atual = destino
    } catch (err) {
      aviso = `renomeação falhou: ${err.message}`
    }
  }

  let assinatura
  try {
    assinatura = await postJson('/api/correcao-final/scans/assinatura', {
      equipeId: id,
      bytes: tarjado.pdf.length,
      sala,
    })
  } catch (err) {
    return falha('rede', err.message, { ...base, id, equipe: equipe.nome, retentavel: true, detalhe: aviso })
  }
  if (!assinatura.ok) {
    return falha('assinatura', `${assinatura.status} ${assinatura.data?.erro || ''}`.trim(), {
      ...base,
      id,
      equipe: equipe.nome,
      retentavel: assinatura.status >= 500,
      detalhe: aviso,
    })
  }

  let up
  try {
    up = await subir(tarjado.pdf, assinatura.data, `${id}.pdf`)
  } catch (err) {
    return falha('upload', err.message, { ...base, id, equipe: equipe.nome, retentavel: true, detalhe: aviso })
  }
  console.log(`[pendrive] upload ${up.data?.public_id || ''} cloud=${up.data?.bytes} local=${tarjado.pdf.length}`)
  if (!up.ok) {
    return falha('cloudinary', `${up.status} ${up.data?.error?.message || ''}`.trim(), {
      ...base,
      id,
      equipe: equipe.nome,
      retentavel: up.status >= 500,
      detalhe: aviso,
    })
  }

  let conf
  try {
    conf = await postJson('/api/correcao-final/scans', {
      equipeId: id,
      publicId: assinatura.data.publicId,
      bytes: tarjado.pdf.length,
      sala,
    })
  } catch (err) {
    return falha('confirmacao', err.message, { ...base, id, equipe: equipe.nome, retentavel: true, detalhe: aviso })
  }
  if (!conf.ok) {
    return falha('confirmacao', `${conf.status} ${conf.data?.erro || ''}`.trim(), {
      ...base,
      id,
      equipe: equipe.nome,
      retentavel: conf.status >= 500,
      detalhe: aviso,
    })
  }

  ledger[id] = {
    bytes: st.size,
    mtimeMs: st.mtimeMs,
    em: new Date().toISOString(),
  }
  salvarLedger()

  const copia = path.join(DADOS, 'processados', sala ? `SALA${sala}` : 'FINAL_DHPB', `${id}.pdf`)
  try {
    mkdirSync(path.dirname(copia), { recursive: true })
    copyFileSync(atual, copia)
  } catch (err) {
    aviso = [aviso, `cópia local falhou: ${err.message}`].filter(Boolean).join('; ')
  }
  return resultado('enviado', {
    ...base,
    id,
    equipe: equipe.nome,
    codigo: 'ok',
    detalhe: [aviso, `cópia em ${copia}`].filter(Boolean).join('; '),
  })
}

async function avaliar(arquivo, sala) {
  if (ocupados.has(arquivo)) return
  let st
  try {
    st = statSync(arquivo)
  } catch {
    return
  }
  const prev = visto.get(arquivo)
  const passo = passoEstavel(prev, st.size, st.mtimeMs)
  const desde = prev && passo.estavel > 0 ? prev.desde : Date.now()
  visto.set(arquivo, { ...passo, desde })
  if (!passo.libera) return

  const chaveTentativa = `${arquivo}\0${st.size}\0${st.mtimeMs}`
  const tentativa = tentativas.get(chaveTentativa)
  if (tentativa) {
    if (tentativa.permanente) return
    if (Date.now() - tentativa.em < RETRY_MS) return
  }

  ocupados.add(arquivo)
  try {
    const r = await processar(arquivo, sala, st)
    resultados.push(r)
    console.log(`[pendrive] ${r.status} ${r.id || r.arquivo} ${r.codigo}`)
    tentativas.set(chaveTentativa, { arquivo, em: Date.now(), permanente: !r.retentavel })
    escreverRelatorio()
  } catch (err) {
    const r = falha('inesperado', err.message, { arquivo, sala, retentavel: true })
    resultados.push(r)
    console.log(`[pendrive] falha ${r.arquivo} inesperado`)
    tentativas.set(chaveTentativa, { arquivo, em: Date.now(), permanente: false })
    escreverRelatorio()
  } finally {
    ocupados.delete(arquivo)
  }
}

function escapar(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function campoCsv(valor) {
  return `"${String(valor ?? '').replace(/"/g, '""')}"`
}

function escreverRelatorio() {
  try {
    mkdirSync(DADOS, { recursive: true })
    const ordem = resultados.slice().reverse()
    const contagem = { enviado: 0, previa: 0, falha: 0, ignorado: 0 }
    for (const r of resultados) contagem[r.status] = (contagem[r.status] || 0) + 1

    const linhas = ordem
      .map(
        (r) =>
          `<tr class="${escapar(r.status)}"><td>${escapar(r.quando)}</td><td>${escapar(r.sala ?? '—')}</td><td>${escapar(r.id || '—')}</td><td>${escapar(r.equipe || '—')}</td><td>${escapar(r.arquivo)}</td><td>${escapar(r.status)}</td><td>${escapar(r.codigo)}</td><td>${escapar(r.detalhe)}</td></tr>`
      )
      .join('\n')

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Pendrive DHPB — relatório</title>
<style>
  body { font-family: sans-serif; margin: 24px; color: #111; }
  h1 { color: #82181A; font-size: 22px; }
  .resumo { display: flex; gap: 16px; margin: 12px 0 20px; }
  .resumo b { font-size: 20px; display: block; }
  table { border-collapse: collapse; width: 100%; font-size: 13px; }
  th, td { border: 1px solid #ccc; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #82181A; color: #fff; }
  tr.falha td { background: #fff1f0; }
  tr.enviado td { background: #f0fff4; }
  tr.ignorado td { background: #f7f7f7; }
  td:nth-child(3) { font-family: ui-monospace, monospace; }
</style>
</head>
<body>
<h1>Pendrive DHPB — relatório</h1>
<p>${escapar(new Date().toLocaleString('pt-BR'))} · raiz: ${escapar(raizAtual || 'não encontrada')}</p>
<div class="resumo">
  <div><b>${contagem.enviado || 0}</b>enviados</div>
  <div><b>${contagem.previa || 0}</b>prévias</div>
  <div><b>${contagem.falha || 0}</b>falhas</div>
  <div><b>${contagem.ignorado || 0}</b>já enviados</div>
</div>
<table>
<thead><tr><th>Quando</th><th>Sala</th><th>ID</th><th>Equipe</th><th>Arquivo</th><th>Status</th><th>Código</th><th>Detalhe</th></tr></thead>
<tbody>
${linhas || '<tr><td colspan="8">Nada processado ainda.</td></tr>'}
</tbody>
</table>
</body>
</html>`
    writeFileSync(path.join(DADOS, 'relatorio.html'), html)

    const csv = [
      ['quando', 'sala', 'id', 'equipe', 'arquivo', 'status', 'codigo', 'detalhe'].map(campoCsv).join(';'),
      ...ordem.map((r) =>
        [r.quando, r.sala ?? '', r.id, r.equipe, r.arquivo, r.status, r.codigo, r.detalhe].map(campoCsv).join(';')
      ),
    ].join('\r\n')
    writeFileSync(path.join(DADOS, 'relatorio.csv'), '\uFEFF' + csv)
  } catch (err) {
    console.error('[pendrive] relatório', err.message)
  }
}

async function ciclo() {
  if (cicloOcupado) return
  cicloOcupado = true
  try {
    if (!finais || Date.now() - finaisEm > ATUALIZA_FINALISTAS_MS) {
      try {
        finais = await carregarFinalistas()
        finaisEm = Date.now()
        console.log(`[pendrive] ${finais.size} equipe(s) finalista(s)`)
      } catch (err) {
        console.error('[pendrive] finalistas', err.message)
        if (!finais) return
      }
    }

    const raiz = acharRaiz()
    if (!raiz) {
      if (once) console.error('Pendrive com FINAL_DHPB ou SALA1..SALA12 não encontrado.')
      return
    }
    if (raiz !== raizAtual) {
      raizAtual = raiz
      ledger = carregarLedger(raiz)
      console.log('[pendrive] raiz', raiz)
    }

    try {
      mascara = lerMascara(readFileSync(MASCARA, 'utf8'))
    } catch {
      mascara = null
    }

    const alvos = alvosDaRaiz(raiz)
    const arquivos = new Set()
    for (const alvo of alvos) {
      let pdfs
      try {
        pdfs = pdfsDaPasta(alvo.dir)
      } catch (err) {
        if (err.code !== 'ENOENT') console.error('[pendrive]', alvo.dir, err.message)
        continue
      }
      for (const arquivo of pdfs) {
        arquivos.add(arquivo)
        await avaliar(arquivo, alvo.sala)
      }
    }

    for (const chave of visto.keys()) if (!arquivos.has(chave)) visto.delete(chave)
    for (const [chave, tentativa] of tentativas) {
      if (!arquivos.has(tentativa.arquivo)) tentativas.delete(chave)
    }
    escreverRelatorio()
  } catch (err) {
    console.error('[pendrive]', err.message)
  } finally {
    cicloOcupado = false
  }
}

async function principal() {
  if (once) {
    await ciclo()
    await dormir(INTERVALO_MS)
    await ciclo()
    escreverRelatorio()
    if (!resultados.length) console.log('[pendrive] nada novo.')
    return
  }
  console.log(`[pendrive] vigiando a cada ${INTERVALO_MS} ms; relatório em ${DADOS}`)
  setInterval(ciclo, INTERVALO_MS)
  await ciclo()
}

principal().catch((err) => {
  console.error('[pendrive]', err)
  process.exit(1)
})
