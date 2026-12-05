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
import { AVALIADORES, LIMIAR_DIVERGENCIA, notaCorretores, vereditoVisual } from '@/lib/provaVisual'
import { checarPesos, planoEncerrar } from '@/lib/encerrarFinal'
import { EQUIPE_EXCLUIDA_RECALC_ID } from '@/lib/recalcularPontuacao'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })

function Area() {
  const [pronto, setPronto] = useState(false)
  const [equipes, setEquipes] = useState([])
  const [resultados, setResultados] = useState({})
  const [profs, setProfs] = useState({})
  const [terceiras, setTerceiras] = useState({})
  const [pesos, setPesos] = useState({})
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState('')
  const [modal, setModal] = useState(null)
  const [terceiraDraft, setTerceiraDraft] = useState('')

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
    const notaT = Number(terceiras[eq.id] ?? r.notaTerceira)
    const ver = vereditoVisual(notaA, temProf ? notaProf : null, Number.isFinite(notaT) ? notaT : undefined)
    return {
      ...eq,
      notas,
      notaA,
      notaProf: temProf ? notaProf : '',
      temProf,
      notaT: Number.isFinite(notaT) ? notaT : '',
      ver,
      prevista: ver.notaFinal,
      publicado: !!r.publicado,
    }
  }), [equipes, resultados, profs, terceiras])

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
    if (notaProf == null) return
    const linha = linhas.find((l) => l.id === id)
    const notaA = linha?.notaA ?? 0
    const ver = vereditoVisual(notaA, notaProf, Number(terceiras[id] ?? resultados[id]?.notaTerceira))
    if (ver.precisaTerceira) {
      setTerceiraDraft(String(terceiras[id] ?? resultados[id]?.notaTerceira ?? ''))
      setModal({
        id,
        nome: linha?.nome || id,
        notaA,
        notaProf,
        diff: ver.diff,
      })
    }
  }

  async function gravarPublicacao(linha, nota, notaTerceira) {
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
        const payload = {
          equipeId: linha.id,
          notaGuilherme: linha.notas.guilherme,
          notaArthur: linha.notas.arthur,
          notaDanilo: linha.notas.danilo,
          notaDafne: linha.notas.dafne,
          notaCorretores: linha.notaA,
          notaProfessores: linha.temProf ? linha.notaProf : null,
          notaFinal: nota,
          publicado: true,
          publicadoEm: new Date().toISOString(),
        }
        if (notaTerceira != null && Number.isFinite(Number(notaTerceira))) {
          payload.notaTerceira = Number(notaTerceira)
          payload.divergente = true
        } else {
          payload.divergente = false
        }
        tx.set(resRef, payload, { merge: true })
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
          ? `${linha.nome}: nota ${nota} publicada (visual + ranking oficial).`
          : `${linha.nome}: nota ${nota} no visual. Ranking oficial não atualizou (pesos = ${gate.soma}).`,
      )
      setModal(null)
    } catch (e) {
      setErro(e.message)
    }
    setOcupado('')
  }

  async function tentarPublicar(linha) {
    if (linha.ver.precisaTerceira) {
      setTerceiraDraft(String(linha.notaT || ''))
      setModal({
        id: linha.id,
        nome: linha.nome,
        notaA: linha.notaA,
        notaProf: linha.notaProf,
        diff: linha.ver.diff,
      })
      return
    }
    if (linha.prevista == null) {
      setErro('Falta a terceira nota.')
      return
    }
    await gravarPublicacao(linha, linha.prevista, linha.ver.divergente ? linha.notaT : null)
  }

  async function confirmarTerceira() {
    if (!modal) return
    const t = Number(String(terceiraDraft).replace(',', '.'))
    if (!Number.isFinite(t)) {
      setErro('Informe a terceira nota.')
      return
    }
    const ver = vereditoVisual(modal.notaA, modal.notaProf, t)
    if (ver.notaFinal == null) {
      setErro('Não foi possível fechar a nota.')
      return
    }
    setTerceiras((a) => ({ ...a, [modal.id]: String(t) }))
    await setDoc(
      doc(db, 'correcoes', 'visual', 'resultados', modal.id),
      { equipeId: modal.id, notaTerceira: t, atualizadoEm: new Date().toISOString() },
      { merge: true },
    )
    const linha = linhas.find((l) => l.id === modal.id)
    if (!linha) return
    await gravarPublicacao({ ...linha, notaProf: modal.notaProf, notaA: modal.notaA }, ver.notaFinal, t)
  }

  if (!pronto) return <p className={`${poppins.className} p-8`}>Carregando…</p>

  return (
    <div className={`${poppins.className} min-h-screen bg-[#111] text-white`}>
      <header className="border-b border-[#333] bg-[#1a1a1a] px-4 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold uppercase">Banco de notas</h1>
          <p className="text-xs text-neutral-400">
            Média só com nota dos professores · diff ≥ {LIMIAR_DIVERGENCIA} pede 3ª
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
        <table className="w-full text-sm border-collapse min-w-[1100px]">
          <thead>
            <tr className="text-left text-xs uppercase text-neutral-400 border-b border-[#333]">
              <th className="py-2 pr-2">Sala</th>
              <th className="py-2 pr-2">Equipe</th>
              {AVALIADORES.map((a) => <th key={a.id} className="py-2 pr-2">{a.nome}</th>)}
              <th className="py-2 pr-2">Professores</th>
              <th className="py-2 pr-2">3ª</th>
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
                <td className="py-2 pr-2 tabular-nums text-amber-200">
                  {linha.ver.divergente ? (linha.notaT !== '' ? linha.notaT : '—') : '—'}
                </td>
                <td className="py-2 pr-2 font-bold tabular-nums text-amber-300">
                  {linha.prevista ?? '…'}
                  {linha.ver.divergente && (
                    <span className="block text-[10px] font-normal text-orange-400">diff {linha.ver.diff}</span>
                  )}
                </td>
                <td className="py-2 pr-2 text-xs uppercase">
                  {linha.publicado ? 'publicado' : linha.ver.precisaTerceira ? '3ª correção' : 'rascunho'}
                </td>
                <td className="py-2">
                  <button
                    type="button"
                    disabled={!!ocupado}
                    onClick={() => tentarPublicar(linha)}
                    className="px-3 py-1.5 text-xs font-bold uppercase bg-[#82181A] border border-[#540f11] hover:bg-[#631214] disabled:opacity-50 cursor-pointer"
                  >
                    {ocupado === linha.id ? '…' : linha.ver.precisaTerceira ? '3ª nota' : 'Publicar'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#1a1a1a] border border-[#444] p-6 space-y-4">
            <h2 className="text-lg font-bold uppercase text-amber-300">Terceira correção</h2>
            <p className="text-sm text-neutral-300">
              Em <span className="font-bold text-white">{modal.nome}</span> a diferença entre a nota dos
              corretores ({modal.notaA}) e a nota dos professores ({modal.notaProf}) é{' '}
              <span className="font-bold text-orange-400">{modal.diff}</span> (≥ {LIMIAR_DIVERGENCIA}).
            </p>
            <p className="text-sm text-neutral-400">
              Precisa de uma 3ª nota. A final será a média entre a <strong className="text-white">maior</strong> das
              duas e a terceira.
            </p>
            <label className="block text-xs uppercase text-neutral-500">3ª nota</label>
            <input
              type="number"
              step="0.1"
              autoFocus
              className="w-full bg-[#242424] border border-[#444] px-3 py-2 text-lg"
              value={terceiraDraft}
              onChange={(e) => setTerceiraDraft(e.target.value)}
            />
            {Number.isFinite(Number(String(terceiraDraft).replace(',', '.'))) && (
              <p className="text-sm text-amber-300">
                Prévia:{' '}
                {vereditoVisual(modal.notaA, modal.notaProf, Number(String(terceiraDraft).replace(',', '.'))).notaFinal}
                {' '}
                = (max({modal.notaA}, {modal.notaProf}) + {terceiraDraft}) / 2
              </p>
            )}
            <div className="flex gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => setModal(null)}
                className="px-4 py-2 text-xs font-bold uppercase border border-[#444] bg-[#242424] cursor-pointer"
              >
                Fechar
              </button>
              <button
                type="button"
                disabled={!!ocupado}
                onClick={confirmarTerceira}
                className="px-4 py-2 text-xs font-bold uppercase bg-[#82181A] border border-[#540f11] cursor-pointer disabled:opacity-50"
              >
                {ocupado ? '…' : 'Enviar e publicar'}
              </button>
            </div>
          </div>
        </div>
      )}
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
