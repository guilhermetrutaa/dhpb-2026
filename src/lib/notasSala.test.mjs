import assert from 'node:assert'
import { desempenhoAteFase4, lerNotaSala } from './notasSala.js'

assert.equal(desempenhoAteFase4({ df: 80, diProvaFinal: 16 }), 64)
assert.equal(desempenhoAteFase4({ df: 40 }), 40)
assert.deepEqual(lerNotaSala(''), { vazia: true })
assert.deepEqual(lerNotaSala('8,5'), { nota: 8.5 })
assert.equal(lerNotaSala('101').erro.includes('100'), true)
assert.equal(lerNotaSala('abc').erro.includes('número'), true)

console.log('notasSala ok')
