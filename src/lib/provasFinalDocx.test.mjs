import assert from 'node:assert'
import { aplicarIdentificacao } from './provasFinalDocx.js'

const relsBase = `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`
const typesBase = `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/></Types>`
const corpo = '<w:body><w:p><w:r><w:drawing/></w:r></w:p><w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr></w:body>'

const semCabecalho = aplicarIdentificacao({
  'word/document.xml': `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${corpo}</w:document>`,
  'word/_rels/document.xml.rels': relsBase,
  '[Content_Types].xml': typesBase,
}, { id: 'abc', sala: 2, nome: 'A & B' })

assert.ok(!semCabecalho['word/document.xml'].includes('ID abc'))
assert.ok(semCabecalho['word/document.xml'].includes('<w:titlePg/>'))
assert.ok(semCabecalho['word/document.xml'].includes('w:type="default"'))
assert.ok(semCabecalho['word/document.xml'].includes('<w:drawing'))
assert.ok(semCabecalho['word/document.xml'].indexOf('EQUIPE A &amp; B') < semCabecalho['word/document.xml'].indexOf('<w:drawing'))
assert.ok(semCabecalho['word/header1.xml'].includes('ID abc    SALA 2'))
assert.ok(!semCabecalho['word/header1.xml'].includes('EQUIPE'))
assert.ok(semCabecalho['word/_rels/document.xml.rels'].includes('Target="header1.xml"'))
assert.ok(semCabecalho['[Content_Types].xml'].includes('/word/header1.xml'))

const hdr = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:hdr xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:p><w:r><w:t>CABECALHO</w:t></w:r></w:p></w:hdr>`
const comCabecalho = aplicarIdentificacao({
  'word/document.xml': `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body><w:p><w:r><w:drawing/></w:r></w:p><w:sectPr><w:headerReference w:type="default" r:id="rId2"/><w:pgMar w:top="400" w:header="200"/></w:sectPr></w:body></w:document>`,
  'word/_rels/document.xml.rels': relsBase.replace('</Relationships>', '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/></Relationships>'),
  '[Content_Types].xml': typesBase.replace('</Types>', '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/></Types>'),
  'word/header1.xml': hdr,
}, { id: 'eq1', sala: 4, nome: 'Sul' })

assert.equal(comCabecalho['word/header2.xml'], hdr)
assert.ok(comCabecalho['word/header1.xml'].indexOf('ID eq1    SALA 4') < comCabecalho['word/header1.xml'].indexOf('CABECALHO'))
assert.ok(comCabecalho['word/document.xml'].indexOf('EQUIPE Sul') < comCabecalho['word/document.xml'].indexOf('<w:drawing'))
assert.ok(!comCabecalho['word/header1.xml'].includes('EQUIPE'))
assert.ok(!comCabecalho['word/header2.xml'].includes('ID eq1'))
assert.ok(!comCabecalho['word/document.xml'].includes('ID eq1'))
assert.ok(comCabecalho['word/document.xml'].includes('<w:titlePg/>'))
assert.ok(comCabecalho['word/document.xml'].includes('w:top="840"'))

const jaTitulo = aplicarIdentificacao({
  'word/document.xml': `<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body><w:p><w:r><w:drawing/></w:r></w:p><w:sectPr><w:headerReference w:type="first" r:id="rId3"/><w:headerReference w:type="default" r:id="rId2"/><w:titlePg/></w:sectPr></w:body></w:document>`,
  'word/_rels/document.xml.rels': relsBase.replace('</Relationships>', '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header2.xml"/></Relationships>'),
  '[Content_Types].xml': typesBase,
  'word/header1.xml': hdr,
  'word/header2.xml': hdr,
}, { id: 'z', sala: 1, nome: 'Norte' })

assert.equal(jaTitulo['word/header2.xml'], undefined)
assert.ok(jaTitulo['word/header1.xml'].includes('ID z    SALA 1'))
assert.ok(jaTitulo['word/header1.xml'].includes('CABECALHO'))
assert.ok(jaTitulo['word/document.xml'].includes('EQUIPE Norte'))
assert.ok(!jaTitulo['word/header1.xml'].includes('EQUIPE'))

console.log('provasFinalDocx ok')
