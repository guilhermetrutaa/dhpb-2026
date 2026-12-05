import { round2 } from './recalcularPontuacao.js'

/** Desempenho sem a prova final já somada. Não lê correções da final. */
export function desempenhoAteFase4(eq) {
  return round2((Number(eq?.df) || 0) - (Number(eq?.diProvaFinal) || 0))
}

/** '' limpa. Número de 0 a 100. Vírgula vira ponto. */
export function lerNotaSala(texto) {
  const t = String(texto ?? '').trim().replace(',', '.')
  if (!t) return { vazia: true }
  if (!/^\d+(\.\d+)?$/.test(t)) return { erro: 'Use um número de 0 a 100.' }
  const nota = round2(Number(t))
  if (nota > 100) return { erro: 'A nota vai de 0 a 100.' }
  return { nota }
}

if (process.env.NODE_ENV !== 'production') {
  if (desempenhoAteFase4({ df: 80, diProvaFinal: 12 }) !== 68) throw new Error('fase4 ignora diProvaFinal errado')
  if (desempenhoAteFase4({ df: 50 }) !== 50) throw new Error('sem diProvaFinal = df')
  if (!lerNotaSala('').vazia) throw new Error('vazio limpa')
  if (lerNotaSala('10,5').nota !== 10.5) throw new Error('virgula')
  if (!lerNotaSala('101').erro) throw new Error('teto 100')
  if (!lerNotaSala('x').erro) throw new Error('nao numero')
}
