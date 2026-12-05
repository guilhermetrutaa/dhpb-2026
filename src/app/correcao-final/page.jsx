'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Poppins } from 'next/font/google'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { collection, doc, getDoc, getDocs, limit, query, runTransaction } from 'firebase/firestore'

import { auth, db } from '@/lib/firebase'
import { avaliarBanca, professorFinal } from '@/lib/bancaFinal'
import { EQUIPE_EXCLUIDA_RECALC_ID } from '@/lib/recalcularPontuacao'
import { RUBRICA_PROVA_FINAL, checarPesos, planoEncerrar } from '@/lib/encerrarFinal'
import { acharAdesivosTela, separarAdesivos } from '@/lib/adesivosTela'
import { levantamentoPortfolio } from '@/lib/levantamentoPortfolio'
import { ANEXO, CAMPOS, LACUNAS, TETO_Q1, codigoDoItem, corrigirQ1, indexarChave, leituraPorOrdem, normalizarCodigo, sugerirParteA } from '@/lib/provaFinal'
import { FUNDO_SRC } from '@/app/tarefas/viagem-no-tempo/config'
import Questao2, { PREFIXO_Q2 } from './q2'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800', '900'] })

const refCorrecao = (id) => doc(db, 'correcoes', 'final', 'correcoes', id)
const refVeredito = (id) => doc(db, 'correcoes', 'final', 'vereditos', id)
const PREFIXO_RASCUNHO = `correcao-final-rascunho:${RUBRICA_PROVA_FINAL}:`
const chaveRascunho = (id, corretorId) => `${PREFIXO_RASCUNHO}${id}:${corretorId}`
const ROTULO_CAMPO = { codigo: 'Código' }

async function telaDaPagina(page) {
  const base = page.getViewport({ scale: 1 })
  const escala = Math.min(2, 1600 / base.width)
  const vp = page.getViewport({ scale: escala })
  const canvas = document.createElement('canvas')
  canvas.width = Math.floor(vp.width)
  canvas.height = Math.floor(vp.height)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise
  return { canvas, data: ctx.getImageData(0, 0, canvas.width, canvas.height).data, w: canvas.width, h: canvas.height }
}

function canvasDaImagem(img) {
  const srcW = img.width
  const srcH = img.height
  const bruto = img.data
  const escala = Math.min(1, 1600 / srcW)
  const w = Math.max(1, Math.round(srcW * escala))
  const h = Math.max(1, Math.round(srcH * escala))
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const px = ctx.createImageData(w, h)
  const packed = bruto.length < srcW * srcH
  const stride = Math.ceil(srcW / 8)
  const canais = bruto.length >= srcW * srcH * 4 ? 4 : bruto.length >= srcW * srcH * 3 ? 3 : 1
  for (let y = 0; y < h; y++) {
    const sy = Math.min(srcH - 1, Math.round(y / escala))
    for (let x = 0; x < w; x++) {
      const sx = Math.min(srcW - 1, Math.round(x / escala))
      let r
      let g
      let b
      if (packed) {
        const bit = (bruto[sy * stride + (sx >> 3)] >> (7 - (sx & 7))) & 1
        r = g = b = bit === 0 ? 0 : 255
      } else {
        const i = (sy * srcW + sx) * canais
        r = bruto[i]
        g = canais > 1 ? bruto[i + 1] : r
        b = canais > 2 ? bruto[i + 2] : r
      }
      const o = (y * w + x) * 4
      px.data[o] = r
      px.data[o + 1] = g
      px.data[o + 2] = b
      px.data[o + 3] = 255
    }
  }
  ctx.putImageData(px, 0, 0)
  return { canvas, data: px.data, w, h }
}

async function telaDoScan(page, pdfjs) {
  const ops = await page.getOperatorList()
  const pintar = pdfjs.OPS?.paintImageXObject
  for (let i = 0; i < ops.fnArray.length; i++) {
    if (ops.fnArray[i] !== pintar) continue
    const img = await new Promise((resolve) => page.objs.get(ops.argsArray[i][0], resolve))
    if (img?.width && img?.data) return canvasDaImagem(img)
  }
  return telaDaPagina(page)
}

function jpegDaTela(tela) {
  const cheio = tela.canvas.toDataURL('image/jpeg', 0.55)
  return cheio.length > 1_300_000 ? tela.canvas.toDataURL('image/jpeg', 0.35) : cheio
}

function tiraJpeg(tela, caixas) {
  const cortes = caixas.map((c) => ({
    x: Math.max(0, c.x),
    y: Math.max(0, c.y),
    w: Math.min(tela.w - Math.max(0, c.x), c.w),
    h: Math.min(tela.h - Math.max(0, c.y), c.h),
  }))
  const gap = 12
  const w = Math.max(...cortes.map((c) => c.w))
  const h = cortes.reduce((s, c) => s + c.h, 0) + gap * (cortes.length - 1)
  const out = document.createElement('canvas')
  out.width = Math.max(1, w)
  out.height = Math.max(1, h)
  const ctx = out.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, out.width, out.height)
  let y = 0
  for (const c of cortes) {
    const pedaco = document.createElement('canvas')
    pedaco.width = c.w
    pedaco.height = c.h
    const pctx = pedaco.getContext('2d')
    pctx.drawImage(tela.canvas, c.x, c.y, c.w, c.h, 0, 0, c.w, c.h)
    const px = pctx.getImageData(0, 0, c.w, c.h)
    for (let i = 0; i < px.data.length; i += 4) {
      const lum = px.data[i] * 0.3 + px.data[i + 1] * 0.59 + px.data[i + 2] * 0.11
      const v = lum < 128 ? 255 : 0
      px.data[i] = px.data[i + 1] = px.data[i + 2] = v
    }
    pctx.putImageData(px, 0, 0)
    ctx.drawImage(pedaco, 0, y)
    y += c.h + gap
  }
  return out.toDataURL('image/jpeg', 0.85)
}

