import { NextResponse } from 'next/server'
import { autorizar } from '../chave.js'
import { getAccessToken } from '@/lib/admin/main-auth-rest'
import { assinarCloudinary, chaveOk, publicIdConfere, urlRaw, validarId, variantesPublicId, MAX_BYTES } from '@/lib/scansFinal'
import { lerEquipe, validarScan } from '@/lib/scansFinalServidor'

function naoAutorizado() {
  return NextResponse.json({ erro: 'Não autorizado.' }, { status: 401 })
}

function docScan(projectId, id) {
  return `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/correcoes/final/scans/${id}`
}

function lerCampos(doc) {
  const f = doc?.fields || {}
  return {
    equipeId: f.equipeId?.stringValue || '',
    publicId: f.publicId?.stringValue || '',
    bytes: Number(f.bytes?.integerValue || 0),
    recebidoEm: f.recebidoEm?.stringValue || '',
    adesivos: f.adesivos?.stringValue || '',
    parteA: f.parteA?.stringValue || '',
  }
}

function textoAdesivos(lista) {
  if (!Array.isArray(lista) || lista.length > 28) return null
  const codigos = lista
    .map((c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^([NC])/, '$1-'))
    .filter((c) => /^[NC]-[A-Z0-9]{2,4}$/.test(c))
  return JSON.stringify(codigos)
}

function textoParteA(parte) {
  if (!parte || typeof parte !== 'object') return ''
  const limpar = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 200)
  const artista = limpar(parte.artista)
  const obra = limpar(parte.obra)
  if (!artista && !obra) return ''
  return JSON.stringify({ ...(artista ? { artista } : {}), ...(obra ? { obra } : {}) })
}

function parteADe(texto) {
  try {
    const o = JSON.parse(texto || '{}')
    return {
      ...(o.artista ? { artista: String(o.artista) } : {}),
      ...(o.obra ? { obra: String(o.obra) } : {}),
    }
  } catch {
    return {}
  }
}
function listaAdesivos(texto) {
  try {
    const lista = JSON.parse(texto || '[]')
    return Array.isArray(lista) ? lista.filter((c) => typeof c === 'string') : []
  } catch {
    return []
  }
}

async function lerScan(id) {
  const { token, projectId } = await getAccessToken()
  const res = await fetch(docScan(projectId, id), { headers: { Authorization: `Bearer ${token}` } })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`firestore ${res.status}`)
  return lerCampos(await res.json())
}

