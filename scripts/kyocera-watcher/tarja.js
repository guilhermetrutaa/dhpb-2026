import { PDFDocument, rgb } from 'pdf-lib'
import { tamanhoOk } from './regras.js'

/** Pinta a tarja só na página 1. Devolve o PDF novo e a contagem de páginas. */
export async function aplicarTarja(bytes, mascara) {
  const pdf = await PDFDocument.load(bytes)
  const paginas = pdf.getPageCount()
  const page = pdf.getPage(0)
  const { width, height } = page.getSize()
  if (!tamanhoOk(width, height, mascara)) {
    throw new Error(`tamanho ${Math.round(width)}x${Math.round(height)} fora da mascara`)
  }
  for (const r of mascara.retangulos) {
    page.drawRectangle({
      x: r.x * width,
      y: height - (r.y + r.h) * height,
      width: r.w * width,
      height: r.h * height,
      color: rgb(0, 0, 0),
    })
  }
  return { pdf: Buffer.from(await pdf.save()), paginas }
}
