import JSZip from 'jszip'

const NS_HDR = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/header'
const NS_SETTINGS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings'
const CT_HDR = 'application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml'
const CT_SETTINGS = 'application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml'

const escapar = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function paragrafo({ id, sala, nome }) {
  const rpr = '<w:rPr><w:rFonts w:ascii="Courier New" w:hAnsi="Courier New" w:cs="Courier New"/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr>'
  const run = (inner) => `<w:r>${rpr}${inner}</w:r>`
  // ponytail: PAGE interno sem resultado. O texto visível é o nome; o Word apaga nas outras páginas ao abrir.
  const rotulo = escapar(`EQUIPE ${nome ?? ''}`)
  const instr = escapar(` = 2 "EQUIPE ${String(nome ?? '').replace(/"/g, "'")}" ""`)
  const campo = [
    run('<w:fldChar w:fldCharType="begin" w:dirty="true"/>'),
    run('<w:instrText xml:space="preserve"> IF </w:instrText>'),
    run('<w:fldChar w:fldCharType="begin"/>'),
    run('<w:instrText xml:space="preserve"> PAGE </w:instrText>'),
    run('<w:fldChar w:fldCharType="end"/>'),
    run(`<w:instrText xml:space="preserve">${instr}</w:instrText>`),
    run('<w:fldChar w:fldCharType="separate"/>'),
    run(`<w:t xml:space="preserve">${rotulo}</w:t>`),
    run('<w:fldChar w:fldCharType="end"/>'),
  ].join('')
  return `<w:p><w:pPr><w:spacing w:before="0" w:after="160"/><w:jc w:val="center"/>${rpr}</w:pPr>${run(`<w:t xml:space="preserve">${escapar(`ID ${id}    SALA ${sala}`)}</w:t>`)}${run('<w:br/>')}${campo}</w:p>`
}

function cabecalhoNovo(p) {
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">${p}</w:hdr>`
}

function prefixar(xml, p) {
  const m = xml.match(/<w:hdr\b[^>]*>/)
  if (!m) throw new Error('O layout tem um cabeçalho inválido.')
  if (m[0].endsWith('/>')) {
    const aberto = m[0].slice(0, -2) + '>'
    return xml.slice(0, m.index) + aberto + p + '</w:hdr>' + xml.slice(m.index + m[0].length)
  }
  const i = m.index + m[0].length
  return xml.slice(0, i) + p + xml.slice(i)
}

function texto(v) {
  if (v == null) return null
  return typeof v === 'string' ? v : new TextDecoder().decode(v)
}

function proximoRid(rels) {
  const ids = [...rels.matchAll(/\bId="rId(\d+)"/g)].map((m) => Number(m[1]))
  return `rId${(ids.length ? Math.max(...ids) : 0) + 1}`
}

function tagRel(rels, id) {
  const re = /<Relationship\b[^>]*\/>/g
  let m
  while ((m = re.exec(rels))) {
    if (new RegExp(`\\bId="${id}"`).test(m[0])) return m[0]
  }
  return null
}

function caminho(tag) {
  const target = tag?.match(/\bTarget="([^"]+)"/)?.[1]
  if (!target) return null
  const limpo = target.replace(/^\//, '')
  return limpo.startsWith('word/') ? limpo : `word/${limpo}`
}

function refs(inner) {
  const out = []
  const re = /<w:headerReference\b[^>]*\/>|<w:headerReference\b[^>]*>\s*<\/w:headerReference>/g
  let m
  while ((m = re.exec(inner))) {
    out.push({
      tipo: m[0].match(/\bw:type="([^"]+)"/)?.[1],
      id: m[0].match(/\br:id="([^"]+)"/)?.[1],
    })
  }
  return out
}

function semTitle(inner) {
  return inner.replace(/<w:titlePg\/>|<w:titlePg\b[^>]*\/>|<w:titlePg\b[^>]*>\s*<\/w:titlePg>/g, '')
}

// ponytail: sobe w:top só se as duas linhas não cabem entre w:header e o corpo. pgMar que não fecha em /> fica como está.
function folga(inner) {
  const mar = inner.match(/<w:pgMar\b[^>]*\/>/)
  if (!mar) return inner
  const top = Number(mar[0].match(/\bw:top="(\d+)"/)?.[1])
  const hdr = Number(mar[0].match(/\bw:header="(\d+)"/)?.[1])
  if (!top || !hdr) return inner
  const precisa = hdr + 640
  if (top >= precisa) return inner
  return inner.replace(mar[0], mar[0].replace(`w:top="${top}"`, `w:top="${precisa}"`))
}

function mapSect(xml, fn) {
  let i = 0
  let n = 0
  let out = ''
  while (i < xml.length) {
    const a = xml.indexOf('<w:sectPr', i)
    if (a < 0) return { xml: out + xml.slice(i), n }
    out += xml.slice(i, a)
    const gt = xml.indexOf('>', a)
    if (gt < 0) throw new Error('O layout tem uma seção inválida.')
    let open = xml.slice(a, gt + 1)
    let inner = ''
    let depois
    if (open.endsWith('/>')) {
      open = open.slice(0, -2) + '>'
      depois = gt + 1
    } else {
      const fim = xml.indexOf('</w:sectPr>', gt)
      if (fim < 0) throw new Error('O layout tem uma seção inválida.')
      inner = xml.slice(gt + 1, fim)
      depois = fim + '</w:sectPr>'.length
    }
    out += `${open}${fn(inner, n)}</w:sectPr>`
    n++
    i = depois
  }
  return { xml: out, n }
}