async function gravarScan(id, campos) {
  const { token, projectId } = await getAccessToken()
  const keys = Object.keys(campos)
  const mask = keys.map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join('&')
  const fields = Object.fromEntries(keys.map((k) => {
    const v = campos[k]
    return [k, typeof v === 'number' ? { integerValue: String(v) } : { stringValue: String(v) }]
  }))
  const res = await fetch(`${docScan(projectId, id)}?${mask}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields }),
  })
  if (!res.ok) throw new Error(`firestore ${res.status}`)
}

async function assetRaw(cloud, publicId) {
  const key = process.env.CLOUDINARY_API_KEY
  const secret = process.env.CLOUDINARY_API_SECRET
  const auth = Buffer.from(`${key}:${secret}`).toString('base64')
  const ids = variantesPublicId(publicId)
  const caminhos = [...new Set(ids.flatMap((id) => [
    id.split('/').map(encodeURIComponent).join('/'),
    encodeURIComponent(id),
  ]))]
  for (const enc of caminhos) {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/resources/raw/upload/${enc}`, {
      headers: { Authorization: `Basic ${auth}` },
    })
    if (res.status === 404) continue
    if (!res.ok) throw new Error(`cloudinary ${res.status}`)
    const data = await res.json()
    if (ids.includes(data?.public_id)) return data
  }
  for (const id of ids) {
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/resources/search?${new URLSearchParams({
      expression: `resource_type:raw AND public_id="${id}"`,
      max_results: '1',
    })}`, { headers: { Authorization: `Basic ${auth}` } })
    if (!res.ok) continue
    const data = await res.json()
    const item = data.resources?.[0]
    if (item?.public_id === id) return item
  }
  return null
}

async function apagarRaw(cloud, publicId) {
  const key = process.env.CLOUDINARY_API_KEY
  const secret = process.env.CLOUDINARY_API_SECRET
  const timestamp = Math.floor(Date.now() / 1000)
  const signature = assinarCloudinary({ public_id: publicId, timestamp }, secret)
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/raw/destroy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ public_id: publicId, timestamp: String(timestamp), api_key: key, signature }),
  })
  if (!res.ok) console.error('[scans] apagar anterior', publicId, res.status)
}

export async function GET(req) {
  const auth = await autorizar(req)
  if (auth.erro) return NextResponse.json({ erro: auth.erro }, { status: auth.status })

  const id = new URL(req.url).searchParams.get('id') || ''
  const arquivo = new URL(req.url).searchParams.get('arquivo') === '1'
  if (!validarId(id)) return NextResponse.json({ erro: 'ID inválido.' }, { status: 400 })

  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  if (!cloud) return NextResponse.json({ erro: 'Cloudinary não configurado no servidor.' }, { status: 500 })

  try {
    const doc = await lerScan(id)
    if (!doc?.publicId) return NextResponse.json({ erro: 'Sem scan desta prova.' }, { status: 404 })
    if (arquivo) {
      const pdf = await fetch(urlRaw(cloud, doc.publicId))
      if (!pdf.ok) return NextResponse.json({ erro: 'Sem scan desta prova.' }, { status: 502 })
      return new NextResponse(await pdf.arrayBuffer(), {
        headers: { 'Content-Type': 'application/pdf', 'Cache-Control': 'no-store' },
      })
    }
    return NextResponse.json(
      { url: urlRaw(cloud, doc.publicId), recebidoEm: doc.recebidoEm, adesivos: listaAdesivos(doc.adesivos), parteA: parteADe(doc.parteA) },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch (err) {
    console.error('[scans] get', err)
    return NextResponse.json({ erro: 'Não foi possível abrir o scan.' }, { status: 502 })
  }
}

export async function POST(req) {
  if (!chaveOk(req.headers.get('x-api-key'), process.env.SCAN_INGEST_KEY || '')) return naoAutorizado()

  const corpo = await req.json().catch(() => ({}))
  const equipeId = String(corpo.equipeId || '')
  if (!validarId(equipeId)) return NextResponse.json({ erro: 'Confirmação inválida.' }, { status: 400 })

  if (!corpo.publicId && (Array.isArray(corpo.adesivos) || corpo.parteA)) {
    const patch = {}
    if (Array.isArray(corpo.adesivos)) {
      const texto = textoAdesivos(corpo.adesivos)
      if (texto == null) return NextResponse.json({ erro: 'Adesivos inválidos.' }, { status: 400 })
      patch.adesivos = texto
    }
    const parte = textoParteA(corpo.parteA)
    if (parte) patch.parteA = parte
    if (!Object.keys(patch).length) return NextResponse.json({ erro: 'Nada para registrar.' }, { status: 400 })
    try {
      const atual = await lerScan(equipeId)
      if (!atual?.publicId) return NextResponse.json({ erro: 'Sem scan desta prova.' }, { status: 404 })
      await gravarScan(equipeId, patch)
      return NextResponse.json({
        ok: true,
        adesivos: patch.adesivos ? listaAdesivos(patch.adesivos).length : undefined,
        parteA: Boolean(parte),
      })
    } catch (err) {
      console.error('[scans] adesivos', err)
      return NextResponse.json({ erro: 'Falha ao registrar os adesivos.' }, { status: 502 })
    }
  }

  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  if (!cloud || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    return NextResponse.json({ erro: 'Cloudinary não configurado no servidor.' }, { status: 500 })
  }

  const publicId = String(corpo.publicId || '')
  const bytes = Number(corpo.bytes)
  const sala = corpo.sala == null || corpo.sala === '' ? null : Number(corpo.sala)
  const textoAdesivo = Array.isArray(corpo.adesivos) ? textoAdesivos(corpo.adesivos) : ''
  const parte = textoParteA(corpo.parteA)
  if (!publicIdConfere(equipeId, publicId) || !Number.isInteger(bytes) || bytes < 1 || bytes > MAX_BYTES || textoAdesivo == null) {
    return NextResponse.json({ erro: 'Confirmação inválida.' }, { status: 400 })
  }
  if (sala != null && !Number.isInteger(sala)) {
    return NextResponse.json({ erro: 'Sala inválida.' }, { status: 400 })
  }

  try {
    const equipe = await lerEquipe(equipeId)
    const erroEquipe = validarScan(equipe, sala)
    if (erroEquipe) return NextResponse.json({ erro: erroEquipe }, { status: equipe ? 409 : 404 })

    const asset = await assetRaw(cloud, publicId)
    if (!asset?.public_id) {
      return NextResponse.json({ erro: 'Arquivo não encontrado no Cloudinary.' }, { status: 409 })
    }
    if (Number(asset.bytes) !== bytes) {
      return NextResponse.json({ erro: `Tamanho no Cloudinary ${asset.bytes} diferente de ${bytes}.` }, { status: 409 })
    }
    const anterior = await lerScan(equipeId)
    const gravado = asset.public_id
    await gravarScan(equipeId, {
      equipeId,
      publicId: gravado,
      bytes,
      recebidoEm: new Date().toISOString(),
      ...(textoAdesivo ? { adesivos: textoAdesivo } : {}),
      ...(parte ? { parteA: parte } : {}),
    })
    if (anterior?.publicId && anterior.publicId !== gravado) await apagarRaw(cloud, anterior.publicId)
    return NextResponse.json({ ok: true, adesivos: textoAdesivo ? listaAdesivos(textoAdesivo).length : 0, parteA: Boolean(parte) })
  } catch (err) {
    console.error('[scans] post', err)
    return NextResponse.json({ erro: 'Falha ao registrar o scan.' }, { status: 502 })
  }
}
