'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Poppins } from 'next/font/google'
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import {
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  where,
} from 'firebase/firestore'

import { auth, db } from '@/lib/firebase'
import { AVALIADORES, notaCorretores, vereditoVisual } from '@/lib/provaVisual'
import { checarPesos, planoEncerrar } from '@/lib/encerrarFinal'
import { EQUIPE_EXCLUIDA_RECALC_ID } from '@/lib/recalcularPontuacao'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })

function Area() {
  const [pronto, setPronto] = useState(false)
  const [equipes, setEquipes] = useState([])
  const [resultados, setResultados] = useState({})
  const [profs, setProfs] = useState({})
  const [pesos, setPesos] = useState({})
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState('')

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    try {
      if (!u) await signInAnonymously(auth)
      setPronto(true)
    } catch (e) {
      setErro(`Auth anônima: ${e.message}`)
      setPronto(true)
    }
  }), [])

  useEffect(() => {
    if (!pronto) return undefined
    getDocs(query(collection(db, 'equipes'), where('aprovadoAte', '==', 'fase_final'), limit(500)))
      .then((snap) => {
        setEquipes(
          snap.docs
            .filter((d) => d.id !== EQUIPE_EXCLUIDA_RECALC_ID)
            .map((d) => {
              const data = d.data()
              return {
                id: d.id,
                nome: data.nomeEquipe || data.nome || d.id,
                sala: Number(data.salaFinal?.numero) || 0,
                edicaoId: data.edicaoId,
              }
            })
            .sort((a, b) => a.sala - b.sala || a.nome.localeCompare(b.nome, 'pt')),
        )
      })
      .catch((e) => setErro(e.message))
  }, [pronto])

  useEffect(() => {
    if (!pronto) return undefined
    return onSnapshot(
      collection(db, 'correcoes', 'visual', 'resultados'),
      (snap) => {
        const mapa = {}
        snap.docs.forEach((d) => { mapa[d.id] = d.data() })
        setResultados(mapa)
      },
      (e) => setErro(e.message),
    )
  }, [pronto])

  const linhas = useMemo(() => equipes.map((eq) => {
    const r = resultados[eq.id] || {}
    const notas = Object.fromEntries(
      AVALIADORES.map((a) => {
        const bruto = r[`nota_${a.id}`]
        return [a.id, bruto == null || bruto === '' ? null : Number(bruto)]
      }),
    )
    const notaA = notaCorretores(notas)
    const profBruto = profs[eq.id] ?? r.notaProfessores
    const temProf = !(profBruto == null || profBruto === '')
    const notaProf = temProf ? Number(profBruto) || 0 : null
    const ver = vereditoVisual(notaA, temProf ? notaProf : null)
    return {
      ...eq,
      notas,
      notaA,
      notaProf: temProf ? notaProf : '',
      temProf,
      ver,
      prevista: ver.notaFinal,
      publicado: !!r.publicado,
    }
  }), [equipes, resultados, profs])

  async function garantirPesos(edicaoId) {
    if (!edicaoId) return { ok: false, soma: '?' }
    if (pesos[edicaoId]) return pesos[edicaoId]
    const fases = await getDocs(query(collection(db, 'edicoes', edicaoId, 'fases'), limit(20)))
    const gate = checarPesos(fases.docs.map((d) => d.data()))
    setPesos((atual) => ({ ...atual, [edicaoId]: gate }))
    return gate
  }

  async function salvarProf(id, valor) {
    const vazio = String(valor ?? '').trim() === ''
    const n = Number(String(valor).replace(',', '.'))
    const notaProf = vazio ? null : (Number.isFinite(n) ? n : 0)
    await setDoc(
      doc(db, 'correcoes', 'visual', 'resultados', id),
      {
        equipeId: id,
        notaProfessores: notaProf,
        atualizadoEm: new Date().toISOString(),
      },
      { merge: true },
    )
  }

  async function gravarPublicacao(linha, nota) {
    setErro('')
    setAviso('')
    setOcupado(linha.id)
    try {
      const gate = await garantirPesos(linha.edicaoId)
      await runTransaction(db, async (tx) => {
        const eqRef = doc(db, 'equipes', linha.id)
        const resRef = doc(db, 'correcoes', 'visual', 'resultados', linha.id)
        const eqSnap = await tx.get(eqRef)
        if (!eqSnap.exists()) throw new Error('Equipe sumiu.')
        tx.set(resRef, {
          equipeId: linha.id,
          notaGuilherme: linha.notas.guilherme,
          notaArthur: linha.notas.arthur,
          notaDanilo: linha.notas.danilo,
          notaDafne: linha.notas.dafne,
          notaCorretores: linha.notaA,
          notaProfessores: linha.temProf ? linha.notaProf : null,
          notaQ1: linha.notaA,
          notaQ2: linha.temProf ? linha.notaProf : null,
          notaFinal: nota,
          publicado: true,
          publicadoEm: new Date().toISOString(),
        }, { merge: true })
        if (gate.ok) {
          const plano = planoEncerrar({ id: eqSnap.id, ...eqSnap.data() }, nota, gate.pesoProva)
          if (plano?.mudou) {
            tx.update(eqRef, {
              notaProvaFinal: plano.notaProvaFinal,
              diProvaFinal: plano.diProvaFinal,
              df: plano.dfNovo,
            })
          }
        }
      })
      setAviso(
        gate.ok
          ? `${linha.nome}: nota ${nota} publicada (Q1+Q2 → ranking oficial).`
          : `${linha.nome}: nota ${nota} no visual. Ranking oficial não atualizou (pesos = ${gate.soma}).`,
      )
    } catch (e) {
      setErro(e.message)
    }
    setOcupado('')
  }

  async function tentarPublicar(linha) {
    if (linha.prevista == null) {
      setErro('Nota final indisponível.')
      return
    }
    await gravarPublicacao(linha, linha.prevista)
  }

  if (!pronto) return <p className={`${poppins.className} p-8`}>Carregando…</p>

  return (
    <div className={`${poppins.className} min-h-screen bg-[#111] text-white`}>
      <header className="border-b border-[#333] bg-[#1a1a1a] px-4 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold uppercase">Banco de notas</h1>
          <p className="text-xs text-neutral-400">
            Final = Q1 (corretores) + Q2 (professores)
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/prova" className="px-3 py-1.5 text-xs font-bold uppercase border border-[#444] bg-[#242424]">Provas</Link>
          <Link href="/ranking-prova" className="px-3 py-1.5 text-xs font-bold uppercase border border-[#444] bg-[#242424]">Ranking</Link>
        </div>
      </header>

      {erro && <p className="m-4 text-sm text-red-200 bg-[#401313] border-l-4 border-red-500 px-4 py-3">{erro}</p>}
      {aviso && <p className="m-4 text-sm text-sky-200 bg-[#00273f] border-l-4 border-sky-500 px-4 py-3">{aviso}</p>}

      <div className="p-4 overflow-x-auto">
        <table className="w-full text-sm border-collapse min-w-[1000px]">
          <thead>
            <tr className="text-left text-xs uppercase text-neutral-400 border-b border-[#333]">
              <th className="py-2 pr-2">Sala</th>
              <th className="py-2 pr-2">Equipe</th>
              {AVALIADORES.map((a) => <th key={a.id} className="py-2 pr-2">{a.nome} <span className="text-neutral-600">Q1</span></th>)}
              <th className="py-2 pr-2">Professores <span className="text-neutral-600">Q2</span></th>
              <th className="py-2 pr-2">Final</th>
              <th className="py-2 pr-2">Status</th>
              <th className="py-2">Ação</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => (
              <tr key={linha.id} className="border-b border-[#2a2a2a] hover:bg-[#1a1a1a]">
                <td className="py-2 pr-2 tabular-nums">{linha.sala || '—'}</td>
                <td className="py-2 pr-2">
                  <Link href={`/prova/${linha.id}`} className="font-bold hover:underline">{linha.nome}</Link>
                  <div className="text-[10px] font-mono text-neutral-500">{linha.id}</div>
                </td>
                {AVALIADORES.map((a) => (
                  <td key={a.id} className="py-2 pr-2 tabular-nums">{linha.notas[a.id]}</td>
                ))}
                <td className="py-2 pr-2">
                  <input
                    type="number"
                    step="0.1"
                    className="w-20 bg-[#242424] border border-[#444] px-2 py-1 text-sm"
                    value={profs[linha.id] ?? (resultados[linha.id]?.notaProfessores ?? '')}
                    onChange={(e) => setProfs((a) => ({ ...a, [linha.id]: e.target.value }))}
                    onBlur={(e) => salvarProf(linha.id, e.target.value).catch((err) => setErro(err.message))}
                  />
                </td>
                <td className="py-2 pr-2 font-bold tabular-nums text-amber-300">
                  {linha.prevista}
                  {linha.temProf && (
                    <span className="block text-[10px] font-normal text-neutral-500">
                      {linha.notaA} + {linha.notaProf}
                    </span>
                  )}
                </td>
                <td className="py-2 pr-2 text-xs uppercase">
                  {linha.publicado ? 'publicado' : 'rascunho'}
                </td>
                <td className="py-2">
                  <button
                    type="button"
                    disabled={!!ocupado}
                    onClick={() => tentarPublicar(linha)}
                    className="px-3 py-1.5 text-xs font-bold uppercase bg-[#82181A] border border-[#540f11] hover:bg-[#631214] disabled:opacity-50 cursor-pointer"
                  >
                    {ocupado === linha.id ? '…' : 'Publicar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function Page() {
  return (
    <Suspense fallback={<p className="p-8">Carregando…</p>}>
      <Area />
    </Suspense>
  )
}
