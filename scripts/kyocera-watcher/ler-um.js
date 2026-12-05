import { readFileSync, writeFileSync } from 'node:fs'
import { lerAdesivos } from './adesivos.js'

const pdf = process.argv[2]
const saida = process.argv[3]
const lido = await lerAdesivos(readFileSync(pdf))
writeFileSync(saida, JSON.stringify(lido))
