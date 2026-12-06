'use client'

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { Poppins } from 'next/font/google'
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import { doc, getDoc, onSnapshot, setDoc } from 'firebase/firestore'

import { auth, db } from '@/lib/firebase'
import {
  AVALIADORES,
  BLOCOS_TEXTO,
  CARDS_ANEXO,
  TETO_Q1,
  cardPorId,
  correcaoCompleta,
  somarMarcacoes,
} from '@/lib/provaVisual'
import CardResposta from '../CardResposta'
import PortaoProva from '../PortaoProva'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })

function refAvaliador(equipeId, avaliadorId) {
  return doc(db, 'correcoes', 'visual', 'por-equipe', equipeId, 'avaliadores', avaliadorId)
}

function Area() {
  const { id } = useParams()
  const search = useSearchParams()
  const [pronto, setPronto] = useState(false)
  const [equipe, setEquipe] = useState(null)
  const [avaliadorId, setAvaliadorId] = useState(
    () => search.get('avaliador') || (typeof localStorage !== 'undefined' && localStorage.getItem('prova-visual-avaliador')) || 'guilherme',
  )
  const [cards, setCards] = useState({})
  const [progresso, setProgresso] = useState({})
  const [erro, setErro] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    try { localStorage.setItem('prova-visual-avaliador', avaliadorId) } catch { /* */ }
  }, [avaliadorId])

  useEffect(() => {
    return onAuthStateChanged(auth, async (u) => {
      try {
        if (!u) await signInAnonymously(auth)
        setPronto(true)
      } catch (e) {
        setErro(`Auth anônima: ${e.message}. Ative Anonymous no Firebase Authentication.`)
        setPronto(true)
      }
    })
  }, [])

  useEffect(() => {
    if (!id || !pronto) return undefined
    getDoc(doc(db, 'equipes', id))
      .then((snap) => {
        if (!snap.exists()) return setErro('Equipe não encontrada.')
        const d = snap.data()
        setEquipe({
          id,
          nome: d.nomeEquipe || d.nome || id,
          sala: Number(d.salaFinal?.numero) || 0,
        })
      })
      .catch((e) => setErro(e.message))
  }, [id, pronto])

  useEffect(() => {
    if (!id || !avaliadorId || !pronto) return undefined
    return onSnapshot(
      refAvaliador(id, avaliadorId),
      (snap) => setCards(snap.exists() ? snap.data().cards || {} : {}),
      (e) => setErro(e.message),
    )
  }, [id, avaliadorId, pronto])

  useEffect(() => {
    if (!id || !pronto) return undefined
    const unsubs = AVALIADORES.map((a) =>
      onSnapshot(refAvaliador(id, a.id), (snap) => {
        const marc = snap.exists() ? snap.data().cards || {} : {}
        setProgresso((atual) => ({ ...atual, [a.id]: somarMarcacoes(marc) }))
        if (correcaoCompleta(marc)) {
          setDoc(
            doc(db, 'correcoes', 'visual', 'resultados', id),
            {
              equipeId: id,
              [`nota_${a.id}`]: somarMarcacoes(marc),
              [`completo_${a.id}`]: true,
              atualizadoEm: new Date().toISOString(),
            },
            { merge: true },
          ).catch(() => {})
        }
      }),
    )
    return () => unsubs.forEach((u) => u())
  }, [id, pronto])

  const minhaNota = useMemo(() => somarMarcacoes(cards), [cards])

  const marcar = useCallback(
    async (cardId, status) => {
      if (!id || !pronto) return
      const prox = { ...cards, [cardId]: status }
      setCards(prox)
      setSalvando(true)
      try {
        const pontos = somarMarcacoes(prox)
        const em = new Date().toISOString()
        const autor = AVALIADORES.find((a) => a.id === avaliadorId)?.nome || avaliadorId
        await setDoc(
          refAvaliador(id, avaliadorId),
          { avaliadorId, equipeId: id, cards: prox, pontos, atualizadoEm: em, autor },
          { merge: true },
        )
        await setDoc(
          doc(db, 'correcoes', 'visual', 'resultados', id),
          {
            equipeId: id,
            [`nota_${avaliadorId}`]: pontos,
            [`completo_${avaliadorId}`]: correcaoCompleta(prox),
            atualizadoEm: em,
          },
          { merge: true },
        )
      } catch (e) {
        setErro(e.message)
      }
      setSalvando(false)
    },
    [id, avaliadorId, cards, pronto],
  )

  if (!pronto) return <p className={`${poppins.className} p-8`}>Carregando…</p>

  return (
    <div className={`${poppins.className} min-h-screen bg-[#e8e4dc] text-neutral-900`}>
      <header className="sticky top-0 z-20 bg-[#1a1a1a] text-white border-b border-[#333] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <Link href="/prova" className="text-xs text-neutral-400 hover:text-white">← Equipes</Link>
          <p className="font-mono text-sm font-bold truncate">{equipe?.id || id}</p>
          <p className="text-xs text-neutral-400 truncate">{equipe?.nome} · sala {equipe?.sala || '—'}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {AVALIADORES.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setAvaliadorId(a.id)}
              className={`px-3 py-1.5 text-xs font-bold uppercase border cursor-pointer ${
                avaliadorId === a.id ? 'bg-[#82181A] border-[#540f11]' : 'bg-[#242424] border-[#444] hover:bg-[#333]'
              }`}
            >
              {a.nome}
              <span className="ml-1 tabular-nums opacity-80">{progresso[a.id] ?? 0}</span>
            </button>
          ))}
          <span className="text-sm font-bold tabular-nums text-amber-300">
            {minhaNota} / {TETO_Q1}
            {salvando ? ' · salvando…' : ''}
          </span>
        </div>
      </header>

      {erro && <p className="m-4 text-sm text-red-800 bg-red-100 border-l-4 border-red-500 px-4 py-3">{erro}</p>}

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-10">
        {BLOCOS_TEXTO.map((bloco) => (
          <article key={bloco.pagina} className="bg-white border border-neutral-300 shadow-sm px-6 sm:px-10 py-8">
            {bloco.titulo && (
              <h1 className="text-xl sm:text-2xl font-bold italic text-center mb-6 text-neutral-900">{bloco.titulo}</h1>
            )}
            <p className="text-[15px] leading-8 text-justify whitespace-pre-wrap">
              {bloco.partes.map((parte, i) => {
                if (parte.texto) return <span key={`t${i}`}>{parte.texto}</span>
                const card = cardPorId(parte.cardId)
                if (!card) return null
                return (
                  <CardResposta
                    key={card.id}
                    card={card}
                    status={cards[card.id]}
                    onMarcar={(s) => marcar(card.id, s)}
                  />
                )
              })}
            </p>
            {bloco.pagina === 3 && (
              <section className="mt-10">
                <h2 className="text-sm font-bold uppercase tracking-wide mb-3 text-center">Artistas e conceitos não utilizados</h2>
                <div className="border-2 border-neutral-800 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {CARDS_ANEXO.map((card) => (
                    <CardResposta
                      key={card.id}
                      card={card}
                      status={cards[card.id]}
                      onMarcar={(s) => marcar(card.id, s)}
                      compacto
                    />
                  ))}
                </div>
                <p className="mt-8 text-center text-sm font-bold uppercase tracking-widest text-neutral-500">Questão 02</p>
              </section>
            )}
          </article>
        ))}
      </main>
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
