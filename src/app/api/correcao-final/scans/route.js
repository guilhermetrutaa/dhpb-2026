import { NextResponse } from 'next/server'
import { autorizar } from '../chave.js'
import { getAccessToken } from '@/lib/admin/main-auth-rest'
import { assinarCloudinary, chaveOk, publicIdConfere, urlRaw, validarId, MAX_BYTES } from '@/lib/scansFinal'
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
  const enc = publicId.split('/').map(encodeURIComponent).join('/')
  const auth = Buffer.from(`${key}:${secret}`).toString('base64')
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/resources/raw/upload/${enc}`, {
    headers: { Authorization: `Basic ${auth}` },
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`cloudinary ${res.status}`)
  return res.json()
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
  if (!validarId(id)) return NextResponse.json({ erro: 'ID inválido.' }, { status: 400 })

  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  if (!cloud) return NextResponse.json({ erro: 'Cloudinary não configurado no servidor.' }, { status: 500 })

  try {
    const doc = await lerScan(id)
    if (!doc?.publicId) return NextResponse.json({ erro: 'Sem scan desta prova.' }, { status: 404 })
    return NextResponse.json({ url: urlRaw(cloud, doc.publicId), recebidoEm: doc.recebidoEm })
  } catch (err) {
    console.error('[scans] get', err)
    return NextResponse.json({ erro: 'Não foi possível abrir o scan.' }, { status: 502 })
  }
}

export async function POST(req) {
  if (!chaveOk(req.headers.get('x-api-key'), process.env.SCAN_INGEST_KEY || '')) return naoAutorizado()

  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  if (!cloud || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    return NextResponse.json({ erro: 'Cloudinary não configurado no servidor.' }, { status: 500 })
  }

  const corpo = await req.json().catch(() => ({}))
  const equipeId = String(corpo.equipeId || '')
  const publicId = String(corpo.publicId || '')
  const bytes = Number(corpo.bytes)
  const sala = corpo.sala == null || corpo.sala === '' ? null : Number(corpo.sala)
  if (!validarId(equipeId) || !publicIdConfere(equipeId, publicId) || !Number.isInteger(bytes) || bytes < 1 || bytes > MAX_BYTES) {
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
    if (!asset || Number(asset.bytes) !== bytes) {
      return NextResponse.json({ erro: 'O arquivo no Cloudinary não confere.' }, { status: 409 })
    }
    const anterior = await lerScan(equipeId)
    await gravarScan(equipeId, { equipeId, publicId, bytes, recebidoEm: new Date().toISOString() })
    if (anterior?.publicId && anterior.publicId !== publicId) await apagarRaw(cloud, anterior.publicId)
    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[scans] post', err)
    return NextResponse.json({ erro: 'Falha ao registrar o scan.' }, { status: 502 })
  }
}
