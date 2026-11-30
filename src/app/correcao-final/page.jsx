'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Poppins } from 'next/font/google'
import { onAuthStateChanged, signOut } from 'firebase/auth'
import { collection, doc, getDoc, getDocs, limit, query, runTransaction, where } from 'firebase/firestore'

import { auth, db } from '@/lib/firebase'
import { identificarCorretor } from '@/lib/correcao'
import { EQUIPE_EXCLUIDA_RECALC_ID } from '@/lib/recalcularPontuacao'
import { RUBRICA_PROVA_FINAL, checarPesos, planoEncerrar } from '@/lib/encerrarFinal'
import { ANEXO, CAMPOS, LACUNAS, corrigirQ1, indexarChave, montarVeredito, normalizarCodigo } from '@/lib/provaFinal'
import { FUNDO_SRC } from '@/app/tarefas/viagem-no-tempo/config'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800', '900'] })
const refCorrecao = (id) => doc(db, 'correcoes', 'final', 'correcoes', id)
const refVeredito = (id) => doc(db, 'correcoes', 'final', 'vereditos', id)
const PREFIXO_RASCUNHO = `correcao-final-rascunho:${RUBRICA_PROVA_FINAL}:`
const chaveRascunho = (id, corretorId) => `${PREFIXO_RASCUNHO}${id}:${corretorId}`
const ROTULO_ERRO = { associacao: 'Associação', lugar: 'Lugar errado', vazio: 'Vazio' }
const PREFIXO = { foto: 'F-', nome: 'N-', conceito: 'C-' }
const ROTULO_CAMPO = { foto: 'Foto', nome: 'Nome', conceito: 'Conceito' }

