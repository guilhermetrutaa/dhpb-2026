'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Poppins } from 'next/font/google'
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import { collection, getDocs, limit, onSnapshot, query, where } from 'firebase/firestore'

import { auth, db } from '@/lib/firebase'
import { AVALIADORES } from '@/lib/provaVisual'
import { EQUIPE_EXCLUIDA_RECALC_ID } from '@/lib/recalcularPontuacao'
import PortaoProva from './PortaoProva'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'] })

function Area() {
  const [pronto, setPronto] = useState(false)
  const [erro, setErro] = useState('')
  const [equipes, setEquipes] = useState(null)
  const [feitos, setFeitos] = useState({})
  const [avaliadorId, setAvaliadorId] = useState(() => {
    try { return localStorage.getItem('prova-visual-avaliador') || 'guilherme' } catch { return 'guilherme' }
  })

  useEffect(() => {
    try { localStorage.setItem('prova-visual-avaliador', avaliadorId) } catch { /* */ }
  }, [avaliadorId])

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    try {
      if (!u) await signInAnonymously(auth)
      setPronto(true)
    } catch (e) {
      setErro(`Auth anônima: ${e.message}. No Firebase Console → Authentication → Sign-in method → ative Anonymous.`)
      setPronto(true)
    }
  }), [])

  useEffect(() => {
    if (!pronto) return undefined
    getDocs(query(collection(db, 'equipes'), where('aprovadoAte', '==', 'fase_final'), limit(500)))
      .then((snap) => {
        const lista = snap.docs
          .filter((d) => d.id !== EQUIPE_EXCLUIDA_RECALC_ID)
          .map((d) => {
            const data = d.data()
            return {
              id: d.id,
              nome: data.nomeEquipe || data.nome || d.id,
              sala: Number(data.salaFinal?.numero) || 0,
            }
          })
          .sort((a, b) => a.sala - b.sala || a.nome.localeCompare(b.nome, 'pt'))
        setEquipes(lista)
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
        setFeitos(mapa)
      },
      (e) => setErro(e.message),
    )
  }, [pronto])

  const porSala = useMemo(() => {
    const mapa = new Map()
    for (const eq of equipes || []) {
      if (!mapa.has(eq.sala)) mapa.set(eq.sala, [])
      mapa.get(eq.sala).push(eq)
    }
    return [...mapa.entries()].sort((a, b) => a[0] - b[0])
  }, [equipes])

  if (!pronto) {
    return <p className={`${poppins.className} p-8 text-[#82181A] font-bold`}>Carregando…</p>
  }

  return (
    <div className={`${poppins.className} min-h-screen bg-[#111] text-white`}>
      <header className="border-b border-[#333] bg-[#1a1a1a] px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold uppercase tracking-wide">Prova visual · Q1</h1>
          <p className="text-xs text-neutral-400">Barra verde = prova já corrigida (todos os cards)</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-neutral-400 uppercase">Avaliador</label>
          <select
            value={avaliadorId}
            onChange={(e) => setAvaliadorId(e.target.value)}
            className="bg-[#242424] border border-[#444] text-sm px-2 py-1.5 cursor-pointer"
          >
            {AVALIADORES.map((a) => (
              <option key={a.id} value={a.id}>{a.nome}</option>
            ))}
          </select>
          <Link href="/banco-notas" className="px-3 py-1.5 text-xs font-bold uppercase border border-[#444] bg-[#242424] hover:bg-[#333]">Banco de notas</Link>
          <Link href="/ranking-prova" className="px-3 py-1.5 text-xs font-bold uppercase border border-[#444] bg-[#242424] hover:bg-[#333]">Ranking</Link>
        </div>
      </header>

      {erro && <p className="m-4 text-sm text-red-200 bg-[#401313] border-l-4 border-red-500 px-4 py-3">{erro}</p>}

      <div className="p-4 sm:p-6 space-y-8">
        {!equipes ? (
          <p className="text-neutral-400 text-sm">Carregando finalistas…</p>
        ) : (
          porSala.map(([sala, lista]) => (
            <section key={sala}>
              <h2 className="text-sm font-bold uppercase text-neutral-300 mb-3">Sala {sala || '—'}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                {lista.map((eq) => {
                  const r = feitos[eq.id] || {}
                  // Os 4 corretores são a mesma nota: basta um ter terminado.
                  const feito = AVALIADORES.some((a) => r[`completo_${a.id}`] === true)
                  return (
                    <Link
                      key={eq.id}
                      href={`/prova/${eq.id}?avaliador=${avaliadorId}`}
                      className="block bg-[#1a1a1a] border border-[#333] border-l-4 px-3 py-3 hover:bg-[#222]"
                      style={{ borderLeftColor: feito ? '#22c55e' : '#82181A' }}
                    >
                      <p className="text-sm font-bold truncate">{eq.nome}</p>
                      <p className="text-[11px] font-mono text-neutral-500 mt-1 break-all">{eq.id}</p>
                      {feito && <p className="text-[10px] uppercase text-emerald-400 mt-1 font-bold">Corrigida</p>}
                    </Link>
                  )
                })}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  )
}

export default function Page() {
  return (
    <PortaoProva>
      <Suspense fallback={<p className="p-8 text-[#82181A] font-bold">Carregando…</p>}>
        <Area />
      </Suspense>
    </PortaoProva>
  )
}
