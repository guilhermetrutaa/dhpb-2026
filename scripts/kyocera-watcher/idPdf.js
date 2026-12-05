import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { ID_RE } from './regras.js'

// O ID fica no alto da página, junto de "ID". A faixa evita pegar palavras
// compridas do corpo da prova, como "historiografia".
const TOPO = 0.85
const MAX_PAGINAS = 12

export function idDosItens(itens, altura) {
  const corte = Number(altura) > 0 ? Number(altura) * TOPO : Infinity
  const linhas = new Map()
  for (const item of itens || []) {
    const texto = String(item?.str || '').trim()
    if (!texto) continue
    const y = Math.round(Number(item?.transform?.[5]) || 0)
    if (y < corte) continue
    if (!linhas.has(y)) linhas.set(y, [])
    linhas.get(y).push({ texto, x: Number(item?.transform?.[4]) || 0 })
  }

  const achados = []
  for (const linha of linhas.values()) {
    linha.sort((a, b) => a.x - b.x)
    const junta = linha.map((i) => i.texto).join(' ')
    const rotulado = /(?:^|\s)ID\s*:?\s*([A-Za-z0-9]{10,28})(?=\s|$)/i.exec(junta)
    if (rotulado && ID_RE.test(rotulado[1])) achados.push(rotulado[1])
    for (const parte of linha) {
      // Sem o rótulo "ID", exige cara de ID do Firestore: letras e números.
      if (ID_RE.test(parte.texto) && /[A-Za-z]/.test(parte.texto) && /\d/.test(parte.texto)) {
        achados.push(parte.texto)
      }
    }
  }
  return [...new Set(achados)]
}

/** Lê o cabeçalho de todas as páginas e devolve os IDs candidatos. */
export async function lerIdDoPdf(bytes) {
  const doc = await getDocument({
    data: new Uint8Array(bytes),
    useWorkerFetch: false,
    isEvalSupported: false,
    disableFontFace: true,
  }).promise
  try {
    const achados = []
    const limite = Math.min(doc.numPages, MAX_PAGINAS)
    for (let n = 1; n <= limite; n++) {
      const page = await doc.getPage(n)
      const altura = page.getViewport({ scale: 1 }).height
      const conteudo = await page.getTextContent()
      achados.push(...idDosItens(conteudo.items, altura))
    }
    return [...new Set(achados)]
  } finally {
    await doc.destroy()
  }
}
