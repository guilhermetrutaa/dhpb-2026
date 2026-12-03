// Correção da Questão 1 da prova final (adesivos com código). Spec 065.
// PURO: a chave real (códigos + gabarito) vive em `src/app/api/correcao-final/chave.js`,
// só no servidor. Aqui ela chega por parâmetro.

import { RUBRICA_PROVA_FINAL } from './encerrarFinal.js'
import { round2 } from './recalcularPontuacao.js'

// Provisórios até a comissão definir `n` e o teto (spec 065, "Pendências").
export const TETO_Q1 = 100
export const PEN = { lugar: 1, vazio: 1 }
export const QUESTOES_ATIVAS = ['q1']
// ponytail: 1 correção fecha o veredito. Para banca em par, guardar a leitura por
// corretor e fechar com `decidirVeredito` (src/lib/correcao.js).
export const CORRECOES_POR_PROVA = 1

export const LACUNAS = Array.from({ length: 16 }, (_, i) => String(i + 1))
export const ANEXO = Array.from({ length: 12 }, (_, i) => `A${i + 1}`)
export const POSICOES = [...LACUNAS, ...ANEXO]
export const CAMPOS = ['codigo']

export const normalizarCodigo = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^([FNC])/, '$1-')

/** código → { id, rotulo } */
export function indexarChave(chave) {
  const idx = {}
  for (const a of chave?.artistas || []) idx[normalizarCodigo(a.nome)] = { id: a.id, rotulo: a.rotulo }
  for (const c of chave?.conceitos || []) idx[normalizarCodigo(c.codigo)] = { id: c.id, rotulo: c.rotulo }
  return idx
}

/**
 * `leitura` = { [posicao]: { codigo? } }. Um adesivo por caixa.
 * Devolve erros, pontos e os códigos que não existem na chave (bloqueiam o envio).
 */
export function corrigirQ1(leitura, chave, { teto = TETO_Q1, pen = PEN } = {}) {
  const idx = indexarChave(chave)
  const gabarito = chave?.gabarito || {}
  const usados = new Set(Object.values(gabarito))
  const rotulo = Object.fromEntries(Object.values(idx).map((v) => [v.id, v.rotulo]))
  const erros = []
  const invalidos = []

  for (const posicao of POSICOES) {
    const codigo = normalizarCodigo(leitura?.[posicao]?.codigo)
    const item = codigo ? idx[codigo] : null
    if (codigo && !item) invalidos.push({ posicao, campo: 'codigo', codigo })

    const esperado = gabarito[posicao]
    if (esperado) {
      if (!item) erros.push({ posicao, tipo: 'vazio', detalhe: `esperado ${rotulo[esperado]}` })
      else if (item.id !== esperado) erros.push({ posicao, tipo: 'lugar', detalhe: `${item.rotulo} no lugar de ${rotulo[esperado]}` })
    } else if (item && usados.has(item.id)) {
      erros.push({ posicao, tipo: 'lugar', detalhe: `${item.rotulo} no anexo, mas é usado no texto` })
    }
  }

  const desconto = erros.reduce((s, e) => s + (Number(pen[e.tipo]) || 0), 0)
  return { erros, invalidos, pontos: round2(Math.max(0, teto - desconto)) }
}

/**
 * Doc do veredito em `correcoes/final/vereditos/{equipeId}`. Só fecha com todas as
 * `QUESTOES_ATIVAS`; é o que o "Encerrar correção" (`notaDoVeredito`) aceita.
 */
export function montarVeredito(atual, equipeId, questao, dados, ativas = QUESTOES_ATIVAS) {
  const questoes = { ...(atual?.rubrica === RUBRICA_PROVA_FINAL ? atual.questoes : {}), [questao]: dados }
  const completo = ativas.every((q) => typeof questoes[q]?.pontos === 'number')
  return {
    equipeId,
    rubrica: RUBRICA_PROVA_FINAL,
    questoes,
    status: completo ? 'fechado' : 'aguardando-questoes',
    notaFinal: completo ? round2(Math.min(100, ativas.reduce((s, q) => s + questoes[q].pontos, 0))) : null,
    atualizadoEm: new Date().toISOString(),
  }
}
