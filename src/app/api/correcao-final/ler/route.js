import { NextResponse } from 'next/server'
import { CHAVE, autorizar } from '../chave.js'
import { CAMPOS, POSICOES, normalizarCodigo } from '@/lib/provaFinal'

// Uma página por chamada: o modelo de visão da Groq aceita poucas imagens por request
// e o base64 inline tem teto de ~4 MB. O cliente reduz a imagem antes de enviar.
const MAX_CHARS = 4_000_000

const CODIGOS = [
  ...CHAVE.artistas.flatMap((a) => [a.foto, a.nome]),
  ...CHAVE.conceitos.map((c) => c.codigo),
].join(', ')

const PROMPT = `Você lê a foto ou o scan de UMA página de prova.
Cada caixa tem um rótulo impresso ao lado: um número de 1 a 16 (lacunas do texto) ou A1 a A12 (anexo "elementos não utilizados").
Dentro da caixa há adesivos colados. Cada adesivo tem um código impresso: F-XXX (foto de artista), N-XXX (nome de artista) ou C-XXX (conceito).
Para cada caixa visível na página, informe os códigos dos adesivos dentro dela.
Responda só JSON: {"posicoes": {"<rótulo>": {"foto": "F-XXX", "nome": "N-XXX", "conceito": "C-XXX"}}}.
Omita o campo que não tem adesivo. Caixa vazia: {}. Não invente códigos nem rótulos que não estão na página.
Códigos que existem: ${CODIGOS}.`

function extrairJson(texto) {
  const limpo = String(texto || '').replace(/<think>[\s\S]*?<\/think>/g, '')
  const ini = limpo.indexOf('{')
  const fim = limpo.lastIndexOf('}')
  return ini >= 0 && fim > ini ? JSON.parse(limpo.slice(ini, fim + 1)) : {}
}

function sanear(bruto) {
  const posicoes = {}
  const validas = new Set(POSICOES)
  for (const [rotulo, campos] of Object.entries(bruto?.posicoes || {})) {
    const posicao = String(rotulo).toUpperCase().replace(/\s+/g, '')
    if (!validas.has(posicao) || !campos || typeof campos !== 'object') continue
    posicoes[posicao] = {}
    for (const campo of CAMPOS) {
      const codigo = normalizarCodigo(campos[campo])
      if (codigo) posicoes[posicao][campo] = codigo
    }
  }
  return posicoes
}

export async function POST(req) {
  const auth = await autorizar(req)
  if (auth.erro) return NextResponse.json({ erro: auth.erro }, { status: auth.status })

  const apiKey = process.env.GROQ_API_KEY
  if (!apiKey) return NextResponse.json({ erro: 'GROQ_API_KEY não configurada.' }, { status: 500 })

  const { imagem } = await req.json().catch(() => ({}))
  if (typeof imagem !== 'string' || !/^data:image\/(jpeg|png|webp);base64,/.test(imagem) || imagem.length > MAX_CHARS) {
    return NextResponse.json({ erro: 'Imagem inválida ou grande demais.' }, { status: 400 })
  }

  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: process.env.GROQ_VISION_MODEL || 'qwen/qwen3.8-27b',
        temperature: 0,
        max_completion_tokens: 2048,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: PROMPT },
              { type: 'image_url', image_url: { url: imagem } },
            ],
          },
        ],
      }),
    })
    if (!res.ok) {
      const texto = await res.text().catch(() => '')
      console.error('[correcao-final/ler] groq', res.status, texto.slice(0, 300))
      return NextResponse.json({ erro: `A IA recusou a imagem (${res.status}). Preencha à mão.` }, { status: 502 })
    }
    const data = await res.json()
    return NextResponse.json({ posicoes: sanear(extrairJson(data?.choices?.[0]?.message?.content)) })
  } catch (err) {
    console.error('[correcao-final/ler]', err)
    return NextResponse.json({ erro: 'A IA não conseguiu ler esta página. Preencha à mão.' }, { status: 502 })
  }
}
