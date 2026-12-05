import { NextResponse } from 'next/server'
import { assinarCloudinary, chaveOk, novoPublicId, validarId, MAX_BYTES } from '@/lib/scansFinal'
import { lerEquipe, validarScan } from '@/lib/scansFinalServidor'

function naoAutorizado() {
  return NextResponse.json({ erro: 'Não autorizado.' }, { status: 401 })
}

export async function POST(req) {
  if (!chaveOk(req.headers.get('x-api-key'), process.env.SCAN_INGEST_KEY || '')) return naoAutorizado()

  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  const apiKey = process.env.CLOUDINARY_API_KEY
  const secret = process.env.CLOUDINARY_API_SECRET
  if (!cloud || !apiKey || !secret) {
    return NextResponse.json({ erro: 'Cloudinary não configurado no servidor.' }, { status: 500 })
  }

  const corpo = await req.json().catch(() => ({}))
  const equipeId = String(corpo.equipeId || '')
  const bytes = Number(corpo.bytes)
  const sala = corpo.sala == null || corpo.sala === '' ? null : Number(corpo.sala)
  if (!validarId(equipeId) || !Number.isInteger(bytes) || bytes < 1 || bytes > MAX_BYTES) {
    return NextResponse.json({ erro: 'ID ou tamanho inválido. O PDF tarjado tem de ter até 10 MB.' }, { status: 400 })
  }
  if (sala != null && !Number.isInteger(sala)) {
    return NextResponse.json({ erro: 'Sala inválida.' }, { status: 400 })
  }

  let equipe
  try {
    equipe = await lerEquipe(equipeId)
  } catch (err) {
    console.error('[scans] assinatura equipe', err)
    return NextResponse.json({ erro: 'Falha ao conferir a equipe.' }, { status: 502 })
  }
  const erro = validarScan(equipe, sala)
  if (erro) return NextResponse.json({ erro }, { status: equipe ? 409 : 404 })

  const publicId = novoPublicId(equipeId)
  const timestamp = Math.floor(Date.now() / 1000)
  const signature = assinarCloudinary({ public_id: publicId, timestamp }, secret)
  return NextResponse.json({ publicId, timestamp, signature, apiKey, cloudName: cloud })
}
