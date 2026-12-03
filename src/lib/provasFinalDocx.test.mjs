import assert from 'node:assert'
import { identificarProva } from './provasFinalDocx.js'

const xml = '<w:body><w:p w:rsidR="1"><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:drawing/></w:r></w:p></w:body>'
const out = identificarProva(xml, { id: 'abc', sala: 2, nome: 'A & B' })
assert.ok(out.indexOf('ID abc    SALA 2') < out.indexOf('<w:drawing'))
assert.ok(out.includes('EQUIPE A &amp; B'))
assert.equal(out.includes('<w:pPr><w:jc'), true)
console.log('provasFinalDocx ok')
