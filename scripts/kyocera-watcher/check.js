import assert from 'node:assert/strict'
import { PDFDocument, StandardFonts } from 'pdf-lib'
import { escolherId } from './idImagem.js'
import { idDosItens, lerIdDoPdf } from './idPdf.js'
import { aplicarTarja } from './tarja.js'
import {
  cabecalhoPdf,
  chaveOk,
  idDoAnexo,
  idDoArquivo,
  partesPdf,
  lerMascara,
  passoEstavel,
  temEof,
  urlRaw,
  variantesPublicId,
} from './regras.js'

const id = 'LhT2fV3JvyQhZU8PrSFl'
assert.equal(idDoArquivo(`${id}.pdf`), id)
assert.equal(idDoArquivo('curto.pdf'), '')
assert.equal(idDoArquivo('../etc.pdf'), '')
assert.equal(idDoArquivo(`${id}.PDF`), id)
assert.equal(idDoArquivo('doc02739420261205100749.pdf'), '')
const publico = 'scans/rbiHOKX5ZzyhzRBDkPWw/0123456789abcdef0123456789abcdef'
assert.deepEqual(variantesPublicId(publico), [publico, `${publico}.pdf`])
assert.deepEqual(variantesPublicId(`${publico}.pdf`), [`${publico}.pdf`])
assert.equal(urlRaw('demo', publico), `https://res.cloudinary.com/demo/raw/upload/${publico}.pdf`)
assert.equal(urlRaw('demo', `${publico}.pdf`), `https://res.cloudinary.com/demo/raw/upload/${publico}.pdf`)
const finalistasOcr = ['rbiHOKX5ZzyhzRBDkPWw', 'RlUGaQYn0PWnoyE4DuUl', 'gX9M0UxqtBILzqwbdmJH']
assert.equal(escolherId('ID rbIHOKx5z2yhpzRBDkPMw SALA 8', finalistasOcr), 'rbiHOKX5ZzyhzRBDkPWw')
assert.equal(escolherId('rbjHOKX5ZYZHRBDKPW', finalistasOcr), 'rbiHOKX5ZzyhzRBDkPWw')
assert.equal(escolherId('texto sem id', finalistasOcr), '')
assert.equal(escolherId('ID YcahXj 5VAY SALA 2', ['YcahXj9NaIggG7Pj5VAY', '6I25RVT1LzlSUbpVvqd9']), 'YcahXj9NaIggG7Pj5VAY')
assert.equal(escolherId('ID YcahXj 5VAY SALA 2', ['YcahXj9NaIggG7Pj5VAY', 'YcahXj0000000000005VAY']), '')
assert.equal(idDoAnexo(`${id}.pdf`, 'outro'), id)
assert.equal(idDoAnexo('scan.pdf', `Prova ${id}`), id)
assert.equal(idDoAnexo('scan.pdf', `${id} e AbCdEfGhIj1234567890`), '')
assert.equal(idDoAnexo('scan.pdf', 'sem id'), '')
assert.deepEqual(partesPdf({
  part: '2',
  type: 'application',
  subtype: 'pdf',
  dispositionParameters: { filename: `${id}.pdf` },
  size: 100,
}), [{ part: '2', nome: `${id}.pdf`, size: 100 }])
assert.deepEqual(partesPdf({ part: '1', type: 'text', subtype: 'plain' }), [])

assert.equal(chaveOk('certa', 'certa'), true)
assert.equal(chaveOk('errada', 'certa'), false)
assert.equal(chaveOk('', 'certa'), false)

assert.equal(cabecalhoPdf(Buffer.from('%PDF-1.4')), true)
assert.equal(cabecalhoPdf(Buffer.from('lixo')), false)
assert.equal(temEof(Buffer.from('%PDF-1.4\n%%EOF')), true)
assert.equal(temEof(Buffer.from('%PDF-1.4\nincompleto')), false)