async function comToken(url, init = {}) {
  const token = await auth.currentUser.getIdToken()
  const res = await fetch(url, { ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` } })
  const corpo = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(corpo.erro || `Erro ${res.status}`)
  return corpo
}

/** Reduz a foto no navegador: o base64 inline da Groq tem teto de ~4 MB. */
async function reduzir(file, lado = 2000) {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, lado / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bmp.width * k)
  canvas.height = Math.round(bmp.height * k)
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85)
}

function mesclarLeituras(base, nova) {
  const saida = { ...base }
  for (const [posicao, campos] of Object.entries(nova || {})) saida[posicao] = { ...(saida[posicao] || {}), ...campos }
  return saida
}

function lerRascunho(id, corretorId) {
  try {
    return JSON.parse(localStorage.getItem(chaveRascunho(id, corretorId)) || 'null')
  } catch {
    return null
  }
}

function idsComRascunho(corretorId) {
  const ids = []
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (k?.startsWith(PREFIXO_RASCUNHO) && k.endsWith(`:${corretorId}`)) ids.push(k.slice(PREFIXO_RASCUNHO.length, -corretorId.length - 1))
  }
  return ids.sort()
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

function Card({ id, nota, rascunho, aoAbrir }) {
  return (
    <button
      type="button"
      onClick={() => aoAbrir(id)}
      className={`w-full text-left rounded-none bg-[#242424] border border-[#333] border-l-[4px] ${
        rascunho ? 'border-l-[#f59e0b] hover:border-l-[#fbbf24]' : 'border-l-[#c9555f] hover:border-l-[#e8757e]'
      } hover:bg-[#2a2a2a] transition-none px-3 py-3 cursor-pointer`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-bold font-mono text-white leading-tight break-all">{id}</span>
        {nota != null && (
          <span className="shrink-0 text-[11px] font-bold bg-[#82181A] text-white px-2 py-0.5 rounded-none tabular-nums border border-[#540f11]">{nota}</span>
        )}
      </div>
      <div className="text-xs text-neutral-400 mt-1.5">{rascunho ? 'Rascunho neste navegador' : 'Questão 1 enviada'}</div>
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

function LinhaPosicao({ posicao, valores, idx, esperado, invalidos, aoMudar }) {
  return (
    <li className="bg-white rounded-none px-4 py-3 border border-neutral-300">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-bold text-neutral-900 uppercase">{/^A/.test(posicao) ? `Anexo ${posicao}` : `Lacuna ${posicao}`}</p>
        {esperado && (
          <span className="shrink-0 text-xs font-bold text-neutral-600 bg-neutral-100 border border-neutral-200 px-1.5 py-0.5 uppercase">Gabarito: {esperado}</span>
        )}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {CAMPOS.map((campo) => {
          const item = idx[normalizarCodigo(valores?.[campo])]
          const ruim = invalidos.some((i) => i.posicao === posicao && i.campo === campo)
          return (
            <label key={campo} className="block min-w-0">
              <span className="block text-[10px] font-bold uppercase text-neutral-500 mb-1">{ROTULO_CAMPO[campo]}</span>
              <input
                value={valores?.[campo] || ''}
                onChange={(e) => aoMudar(posicao, campo, e.target.value)}
                placeholder={`${PREFIXO[campo]}…`}
                aria-label={`${ROTULO_CAMPO[campo]} na ${posicao}`}
                className={`w-full font-mono uppercase text-sm px-2 py-1.5 border rounded-none outline-none focus:border-[#82181A] focus:ring-1 focus:ring-[#82181A] ${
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
  const [leitura, setLeitura] = useState(() => lerRascunho(equipe.id, corretor.id) || equipe.anterior?.questoes?.q1?.leitura || {})
  const [imagens, setImagens] = useState([])
  const [situacao, setSituacao] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const urls = useRef([])

  useEffect(() => {
    const k = chaveRascunho(equipe.id, corretor.id)
    if (Object.keys(leitura).length) localStorage.setItem(k, JSON.stringify(leitura))
  }, [leitura, equipe.id, corretor.id])

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const idx = useMemo(() => indexarChave(chave), [chave])
  const rotuloDe = useMemo(() => Object.fromEntries(Object.values(idx).map((v) => [v.id, v.rotulo])), [idx])
  const resultado = useMemo(() => corrigirQ1(leitura, chave), [leitura, chave])
  const contagem = (tipo) => resultado.erros.filter((e) => e.tipo === tipo).length

  async function lerComIa(files) {
    if (!files.length) return
    const novas = files.map((f) => ({ nome: f.name, url: URL.createObjectURL(f) }))
    urls.current.push(...novas.map((n) => n.url))
    setImagens((atuais) => [...atuais, ...novas])
    setOcupado(true)
    setSituacao(`Lendo ${files.length} página(s) com IA…`)
    const respostas = await Promise.allSettled(
      files.map(async (f) =>
        comToken('/api/correcao-final/ler', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imagem: await reduzir(f) }),
        })
      )
    )
    let lidas = {}
    const falhas = []
    respostas.forEach((r, i) => (r.status === 'fulfilled' ? (lidas = mesclarLeituras(lidas, r.value.posicoes)) : falhas.push(`${files[i].name}: ${r.reason?.message}`)))
    setLeitura((atual) => mesclarLeituras(atual, lidas))
    setSituacao(`${Object.keys(lidas).length} posição(ões) lidas pela IA. Confira cada uma com a prova.${falhas.length ? ` Falhas: ${falhas.join(' · ')}` : ''}`)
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
    try {
      await aoEnviar(equipe, q1)
      localStorage.removeItem(chaveRascunho(equipe.id, corretor.id))
    } catch (err) {
      setSituacao(`Falha ao enviar: ${err.message}`)
      setOcupado(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#000000cc] flex">
      <div className="w-1/2 min-w-0 border-r border-neutral-300 bg-white flex flex-col">
        <header className="px-5 py-4 border-b-2 border-neutral-300 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-neutral-900 uppercase">Páginas da prova</h2>
            <p className="text-sm font-medium text-neutral-600 mt-1">Lacunas 1–16 e anexo A1–A12. Uma foto por página.</p>
          </div>
          <label
            className={`shrink-0 bg-white border border-[#82181A] text-[#82181A] hover:bg-[#82181A] hover:text-white text-xs font-bold uppercase px-3 py-2 rounded-none transition-none ${
              ocupado ? 'opacity-50 cursor-wait' : 'cursor-pointer'
            }`}
          >
            {ocupado ? 'Lendo…' : 'Enviar fotos / scan'}
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              disabled={ocupado}
              onChange={(e) => {
                lerComIa([...e.target.files])
                e.target.value = ''
              }}
            />
          </label>
        </header>
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-neutral-50">
          {!imagens.length && (
            <div className="h-full min-h-60 flex items-center justify-center border-2 border-dashed border-neutral-300 text-sm text-neutral-500 text-center px-6">
              Envie as fotos ou o scan das páginas. A IA preenche os códigos e você confere ao lado.
            </div>
          )}
          {imagens.map((img) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={img.url} src={img.url} alt={`Página ${img.nome}`} className="w-full border border-neutral-300 bg-white" />
          ))}
        </div>
      </div>

      <div className="w-1/2 min-w-0 bg-neutral-100 flex flex-col">
        <header className="px-5 py-4 border-b-2 border-neutral-300 flex items-start justify-between gap-4 shrink-0 bg-white">
          <div className="min-w-0">
            <h2 className="text-xl font-bold font-mono text-neutral-900 truncate">{equipe.id}</h2>
            <p className="text-sm font-medium text-neutral-600 mt-1">Questão 1 · adesivos</p>
          </div>
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar"
            className="shrink-0 bg-neutral-200 border border-neutral-300 text-neutral-700 hover:bg-neutral-800 hover:text-white cursor-pointer text-xl font-bold leading-none px-3 py-1 rounded-none transition-none"
          >
            ✕
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-8">
          {situacao && <div className="text-xs bg-[#e7f1ff] border-l-4 border-[#007bff] text-[#004085] px-4 py-3 rounded-none font-medium">{situacao}</div>}
          {equipe.anterior?.questoes?.q1 && (
            <div className="text-xs bg-[#fff3cd] border-l-4 border-[#ffc107] text-[#856404] px-4 py-3 rounded-none font-medium">
              Já corrigida por {equipe.anterior.questoes.q1.corretorId}: Q1 = {equipe.anterior.questoes.q1.pontos}. Enviar de novo substitui a nota.
            </div>
          )}

          <section>
            <div className="flex items-end justify-between gap-2 border-b-2 border-neutral-300 pb-2 mb-4">
              <h3 className="text-base font-bold text-[#82181A] uppercase tracking-wide">Erros encontrados</h3>
              <span className="text-xs font-bold text-neutral-600 uppercase tabular-nums">
                {contagem('associacao')} assoc. · {contagem('lugar')} lugar · {contagem('vazio')} vazio
              </span>
            </div>
            {resultado.erros.length ? (
              <ul className="bg-white border border-neutral-300 divide-y divide-neutral-200">
                {resultado.erros.map((er, i) => (
                  <li key={i} className="px-4 py-2 text-sm text-neutral-800">
                    <strong className="text-[#82181A]">{er.posicao}</strong> · <span className="font-bold uppercase text-xs">{ROTULO_ERRO[er.tipo]}</span>: {er.detalhe}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="bg-white border border-neutral-300 px-4 py-3 text-sm text-neutral-600">Nenhum erro.</p>
            )}
          </section>

          <section>
            <div className="flex items-end justify-between gap-2 border-b-2 border-neutral-300 pb-2 mb-4">
              <h3 className="text-base font-bold text-[#82181A] uppercase tracking-wide">Lacunas do texto</h3>
              <span className="text-xs font-bold text-neutral-600 uppercase">1 – 16</span>
            </div>
            <ul className="space-y-4">
              {LACUNAS.map((p) => (
                <LinhaPosicao key={p} posicao={p} valores={leitura[p]} idx={idx} esperado={rotuloDe[chave.gabarito[p]]} invalidos={resultado.invalidos} aoMudar={mudar} />
              ))}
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
              {resultado.pontos} <span className="text-sm font-bold text-neutral-400">pts na Q1</span>
            </div>
            <div className="text-xs font-medium text-neutral-500 uppercase mt-1">
              {resultado.invalidos.length > 0 ? `${resultado.invalidos.length} código(s) desconhecido(s): corrija ou apague` : `${resultado.erros.length} erro(s)`}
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
  const [pesosPorEdicao, setPesosPorEdicao] = useState({})

  useEffect(() => {
    comToken('/api/correcao-final/chave').then(setChave).catch((e) => setErro(e.message))
    getDocs(query(collection(db, 'correcoes', 'final', 'correcoes'), where('q1.corretorId', '==', corretor.id), limit(300)))
      .then((snap) => setCorrigidas(Object.fromEntries(snap.docs.map((d) => [d.id, d.data().q1?.pontos]))))
      .catch((e) => console.error('[correcao-final] corrigidas:', e))
  }, [corretor.id])

  const abrir = useCallback(async (idBruto) => {
    const id = String(idBruto || '').trim()
    if (!id || abrindo) return
    setAbrindo(true)
    setAviso('')
    setErro('')
    try {
      const [eq, ver] = await Promise.all([getDoc(doc(db, 'equipes', id)), getDoc(refVeredito(id))])
      if (!eq.exists() || (eq.data().aprovadoAte !== 'fase_final' && id !== EQUIPE_EXCLUIDA_RECALC_ID)) {
        setErro(`“${id}” não é ID de equipe finalista. Confira a capa.`)
        return
      }
      const v = ver.exists() ? ver.data() : null
      setAberta({ id, edicaoId: eq.data().edicaoId, anterior: v?.rubrica === RUBRICA_PROVA_FINAL ? v : null })
      setIdDigitado('')
    } catch (err) {
      setErro(`Não foi possível abrir: ${err.message}`)
    } finally {
      setAbrindo(false)
    }
  }, [abrindo])

  /** Grava correção + veredito e, com o veredito fechado, soma a nota no `df` (oculta até o admin liberar). */
  const enviar = useCallback(async (equipe, q1) => {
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
      const vSnap = await tx.get(refVeredito(equipe.id))
      const eqSnap = await tx.get(equipeRef)
      veredito = montarVeredito(vSnap.exists() ? vSnap.data() : null, equipe.id, 'q1', q1)
      tx.set(refCorrecao(equipe.id), { equipeId: equipe.id, rubrica: RUBRICA_PROVA_FINAL, q1, atualizadoEm: q1.em })
      tx.set(refVeredito(equipe.id), veredito)
      if (veredito.status !== 'fechado' || !gate?.ok || !eqSnap.exists()) return
      const plano = planoEncerrar({ id: eqSnap.id, ...eqSnap.data() }, veredito.notaFinal, gate.pesoProva)
      if (!plano) return
      if (plano.mudou) tx.update(equipeRef, { notaProvaFinal: plano.notaProvaFinal, diProvaFinal: plano.diProvaFinal, df: plano.dfNovo })
      somou = plano
    })
    setCorrigidas((atual) => ({ ...atual, [equipe.id]: q1.pontos }))
    setRascunhos((atual) => atual.filter((id) => id !== equipe.id))
    setAberta(null)
    setAviso(
      veredito.status !== 'fechado'
        ? `${equipe.id}: Q1 = ${q1.pontos}. O veredito fecha quando as outras questões forem corrigidas.`
        : somou
          ? `${equipe.id}: Q1 = ${q1.pontos}. Nota somada ao desempenho da equipe (oculta até a liberação do admin).`
          : gate && !gate.ok
            ? `${equipe.id}: Q1 = ${q1.pontos}. A soma dos pesos das fases é ${gate.soma}, não 15: a nota não entrou no desempenho. Avise o admin.`
            : `${equipe.id}: Q1 = ${q1.pontos}. Correção salva (equipe de teste não soma no desempenho).`
    )
  }, [pesosPorEdicao])

  const fecharProva = () => {
    setRascunhos(idsComRascunho(corretor.id))
    setAberta(null)
  }

  const idsCorrigidas = Object.keys(corrigidas).sort()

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
                <span className="text-xs text-neutral-500 truncate">Questão 1 · adesivos · a equipe é identificada só pelo ID da capa</span>
              </div>
              <span className="shrink-0 text-xs text-neutral-500 tabular-nums">{idsCorrigidas.length} prova(s) corrigida(s)</span>
            </nav>

            {erro && <div className="mx-5 sm:mx-7 mt-5 bg-[#401313] border-l-4 border-red-500 text-red-200 text-sm px-4 py-3 rounded-none">{erro}</div>}
            {aviso && <div className="mx-5 sm:mx-7 mt-5 bg-[#00273f] border-l-4 border-[#007bff] text-sky-200 text-sm px-4 py-3 rounded-none">{aviso}</div>}

            {!chave && !erro ? (
              <p className="m-5 sm:m-7 bg-[#242424] border border-[#333] text-neutral-400 text-sm px-4 py-3 rounded-none font-medium">Carregando a chave…</p>
            ) : chave && (
              <div className="flex-1 min-h-0 flex gap-4 p-5 sm:p-7 overflow-x-auto bg-[#111]">
                <Coluna titulo="Abrir prova">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      abrir(idDigitado)
                    }}
                    className="bg-[#242424] border border-[#333] border-l-[4px] border-l-[#82181A] px-3 py-4 space-y-3"
                  >
                    <label className="block text-xs font-bold uppercase text-neutral-300">ID impresso na capa</label>
                    <input
                      value={idDigitado}
                      onChange={(e) => setIdDigitado(e.target.value)}
                      placeholder="Ex.: LhT2fV3JvyQhZU8PrSFl"
                      className="block w-full font-mono text-sm rounded-none border border-[#444] bg-[#111] text-white p-2.5 outline-none focus:border-[#c9555f]"
                    />
                    <button
                      disabled={abrindo || !idDigitado.trim()}
                      className="w-full bg-[#82181A] py-2.5 text-xs font-bold text-white uppercase tracking-wider cursor-pointer hover:bg-[#631214] border-2 border-[#540f11] rounded-none disabled:opacity-50"
                    >
                      {abrindo ? 'Abrindo…' : 'Corrigir'}
                    </button>
                  </form>
                  <p className="text-xs text-neutral-500 leading-relaxed px-1">
                    Digite o ID, envie as fotos das páginas e confira o que a IA leu. Erros e nota são calculados na hora.
                  </p>
                </Coluna>

                <Coluna titulo="Rascunhos" total={rascunhos.length} vazio={!rascunhos.length && 'Nenhum rascunho'}>
                  {rascunhos.map((id) => <Card key={id} id={id} rascunho aoAbrir={abrir} />)}
                </Coluna>

                <Coluna titulo="Corrigidas por mim" total={idsCorrigidas.length} vazio={!idsCorrigidas.length && 'Nenhuma corrigida'}>
                  {idsCorrigidas.map((id) => <Card key={id} id={id} nota={corrigidas[id]} aoAbrir={abrir} />)}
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

  const corretor = useMemo(() => identificarCorretor(sessao?.nome, sessao?.email), [sessao])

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
  if (!corretor) return <Aviso>A conta “{sessao.nome}” não é de nenhum dos 7 corretores. Fale com o admin.</Aviso>
  return <Board corretor={corretor} sessao={sessao} />
}

export default function Page() {
  return (
    <Suspense fallback={<Aviso><p className="text-[#82181A] font-bold text-lg uppercase tracking-wide">Carregando…</p></Aviso>}>
      <AreaCorrecaoFinal />
    </Suspense>
  )
}
