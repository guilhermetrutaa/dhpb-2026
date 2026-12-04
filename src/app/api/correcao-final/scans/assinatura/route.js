import { NextResponse } from 'next/server'
import { assinarCloudinary, chaveOk, novoPublicId, validarId, MAX_BYTES } from '@/lib/scansFinal'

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
  if (!validarId(equipeId) || !Number.isInteger(bytes) || bytes < 1 || bytes > MAX_BYTES) {
    return NextResponse.json({ erro: 'ID ou tamanho inválido. O PDF tarjado tem de ter até 10 MB.' }, { status: 400 })
  }

  const publicId = novoPublicId(equipeId)
  const timestamp = Math.floor(Date.now() / 1000)
  const signature = assinarCloudinary({ public_id: publicId, timestamp }, secret)
  return NextResponse.json({ publicId, timestamp, signature, apiKey, cloudName: cloud })
}
