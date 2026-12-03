'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

import { NIVEIS } from '@/lib/criterios'
import { RUBRICA_PROVA_FINAL } from '@/lib/encerrarFinal'
import {
  BLOCOS,
  CRITERIOS_DO_BLOCO,
  PARTE_A,
  PONTOS_CONCEITOS,
  TETO_Q2,
  notaConceitos,
  notaCriterio,
  pendentesQ2,
  somarQ2,
} from '@/lib/criteriosFinal'

export const PREFIXO_Q2 = `correcao-final-q2:${RUBRICA_PROVA_FINAL}:`
const chaveRascunho = (id, corretorId) => `${PREFIXO_Q2}${id}:${corretorId}`

function lerRascunho(id, corretorId) {
  try {
    return JSON.parse(localStorage.getItem(chaveRascunho(id, corretorId)) || 'null')
  } catch {
    return null
  }
}

function rascunhoUtil(r) {
  if (!r) return false
  const parte = r.parteA || {}
  return Object.keys(r.criterios || {}).length > 0 || r.conceitos != null || typeof parte.artista === 'boolean' || typeof parte.obra === 'boolean'
}

function estadoInicial(equipe, corretorId, sugerida) {
  const rascunho = lerRascunho(equipe.id, corretorId)
  if (rascunhoUtil(rascunho)) return rascunho
  const salvo = equipe.anterior?.questoes?.q2
  if (salvo) return { parteA: salvo.parteA || {}, criterios: salvo.criterios || {}, conceitos: salvo.conceitos ?? null }
  return { parteA: sugerida || {}, criterios: {}, conceitos: null }
}

function Botao({ ativo, children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={ativo}
      className={`px-3 py-1.5 text-xs font-bold uppercase rounded-none border cursor-pointer transition-none ${
        ativo
          ? 'border-[#82181A] bg-[#82181A] text-white'
          : 'border-neutral-300 bg-neutral-50 text-neutral-700 hover:border-neutral-400 hover:bg-neutral-100'
      }`}
    >
      {children}
    </button>
  )
}

