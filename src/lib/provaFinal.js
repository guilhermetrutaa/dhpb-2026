// Correção da Questão 1 da prova final (adesivos com código). Spec 065.
// PURO: a chave real (códigos + gabarito) vive em `src/app/api/correcao-final/chave.js`,
// só no servidor. Aqui ela chega por parâmetro.

import { RUBRICA_PROVA_FINAL } from './encerrarFinal.js'
import { round2 } from './recalcularPontuacao.js'

// Espelho da spec 067: 16 lacunas × 1,5 + 12 itens do anexo × 1.
export const TETO_Q1 = 36
export const PT_LACUNA = 1.5
export const PT_ANEXO = 1
export const QUESTOES_ATIVAS = ['q1', 'q2']
// ponytail: 1 correção fecha o veredito. Para banca em par, guardar a leitura por
// corretor e fechar com `decidirVeredito` (src/lib/correcao.js).
export const CORRECOES_POR_PROVA = 1

export const LACUNAS = Array.from({ length: 16 }, (_, i) => String(i + 1))
export const ANEXO = Array.from({ length: 12 }, (_, i) => `A${i + 1}`)
export const POSICOES = [...LACUNAS, ...ANEXO]
export const CAMPOS = ['codigo']

export const normalizarCodigo = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/^([FNC])/, '$1-')

const CONFUSAO = { O: '0', Q: '0', I: '1', L: '1', S: '5', B: '8', Z: '2' }

export function canonCodigo(s) {
  return normalizarCodigo(s).replace(/[A-Z0-9]/g, (c) => CONFUSAO[c] || c)
}

export function distanciaCodigo(a, b) {
  const x = canonCodigo(a)
  const y = canonCodigo(b)
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j)
  for (let i = 1; i <= x.length; i++) {
    const cur = [i]
    for (let j = 1; j <= y.length; j++) {
      const custo = x[i - 1] === y[j - 1] ? 0 : 1
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + custo)
    }
    prev = cur
  }
  return prev[y.length]
}

/** Código exato da lista, ou o único código a um caractere de distância. Ambíguo devolve ''. */
export function aproximarCodigo(bruto, codigos) {
  const n = normalizarCodigo(bruto)
  if (!n) return ''
  const lista = [...new Set([...(codigos || [])].map(normalizarCodigo).filter(Boolean))]
  if (lista.includes(n)) return n
  const perto = lista.filter((c) => distanciaCodigo(n, c) <= 1)
  return perto.length === 1 ? perto[0] : ''
}

