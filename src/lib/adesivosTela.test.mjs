import assert from 'node:assert/strict'
import { acharAdesivosTela, separarAdesivos } from './adesivosTela.js'

const grade = separarAdesivos([
  { x: 500, y: 100, w: 1, h: 1 },
  { x: 40, y: 400, w: 1, h: 1 },
  { x: 420, y: 408, w: 1, h: 1 },
  { x: 230, y: 395, w: 1, h: 1 },
])
assert.equal(grade.lacunas.length, 1)
assert.deepEqual(grade.anexo.map((c) => c.x), [40, 230, 420])

const doze = []
for (let linha = 0; linha < 4; linha++) {
  for (let col = 0; col < 3; col++) doze.push({ x: col * 200, y: 300 + linha * 120, w: 1, h: 1 })
}
const soAnexo = separarAdesivos(doze)
assert.equal(soAnexo.lacunas.length, 0)
assert.equal(soAnexo.anexo.length, 12)
assert.equal(soAnexo.anexo[0].x, 0)
assert.equal(soAnexo.anexo[11].x, 400)

const w = 800
const h = 1000
const data = new Uint8ClampedArray(w * h * 4)
data.fill(255)
function pintar(x0, y0, bw, bh) {
  for (let y = y0; y < y0 + bh; y++) {
    for (let x = x0; x < x0 + bw; x++) {
      const i = (y * w + x) * 4
      data[i] = data[i + 1] = data[i + 2] = 0
    }
  }
}
pintar(40, 180, 160, 40)
for (let col = 0; col < 3; col++) pintar(40 + col * 220, 700, 160, 40)
const caixas = acharAdesivosTela(data, w, h)
const sep = separarAdesivos(caixas, (40 * w) / 2480)
assert.equal(sep.lacunas.length, 1, `lacunas ${caixas.length}`)
assert.equal(sep.anexo.length, 3, `anexo ${caixas.length}`)
console.log('adesivos tela ok')
