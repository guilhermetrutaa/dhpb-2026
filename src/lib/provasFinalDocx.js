import JSZip from 'jszip'

const escapar = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function inicioDoParagrafo(xml, ate) {
  return Math.max(xml.lastIndexOf('<w:p ', ate), xml.lastIndexOf('<w:p>', ate))
}

/** Parágrafo Courier 11 pt, centrado, imediatamente acima da primeira imagem. */
export function identificarProva(xml, { id, sala, nome }) {
  const desenho = xml.indexOf('<w:drawing')
  const p = desenho >= 0 ? inicioDoParagrafo(xml, desenho) : -1
  if (p < 0) throw new Error('O layout não tem a imagem do DHPB.')
  const rpr = '<w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr>'
  const bloco = `<w:p><w:pPr><w:spacing w:before="0" w:after="160"/><w:jc w:val="center"/>${rpr}</w:pPr><w:r>${rpr}<w:t xml:space="preserve">${escapar(`ID ${id}    SALA ${sala}`)}</w:t></w:r><w:r>${rpr}<w:br/></w:r><w:r>${rpr}<w:t xml:space="preserve">${escapar(`EQUIPE ${nome}`)}</w:t></w:r></w:p>`
  return xml.slice(0, p) + bloco + xml.slice(p)
}

/** Um .docx por equipe, agrupado por sala. O template é o layout escolhido no navegador. */
export async function zipProvas(template, linhas) {
  const base = await JSZip.loadAsync(template)
  const nomes = Object.keys(base.files).filter((nome) => !base.files[nome].dir)
  const arquivos = {}
  for (const nome of nomes) arquivos[nome] = await base.file(nome).async('uint8array')
  const xml = new TextDecoder().decode(arquivos['word/document.xml'])
  const zip = new JSZip()
  for (const linha of linhas) {
    const doc = new JSZip()
    for (const nome of nomes) doc.file(nome, nome === 'word/document.xml' ? identificarProva(xml, linha) : arquivos[nome])
    const sala = String(linha.sala).padStart(2, '0')
    zip.file(`sala-${sala}/${linha.id}.docx`, await doc.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }))
  }
  return zip.generateAsync({ type: 'blob' })
}
