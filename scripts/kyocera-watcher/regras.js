import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

export const ID_RE = /^[A-Za-z0-9]{10,28}$/
export const MAX_BYTES = 10_000_000
const PUBLIC_ID_RE = /^scans\/([A-Za-z0-9]{10,28})\/([a-f0-9]{32})$/

export function validarId(id) {
  return ID_RE.test(String(id || ''))
}

export function idDoArquivo(nome) {
  const m = /^([A-Za-z0-9]{10,28})\.pdf$/i.exec(String(nome || ''))
  if (!m) return ''
  const id = m[1]
  // A Kyocera grava doc + números (doc02739420261205100749.pdf). Isso não é ID.
  if (/^doc\d+$/i.test(id)) return ''
  return validarId(id) ? id : ''
}

/** Nome do anexo manda. Sem nome válido, o assunto só vale se tiver um único ID. */
export function idDoAnexo(nome, assunto) {
  const peloNome = idDoArquivo(nome)
  if (peloNome) return peloNome
  const ids = String(assunto || '').split(/[^A-Za-z0-9]+/).filter((t) => validarId(t))
  return ids.length === 1 ? ids[0] : ''
}

export function partesPdf(node, acc = []) {
  if (!node || typeof node !== 'object') return acc
  const nome = node.dispositionParameters?.filename || node.parameters?.name || ''
  const tipo = String(node.type || '').toLowerCase()
  const sub = String(node.subtype || '').toLowerCase()
  if (node.part && ((tipo === 'application' && sub === 'pdf') || /\.pdf$/i.test(nome))) {
    acc.push({ part: String(node.part), nome: String(nome), size: Number(node.size) || 0 })
  }
  for (const child of node.childNodes || []) partesPdf(child, acc)
  return acc
}

export function chaveOk(enviada, esperada) {
  if (!enviada || !esperada) return false
  const a = createHash('sha256').update(String(enviada)).digest()
  const b = createHash('sha256').update(String(esperada)).digest()
  return timingSafeEqual(a, b)
}

export function novoPublicId(equipeId) {
  return `scans/${equipeId}/${randomBytes(16).toString('hex')}`
}

export function publicIdConfere(equipeId, publicId) {
  const m = PUBLIC_ID_RE.exec(String(publicId || ''))
  return !!(m && m[1] === equipeId)
}

/** O raw da Cloudinary às vezes guarda o mesmo arquivo com `.pdf` no public_id. */
export function variantesPublicId(publicId) {
  const id = String(publicId || '')
  if (!id) return []
  return id.endsWith('.pdf') ? [id] : [id, `${id}.pdf`]
}

export function assinarCloudinary(params, secret) {
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&')
  return createHash('sha1').update(toSign + secret).digest('hex')
}

export function urlRaw(cloud, publicId) {
  const id = String(publicId || '')
  const caminho = id.endsWith('.pdf') ? id : `${id}.pdf`
  return `https://res.cloudinary.com/${cloud}/raw/upload/${caminho}`
}

export function cabecalhoPdf(buf) {
  return buf.length >= 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-'
}

export function temEof(buf) {
  const ini = Math.max(0, buf.length - 2048)
  return buf.subarray(ini).toString('latin1').includes('%%EOF')
}

/** O poll que vê o tamanho e o seguinte, igual, liberam a leitura (~4 s). */
export function passoEstavel(anterior, size, mtimeMs) {
  if (!anterior || anterior.size !== size || anterior.mtimeMs !== mtimeMs) {
    return { size, mtimeMs, estavel: 0, libera: false }
  }
  const estavel = anterior.estavel + 1
  return { size, mtimeMs, estavel, libera: estavel >= 1 }
}

export function lerMascara(bruto) {
  let m = bruto
  if (typeof bruto === 'string') {
    try { m = JSON.parse(bruto) } catch { return null }
  }
  const pagina = Number(m?.pagina ?? 1)
  if (!Number.isInteger(pagina) || pagina < 1) return null
  const largura = Number(m.largura)
  const altura = Number(m.altura)
  if (!(largura > 0) || !(altura > 0)) return null
  if (!Array.isArray(m.retangulos) || !m.retangulos.length) return null
  const retangulos = []
  for (const r of m.retangulos) {
    const x = Number(r?.x)
    const y = Number(r?.y)
    const w = Number(r?.w)
    const h = Number(r?.h)
    if (![x, y, w, h].every((n) => Number.isFinite(n))) return null
    if (w <= 0 || h <= 0 || x < 0 || y < 0 || x + w > 1.001 || y + h > 1.001) return null
    retangulos.push({ x, y, w, h })
  }
  return { pagina, largura, altura, retangulos }
}

export function tamanhoOk(largura, altura, mascara) {
  if (!mascara?.largura || !mascara?.altura) return false
  const dw = Math.abs(largura - mascara.largura) / mascara.largura
  const dh = Math.abs(altura - mascara.altura) / mascara.altura
  return dw <= 0.03 && dh <= 0.03
}
