import { NextResponse } from 'next/server'
import { CHAVE, autorizar } from '../chave.js'
import { indexarChave, normalizarCodigo } from '@/lib/provaFinal'

// Uma página por chamada. O cliente reduz a imagem. 600 tokens cabem no teto gratuito
// de saída (1000/min); 2048 fazia a Groq recusar o pedido.
const MAX_CHARS = 4_000_000
const MAX_TOKENS = 600

const PROMPT = `Você lê UMA página escaneada da prova final do DHPB.
As caixas não têm número impresso.
Leia cada adesivo na ordem em que aparece, de cima para baixo e da esquerda para a direita.
De cada adesivo copie só o código N-XXX ou C-XXX. Ignore o nome e o conceito.
Caixa sem adesivo: string vazia, para não deslocar as seguintes.
Se a página for o cabeçalho da questão 2, copie "Nome do artista" e "Obra analisada". Não transcreva a redação.
Responda só JSON:
{"codigos":["C-AXB","N-P46",""],"parteA":{"artista":"","obra":""}}
Não invente código. Página sem adesivo: "codigos" vazio.`

function extrairJson(texto) {
  const limpo = String(texto || '').replace(/<think>[\s\S]*?<\/think>/g, '')
  const ini = limpo.indexOf('{')
  const fim = limpo.lastIndexOf('}')
  return ini >= 0 && fim > ini ? JSON.parse(limpo.slice(ini, fim + 1)) : {}
}

function textoCurto(s) {
  return String(s || '').replace(/\s+/g, ' ').trim().slice(0, 200)
}

function sanear(bruto) {
  const idx = indexarChave(CHAVE)
  const codigos = []
  const ignorados = []
  const lista = Array.isArray(bruto?.codigos) ? bruto.codigos : []
  for (const item of lista) {
    const codigo = normalizarCodigo(typeof item === 'string' ? item : item?.codigo)
    codigos.push(codigo)
    if (codigo && !idx[codigo]) ignorados.push(codigo)
  }
  const parteA = {}
  const artista = textoCurto(bruto?.parteA?.artista)
  const obra = textoCurto(bruto?.parteA?.obra)
  if (artista) parteA.artista = artista
  if (obra) parteA.obra = obra
  return { codigos, parteA, ignorados }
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
        max_completion_tokens: MAX_TOKENS,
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
    let bruto = {}
    try {
      bruto = extrairJson(data?.choices?.[0]?.message?.content)
    } catch {
      return NextResponse.json({ codigos: [], parteA: {}, ignorados: [], aviso: 'A IA não devolveu um JSON legível.' })
    }
    return NextResponse.json(sanear(bruto))
  } catch (err) {
    console.error('[correcao-final/ler]', err)
    return NextResponse.json({ erro: 'A IA não conseguiu ler esta página. Preencha à mão.' }, { status: 502 })
  }
}
