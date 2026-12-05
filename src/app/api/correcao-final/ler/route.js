import { NextResponse } from 'next/server'
import { CHAVE, autorizar } from '../chave.js'
import { indexarChave, normalizarCodigo } from '@/lib/provaFinal'
import { codigosDasLinhas, ocrSpace, parteADasLinhas } from '@/lib/ocrProva'

const MAX_CHARS = 1_400_000

export const maxDuration = 60

function sanear(linhas) {
  const idx = indexarChave(CHAVE)
  const codigos = []
  const ignorados = []
  for (const item of codigosDasLinhas(linhas)) {
    const codigo = normalizarCodigo(item)
    codigos.push(codigo)
    if (codigo && !idx[codigo]) ignorados.push(codigo)
  }
  return { codigos, parteA: parteADasLinhas(linhas), ignorados }
}

export async function POST(req) {
  const auth = await autorizar(req)
  if (auth.erro) return NextResponse.json({ erro: auth.erro }, { status: auth.status })

  const apiKey = process.env.OCR_SPACE_API_KEY
  if (!apiKey) return NextResponse.json({ erro: 'OCR_SPACE_API_KEY não configurada.' }, { status: 500 })

  const corpo = await req.json().catch(() => ({}))
  const { imagem } = corpo
  if (typeof imagem !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(imagem) || imagem.length > MAX_CHARS) {
    return NextResponse.json({ erro: 'Imagem inválida ou grande demais.' }, { status: 400 })
  }

  try {
    const linhas = await ocrSpace(imagem, apiKey)
    return NextResponse.json(sanear(linhas))
  } catch (err) {
    console.error('[correcao-final/ler]', err)
    return NextResponse.json({ erro: 'A leitura não conseguiu ver esta página. Preencha à mão.' }, { status: 502 })
  }
}