export function normalizarNome(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

/** Nome do artista ou conceito → código interno. Código impresso (N-/C-) não vale. Ambíguo devolve null. */
export function codigoDoNome(chave, texto) {
  const alvo = normalizarNome(texto)
  if (alvo.length < 4) return null
  const itens = []
  for (const a of chave?.artistas || []) itens.push({ codigo: a.nome, nome: normalizarNome(a.rotulo) })
  for (const c of chave?.conceitos || []) itens.push({ codigo: c.codigo, nome: normalizarNome(c.rotulo) })
  const exatos = itens.filter((i) => i.nome === alvo)
  if (exatos.length === 1) return exatos[0].codigo
  if (exatos.length > 1) return null
  const contidos = itens.filter((i) => i.nome.length >= 4 && (alvo.includes(i.nome) || i.nome.includes(alvo)))
  return contidos.length === 1 ? contidos[0].codigo : null
}

/** Item do gabarito → código do adesivo (N- ou C-). */
export function codigoDoItem(chave, id) {
  const artista = (chave?.artistas || []).find((a) => a.id === id)
  if (artista) return normalizarCodigo(artista.nome)
  const conceito = (chave?.conceitos || []).find((c) => c.id === id)
  if (conceito) return normalizarCodigo(conceito.codigo)
  return ''
}

/** Códigos na ordem da página: o 1º vai na lacuna 1, o 17º em A1. Vazio ocupa a posição e não desloca o resto. */
export function leituraPorOrdem(codigos) {
  const leitura = {}
  ;(codigos || []).forEach((codigo, i) => {
    if (i >= POSICOES.length) return
    const limpo = normalizarCodigo(codigo)
    if (limpo) leitura[POSICOES[i]] = { codigo: limpo }
  })
  return leitura
}

function casarNome(lido, esperado) {
  const a = normalizarNome(lido)
  const b = normalizarNome(esperado)
  if (a.length < 4 || b.length < 4) return false
  if (a === b || a.includes(b) || b.includes(a)) return true
  const aa = a.replace(/ /g, '')
  const bb = b.replace(/ /g, '')
  return aa.length >= 8 && bb.length >= 8 && (aa === bb || aa.includes(bb) || bb.includes(aa))
}

/** Só marca `true` quando a leitura bate com o portfólio. O resto fica para o professor. */
export function sugerirParteA(lido, refs) {
  const parteA = {}
  if (casarNome(lido?.artista, refs?.artista)) parteA.artista = true
  if (casarNome(lido?.obra, refs?.obra2) || casarNome(lido?.obra, refs?.obra3)) parteA.obra = true
  return parteA
}

/** código → { id, rotulo } */
export function indexarChave(chave) {
  const idx = {}
  for (const a of chave?.artistas || []) idx[normalizarCodigo(a.nome)] = { id: a.id, rotulo: a.rotulo }
  for (const c of chave?.conceitos || []) idx[normalizarCodigo(c.codigo)] = { id: c.id, rotulo: c.rotulo }
  return idx
}

/**
 * `leitura` = { [posicao]: { codigo? } }. Um adesivo por caixa.
 * Lacuna certa: +1,5. Anexo com item que não entra no texto: +1, uma vez por item.
 * Códigos fora da chave bloqueiam o envio e não pontuam.
 */
export function corrigirQ1(leitura, chave) {
  const idx = indexarChave(chave)
  const gabarito = chave?.gabarito || {}
  const usados = new Set(Object.values(gabarito))
  const rotulo = Object.fromEntries(Object.values(idx).map((v) => [v.id, v.rotulo]))
  const erros = []
  const invalidos = []
  const vistosAnexo = new Set()
  let texto = 0
  let anexo = 0

  for (const posicao of POSICOES) {
    const codigo = normalizarCodigo(leitura?.[posicao]?.codigo)
    const esperado = gabarito[posicao]
    const esperadoCodigo = esperado ? codigoDoItem(chave, esperado) : ''
    const pertoDoEsperado = Boolean(esperadoCodigo) && distanciaCodigo(codigo, esperadoCodigo) <= 1
    let item = codigo ? idx[codigo] : null
    if (!item && pertoDoEsperado) item = idx[esperadoCodigo]
    if (codigo && !item) invalidos.push({ posicao, campo: 'codigo', codigo })

    const noAnexo = ANEXO.includes(posicao)
    if (!noAnexo) {
      if (!esperado) continue
      if (!item) erros.push({ posicao, tipo: 'vazio', detalhe: `esperado ${rotulo[esperado]}` })
      else if (item.id !== esperado) erros.push({ posicao, tipo: 'lugar', detalhe: `${item.rotulo} no lugar de ${rotulo[esperado]}` })
      else texto += PT_LACUNA
    } else if (item && usados.has(item.id)) {
      erros.push({ posicao, tipo: 'lugar', detalhe: `${item.rotulo} no anexo, mas é usado no texto` })
    } else if (item && vistosAnexo.has(item.id)) {
      erros.push({ posicao, tipo: 'lugar', detalhe: `${item.rotulo} repetido no anexo` })
    } else if (item) {
      vistosAnexo.add(item.id)
      anexo += PT_ANEXO
    } else if (codigo) {
      const perto = Object.entries(idx).filter(([c, v]) => !usados.has(v.id) && !vistosAnexo.has(v.id) && distanciaCodigo(codigo, c) <= 1)
      if (perto.length === 1) {
        vistosAnexo.add(perto[0][1].id)
        anexo += PT_ANEXO
      }
    }
  }

  return { erros, invalidos, texto: round2(texto), anexo: round2(anexo), pontos: round2(texto + anexo) }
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