export default function Questao2({ equipe, corretor, sessao, sugerida, lida, aoEnviar }) {
  const [parteA, setParteA] = useState(() => estadoInicial(equipe, corretor.id, sugerida).parteA || {})
  const [criterios, setCriterios] = useState(() => estadoInicial(equipe, corretor.id, sugerida).criterios || {})
  const [conceitos, setConceitos] = useState(() => estadoInicial(equipe, corretor.id, sugerida).conceitos ?? null)
  const [situacao, setSituacao] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const timer = useRef(null)
  const enviando = useRef(false)

  const nota = useMemo(() => somarQ2({ parteA, criterios, conceitos }), [parteA, criterios, conceitos])
  const faltando = useMemo(() => pendentesQ2({ parteA, criterios, conceitos }), [parteA, criterios, conceitos])
  const pontosA = PARTE_A.reduce((s, item) => s + (parteA[item.id] === true ? item.pontos : 0), 0)

  useEffect(() => {
    if (enviando.current) return undefined
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      localStorage.setItem(chaveRascunho(equipe.id, corretor.id), JSON.stringify({ parteA, criterios, conceitos }))
      setSituacao('rascunho salvo')
    }, 800)
    return () => clearTimeout(timer.current)
  }, [parteA, criterios, conceitos, equipe.id, corretor.id])

  function pontosBloco(blocoId) {
    if (blocoId === 'conceitos') return notaConceitos(conceitos) ?? 0
    const total = CRITERIOS_DO_BLOCO(blocoId).reduce((s, c) => s + notaCriterio(c.id, criterios[c.id]), 0)
    return Math.round(total * 100) / 100
  }

  async function enviar() {
    if (faltando.length || ocupado) return
    enviando.current = true
    if (timer.current) clearTimeout(timer.current)
    setOcupado(true)
    setSituacao('enviando…')
    const q2 = {
      pontos: nota,
      parteA,
      criterios,
      conceitos,
      corretorId: corretor.id,
      autor: sessao.email || sessao.uid,
      em: new Date().toISOString(),
    }
    const chave = chaveRascunho(equipe.id, corretor.id)
    const copia = localStorage.getItem(chave)
    localStorage.removeItem(chave)
    try {
      await aoEnviar(q2)
      setSituacao('enviado')
    } catch (err) {
      enviando.current = false
      if (copia) localStorage.setItem(chave, copia)
      setSituacao(`falha ao enviar: ${err.message}`)
      setOcupado(false)
    }
  }

  return (
    <>
      <div className="w-1/2 min-w-0 border-r border-neutral-300 bg-white flex flex-col">
        <header className="px-5 py-4 border-b-2 border-neutral-300 shrink-0">
          <h2 className="text-xl font-bold text-neutral-900 uppercase">Portfólio da equipe</h2>
          <p className="text-sm font-medium text-neutral-600 mt-1">Confira a parte A com o que está escrito na prova. O texto fica no papel.</p>
        </header>
        <div className="flex-1 overflow-y-auto p-5 space-y-6 bg-neutral-50">
          <div className="bg-white border border-neutral-300 px-4 py-3">
            <p className="text-xs font-bold uppercase text-neutral-500">Artista no portfólio</p>
            <p className="text-lg font-bold text-neutral-900 mt-1">{equipe.artista || 'Não informado no portfólio'}</p>
            {lida?.artista && <p className="text-sm text-neutral-600 mt-2">Lido na prova: {lida.artista}</p>}
          </div>
          <div className="bg-white border border-neutral-300 px-4 py-3">
            <p className="text-xs font-bold uppercase text-neutral-500">Obra da seção 2</p>
            <p className="text-base font-bold text-neutral-900 mt-1">{equipe.obra2 || 'Não informada no portfólio'}</p>
          </div>
          <div className="bg-white border border-neutral-300 px-4 py-3">
            <p className="text-xs font-bold uppercase text-neutral-500">Obra da seção 3</p>
            <p className="text-base font-bold text-neutral-900 mt-1">{equipe.obra3 || 'Não informada no portfólio'}</p>
            {lida?.obra && <p className="text-sm text-neutral-600 mt-2">Obra lida na prova: {lida.obra}</p>}
          </div>
        </div>
      </div>

      <div className="w-1/2 min-w-0 bg-neutral-100 flex flex-col">
        <header className="px-5 py-4 border-b-2 border-neutral-300 shrink-0 bg-white">
          <h2 className="text-xl font-bold font-mono text-neutral-900 truncate">{equipe.id}</h2>
          <p className="text-sm font-medium text-neutral-600 mt-1">Questão 2 · texto · máx. {TETO_Q2}</p>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-8">
          {(lida?.artista || lida?.obra) && (
            <div className="text-xs bg-[#e7f1ff] border-l-4 border-[#007bff] text-[#004085] px-4 py-3 rounded-none font-medium">
              A leitura só marcou sim onde o texto coincidiu com o portfólio. O restante da parte A fica para você.
            </div>
          )}
          {equipe.anterior?.questoes?.q2 && (
            <div className="text-xs bg-[#fff3cd] border-l-4 border-[#ffc107] text-[#856404] px-4 py-3 rounded-none font-medium">
              Já corrigida por {equipe.anterior.questoes.q2.corretorId}: Q2 = {equipe.anterior.questoes.q2.pontos}. Enviar de novo substitui a nota.
            </div>
          )}

          <section>
            <div className="flex items-end justify-between gap-2 border-b-2 border-neutral-300 pb-2 mb-4">
              <h3 className="text-base font-bold text-[#82181A] uppercase tracking-wide">Parte A · Identificação</h3>
              <span className="text-xs font-bold text-neutral-600 uppercase tabular-nums">{pontosA} pts</span>
            </div>
            <ul className="space-y-4">
              {PARTE_A.map((item) => (
                <li key={item.id} className="bg-white rounded-none px-4 py-3 border border-neutral-300">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm font-medium text-neutral-900 leading-snug">{item.texto}</p>
                    <span className="shrink-0 text-xs font-bold text-neutral-600 bg-neutral-100 border border-neutral-200 px-1.5 py-0.5 uppercase tabular-nums">{item.pontos} pts</span>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      <Botao ativo={parteA[item.id] === true} onClick={() => setParteA((atual) => ({ ...atual, [item.id]: true }))}>Sim</Botao>
                      <Botao ativo={parteA[item.id] === false} onClick={() => setParteA((atual) => ({ ...atual, [item.id]: false }))}>Não</Botao>
                    </div>
                    <span className="shrink-0 text-sm font-black text-neutral-900 tabular-nums bg-neutral-100 px-2 py-1 border border-neutral-300">
                      {parteA[item.id] === true ? item.pontos : parteA[item.id] === false ? 0 : '—'} pts
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {BLOCOS.map((bloco) => {
            const itens = CRITERIOS_DO_BLOCO(bloco.id)
            const faltamNoBloco = bloco.id === 'conceitos'
              ? (notaConceitos(conceitos) == null ? 1 : 0)
              : itens.filter((c) => faltando.includes(c.id)).length
            return (
              <section key={bloco.id}>
                <div className="flex items-end justify-between gap-2 border-b-2 border-neutral-300 pb-2 mb-4">
                  <h3 className="text-base font-bold text-[#82181A] uppercase tracking-wide">{bloco.rotulo}</h3>
                  <span className="text-xs font-bold text-neutral-600 uppercase tabular-nums">
                    {pontosBloco(bloco.id)} pts{faltamNoBloco > 0 && ` · ${faltamNoBloco} resta${faltamNoBloco > 1 ? 'm' : ''}`}
                  </span>
                </div>
                {bloco.id === 'conceitos' ? (
                  <div className="bg-white rounded-none px-4 py-3 border border-neutral-300">
                    <p className="text-sm font-medium text-neutral-900 leading-snug">
                      Uso articulado de Micro-história, Biografia e Identidade. Definição solta não conta.
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-1.5">
                        {PONTOS_CONCEITOS.map((pts, n) => (
                          <Botao key={n} ativo={conceitos === n} onClick={() => setConceitos(n)}>
                            {n === 0 ? 'Nenhum' : `${n} · ${pts} pts`}
                          </Botao>
                        ))}
                      </div>
                      <span className="shrink-0 text-sm font-black text-neutral-900 tabular-nums bg-neutral-100 px-2 py-1 border border-neutral-300">
                        {notaConceitos(conceitos) ?? '—'} pts
                      </span>
                    </div>
                  </div>
                ) : (
                  <ul className="space-y-4">
                    {itens.map((c) => (
                      <li key={c.id} className="bg-white rounded-none px-4 py-3 border border-neutral-300">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-medium text-neutral-900 leading-snug">{c.texto}</p>
                          <span className="shrink-0 text-xs font-bold text-neutral-600 bg-neutral-100 border border-neutral-200 px-1.5 py-0.5 uppercase tabular-nums">Peso {c.peso}</span>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-3">
                          <div className="flex flex-wrap gap-1.5">
                            {NIVEIS.map((n) => (
                              <Botao key={n.id} ativo={criterios[c.id] === n.id} onClick={() => setCriterios((atual) => ({ ...atual, [c.id]: n.id }))}>
                                {n.nome}
                              </Botao>
                            ))}
                          </div>
                          <span className="shrink-0 text-sm font-black text-neutral-900 tabular-nums bg-neutral-100 px-2 py-1 border border-neutral-300">
                            {notaCriterio(c.id, criterios[c.id])} pts
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>

        <footer className="px-5 py-4 border-t-2 border-neutral-300 shrink-0 flex items-center justify-between gap-4 bg-white">
          <div>
            <div className="text-2xl font-black text-[#82181A] tabular-nums">
              {nota} <span className="text-sm font-bold text-neutral-400">/ {TETO_Q2}</span>
            </div>
            <div className="text-xs font-medium text-neutral-500 uppercase mt-1">
              {faltando.length > 0 ? `${faltando.length} critérios pendentes` : 'Todos respondidos'}
              {situacao && ` · ${situacao}`}
            </div>
          </div>
          <button
            type="button"
            onClick={enviar}
            disabled={ocupado || faltando.length > 0}
            className="shrink-0 px-6 py-3 bg-[#82181A] text-white font-bold uppercase tracking-wider rounded-none hover:bg-[#631214] border-2 border-[#540f11] transition-none disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Enviar Correção
          </button>
        </footer>
      </div>
    </>
  )
}