let passo = passoEstavel(null, 10, 1)
assert.equal(passo.libera, false)
passo = passoEstavel(passo, 20, 2)
assert.equal(passo.libera, false)
passo = passoEstavel(passo, 20, 2)
assert.equal(passo.libera, true)
passo = passoEstavel(passo, 21, 3)
assert.equal(passo.libera, false)

assert.equal(lerMascara('{"pagina":1,"largura":0,"altura":0,"retangulos":[]}'), null)
assert.equal(lerMascara('{'), null)

const retangulo = [{ x: 0.1, y: 0.05, w: 0.4, h: 0.04 }]
assert.equal(lerMascara({ largura: 600, altura: 800, retangulos: retangulo }).pagina, 1)
assert.equal(lerMascara({ pagina: 2, largura: 600, altura: 800, retangulos: retangulo }).pagina, 2)
assert.equal(lerMascara({ pagina: 0, largura: 600, altura: 800, retangulos: retangulo }), null)

const doc = await PDFDocument.create()
doc.addPage([600, 800])
const original = Buffer.from(await doc.save())
const mascara = lerMascara({
  pagina: 1,
  largura: 600,
  altura: 800,
  retangulos: retangulo,
})
const { pdf, paginas } = await aplicarTarja(original, mascara)
assert.equal(paginas, 1)
assert.ok(pdf.length > original.length)
const deNovo = await PDFDocument.load(pdf)
assert.equal(deNovo.getPageCount(), 1)

await assert.rejects(
  () => aplicarTarja(original, { ...mascara, largura: 400, altura: 800 }),
  /tamanho/
)
await assert.rejects(
  () => aplicarTarja(original, { ...mascara, pagina: 2 }),
  /pagina/
)

const doc2 = await PDFDocument.create()
doc2.addPage([600, 800])
doc2.addPage([600, 800])
const original2 = Buffer.from(await doc2.save())
const mascara2 = lerMascara({ pagina: 2, largura: 600, altura: 800, retangulos: retangulo })
const saida2 = await aplicarTarja(original2, mascara2)
assert.equal(saida2.paginas, 2)
assert.equal((await PDFDocument.load(saida2.pdf)).getPageCount(), 2)

const noTopo = (str, x) => ({ str, transform: [1, 0, 0, 1, x, 800] })
assert.deepEqual(
  idDosItens([noTopo('ID', 180), noTopo(id, 200), noTopo('SALA', 360), noTopo('1', 400)], 842),
  [id]
)
assert.deepEqual(idDosItens([noTopo(`ID ${id}`, 180)], 842), [id])
assert.deepEqual(idDosItens([{ str: 'historiografia', transform: [1, 0, 0, 1, 100, 400] }], 842), [])
assert.deepEqual(idDosItens([noTopo('EQUIPE', 180), noTopo('Raízes do Parahyba', 220)], 842), [])

const comId = await PDFDocument.create()
const fonte = await comId.embedFont(StandardFonts.Helvetica)
const capa = comId.addPage([596, 842])
capa.drawText(`ID ${id}    SALA 1`, { x: 100, y: 810, size: 10, font: fonte })
assert.deepEqual(await lerIdDoPdf(Buffer.from(await comId.save())), [id])

const comIdNaPagina2 = await PDFDocument.create()
const fonte2 = await comIdNaPagina2.embedFont(StandardFonts.Helvetica)
comIdNaPagina2.addPage([596, 842])
const segunda = comIdNaPagina2.addPage([596, 842])
segunda.drawText(`ID ${id}    SALA 1`, { x: 100, y: 810, size: 10, font: fonte2 })
assert.deepEqual(await lerIdDoPdf(Buffer.from(await comIdNaPagina2.save())), [id])

const { acharAdesivos } = await import('./adesivos.js')
const falso = {
  w: 800,
  h: 1200,
  preto: (x, y) => (x >= 40 && x < 320 && y >= 200 && y < 290) || (x >= 40 && x < 320 && y >= 420 && y < 510),
}
assert.equal(acharAdesivos(falso).length, 2)

console.log('check ok')
