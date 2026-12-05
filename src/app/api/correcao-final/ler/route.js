import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { NextResponse } from 'next/server'
import { CHAVE, autorizar } from '../chave.js'
import { getAccessToken } from '@/lib/admin/main-auth-rest'
import { indexarChave, normalizarCodigo } from '@/lib/provaFinal'
import { urlRaw, validarId } from '@/lib/scansFinal'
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

function respostaPronta(codigos, parteA) {
  const idx = indexarChave(CHAVE)
  const lista = (codigos || []).map((c) => normalizarCodigo(c))
  const preenchidos = lista.filter(Boolean)
  return {
    codigos: lista,
    parteA: parteA || {},
    ignorados: preenchidos.filter((c) => !idx[c]),
  }
}

function lerForaDoNext(pdf) {
  const dir = mkdtempSync(path.join(tmpdir(), 'dhpb-ler-'))
  const arquivo = path.join(dir, 'prova.pdf')
  const saida = path.join(dir, 'lido.json')
  writeFileSync(arquivo, pdf)
  const script = path.join(process.cwd(), 'scripts', 'kyocera-watcher', 'ler-um.js')
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, arquivo, saida], {
      cwd: process.cwd(),
      env: process.env,
      windowsHide: true,
    })
    let erro = ''
    child.stderr.on('data', (pedaco) => {
      erro += pedaco
    })
    const prazo = setTimeout(() => {
      child.kill()
      reject(new Error('leitura demorou'))
    }, 55_000)
    child.on('close', (code) => {
      clearTimeout(prazo)
      try {
        if (code !== 0) throw new Error(erro.trim() || `node ${code}`)
        resolve(JSON.parse(readFileSync(saida, 'utf8')))
      } catch (err) {
        reject(err)
      } finally {
        rmSync(dir, { recursive: true, force: true })
      }
    })
  })
}

async function pdfDaEquipe(id) {
  const { token, projectId } = await getAccessToken()
  const docUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/correcoes/final/scans/${id}`
  const res = await fetch(docUrl, { headers: { Authorization: `Bearer ${token}` } })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`firestore ${res.status}`)
  const publicId = (await res.json())?.fields?.publicId?.stringValue || ''
  if (!publicId) return null
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME
  const arquivo = await fetch(urlRaw(cloud, publicId))
  if (!arquivo.ok) throw new Error(`pdf ${arquivo.status}`)
  return Buffer.from(await arquivo.arrayBuffer())
}

export async function POST(req) {
  const auth = await autorizar(req)
  if (auth.erro) return NextResponse.json({ erro: auth.erro }, { status: auth.status })

  const apiKey = process.env.OCR_SPACE_API_KEY
  if (!apiKey) return NextResponse.json({ erro: 'OCR_SPACE_API_KEY não configurada.' }, { status: 500 })

  const corpo = await req.json().catch(() => ({}))
  if (corpo.equipeId) {
    if (!validarId(corpo.equipeId)) return NextResponse.json({ erro: 'ID inválido.' }, { status: 400 })
    try {
      const pdf = await pdfDaEquipe(corpo.equipeId)
      if (!pdf) return NextResponse.json({ erro: 'Sem scan desta prova.' }, { status: 404 })
      const lido = await lerForaDoNext(pdf)
      return NextResponse.json(respostaPronta(lido.codigos, lido.parteA))
    } catch (err) {
      console.error('[correcao-final/ler] pdf', err)
      return NextResponse.json({ erro: 'A leitura não conseguiu ver este PDF. Preencha à mão.' }, { status: 502 })
    }
  }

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
