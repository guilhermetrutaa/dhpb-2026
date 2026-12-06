'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Poppins } from 'next/font/google'
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore'

import { auth, db } from '@/lib/firebase'
import { EQUIPE_EXCLUIDA_RECALC_ID } from '@/lib/recalcularPontuacao'
import PortaoProva from '@/app/prova/PortaoProva'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700', '800'] })

function Area() {
  const [equipes, setEquipes] = useState([])
  const [erro, setErro] = useState('')
  const [pronto, setPronto] = useState(false)

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    try {
      if (!u) await signInAnonymously(auth)
    } catch (e) {
      setErro(e.message)
    }
    setPronto(true)
  }), [])

  useEffect(() => {
    if (!pronto) return undefined
    // Ranking: finalistas com notaProvaFinal (Publicar do banco-notas).
    return onSnapshot(
      query(collection(db, 'equipes'), where('aprovadoAte', '==', 'fase_final'), limit(500)),
      (snap) => {
        setEquipes(
          snap.docs
            .filter((d) => d.id !== EQUIPE_EXCLUIDA_RECALC_ID && typeof d.data().notaProvaFinal === 'number')
            .map((d) => {
              const data = d.data()
              return {
                id: d.id,
                nome: data.nomeEquipe || data.nome || d.id,
                sala: Number(data.salaFinal?.numero) || 0,
                nota: data.notaProvaFinal,
                df: data.df,
              }
            }),
        )
      },
      (e) => setErro(e.message),
    )
  }, [pronto])

  const lista = useMemo(
    () => [...equipes].sort((a, b) => (b.df || 0) - (a.df || 0) || (b.nota || 0) - (a.nota || 0)),
    [equipes],
  )

  return (
    <div className={`${poppins.className} min-h-screen bg-[#111] text-white`}>
      <header className="border-b border-[#333] bg-[#1a1a1a] px-4 py-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold uppercase">Ranking · prova final</h1>
          <p className="text-xs text-neutral-400">Equipes com nota publicada · atualiza ao vivo</p>
        </div>
        <div className="flex gap-2">
          <Link href="/prova" className="px-3 py-1.5 text-xs font-bold uppercase border border-[#444] bg-[#242424]">Provas</Link>
          <Link href="/banco-notas" className="px-3 py-1.5 text-xs font-bold uppercase border border-[#444] bg-[#242424]">Banco</Link>
        </div>
      </header>

      {erro && (
        <p className="m-4 text-sm text-red-200 bg-[#401313] border-l-4 border-red-500 px-4 py-3">
          {erro}
        </p>
      )}

      <ol className="p-4 sm:p-6 space-y-2 max-w-3xl mx-auto">
        {lista.map((eq, i) => (
          <li key={eq.id} className="flex items-center gap-4 bg-[#1a1a1a] border border-[#333] px-4 py-3">
            <span className="text-2xl font-black tabular-nums text-[#82181A] w-10">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="font-bold truncate">{eq.nome}</p>
              <p className="text-xs text-neutral-500">Sala {eq.sala || '—'} · {eq.id}</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold tabular-nums text-amber-300">{eq.nota}</p>
              <p className="text-[10px] uppercase text-neutral-500">df {eq.df}</p>
            </div>
          </li>
        ))}
        {!lista.length && !erro && <p className="text-neutral-500 text-sm">Nenhuma nota publicada ainda.</p>}
      </ol>
    </div>
  )
}

export default function Page() {
  return (
    <PortaoProva>
      <Suspense fallback={<p className="p-8">Carregando…</p>}>
        <Area />
      </Suspense>
    </PortaoProva>
  )
}
