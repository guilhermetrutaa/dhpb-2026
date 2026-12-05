import assert from 'node:assert/strict'
import { codigosDasLinhas, parteADasLinhas } from './ocrProva.js'
import { sugerirParteA } from './provaFinal.js'

assert.deepEqual(codigosDasLinhas(['ID da capa', 'C-AXB N-P46', 'NOME']), ['C-AXB', 'N-P46'])
assert.deepEqual(codigosDasLinhas(['CULTURA', 'C AXB']), ['C-AXB'])
assert.deepEqual(codigosDasLinhas(['N-GVV N-KVY']), ['N-GVY', 'N-KVY'])
assert.deepEqual(codigosDasLinhas(['N-8EK']), ['N-8FK'])
const parte = parteADasLinhas(['Nome do artista', 'JOSE AL VES SOBRiN', 'Obra analisada', 'ALA5OECA0'])
assert.equal(parte.artista, 'JOSE AL VES SOBRiN')
assert.equal(parte.obra, undefined)
assert.deepEqual(
  sugerirParteA({ artista: 'JOSE AL VES SOBRiN', obra: 'FALAS DE CABOCO' }, { artista: 'José Alves Sobrinho', obra2: 'Falas de Caboco', obra3: '' }),
  { artista: true, obra: true },
)
console.log('ocr ok')