/** Cabeçalho com ID e sala a partir da 2ª página. O nome da equipe só na 2ª. A 1ª fica sem esse bloco. */
export function aplicarIdentificacao(brutos, linha) {
  const p = paragrafo(linha)
  let rels = texto(brutos['word/_rels/document.xml.rels'])
  let xml = texto(brutos['word/document.xml'])
  let types = texto(brutos['[Content_Types].xml'])
  if (!rels || !xml || !types || !rels.includes('</Relationships>') || !types.includes('</Types>')) {
    throw new Error('O layout não é um .docx válido.')
  }
  if (!xml.includes('xmlns:r=')) {
    xml = xml.replace('<w:document', '<w:document xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"')
  }
  const edit = {}
  const ja = new Set()
  const nomes = () => new Set([...Object.keys(brutos), ...Object.keys(edit)])
  const ler = (path) => (Object.prototype.hasOwnProperty.call(edit, path) ? edit[path] : texto(brutos[path]))
  const gravar = (path, conteudo) => {
    edit[path] = conteudo
    const part = `/${path}`
    if (!types.includes(`PartName="${part}"`)) {
      types = types.replace('</Types>', `<Override PartName="${part}" ContentType="${CT_HDR}"/></Types>`)
    }
  }
  const addRel = (path) => {
    const id = proximoRid(rels)
    rels = rels.replace('</Relationships>', `<Relationship Id="${id}" Type="${NS_HDR}" Target="${path.replace(/^word\//, '')}"/></Relationships>`)
    return id
  }
  const nomeLivre = () => {
    let n = 1
    const usados = nomes()
    while (usados.has(`word/header${n}.xml`)) n++
    return `word/header${n}.xml`
  }
  const carimbar = (id) => {
    const rel = tagRel(rels, id)
    const path = caminho(rel)
    if (!path) throw new Error('O layout aponta para um cabeçalho que não existe.')
    if (ja.has(path)) return
    const atual = ler(path)
    if (atual == null) throw new Error('O layout aponta para um cabeçalho que não existe.')
    gravar(path, prefixar(atual, p))
    ja.add(path)
  }

  const { xml: xml2, n } = mapSect(xml, (inner, indice) => {
    const primeira = indice === 0
    let atual = inner
    const lista = refs(atual)
    const padrao = lista.find((r) => r.tipo === 'default')
    if (!padrao) {
      const path = nomeLivre()
      const id = addRel(path)
      gravar(path, cabecalhoNovo(p))
      ja.add(path)
      atual = `<w:headerReference w:type="default" r:id="${id}"/>` + atual
    } else {
      // ponytail: header "first" já existente e sem titlePg passa a valer na 1ª página. Word ignora "first" até existir titlePg.
      if (primeira && !atual.includes('<w:titlePg') && !lista.some((r) => r.tipo === 'first')) {
        const path = caminho(tagRel(rels, padrao.id))
        const original = path && ler(path)
        if (original == null) throw new Error('O layout aponta para um cabeçalho que não existe.')
        const copia = nomeLivre()
        const idFirst = addRel(copia)
        gravar(copia, original)
        atual = `<w:headerReference w:type="first" r:id="${idFirst}"/>` + atual
      }
      carimbar(padrao.id)
    }
    const even = refs(atual).find((r) => r.tipo === 'even')
    if (even) carimbar(even.id)
    if (primeira) {
      if (!atual.includes('<w:titlePg')) atual = '<w:titlePg/>' + atual
    } else {
      atual = semTitle(atual)
    }
    return folga(atual)
  })
  if (!n) throw new Error('O layout não tem seção de página.')
  const settings = texto(brutos['word/settings.xml'])
  if (settings) {
    if (!settings.includes('<w:updateFields') && settings.includes('</w:settings>')) {
      edit['word/settings.xml'] = settings.replace('</w:settings>', '<w:updateFields w:val="true"/></w:settings>')
    }
  } else {
    edit['word/settings.xml'] = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:updateFields w:val="true"/></w:settings>'
    const id = proximoRid(rels)
    rels = rels.replace('</Relationships>', `<Relationship Id="${id}" Type="${NS_SETTINGS}" Target="settings.xml"/></Relationships>`)
    if (!types.includes('PartName="/word/settings.xml"')) {
      types = types.replace('</Types>', `<Override PartName="/word/settings.xml" ContentType="${CT_SETTINGS}"/></Types>`)
    }
  }
  edit['word/document.xml'] = xml2
  edit['word/_rels/document.xml.rels'] = rels
  edit['[Content_Types].xml'] = types
  return edit
}

/** Um .docx por equipe, agrupado por sala. O template é o layout escolhido no navegador. */
export async function zipProvas(template, linhas) {
  const base = await JSZip.loadAsync(template)
  const nomes = Object.keys(base.files).filter((nome) => !base.files[nome].dir)
  const arquivos = {}
  for (const nome of nomes) arquivos[nome] = await base.file(nome).async('uint8array')
  const zip = new JSZip()
  for (const linha of linhas) {
    const doc = new JSZip()
    const editados = aplicarIdentificacao(arquivos, linha)
    for (const nome of new Set([...nomes, ...Object.keys(editados)])) {
      doc.file(nome, editados[nome] ?? arquivos[nome])
    }
    const sala = String(linha.sala).padStart(2, '0')
    zip.file(`sala-${sala}/${linha.id}.docx`, await doc.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }))
  }
  return zip.generateAsync({ type: 'blob' })
}