async function codigosDasCaixas(tela, caixas) {
  const saida = []
  const ignorados = []
  for (let i = 0; i < caixas.length; i += 4) {
    const grupo = caixas.slice(i, i + 4)
    const corpo = await comToken('/api/correcao-final/ler', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imagem: tiraJpeg(tela, grupo) }),
    })
    const lidos = corpo.codigos || []
    ignorados.push(...(corpo.ignorados || []))
    if (lidos.length === grupo.length) {
      saida.push(...lidos)
      continue
    }
    for (const caixa of grupo) {
      const um = await comToken('/api/correcao-final/ler', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imagem: tiraJpeg(tela, [caixa]) }),
      })
      ignorados.push(...(um.ignorados || []))
      saida.push(um.codigos?.[0] || '')
    }
  }
  return { saida, ignorados }
}

function guardarParte(parte, corpo) {
  if (corpo?.parteA?.artista && !parte.artista) parte.artista = corpo.parteA.artista
  if (corpo?.parteA?.obra && !parte.obra) parte.obra = corpo.parteA.obra
}

async function comToken(url, init = {}) {
  const token = await auth.currentUser.getIdToken()
  const res = await fetch(url, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` } })
  const corpo = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(corpo.erro || `Erro ${res.status}`)
  return corpo
}

function lerRascunho(id, corretorId) {
  try {
    return JSON.parse(localStorage.getItem(chaveRascunho(id, corretorId)) || 'null')
  } catch {
    return null
  }
}

function idsComRascunho(corretorId) {
  const ids = new Set()
  const sufixo = `:${corretorId}`
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (!k?.endsWith(sufixo)) continue
    if (k.startsWith(PREFIXO_RASCUNHO)) ids.add(k.slice(PREFIXO_RASCUNHO.length, -sufixo.length))
    if (k.startsWith(PREFIXO_Q2)) ids.add(k.slice(PREFIXO_Q2.length, -sufixo.length))
  }
  return [...ids].sort()
}

function limparRascunho(id, corretorId) {
  localStorage.removeItem(chaveRascunho(id, corretorId))
  localStorage.removeItem(`${PREFIXO_Q2}${id}:${corretorId}`)
}

function Titulo() {
  return (
    <div className="flex items-center gap-3 shrink-0">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="w-10 h-10 sm:w-12 sm:h-12 text-white" fill="none" stroke="currentColor" strokeWidth="1.6">
        <rect x="5" y="4" width="14" height="17" rx="2" />
        <path d="M9 4V3h6v1M8.5 10l1.5 1.5 3-3M8.5 16l1.5 1.5 3-3" />
      </svg>
      <div className="leading-none">
        <p className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">Correção</p>
        <p className="text-2xl sm:text-3xl font-black uppercase tracking-tight text-white">Prova Final</p>
      </div>
    </div>
  )
}

function Card({ id, nome, notas, rascunho, sala, aoAbrir }) {
  const selo = [notas?.q1 != null && `Q1 ${notas.q1}`, notas?.q2 != null && `Q2 ${notas.q2}`].filter(Boolean).join(' · ')
  return (
    <button
      type="button"
      onClick={() => aoAbrir(id)}
      className={`w-full text-left rounded-none bg-[#242424] border border-[#333] border-l-[4px] ${
        rascunho ? 'border-l-[#f59e0b] hover:border-l-[#fbbf24]' : 'border-l-[#c9555f] hover:border-l-[#e8757e]'
      } hover:bg-[#2a2a2a] transition-none px-3 py-3 cursor-pointer`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-bold text-white leading-tight break-words">{nome || id}</span>
        {selo && (
          <span className="shrink-0 text-[11px] font-bold bg-[#82181A] text-white px-2 py-0.5 rounded-none tabular-nums border border-[#540f11]">{selo}</span>
        )}
      </div>
      <div className="text-xs font-mono text-neutral-500 mt-1 break-all">{id}</div>
      <div className="text-xs text-neutral-400 mt-1.5">{[sala ? `Sala ${sala}` : '', rascunho ? 'Rascunho neste navegador' : notas ? 'Enviada' : 'Pendente'].filter(Boolean).join(' · ')}</div>
    </button>
  )
}

function Coluna({ titulo, total, children, vazio }) {
  return (
    <section className="shrink-0 w-[290px] flex flex-col rounded-none bg-[#1a1a1a] border border-[#333] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#333] flex items-center justify-between gap-2 bg-[#141414]">
        <h2 className="text-[13px] font-bold uppercase text-neutral-200 tracking-wide">{titulo}</h2>
        {total != null && (
          <span className="text-[11px] font-bold text-white bg-[#333] border border-[#444] px-2 py-0.5 rounded-none tabular-nums">{total}</span>
        )}
      </div>
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 min-h-0">
        {children}
        {vazio && <p className="text-xs font-bold uppercase text-neutral-600 text-center py-8">{vazio}</p>}
      </div>
    </section>
  )
}

function LinhaPosicao({ posicao, valores, idx, esperado, invalidos, aoMudar, veredito }) {
  return (
    <li className="bg-white rounded-none px-4 py-3 border border-neutral-300">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-bold text-neutral-900 uppercase">{/^A/.test(posicao) ? `Anexo ${posicao}` : `Lacuna ${posicao}`}</p>
        <div className="flex items-center gap-2 shrink-0">
          {veredito && (
            <span className={`text-xs font-bold uppercase px-1.5 py-0.5 border ${veredito === 'certo' ? 'text-green-800 bg-green-50 border-green-300' : 'text-[#82181A] bg-red-50 border-red-300'}`}>
              {veredito === 'certo' ? 'Certo' : 'Errado'}
            </span>
          )}
          {esperado && (
            <span className="text-xs font-bold text-neutral-600 bg-neutral-100 border border-neutral-200 px-1.5 py-0.5 uppercase">Gabarito: {esperado}</span>
          )}
        </div>
      </div>
      <div className="mt-3 max-w-xs">
        {CAMPOS.map((campo) => {
          const item = idx[normalizarCodigo(valores?.[campo])]
          const ruim = invalidos.some((i) => i.posicao === posicao && i.campo === campo)
          return (
            <label key={campo} className="block min-w-0">
              <span className="block text-[10px] font-bold uppercase text-neutral-500 mb-1">{ROTULO_CAMPO[campo]}</span>
              <input
                value={valores?.[campo] || ''}
                onChange={(e) => aoMudar(posicao, campo, e.target.value)}
                placeholder="N- ou C-"
                aria-label={`${ROTULO_CAMPO[campo]} na ${posicao}`}
                className={`w-full font-mono uppercase text-sm text-black px-2 py-1.5 border rounded-none outline-none focus:border-[#82181A] focus:ring-1 focus:ring-[#82181A] ${
                  ruim ? 'bg-amber-100 border-amber-500' : 'bg-neutral-50 border-neutral-300'
                }`}
              />
              <span className={`block text-[11px] mt-1 truncate ${ruim ? 'text-amber-700 font-bold' : 'text-neutral-600'}`}>
                {ruim ? 'código desconhecido' : item?.rotulo || '—'}
              </span>
            </label>
          )
        })}
      </div>
    </li>
  )
}

/** Modal da prova: páginas à esquerda, conferência e nota à direita (mesmo layout do portfólio). */
function Prova({ equipe, chave, corretor, sessao, aoFechar, aoEnviar }) {
  const [aba, setAba] = useState('q1')
  const [parteALida, setParteALida] = useState(null)
  const [parteASugerida, setParteASugerida] = useState(null)
  const [leitura, setLeitura] = useState(() => lerRascunho(equipe.id, corretor.id) || equipe.anterior?.questoes?.q1?.leitura || {})
  const [imagens, setImagens] = useState([])
  const [pdfUrl, setPdfUrl] = useState('')
  const [situacao, setSituacao] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const urls = useRef([])
  const enviando = useRef(false)

  useEffect(() => {
    if (enviando.current) return
    const k = chaveRascunho(equipe.id, corretor.id)
    if (Object.keys(leitura).length) localStorage.setItem(k, JSON.stringify(leitura))
  }, [leitura, equipe.id, corretor.id])

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  useEffect(() => {
    let vivo = true
    comToken(`/api/correcao-final/scans?id=${encodeURIComponent(equipe.id)}`, { cache: 'no-store' })
      .then((corpo) => {
        if (!vivo) return
        if (corpo.url) setPdfUrl(corpo.url)
        const lidos = Array.isArray(corpo.adesivos) ? corpo.adesivos.filter((c) => normalizarCodigo(c)) : []
        if (lidos.length) {
          const idxChave = indexarChave(chave)
          setLeitura((atual) => {
            const jaReconheceu = Object.values(atual).some((c) => idxChave[normalizarCodigo(c?.codigo)])
            return jaReconheceu ? atual : leituraPorOrdem(lidos)
          })
          setSituacao(`${lidos.length} códigos lidos do PDF.`)
        }
        const parte = corpo.parteA && typeof corpo.parteA === 'object' ? corpo.parteA : null
        if (parte?.artista || parte?.obra) {
          setParteALida(parte)
          const sugestao = sugerirParteA(parte, equipe)
          if (sugestao.artista || sugestao.obra) setParteASugerida(sugestao)
        }
      })
      .catch((err) => { if (vivo && err.message !== 'Sem scan desta prova.') setSituacao(err.message) })
    return () => { vivo = false }
  }, [equipe.id, chave])

  const idx = useMemo(() => indexarChave(chave), [chave])
  const rotuloDe = useMemo(() => Object.fromEntries(Object.values(idx).map((v) => [v.id, v.rotulo])), [idx])
  const resultado = useMemo(() => corrigirQ1(leitura, chave), [leitura, chave])
  const temLeitura = Object.values(leitura).some((c) => normalizarCodigo(c?.codigo))
  const fileira = (
    <div className="text-sm bg-[#e7f1ff] border border-[#9ec5fe] px-4 py-3">
      <p className="text-xs font-bold uppercase tracking-wide text-[#004085]">Correção automática</p>
      <p className="font-bold text-[#004085] mt-1">
        {temLeitura ? `Questão 1: ${resultado.pontos} / ${TETO_Q1}` : 'Questão 1: aguardando leitura'}
        {' · '}Artista: {parteASugerida?.artista ? 'confere' : 'conferir'}
        {' · '}Obra: {parteASugerida?.obra ? 'confere' : 'conferir'}
      </p>
      <p className="text-xs text-[#004085] mt-1">O item B fica só com o professor. Ajuste a fileira se a leitura errar um código.</p>
    </div>
  )

  async function lerPdf() {
    if (!pdfUrl || ocupado) return
    setOcupado(true)
    setSituacao('Lendo o PDF…')
    try {
      const token = await auth.currentUser.getIdToken()
      const arquivo = await fetch(`/api/correcao-final/scans?id=${encodeURIComponent(equipe.id)}&arquivo=1`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!arquivo.ok) {
        const falha = await arquivo.json().catch(() => ({}))
        throw new Error(falha.erro || `Erro ${arquivo.status}`)
      }
      const pdfjs = await import(/* webpackIgnore: true */ 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs')
      pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs'
      const doc = await pdfjs.getDocument({ data: new Uint8Array(await arquivo.arrayBuffer()) }).promise
      const lacunas = []
      const anexo = []
      const ignorados = []
      let parte = {}
      let formas = 0
      const ultima = Math.min(doc.numPages, 8)
      for (let n = 2; n <= ultima; n++) {
        if (lacunas.length >= 16 && anexo.length >= 12 && parte.artista && parte.obra) break
        setSituacao(`Lendo a folha ${n}…`)
        const tela = await telaDoScan(await doc.getPage(n), pdfjs)
        const caixas = acharAdesivosTela(tela.data, tela.w, tela.h)
        if (caixas.length) {
          const sep = separarAdesivos(caixas, (40 * tela.w) / 2480)
          if (sep.lacunas.length && lacunas.length < 16) {
            const lido = await codigosDasCaixas(tela, sep.lacunas)
            lacunas.push(...lido.saida)
            ignorados.push(...lido.ignorados)
          }
          if (sep.anexo.length && anexo.length < 12) {
            setSituacao(`Lendo o anexo da folha ${n}…`)
            const lido = await codigosDasCaixas(tela, sep.anexo)
            anexo.push(...lido.saida)
            ignorados.push(...lido.ignorados)
          }
          continue
        }
        const corpo = await comToken('/api/correcao-final/ler', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imagem: jpegDaTela(tela) }),
        })
        ignorados.push(...(corpo.ignorados || []))
        if (formas < 2) {
          formas++
          guardarParte(parte, corpo)
        }
        const codes = (corpo.codigos || []).filter(Boolean)
        if (codes.length >= 9 && anexo.length === 0) anexo.push(...codes)
        else if (lacunas.length < 16 && n <= 4) lacunas.push(...codes)
      }
      await doc.destroy()
      const lista = Array(28).fill('')
      lacunas.slice(0, 16).forEach((c, i) => { lista[i] = c || '' })
      anexo.slice(0, 12).forEach((c, i) => { lista[16 + i] = c || '' })
      const sugestao = sugerirParteA(parte, equipe)
      if (lacunas.some(Boolean) || anexo.some(Boolean)) setLeitura(leituraPorOrdem(lista))
      if (parte.artista || parte.obra) setParteALida(parte)
      if (sugestao.artista || sugestao.obra) setParteASugerida(sugestao)
      const marcas = [sugestao.artista && 'artista', sugestao.obra && 'obra'].filter(Boolean)
      const trechos = [`${lacunas.slice(0, 16).filter(Boolean).length} código(s) nas lacunas e ${anexo.slice(0, 12).filter(Boolean).length} no anexo`]
      if (ignorados.length) trechos.push(`Fora da chave: ${ignorados.join(', ')}`)
      if (parte.artista || parte.obra) {
        trechos.push(marcas.length ? `Parte A marcada: ${marcas.join(' e ')}. Confira na questão 2.` : 'Parte A lida, sem correspondência segura com o portfólio. Marque na questão 2.')
      }
      setSituacao(trechos.join(' '))
    } catch (err) {
      setSituacao(err.message)
    }
    setOcupado(false)
  }

  function mudar(posicao, campo, valor) {
    setLeitura((atual) => ({ ...atual, [posicao]: { ...(atual[posicao] || {}), [campo]: valor.toUpperCase() } }))
  }

  async function enviar() {
    if (resultado.invalidos.length || ocupado) return
    setOcupado(true)
    setSituacao('Enviando…')
    const limpa = Object.fromEntries(
      Object.entries(leitura)
        .map(([p, c]) => [p, Object.fromEntries(CAMPOS.filter((k) => normalizarCodigo(c?.[k])).map((k) => [k, normalizarCodigo(c[k])]))])
        .filter(([, c]) => Object.keys(c).length)
    )
    const q1 = { pontos: resultado.pontos, erros: resultado.erros, leitura: limpa, corretorId: corretor.id, autor: sessao.email || sessao.uid, em: new Date().toISOString() }
    enviando.current = true
    const chave = chaveRascunho(equipe.id, corretor.id)
    const copia = localStorage.getItem(chave)
    limparRascunho(equipe.id, corretor.id)
    try {
      await aoEnviar(equipe, 'q1', q1)
    } catch (err) {
      enviando.current = false
      if (copia) localStorage.setItem(chave, copia)
      setSituacao(`Falha ao enviar: ${err.message}`)
      setOcupado(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#000000cc] flex flex-col">
      <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-2 bg-[#1a1a1a] border-b border-[#333]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-sm font-bold text-white truncate">{equipe.id}</span>
          {['q1', 'q2'].map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setAba(id)}
              className={`px-3 py-1.5 text-xs font-bold uppercase rounded-none border cursor-pointer transition-none ${
                aba === id ? 'bg-[#82181A] border-[#540f11] text-white' : 'bg-[#242424] border-[#444] text-neutral-300 hover:bg-[#333]'
              }`}
            >
              {id === 'q1' ? 'Questão 1' : 'Questão 2'}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={aoFechar}
          aria-label="Fechar"
          className="shrink-0 bg-[#242424] border border-[#444] text-white hover:bg-[#333] cursor-pointer text-xl font-bold leading-none px-3 py-1 rounded-none transition-none"
        >
          ✕
        </button>
      </div>
      <div className="flex-1 min-h-0 flex">
      <div className="w-1/2 min-w-0 border-r border-neutral-300 bg-white flex flex-col">
        <header className="px-5 py-4 border-b-2 border-neutral-300 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-neutral-900 uppercase">Páginas da prova</h2>
            <p className="text-sm font-medium text-neutral-600 mt-1">Páginas em ordem. A grade de 3 colunas entra no anexo.</p>
          </div>
          <button
            type="button"
            onClick={lerPdf}
            disabled={ocupado || !pdfUrl}
            className={`shrink-0 bg-white border border-[#82181A] text-[#82181A] hover:bg-[#82181A] hover:text-white text-xs font-bold uppercase px-3 py-2 rounded-none transition-none disabled:opacity-50 disabled:cursor-not-allowed ${
              ocupado || !pdfUrl ? 'cursor-not-allowed' : 'cursor-pointer'
            }`}
          >
            {ocupado ? 'Lendo…' : 'Ler PDF'}
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-neutral-50">
          {pdfUrl && (
            <iframe title={`Prova ${equipe.id}`} src={pdfUrl} className="w-full min-h-[70vh] border border-neutral-300 bg-white" />
          )}
          {!imagens.length && !pdfUrl && (
            <div className="h-full min-h-60 flex items-center justify-center border-2 border-dashed border-neutral-300 text-sm text-neutral-500 text-center px-6">
              O PDF da prova aparece aqui. Ler PDF preenche os adesivos e o artista e a obra.
            </div>
          )}
          {imagens.map((img) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={img.url} src={img.url} alt={`Página ${img.nome}`} className="w-full border border-neutral-300 bg-white" />
          ))}
        </div>
      </div>

      {aba === 'q1' ? (
      <div className="w-1/2 min-w-0 bg-neutral-100 flex flex-col">
        <header className="px-5 py-4 border-b-2 border-neutral-300 flex items-start justify-between gap-4 shrink-0 bg-white">
          <div className="min-w-0">
            <h2 className="text-xl font-bold font-mono text-neutral-900 truncate">{equipe.id}</h2>
            <p className="text-sm font-medium text-neutral-600 mt-1">Questão 1 · adesivos · máx. {TETO_Q1} · sala {equipe.sala || '—'}</p>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-8">
          {fileira}
          {situacao && <div className="text-xs bg-[#e7f1ff] border-l-4 border-[#007bff] text-[#004085] px-4 py-3 rounded-none font-medium">{situacao}</div>}
          {equipe.anterior?.questoes?.q1 && (
            <div className="text-xs bg-[#fff3cd] border-l-4 border-[#ffc107] text-[#856404] px-4 py-3 rounded-none font-medium">
              Já corrigida por {equipe.anterior.questoes.q1.corretorId}: Q1 = {equipe.anterior.questoes.q1.pontos}. Enviar de novo substitui a nota.
            </div>
          )}

          <section>
            <div className="flex items-end justify-between gap-2 border-b-2 border-neutral-300 pb-2 mb-4">
              <h3 className="text-base font-bold text-[#82181A] uppercase tracking-wide">Lacunas do texto</h3>
              <span className="text-xs font-bold text-neutral-600 uppercase">1 – 16</span>
            </div>
            <ul className="space-y-4">
              {LACUNAS.map((p) => {
                const item = idx[normalizarCodigo(leitura[p]?.codigo)]
                const veredito = item && item.id === chave.gabarito[p] ? 'certo' : 'errado'
                return (
                  <LinhaPosicao key={p} posicao={p} valores={leitura[p]} idx={idx} veredito={veredito} esperado={[codigoDoItem(chave, chave.gabarito[p]), rotuloDe[chave.gabarito[p]]].filter(Boolean).join(' · ')} invalidos={resultado.invalidos} aoMudar={mudar} />
                )
              })}
            </ul>
          </section>

          <section>
            <div className="flex items-end justify-between gap-2 border-b-2 border-neutral-300 pb-2 mb-4">
              <h3 className="text-base font-bold text-[#82181A] uppercase tracking-wide">Anexo · elementos não utilizados</h3>
              <span className="text-xs font-bold text-neutral-600 uppercase">A1 – A12</span>
            </div>
            <ul className="space-y-4">
              {ANEXO.map((p) => (
                <LinhaPosicao key={p} posicao={p} valores={leitura[p]} idx={idx} invalidos={resultado.invalidos} aoMudar={mudar} />
              ))}
            </ul>
          </section>
        </div>

        <footer className="px-5 py-4 border-t-2 border-neutral-300 shrink-0 flex items-center justify-between gap-4 bg-white">
          <div>
            <div className="text-2xl font-black text-[#82181A] tabular-nums">
              {resultado.pontos} <span className="text-sm font-bold text-neutral-400">/ {TETO_Q1}</span>
            </div>
            <div className="text-xs font-medium text-neutral-500 uppercase mt-1">
              {resultado.texto} no texto · {resultado.anexo} no anexo
              {resultado.invalidos.length > 0 ? ` · ${resultado.invalidos.length} código(s) desconhecido(s)` : ''}
            </div>
          </div>
          <button
            type="button"
            onClick={enviar}
            disabled={ocupado || resultado.invalidos.length > 0}
            className="shrink-0 px-6 py-3 bg-[#82181A] text-white font-bold uppercase tracking-wider rounded-none hover:bg-[#631214] border-2 border-[#540f11] transition-none disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Enviar Correção
          </button>
        </footer>
      </div>
      ) : (
        <Questao2
          equipe={equipe}
          corretor={corretor}
          sessao={sessao}
          sugerida={parteASugerida}
          lida={parteALida}
          auto={fileira}
          aoEnviar={(q2) => aoEnviar(equipe, 'q2', q2)}
        />
      )}
      </div>
    </div>
  )
}

function Board({ corretor, sessao }) {
  const [chave, setChave] = useState(null)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [idDigitado, setIdDigitado] = useState('')
  const [abrindo, setAbrindo] = useState(false)
  const [aberta, setAberta] = useState(null)
  const [corrigidas, setCorrigidas] = useState({})
  const [rascunhos, setRascunhos] = useState(() => idsComRascunho(corretor.id))
  const [fila, setFila] = useState(null)
  const [pesosPorEdicao, setPesosPorEdicao] = useState({})

  useEffect(() => {
    comToken('/api/correcao-final/chave').then(setChave).catch((e) => setErro(e.message))
    comToken('/api/correcao-final/fila').then(setFila).catch((e) => setErro((atual) => atual || e.message))
  }, [])

  useEffect(() => {
    if (!fila) return
    const ids = [...new Set([...(fila.equipes || []), ...(fila.terceiras || [])].map((eq) => eq.id))]
    if (!ids.length) {
      setCorrigidas({})
      return
    }
    Promise.all(ids.map((id) => getDoc(refCorrecao(id))))
      .then((snaps) => {
        const mapa = {}
        for (const snap of snaps) {
          if (!snap.exists()) continue
          const data = snap.data()
          if (data.rubrica && data.rubrica !== RUBRICA_PROVA_FINAL) continue
          const meu = data.porCorretor?.[corretor.id] || {}
          const q1 = meu.q1?.pontos ?? (data.q1?.corretorId === corretor.id ? data.q1.pontos : undefined)
          const q2 = meu.q2?.pontos ?? (data.q2?.corretorId === corretor.id ? data.q2.pontos : undefined)
          if (typeof q1 !== 'number' && typeof q2 !== 'number') continue
          mapa[snap.id] = { q1, q2 }
        }
        setCorrigidas(mapa)
      })
      .catch((e) => console.error('[correcao-final] corrigidas:', e))
  }, [fila, corretor.id])

  const abrir = useCallback(async (idBruto) => {
    const id = String(idBruto || '').trim()
    if (!id || abrindo) return
    if (!chave) {
      setErro('A chave da prova ainda não abriu.')
      return
    }
    setAbrindo(true)
    setAviso('')
    setErro('')
    try {
      const [eq, ver] = await Promise.all([getDoc(doc(db, 'equipes', id)), getDoc(refVeredito(id))])
      if (!eq.exists() || (eq.data().aprovadoAte !== 'fase_final' && id !== EQUIPE_EXCLUIDA_RECALC_ID)) {
        setErro(`“${id}” não é ID de equipe finalista. Confira a capa.`)
        return
      }
      const dados = eq.data()
      let ficha = levantamentoPortfolio(dados).ficha
      if (!ficha.artista && !ficha.obra2 && !ficha.obra3 && dados.edicaoId) {
        const fases = await getDocs(query(collection(db, 'edicoes', dados.edicaoId, 'fases'), limit(20)))
        const fase = fases.docs.find((d) => String(d.data().tarefaUrl || '').toLowerCase().includes('portfolio-artistico'))
        if (fase) {
          const sub = await getDoc(doc(db, 'equipes', id, 'respostas', `tarefa_${fase.id}`))
          if (sub.exists()) ficha = levantamentoPortfolio({ portfolio: sub.data().portfolio }).ficha
        }
      }
      const v = ver.exists() ? ver.data() : null
      const sala = Number(dados.salaFinal?.numero) || 0
      const nasMinhas = corretor.salas.includes(sala)
      const terceira = v?.terceira === corretor.id && v?.status === 'aguardando-terceira'
      if (!nasMinhas && !terceira) {
        setErro(`A sala ${sala || '—'} não é de ${corretor.nome}.`)
        return
      }
      setAberta({
        id,
        sala,
        edicaoId: dados.edicaoId,
        artista: ficha.artista,
        obra2: ficha.obra2,
        obra3: ficha.obra3,
        anterior: v?.rubrica === RUBRICA_PROVA_FINAL ? v : null,
      })
      setIdDigitado('')
    } catch (err) {
      setErro(`Não foi possível abrir: ${err.message}`)
    } finally {
      setAbrindo(false)
    }
  }, [abrindo, chave, corretor])

  /** Grava a questão sem apagar a outra. O `df` só muda quando o veredito fecha (Q1 e Q2). */
  const enviar = useCallback(async (equipe, questao, dados) => {
    let gate = pesosPorEdicao[equipe.edicaoId]
    if (!gate && equipe.edicaoId) {
      const fases = await getDocs(query(collection(db, 'edicoes', equipe.edicaoId, 'fases'), limit(20)))
      gate = checarPesos(fases.docs.map((d) => d.data()))
      setPesosPorEdicao((atual) => ({ ...atual, [equipe.edicaoId]: gate }))
    }
    let veredito = null
    let somou = null
    await runTransaction(db, async (tx) => {
      const equipeRef = doc(db, 'equipes', equipe.id)
      const correcaoRef = refCorrecao(equipe.id)
      const vSnap = await tx.get(refVeredito(equipe.id))
      const cSnap = await tx.get(correcaoRef)
      const eqSnap = await tx.get(equipeRef)
      const anterior = cSnap.exists() && cSnap.data().rubrica === RUBRICA_PROVA_FINAL ? cSnap.data() : {}
      const porCorretor = { ...(anterior.porCorretor || {}) }
      const meu = { ...(porCorretor[dados.corretorId] || {}), [questao]: dados }
      porCorretor[dados.corretorId] = meu
      const banca = avaliarBanca(porCorretor, equipe.sala)
      veredito = {
        equipeId: equipe.id,
        rubrica: RUBRICA_PROVA_FINAL,
        status: banca.status,
        notaFinal: banca.notaFinal,
        terceira: banca.terceira,
        sala: Number(equipe.sala) || 0,
        atualizadoEm: dados.em,
      }
      tx.set(correcaoRef, { equipeId: equipe.id, rubrica: RUBRICA_PROVA_FINAL, atualizadoEm: dados.em, porCorretor })
      tx.set(refVeredito(equipe.id), veredito)
      if (veredito.status !== 'fechado' || !gate?.ok || !eqSnap.exists()) return
      const plano = planoEncerrar({ id: eqSnap.id, ...eqSnap.data() }, veredito.notaFinal, gate.pesoProva)
      if (!plano) return
      if (plano.mudou) tx.update(equipeRef, { notaProvaFinal: plano.notaProvaFinal, diProvaFinal: plano.diProvaFinal, df: plano.dfNovo })
      somou = plano
    })
    const rotulo = questao === 'q1' ? 'Q1' : 'Q2'
    limparRascunho(equipe.id, corretor.id)
    setCorrigidas((atual) => ({ ...atual, [equipe.id]: { ...(atual[equipe.id] || {}), [questao]: dados.pontos } }))
    setRascunhos(idsComRascunho(corretor.id))
    setAberta(null)
    const espera = veredito.status === 'aguardando-terceira'
      ? `${equipe.id}: ${rotulo} = ${dados.pontos}. O item B divergiu 20 pontos ou mais. A prova foi para o terceiro professor.`
      : veredito.status !== 'fechado'
        ? `${equipe.id}: ${rotulo} = ${dados.pontos}. A nota da equipe entra quando os dois professores enviarem as duas questões.`
        : somou
          ? `${equipe.id}: nota ${veredito.notaFinal}. Somada ao desempenho (oculta até a liberação do admin).`
          : gate && !gate.ok
            ? `${equipe.id}: nota ${veredito.notaFinal}. A soma dos pesos das fases é ${gate.soma}, não 15: a nota não entrou no desempenho. Avise o admin.`
            : `${equipe.id}: nota ${veredito.notaFinal}. Correção salva (equipe de teste não soma no desempenho).`
    setAviso(espera)
  }, [pesosPorEdicao, corretor.id])

  const fecharProva = () => {
    setRascunhos(idsComRascunho(corretor.id))
    setAberta(null)
  }

  const enviados = Object.entries(corrigidas)
    .filter(([, notas]) => notas?.q1 != null || notas?.q2 != null)
    .map(([id]) => id)
    .sort()
  const emEnviado = new Set(enviados)
  const rascunhosVisiveis = rascunhos.filter((id) => !emEnviado.has(id))
  const emRascunho = new Set(rascunhosVisiveis)
  const equipesFila = fila?.equipes || []
  const terceirasFila = fila?.terceiras || []
  const salaDe = (id) => (fila?.equipes || []).find((eq) => eq.id === id)?.sala || (fila?.terceiras || []).find((eq) => eq.id === id)?.sala
  const nomeDe = (id) => (fila?.equipes || []).find((eq) => eq.id === id)?.nome || (fila?.terceiras || []).find((eq) => eq.id === id)?.nome

  return (
    <div className={`${poppins.className} min-h-screen bg-cover bg-center bg-fixed text-white`} style={{ backgroundImage: `url(${FUNDO_SRC})` }}>
      <div className="min-h-screen flex flex-col bg-neutral-900/90">
        <div className="flex-1 flex flex-col max-w-[1680px] w-full mx-auto px-4 sm:px-6 py-5 sm:py-7">
          <div className="flex-1 min-h-0 flex flex-col rounded-none bg-[#111] border border-[#333] overflow-hidden">
            <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-5 bg-[#1a1a1a] border-b border-[#333]">
              <Titulo />
              <div className="flex items-center gap-4 min-w-0">
                <div className="min-w-0 text-right">
                  <p className="text-sm font-bold uppercase tracking-wide truncate text-white">{sessao.nome}</p>
                  <p className="text-xs text-neutral-400 truncate">{sessao.email}</p>
                </div>
                <Link
                  href="/correcao"
                  className="shrink-0 px-4 py-2 text-xs font-bold uppercase rounded-none bg-[#242424] hover:bg-[#333] border border-[#444] text-white transition-none cursor-pointer"
                >
                  Trocar fase
                </Link>
                <button
                  type="button"
                  onClick={() => signOut(auth)}
                  className="shrink-0 px-4 py-2 text-xs font-bold uppercase rounded-none bg-[#242424] hover:bg-[#333] border border-[#444] text-white transition-none cursor-pointer"
                >
                  Sair
                </button>
              </div>
            </div>

            <nav className="px-5 sm:px-7 pt-5 flex items-center justify-between gap-4 border-b border-[#333] bg-[#141414]">
              <div className="flex items-baseline gap-3 min-w-0">
                <span className="px-5 py-3 -mb-px border-t-2 border-x border-t-[#82181A] border-x-[#333] border-b border-b-transparent bg-[#111] text-xs font-bold uppercase tracking-wide text-white">
                  {corretor.nome}
                </span>
                <span className="text-xs text-neutral-500 truncate">Salas {corretor.salas.join(', ')} · cada prova passa pelos dois professores da dupla</span>
              </div>
              <span className="shrink-0 text-xs text-neutral-500 tabular-nums">{enviados.length} prova(s) enviada(s)</span>
            </nav>

            {erro && <div className="mx-5 sm:mx-7 mt-5 bg-[#401313] border-l-4 border-red-500 text-red-200 text-sm px-4 py-3 rounded-none">{erro}</div>}
            {aviso && <div className="mx-5 sm:mx-7 mt-5 bg-[#00273f] border-l-4 border-[#007bff] text-sky-200 text-sm px-4 py-3 rounded-none">{aviso}</div>}

            {!chave && !erro && !fila ? (
              <p className="m-5 sm:m-7 bg-[#242424] border border-[#333] text-neutral-400 text-sm px-4 py-3 rounded-none font-medium">Carregando a chave…</p>
            ) : (
              <div className="flex-1 min-h-0 flex gap-4 p-5 sm:p-7 overflow-x-auto bg-[#111]">
                {(corretor.salas || []).map((sala) => {
                  const daSala = equipesFila.filter((eq) => Number(eq.sala) === Number(sala))
                  return (
                    <Coluna key={sala} titulo={`Sala ${sala}`} total={fila ? daSala.length : undefined} vazio={fila && !daSala.length && 'Nenhuma prova'}>
                      {daSala.map((eq) => (
                        <Card key={eq.id} id={eq.id} nome={eq.nome} sala={eq.sala} notas={corrigidas[eq.id]} rascunho={!corrigidas[eq.id] && emRascunho.has(eq.id)} aoAbrir={abrir} />
                      ))}
                      {!fila && <p className="text-xs font-bold uppercase text-neutral-600 text-center py-8">Carregando salas…</p>}
                    </Coluna>
                  )
                })}

                <Coluna titulo="Terceira correção" total={fila ? terceirasFila.length : 0} vazio={fila && !terceirasFila.length && 'Nenhuma divergência'}>
                  {terceirasFila.map((eq) => (
                    <Card key={eq.id} id={eq.id} nome={nomeDe(eq.id) || eq.nome} sala={eq.sala} aoAbrir={abrir} />
                  ))}
                </Coluna>

                <Coluna titulo="Rascunhos" total={rascunhosVisiveis.length} vazio={!rascunhosVisiveis.length && 'Nenhum rascunho'}>
                  {rascunhosVisiveis.map((id) => <Card key={id} id={id} nome={nomeDe(id)} rascunho aoAbrir={abrir} />)}
                </Coluna>

                <Coluna titulo="Enviados" total={enviados.length} vazio={!enviados.length && 'Nenhum envio'}>
                  {enviados.map((id) => (
                    <Card key={id} id={id} nome={nomeDe(id)} sala={salaDe(id)} notas={corrigidas[id]} aoAbrir={abrir} />
                  ))}
                </Coluna>
              </div>
            )}
          </div>
        </div>
      </div>

      {aberta && chave && (
        <Prova key={aberta.id} equipe={aberta} chave={chave} corretor={corretor} sessao={sessao} aoFechar={fecharProva} aoEnviar={enviar} />
      )}
    </div>
  )
}

function Aviso({ children }) {
  return (
    <div className={`${poppins.className} min-h-screen flex items-center justify-center bg-[#f5f5f5] p-6`}>
      <div className="max-w-md bg-white border border-neutral-300 p-8 text-center text-neutral-800">{children}</div>
    </div>
  )
}

function AreaCorrecaoFinal() {
  const [sessao, setSessao] = useState(undefined)

  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        if (!user) return setSessao(null)
        try {
          const snap = await getDoc(doc(db, 'users', user.uid))
          const dados = snap.exists() ? snap.data() : {}
          setSessao({ uid: user.uid, email: user.email, nome: dados.nomeCompleto || dados.nome || user.email })
        } catch {
          setSessao({ uid: user.uid, email: user.email, nome: user.email })
        }
      }),
    []
  )

  const corretor = useMemo(() => professorFinal(sessao?.nome, sessao?.email), [sessao])

  if (sessao === undefined) return <Aviso><p className="text-[#82181A] font-bold text-lg uppercase tracking-wide">Carregando…</p></Aviso>
  if (!sessao) {
    return (
      <Aviso>
        <h1 className="text-2xl text-[#82181A] font-bold uppercase mb-3">Correção da prova final</h1>
        Entre com sua conta da comissão em{' '}
        <Link href="/correcao" className="text-[#82181A] font-bold underline">/correcao</Link> e escolha Prova final.
      </Aviso>
    )
  }
  if (!corretor) return <Aviso>A conta “{sessao.nome}” não é de nenhum dos 6 professores da final. Fale com o admin.</Aviso>
  return <Board corretor={corretor} sessao={sessao} />
}

export default function Page() {
  return (
    <Suspense fallback={<Aviso><p className="text-[#82181A] font-bold text-lg uppercase tracking-wide">Carregando…</p></Aviso>}>
      <AreaCorrecaoFinal />
    </Suspense>
  )
}
