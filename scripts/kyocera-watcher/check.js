import assert from 'node:assert/strict'
import { PDFDocument } from 'pdf-lib'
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
} from './regras.js'

const id = 'LhT2fV3JvyQhZU8PrSFl'
assert.equal(idDoArquivo(`${id}.pdf`), id)
assert.equal(idDoArquivo('curto.pdf'), '')
assert.equal(idDoArquivo('../etc.pdf'), '')
assert.equal(idDoArquivo(`${id}.PDF`), id)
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

const doc = await PDFDocument.create()
doc.addPage([600, 800])
const original = Buffer.from(await doc.save())
const mascara = lerMascara({
  pagina: 1,
  largura: 600,
  altura: 800,
  retangulos: [{ x: 0.1, y: 0.05, w: 0.4, h: 0.04 }],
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

console.log('check ok')
