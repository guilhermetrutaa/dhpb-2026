'use client'

import React, { useEffect, useState } from 'react'
import { Poppins } from 'next/font/google'
import { useRouter } from 'next/navigation'
import { collection, deleteField, doc, getDocs, limit, onSnapshot, orderBy, query, updateDoc, where } from 'firebase/firestore'
import { db } from '@/lib/firebase'
import { agruparPorSala } from '@/lib/salasFinal'
import { desempenhoAteFase4, lerNotaSala } from '@/lib/notasSala'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })
const EQUIPE_EXCLUIDA = 'LhT2fV3JvyQhZU8PrSFl'

export default function NotasFinalPage() {
  const router = useRouter()
  const [autenticado, setAutenticado] = useState(false)
  const [edicoes, setEdicoes] = useState([])
  const [edicaoId, setEdicaoId] = useState('')
  const [equipes, setEquipes] = useState([])
  const [notas, setNotas] = useState({})
  const [digitando, setDigitando] = useState({})
  const [erroCampo, setErroCampo] = useState({})
  const [msg, setMsg] = useState('')
  const [carregando, setCarregando] = useState(false)

  useEffect(() => {
    const admin = localStorage.getItem('admin-authenticated')
    if (admin !== 'true') router.push('/admin')
    else setAutenticado(true)
  }, [router])

  useEffect(() => {
    if (!autenticado) return
    getDocs(query(collection(db, 'edicoes'), orderBy('createdAt', 'desc'), limit(20)))
      .then((snap) => {
        const lista = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
        setEdicoes(lista)
        if (lista[0]) setEdicaoId(lista[0].id)
      })
      .catch((e) => setMsg(e.message))
  }, [autenticado])

  useEffect(() => {
    if (!edicaoId) return
    setCarregando(true)
    getDocs(query(
      collection(db, 'equipes'),
      where('edicaoId', '==', edicaoId),
      where('aprovadoAte', '==', 'fase_final'),
      limit(500),
    ))
      .then((snap) => setEquipes(snap.docs
        .filter((d) => d.id !== EQUIPE_EXCLUIDA)
        .map((d) => ({ id: d.id, ...d.data() }))))
      .catch((e) => setMsg(e.message))
      .finally(() => setCarregando(false))
  }, [edicaoId])

  useEffect(() => {
    if (!edicaoId) return undefined
    return onSnapshot(doc(db, 'edicoes', edicaoId), (snap) => {
      setNotas(snap.exists() ? (snap.data().notasSala || {}) : {})
    }, (e) => setMsg(e.message))
  }, [edicaoId])

  const gravar = async (equipeId, texto) => {
    const lido = lerNotaSala(texto)
    if (lido.erro) {
      setErroCampo((atual) => ({ ...atual, [equipeId]: lido.erro }))
      return
    }
    setErroCampo((atual) => ({ ...atual, [equipeId]: '' }))
    const remota = notas[equipeId]
    if (lido.vazia) {
      if (remota == null || remota === '') return
    } else if (remota === lido.nota) {
      return
    }
    try {
      await updateDoc(doc(db, 'edicoes', edicaoId), {
        [`notasSala.${equipeId}`]: lido.vazia ? deleteField() : lido.nota,
      })
    } catch (e) {
      setMsg(e.message)
    }
  }

  const soltarCampo = (equipeId, texto) => {
    gravar(equipeId, texto)
    setDigitando((atual) => {
      const prox = { ...atual }
      delete prox[equipeId]
      return prox
    })
  }

  const blocos = agruparPorSala(equipes)

  if (!autenticado) return null

  return (
    <div className={`${poppins.className} min-h-screen bg-neutral-50 text-neutral-900`}>
      <header className="bg-white border-b border-neutral-200">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-bold text-[#82181A]">Notas da final por sala</h1>
            <p className="text-sm text-neutral-500">Várias pessoas nesta página: a nota aparece para todos assim que alguém grava (Enter ou sai do campo).</p>
          </div>
          <a href="/admin/final" className="text-sm font-semibold text-[#82181A] underline">Voltar à final</a>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-6 py-6 space-y-6">
        <label className="block text-sm text-neutral-600">Edição
          <select value={edicaoId} onChange={(e) => setEdicaoId(e.target.value)} className="mt-1 block w-full max-w-md rounded-xl border border-neutral-300 px-3 py-2 text-sm">
            {edicoes.map((ed) => <option key={ed.id} value={ed.id}>{ed.nome || ed.id}</option>)}
          </select>
        </label>
        {msg && <p className="text-sm font-medium text-red-700">{msg}</p>}
        {carregando && <p className="text-sm text-neutral-400">Carregando finalistas…</p>}
        {!carregando && equipes.length === 0 && (
          <p className="text-sm text-neutral-500">Nenhuma equipe finalista nesta edição.</p>
        )}
        {!carregando && blocos.map((bloco) => (
          <section key={bloco.numero || 'sem'} className="bg-white rounded-2xl border border-neutral-200 overflow-hidden">
            <h2 className="bg-[#82181A] text-white px-5 py-3 text-sm font-bold uppercase tracking-wide">
              {bloco.numero ? `Sala ${bloco.numero}` : 'Sem sala'}
              {' · '}{bloco.equipes.length} {bloco.equipes.length === 1 ? 'equipe' : 'equipes'}
            </h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-neutral-500 border-b border-neutral-100">
                    <th className="px-5 py-3 font-medium">Equipe</th>
                    <th className="px-5 py-3 font-medium">ID</th>
                    <th className="px-5 py-3 font-medium">Até a fase 4</th>
                    <th className="px-5 py-3 font-medium w-40">Nota da final</th>
                  </tr>
                </thead>
                <tbody>
                  {bloco.equipes.map((eq) => {
                    const remota = notas[eq.id]
                    const valor = digitando[eq.id] ?? (remota == null || remota === '' ? '' : String(remota))
                    return (
                      <tr key={eq.id} className="border-t border-neutral-100">
                        <td className="px-5 py-3 font-semibold">{eq.nome || eq.id}</td>
                        <td className="px-5 py-3 font-mono text-xs text-neutral-500">{eq.id}</td>
                        <td className="px-5 py-3 tabular-nums text-neutral-600">{desempenhoAteFase4(eq).toFixed(2)}</td>
                        <td className="px-5 py-3">
                          <input
                            value={valor}
                            inputMode="decimal"
                            aria-label={`Nota da final de ${eq.nome || eq.id}`}
                            onChange={(e) => setDigitando((atual) => ({ ...atual, [eq.id]: e.target.value }))}
                            onBlur={(e) => soltarCampo(eq.id, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') e.currentTarget.blur()
                            }}
                            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-[#82181A]"
                          />
                          {erroCampo[eq.id] && <p className="text-xs text-red-700 mt-1">{erroCampo[eq.id]}</p>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </main>
    </div>
  )
}
