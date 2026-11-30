'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { Poppins } from 'next/font/google'
import JSZip from 'jszip'
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth'
import { collection, doc, getDoc, getDocs, limit, query, setDoc, where } from 'firebase/firestore'

import { auth, db } from '@/lib/firebase'
import {
  CAMINHOS,
  COLUNAS,
  CORRETORES,
  FASE_ALVO,
  campusDaEquipe,
  colunaDe,
  criteriosDaCorrecao,
  decidirVeredito,
  docDaRubrica,
  explicarErro,
  identificarCorretor,
  indiceEscolasPorId,
  zeradosDaCorrecao,
} from '@/lib/correcao'
import { EQUIPE_EXCLUIDA_RECALC_ID } from '@/lib/recalcularPontuacao'
import { acrescentarTerceiro, carregarVeredito, gravarNota, ouvirDistribuicao, ouvirNotificacoesCorrecao, salvarCorrecao, salvarVeredito } from '@/lib/correcao-firestore'
import { BLOCOS, CRITERIOS_DO_BLOCO, NIVEIS, PESO_TOTAL, RUBRICA, notaDe, pendentes, somar } from '@/lib/criterios'
import { respostaTarefaDaFase } from '@/lib/bonificarRecorte13'
import PortfolioWall from '@/app/tarefas/portfolio-artistico/PortfolioWall'
import { FolhaPdf, baixarPortfolioPdf, gerarPortfolioPdfBlob } from '@/app/tarefas/portfolio-artistico/portfolioPdf'
import { FUNDO_SRC } from '@/app/tarefas/viagem-no-tempo/config'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })
const CHAVE_SESSAO = 'correcao-authenticated'
// Rascunho no navegador (spec 046). O Firestore só recebe o clique em "Enviar": o
// autosave a cada 800 ms gastava ~12-18 mil escritas num dia contra o teto Spark de 20 mil.
const chaveRascunho = (equipeId, corretorId) => `correcao-rascunho:${RUBRICA}:${equipeId}:${corretorId}`

function lerRascunho(equipeId, corretorId) {
  try {
    const bruto = localStorage.getItem(chaveRascunho(equipeId, corretorId))
    return bruto ? JSON.parse(bruto) : null
  } catch {
    return null
  }
}

function gravarRascunho(equipeId, corretorId, dados) {
  try {
    localStorage.setItem(chaveRascunho(equipeId, corretorId), JSON.stringify(dados))
  } catch {
    /* cota cheia ou modo privado: seguir sem rascunho, o envio continua funcionando */
  }
}

function apagarRascunho(equipeId, corretorId) {
  try {
    localStorage.removeItem(chaveRascunho(equipeId, corretorId))
  } catch {
    /* idem */
  }
}

function rascunhoIncompleto(equipeId, corretorId) {
  if (typeof window === 'undefined') return false
  const rascunho = lerRascunho(equipeId, corretorId)
  return !!rascunho && pendentes(rascunho.criterios || {}).length > 0
}

// ---------------------------------------------------------------------------
// Login / cadastro
// ---------------------------------------------------------------------------

function TelaAcesso({ aoEntrar }) {
  const [aba, setAba] = useState('entrar')
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [nome, setNome] = useState('')
  const [lembrar, setLembrar] = useState(true)
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)

  // Removido rounded-2xl, adicionado rounded-none para visual mais quadrado e clássico
  const campo =
    'block w-full rounded-none border border-neutral-400 bg-white p-3 text-sm outline-none focus:border-[#82181A] focus:ring-1 focus:ring-[#82181A] transition-none'

  const mensagens = {
    'auth/invalid-credential': 'Email ou senha inválidos.',
    'auth/user-not-found': 'Email ou senha inválidos.',
    'auth/wrong-password': 'Email ou senha inválidos.',
    'auth/email-already-in-use': 'Já existe uma conta com esse email.',
    'auth/invalid-email': 'Email inválido.',
    'auth/too-many-requests': 'Muitas tentativas. Tente novamente mais tarde.',
    'auth/weak-password': 'A senha precisa ter no mínimo 6 caracteres.',
  }

  async function entrar(e) {
    e.preventDefault()
    setErro('')
    if (senha.length < 6) return setErro('A senha precisa ter no mínimo 6 caracteres.')
    setCarregando(true)
    try {
      await setPersistence(auth, browserLocalPersistence)
      const cred = await signInWithEmailAndPassword(auth, email.trim(), senha)
      const snap = await getDoc(doc(db, 'users', cred.user.uid))
      const dados = snap.exists() ? snap.data() : {}
      if (dados.tipo && dados.tipo !== 'corretor') {
        await signOut(auth)
        setErro('Esta conta não é da comissão corretora.')
        return
      }
      localStorage.setItem(CHAVE_SESSAO, 'true')
      aoEntrar({ uid: cred.user.uid, email: cred.user.email, nome: dados.nomeCompleto || dados.nome || cred.user.email })
    } catch (err) {
      setErro(mensagens[err.code] || 'Erro ao entrar. Tente novamente.')
    } finally {
      setCarregando(false)
    }
  }

  async function cadastrar(e) {
    e.preventDefault()
    setErro('')
    if (senha.length < 6) return setErro('A senha precisa ter no mínimo 6 caracteres.')
    setCarregando(true)
    try {
      await setPersistence(auth, browserLocalPersistence)
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), senha)
      const nomeCompleto = nome.trim()
      const partes = nomeCompleto.split(' ')
      await setDoc(
        doc(db, 'users', cred.user.uid),
        {
          nome: partes[0] || nomeCompleto,
          sobrenome: partes.slice(1).join(' '),
          nomeCompleto,
          email: cred.user.email,
          tipo: 'corretor',
          avatar: '/avatar.svg',
          createdAt: new Date().toISOString(),
        },
        { merge: true }
      )
      localStorage.setItem(CHAVE_SESSAO, 'true')
      aoEntrar({ uid: cred.user.uid, email: cred.user.email, nome: nomeCompleto })
    } catch (err) {
      setErro(mensagens[err.code] || 'Erro ao criar a conta. Tente novamente.')
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div className={poppins.className}>
      <div className="w-full min-h-screen bg-[#f5f5f5] text-[#000] flex flex-col">
        <main className="flex flex-col lg:flex-row flex-1">
          <div className="hidden lg:block lg:w-1/2 bg-white border-r border-neutral-200">
            <Image src="/bg-admin.svg" width={800} height={100} alt="" className="w-full h-screen object-cover" />
          </div>

          <div className="w-full lg:w-1/2 px-6 py-12 md:px-20 lg:pt-28 flex flex-col items-center lg:items-start bg-white lg:bg-transparent">
            <div className="w-full max-w-md bg-white lg:bg-transparent lg:p-0 p-8 border lg:border-none border-neutral-300">
              <div className="text-center lg:text-left">
                <h1 className="text-3xl md:text-[2.2rem] text-[#82181A] font-medium uppercase tracking-wide">Correção</h1>
                <p className="text-[#333] pt-2">Comissão corretora — Fase 4 ou prova final</p>
              </div>

              <div className="flex gap-1 mt-8 border-b-2 border-neutral-300">
                {[
                  { id: 'entrar', texto: 'Entrar' },
                  { id: 'cadastrar', texto: 'Criar conta' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setAba(t.id)
                      setErro('')
                    }}
                    className={`px-5 py-3 text-sm font-bold uppercase tracking-wider cursor-pointer border-b-4 -mb-[2px] transition-none ${
                      aba === t.id
                        ? 'border-[#82181A] text-[#82181A]'
                        : 'border-transparent text-neutral-500 hover:text-neutral-900'
                    }`}
                  >
                    {t.texto}
                  </button>
                ))}
              </div>

              <form onSubmit={aba === 'entrar' ? entrar : cadastrar} className="space-y-5 pt-8">
                {aba === 'cadastrar' && (
                  <div className="space-y-1">
                    <label className="block text-sm font-bold text-neutral-900 uppercase">Nome completo</label>
                    <input
                      type="text"
                      value={nome}
                      onChange={(e) => setNome(e.target.value)}
                      placeholder="Como consta na lista da comissão"
                      required
                      className={campo}
                    />
                    <p className="text-xs text-neutral-500 mt-1">
                      É este nome que identifica você na comissão.
                    </p>
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block text-sm font-bold text-neutral-900 uppercase">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@email.com"
                    required
                    autoComplete="email"
                    className={campo}
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-sm font-bold text-neutral-900 uppercase">Senha</label>
                  <input
                    type="password"
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    placeholder={aba === 'cadastrar' ? 'Mínimo de 6 caracteres' : 'Digite a senha'}
                    required
                    autoComplete={aba === 'entrar' ? 'current-password' : 'new-password'}
                    className={campo}
                  />
                </div>

                <label className="flex items-center gap-2 cursor-pointer select-none pt-2">
                  <input
                    type="checkbox"
                    checked={lembrar}
                    onChange={(e) => setLembrar(e.target.checked)}
                    className="h-4 w-4 rounded-none border-neutral-400 text-[#82181A] focus:ring-[#82181A]"
                  />
                  <span className="text-sm font-medium text-neutral-800">Manter conectado</span>
                </label>

                {erro && <p className="text-white bg-red-600 p-2 text-sm text-center border border-red-800 font-medium">{erro}</p>}

                <button
                  type="submit"
                  disabled={carregando}
                  className="w-full bg-[#82181A] py-3.5 font-bold text-white uppercase tracking-wider cursor-pointer hover:bg-[#631214] border-2 border-[#540f11] rounded-none disabled:opacity-50 mt-2"
                >
                  {carregando ? 'Aguarde...' : aba === 'entrar' ? 'Entrar' : 'Criar conta e entrar'}
                </button>
              </form>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Card
// ---------------------------------------------------------------------------

function Card({ item, aoAbrir }) {
  return (
    <button
      type="button"
      onClick={() => aoAbrir(item)}
      // Interface sólida, plana, bordas retas
      className={`w-full text-left rounded-none bg-[#242424] border border-[#333] border-l-[4px] ${
        item.rascunhoIncompleto
          ? 'border-l-[#f59e0b] hover:border-l-[#fbbf24]'
          : 'border-l-[#c9555f] hover:border-l-[#e8757e]'
      } hover:bg-[#2a2a2a] transition-none px-3 py-3 cursor-pointer`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-sm font-bold text-white leading-tight">{item.nome}</span>
        {item.notaFinal != null && (
          <span className="shrink-0 text-[11px] font-bold bg-[#82181A] text-white px-2 py-0.5 rounded-none tabular-nums border border-[#540f11]">
            {item.notaFinal}
          </span>
        )}
      </div>
      <div className="text-xs text-neutral-400 mt-1.5 truncate">{item.escola}</div>
      {item.cidade && <div className="text-xs text-neutral-500 truncate">{item.cidade}</div>}
      {item.minhaNota != null && (
        <div className="inline-block text-[11px] font-bold text-neutral-300 bg-[#333] border border-[#444] px-2 py-0.5 rounded-none mt-2">
          Minha nota: {item.minhaNota}
        </div>
      )}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Painel de correção
// ---------------------------------------------------------------------------

function LinhaCriterio({ criterio, valor, zerado, aoMarcar, aoAlternarZero }) {
  return (
    <li className="bg-white rounded-none px-4 py-3 border border-neutral-300">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-neutral-900 leading-snug">{criterio.texto}</p>
        <span className="shrink-0 text-xs font-bold text-neutral-600 bg-neutral-100 border border-neutral-200 px-1.5 py-0.5 uppercase tabular-nums">Peso {criterio.peso}</span>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {NIVEIS.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => aoMarcar(n.id)}
              title={n.nome}
              aria-pressed={valor === n.id}
              className={`px-3 py-1.5 text-xs font-bold uppercase rounded-none border cursor-pointer transition-none ${
                valor === n.id
                  ? 'border-[#82181A] bg-[#82181A] text-white'
                  : 'border-neutral-300 bg-neutral-50 text-neutral-700 hover:border-neutral-400 hover:bg-neutral-100'
              }`}
            >
              {n.nome}
            </button>
          ))}
          <button
            type="button"
            onClick={aoAlternarZero}
            aria-pressed={zerado}
            title="Imagem produzida por IA: este item vale 0"
            className={`px-3 py-1.5 text-xs font-bold uppercase rounded-none border cursor-pointer transition-none ml-2 ${
              zerado
                ? 'border-amber-700 bg-amber-600 text-white'
                : 'border-neutral-300 bg-neutral-50 text-neutral-700 hover:border-amber-600 hover:text-amber-700'
            }`}
          >
            IA = 0
          </button>
        </div>
        <span className="shrink-0 text-sm font-black text-neutral-900 tabular-nums bg-neutral-100 px-2 py-1 border border-neutral-300">
          {notaDe(criterio.id, valor, zerado)} pts
        </span>
      </div>
    </li>
  )
}

function BotaoPdfPortfolio({ equipe }) {
  const folhaRef = useRef(null)
  const [baixando, setBaixando] = useState(false)

  async function baixar() {
    if (!folhaRef.current || baixando) return
    setBaixando(true)
    try {
      const imgs = [...folhaRef.current.querySelectorAll('img')]
      await Promise.all(imgs.map((img) => (img.complete ? null : new Promise((res) => { img.onload = img.onerror = res }))))
      const nome = `Portfolio_${(equipe.nome || 'equipe').replace(/\s+/g, '_')}.pdf`
      await baixarPortfolioPdf(folhaRef.current, nome)
    } catch (err) {
      console.error('[pdf-correcao]', err)
    } finally {
      setBaixando(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={baixar}
        disabled={baixando}
        className="shrink-0 bg-white border border-[#82181A] text-[#82181A] hover:bg-[#82181A] hover:text-white cursor-pointer text-xs font-bold uppercase px-3 py-2 rounded-none transition-none disabled:opacity-50"
      >
        {baixando ? 'Gerando PDF...' : 'Baixar PDF'}
      </button>
      <div className="pointer-events-none fixed top-0 left-[-10000px]" aria-hidden>
        <FolhaPdf portfolio={equipe.portfolio} temaId={equipe.design} nomeEquipe={equipe.nome} folhaRef={folhaRef} />
      </div>
    </>
  )
}

function nomePdfPortfolio(nome) {
  return `Portfolio_${String(nome || 'equipe').replace(/[^\w\-]+/g, '_').slice(0, 80)}.pdf`
}

/** Spec 062: só Glayds. Gera o PDF de cada finalista no navegador e empacota em ZIP. */
function ExportZipFinalistas({ faseId }) {
  const folhaRef = useRef(null)
  const zipRef = useRef(null)
  const indiceRef = useRef(0)
  const [lista, setLista] = useState([])
  const [atual, setAtual] = useState(null)
  const [rodando, setRodando] = useState(false)
  const [status, setStatus] = useState('')

  async function comecar() {
    if (rodando) return
    setRodando(true)
    setStatus('Buscando equipes finalistas…')
    setAtual(null)
    try {
      const snap = await getDocs(
        query(collection(db, 'equipes'), where('aprovadoAte', '==', 'fase_final'), limit(500))
      )
      const montada = []
      for (const d of snap.docs) {
        if (d.id === EQUIPE_EXCLUIDA_RECALC_ID) continue
        const dados = d.data()
        const resposta = respostaTarefaDaFase(dados, faseId || FASE_ALVO)
        montada.push({
          id: d.id,
          nome: dados.nome || d.id,
          portfolio: resposta?.portfolio || {},
          design: resposta?.design || 'rosa',
        })
      }
      montada.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
      if (!montada.length) {
        setStatus('Nenhuma equipe com aprovadoAte = fase_final.')
        setRodando(false)
        return
      }
      zipRef.current = new JSZip()
      indiceRef.current = 0
      setLista(montada)
      setAtual(montada[0])
      setStatus(`Gerando 1/${montada.length}: ${montada[0].nome}`)
    } catch (err) {
      console.error('[zip-finalistas]', err)
      setStatus(explicarErro(err))
      setRodando(false)
    }
  }

  useEffect(() => {
    if (!rodando || !atual) return
    let cancelado = false
    ;(async () => {
      try {
        for (let n = 0; n < 40 && !folhaRef.current; n += 1) {
          await new Promise((r) => setTimeout(r, 25))
        }
        if (!folhaRef.current || cancelado) return
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
        const imgs = [...folhaRef.current.querySelectorAll('img')]
        await Promise.all(imgs.map((img) => (img.complete ? null : new Promise((res) => { img.onload = img.onerror = res }))))
        if (cancelado) return
        const blob = await gerarPortfolioPdfBlob(folhaRef.current)
        if (cancelado) return
        zipRef.current.file(nomePdfPortfolio(atual.nome), blob)
        const proximo = indiceRef.current + 1
        if (proximo >= lista.length) {
          setStatus('Compactando ZIP…')
          const zipBlob = await zipRef.current.generateAsync({ type: 'blob' })
          if (cancelado) return
          const url = URL.createObjectURL(zipBlob)
          const a = document.createElement('a')
          a.href = url
          a.download = 'Portfolios_Finalistas_DHPB.zip'
          a.click()
          URL.revokeObjectURL(url)
          setStatus(`Pronto: ${lista.length} PDF(s) no ZIP.`)
          setRodando(false)
          setAtual(null)
          return
        }
        indiceRef.current = proximo
        setAtual(lista[proximo])
        setStatus(`Gerando ${proximo + 1}/${lista.length}: ${lista[proximo].nome}`)
      } catch (err) {
        if (cancelado) return
        console.error('[zip-finalistas]', err)
        setStatus(`Falhou em “${atual.nome}”: ${err?.message || 'erro ao gerar PDF'}`)
        setRodando(false)
        setAtual(null)
      }
    })()
    return () => {
      cancelado = true
    }
  }, [atual, rodando, lista])

  return (
    <>
      <div className="mx-5 sm:mx-7 mt-5 bg-[#332a00] border-2 border-[#ffc107] text-[#ffc107] px-4 py-4 rounded-none flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black uppercase tracking-wide text-[#ffc107]">Portfólios da final</p>
          <p className="mt-1 text-sm text-[#ffe08a] leading-snug">
            Baixa o PDF de todas as equipes com <strong>aprovadoAte = fase_final</strong>, mesmo fora da sua fila, num único ZIP.
          </p>
          {status && <p className="mt-2 text-xs font-bold text-white">{status}</p>}
        </div>
        <button
          type="button"
          onClick={comecar}
          disabled={rodando}
          className="shrink-0 px-5 py-3 text-xs font-black uppercase rounded-none bg-[#ffc107] text-black hover:bg-[#e0a800] transition-none cursor-pointer disabled:opacity-60 disabled:cursor-wait"
        >
          {rodando ? 'Gerando ZIP…' : 'Baixar ZIP dos finalistas'}
        </button>
      </div>
      {atual && (
        <div className="pointer-events-none fixed top-0 left-[-10000px]" aria-hidden>
          <FolhaPdf portfolio={atual.portfolio} temaId={atual.design} nomeEquipe={atual.nome} folhaRef={folhaRef} />
        </div>
      )}
    </>
  )
}

/**
 * 47 critérios à esquerda. O rascunho mora no `localStorage` (spec 046) e só vira
 * escrita no Firestore no clique de "Enviar Correção".
 * Precedência ao abrir: rascunho local → o que já foi enviado por este corretor.
 */
function Painel({ equipe, correcao, corretorId, aoSalvar, aoFechar }) {
  const [criterios, setCriterios] = useState(() => {
    const meu = lerRascunho(equipe.id, corretorId)
    if (meu?.criterios) return meu.criterios
    return criteriosDaCorrecao(correcao, corretorId) || {}
  })
  const [zerados, setZerados] = useState(() => {
    const meu = lerRascunho(equipe.id, corretorId)
    if (meu?.zerados) return new Set(meu.zerados)
    return new Set(zeradosDaCorrecao(correcao, corretorId))
  })
  const [situacao, setSituacao] = useState('')
  const timer = useRef(null)

  const nota = useMemo(() => somar(criterios, zerados), [criterios, zerados])
  const faltando = useMemo(() => pendentes(criterios), [criterios])

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      gravarRascunho(equipe.id, corretorId, { criterios, zerados: [...zerados] })
      setSituacao('rascunho salvo')
    }, 800)
    return () => clearTimeout(timer.current)
  }, [criterios, zerados, equipe.id, corretorId])

  useEffect(() => () => timer.current && clearTimeout(timer.current), [])

  function marcar(id, nivel) {
    setCriterios((atual) => ({ ...atual, [id]: nivel }))
  }

  function alternarZero(id) {
    setZerados((atual) => {
      const proximos = new Set(atual)
      if (proximos.has(id)) proximos.delete(id)
      else proximos.add(id)
      return proximos
    })
  }

  const pontosDoBloco = (bloco) => {
    const ids = new Set(CRITERIOS_DO_BLOCO(bloco).map((c) => c.id))
    return somar(criterios, [...zerados].filter((id) => ids.has(id)))
  }

  return (
    <div className="flex flex-col h-full bg-neutral-100">
      <header className="px-5 py-4 border-b-2 border-neutral-300 flex items-start justify-between gap-4 shrink-0 bg-white">
        <div className="min-w-0">
          <h2 className="text-xl font-bold text-neutral-900 uppercase truncate">{equipe.nome}</h2>
          <p className="text-sm font-medium text-neutral-600 truncate mt-1">
            {equipe.escola}
            {equipe.cidade ? ` · ${equipe.cidade}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <BotaoPdfPortfolio equipe={equipe} />
          <button
            type="button"
            onClick={aoFechar}
            aria-label="Fechar"
            className="shrink-0 bg-neutral-200 border border-neutral-300 text-neutral-700 hover:bg-neutral-800 hover:text-white cursor-pointer text-xl font-bold leading-none px-3 py-1 rounded-none transition-none"
          >
            ✕
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-8">
        <div className="text-xs bg-[#fff3cd] border-l-4 border-[#ffc107] text-[#856404] px-4 py-3 rounded-none font-medium">
          Se a equipe usou imagens criadas por IA, os itens sobre essas imagens valem 0 — marque “IA = 0” no critério.
        </div>

        {BLOCOS.map((bloco) => {
          const itens = CRITERIOS_DO_BLOCO(bloco.id)
          const faltamNoBloco = itens.filter((c) => faltando.includes(c.id)).length
          return (
            <section key={bloco.id}>
              <div className="flex items-end justify-between gap-2 border-b-2 border-neutral-300 pb-2 mb-4">
                <h3 className="text-base font-bold text-[#82181A] uppercase tracking-wide">{bloco.rotulo}</h3>
                <span className="text-xs font-bold text-neutral-600 uppercase tabular-nums">
                  {pontosDoBloco(bloco.id)} pts{faltamNoBloco > 0 && ` · ${faltamNoBloco} restam`}
                </span>
              </div>
              {bloco.instrucao && (
                <p className="text-sm text-neutral-700 mb-4">{bloco.instrucao}</p>
              )}
              <ul className="space-y-4">
                {itens.map((c) => (
                  <LinhaCriterio
                    key={c.id}
                    criterio={c}
                    valor={criterios[c.id]}
                    zerado={zerados.has(c.id)}
                    aoMarcar={(n) => marcar(c.id, n)}
                    aoAlternarZero={() => alternarZero(c.id)}
                  />
                ))}
              </ul>
            </section>
          )
        })}
      </div>

      <footer className="px-5 py-4 border-t-2 border-neutral-300 shrink-0 flex items-center justify-between gap-4 bg-white">
        <div>
          <div className="text-2xl font-black text-[#82181A] tabular-nums">
            {nota} <span className="text-sm font-bold text-neutral-400">/ {PESO_TOTAL}</span>
          </div>
          <div className="text-xs font-medium text-neutral-500 uppercase mt-1">
            {faltando.length > 0 ? `${faltando.length} critérios pendentes` : 'Todos respondidos'}
            {situacao && ` · ${situacao}`}
          </div>
        </div>
        <button
          type="button"
          disabled={faltando.length > 0}
          onClick={async () => {
            setSituacao('enviando…')
            try {
              await aoSalvar({ criterios, zerados: [...zerados], nota, enviar: true })
              apagarRascunho(equipe.id, corretorId)
              setSituacao('enviado')
            } catch {
              setSituacao('falha ao enviar')
            }
          }}
          className="shrink-0 px-6 py-3 bg-[#82181A] text-white font-bold uppercase tracking-wider rounded-none hover:bg-[#631214] border-2 border-[#540f11] transition-none disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Enviar Correção
        </button>
      </footer>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Board
// ---------------------------------------------------------------------------

/**
 * Fila do corretor logado. Opção A da spec 046: só existe a aba dele — `corretor.id` é a
 * aba, não um estado que o professor troca. Antes havia um `<nav>` com as 7 abas
 * editáveis por qualquer conta e o `autor` gravado era a string da aba, então uma nota
 * podia ser registrada em nome do colega.
 */
function Board({ sessao, corretor, aoTrocar }) {
  const [lista, setLista] = useState([])
  const [notasFs, setNotasFs] = useState({})
  const [distribuicao, setDistribuicao] = useState(null)
  const [escolasPorId, setEscolasPorId] = useState({})
  const [aberta, setAberta] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [aviso, setAviso] = useState('')
  const [notificacoes, setNotificacoes] = useState([])
  const [notificacoesAbertas, setNotificacoesAbertas] = useState(false)

  const aba = corretor?.id

  useEffect(() => {
    if (!aba) return
    return ouvirNotificacoesCorrecao(
      aba,
      (docs) => setNotificacoes(docs.filter((v) => docDaRubrica(v)).flatMap((v) => v.notificacoes || [])),
      (err) => console.error('[correcao] falha ao carregar notificações:', err)
    )
  }, [aba])

  // O campus é a fonte única da spec 044 (`escolas-pb.json` por `escolaId`). Antes a 3ª
  // correção comparava o município oficial com `equipe.cidade` do cadastro e o filtro de
  // campus valia para um lado só.
  useEffect(() => {
    let vivo = true
    fetch('/escolas-pb.json')
      .then((r) => (r.ok ? r.json() : []))
      .then((escolas) => {
        if (vivo) setEscolasPorId(indiceEscolasPorId(escolas))
      })
      .catch(() => {})
    return () => {
      vivo = false
    }
  }, [])

  useEffect(() => {
    // Assina o documento da distribuição: quando o sistema nomeia o 3º corretor, a fila
    // dele se atualiza sozinha — sem F5. Um doc, uma query: nada de listener de coleção.
    return ouvirDistribuicao(setDistribuicao, (err) => {
      console.error('[correcao] falha ao assinar a distribuição:', err)
      setErro(explicarErro(err))
      setCarregando(false)
    })
  }, [aba])

  const equipes = useMemo(
    () => lista.map((e) => ({ ...e, campus: campusDaEquipe(e, escolasPorId) })),
    [lista, escolasPorId]
  )

  useEffect(() => {
    if (!aba) return
    let vivo = true
    async function carregar() {
      if (!distribuicao) {
        setLista([])
        setCarregando(false)
        return
      }
      setCarregando(true)
      setErro('')
      try {
        const atrib = distribuicao?.atribuido || {}
        const ids = Object.entries(atrib)
          .filter(([, corretores]) => Array.isArray(corretores) && corretores.includes(aba))
          .map(([equipeId]) => equipeId)

        if (!ids.length) {
          setLista([])
          setCarregando(false)
          return
        }

        const snaps = await Promise.all(ids.map((id) => getDoc(doc(db, 'equipes', id)).then((s) => [id, s])))
        if (!vivo) return

        const montada = []
        for (const [id, snap] of snaps) {
          if (!snap.exists()) continue
          const dados = snap.data()
          const resposta = respostaTarefaDaFase(dados, distribuicao.faseId || FASE_ALVO)
          montada.push({
            id,
            nome: dados.nome || id,
            escola: dados.escola || '—',
            cidade: dados.cidade || '',
            escolaId: dados.escolaId,
            coluna: colunaDe(dados),
            notaFinal: resposta?.peso || null,
            portfolio: resposta?.portfolio || {},
            design: resposta?.design || 'rosa',
          })
        }
        montada.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        setLista(montada)
        setCarregando(false)
      } catch (err) {
        if (!vivo) return
        console.error('[correcao] falha ao carregar a fila:', err)
        setErro(explicarErro(err))
        setCarregando(false)
      }
    }
    carregar()
    return () => {
      vivo = false
    }
  }, [aba, distribuicao])

  useEffect(() => {
    if (!equipes.length) return
    let vivo = true

    // Cache de EXIBIÇÃO: traz as correções que têm o meu nome em `enviados`. O
    // fechamento do veredito NÃO depende daqui (precisa de todas as notas da equipe, não
    // só das minhas) — é por isso que o par fechava antes só para "aguardando-par".
    getDocs(
      query(
        collection(db, ...CAMINHOS.colecaoCorrecoes()),
        where('enviados', 'array-contains', aba),
        limit(500)
      )
    )
      .then((snap) => {
        if (!vivo) return
        const mapa = {}
        for (const d of snap.docs) {
          const dados = d.data()
          const vigente = docDaRubrica(dados)
          if (vigente?.equipeId) mapa[vigente.equipeId] = vigente
        }
        setNotasFs(mapa)
      })
      .catch((err) => {
        console.error('[correcao] falha ao carregar as correções desta aba:', err)
      })
    return () => {
      vivo = false
    }
  }, [aba, equipes])

  const notas = notasFs

  const semNome = !!sessao && !corretor

  function porColuna(id) {
    return equipes.filter((e) => {
      const terminei = (notas[e.id]?.enviados || []).includes(aba)
      return id === 'corrigidas' ? terminei : e.coluna === id && !terminei
    })
  }

  /**
   * Fecha (ou deixa esperando) o veredito da equipe. `decidirVeredito` é puro e está
   * testado; aqui só entram as leituras e as escritas.
   */
  const fecharVeredito = useCallback(
    async (equipe, correcao) => {
      const bruto = await carregarVeredito(equipe.id)
      const veredito = docDaRubrica(bruto)
      const designados = Array.from(
        new Set([...(distribuicao?.atribuido?.[equipe.id] || []), ...(veredito?.atribuido || [])])
      )
      const decisao = decidirVeredito({
        atrib: designados,
        notas: correcao?.notas || {},
        campus: equipe.campus,
        carga: distribuicao?.carga || {},
      })

      const eventos = veredito?.notificacoes || []
      const novosEventos = []
      if (decisao.status === 'aguardando-par' && decisao.notas.length === 1 && !eventos.some((n) => n.tipo === 'segunda')) {
        novosEventos.push({
          equipeId: equipe.id,
          equipeNome: equipe.nome,
          tipo: 'segunda',
          enviadoPor: aba,
          para: designados.find((id) => id !== aba),
          criadoEm: new Date().toISOString(),
        })
      }
      if (decisao.terceiraNome && !eventos.some((n) => n.tipo === 'terceira')) {
        novosEventos.push({
          equipeId: equipe.id,
          equipeNome: equipe.nome,
          tipo: 'terceira',
          enviadoPor: aba,
          para: decisao.terceira,
          criadoEm: new Date().toISOString(),
        })
      }
      const todasNotificacoes = [...eventos, ...novosEventos]
      const vereditoComNotificacoes = {
        notificacoes: todasNotificacoes,
        notificacaoDestinatarios: [...new Set(todasNotificacoes.flatMap((n) => [n.enviadoPor, n.para]).filter(Boolean))],
      }

      if (decisao.status !== 'fechado') {
        if (decisao.terceiraNome) await acrescentarTerceiro(equipe.id, decisao.terceira)
        await salvarVeredito(equipe.id, { ...decisao, ...vereditoComNotificacoes })
        setAviso(
          decisao.status === 'aguardando-par'
            ? `${equipe.nome}: sua nota foi enviada. O veredito fecha quando o outro corretor enviar a dele.`
            : decisao.terceiraNome
              ? `Divergência de ${decisao.divergencia} pontos em ${equipe.nome}: ${decisao.terceiraNome} fará a 3ª correção.`
              : `${equipe.nome}: a 3ª correção já foi pedida. O veredito fecha quando ela enviar a nota.`
        )
        return
      }

      const autor = sessao?.email || sessao?.uid || 'corretor'
      const r = await gravarNota(equipe.id, distribuicao?.faseId || FASE_ALVO, decisao.notaFinal, autor)
      const registro = { ...decisao, delta: r?.delta ?? 0 }
      await salvarVeredito(equipe.id, { ...registro, ...vereditoComNotificacoes })
      setLista((atual) => atual.map((e) => (e.id === equipe.id ? { ...e, notaFinal: decisao.notaFinal } : e)))
      setAviso(`Nota final de ${equipe.nome}: ${decisao.notaFinal}.`)
    },
    [aba, distribuicao, sessao]
  )

  const salvar = useCallback(
    async (equipe, dados) => {
      const mesclado = await salvarCorrecao(equipe.id, {
        corretorId: aba,
        nota: dados.nota,
        criterios: dados.criterios,
        zerados: dados.zerados,
        autorUid: sessao?.email || '',
      })
      setNotasFs((n) => ({ ...n, [equipe.id]: mesclado }))
      await fecharVeredito(equipe, mesclado)
    },
    [aba, sessao, fecharVeredito]
  )

  const corrigir = useCallback(
    (dados) => (aberta ? salvar(aberta, dados) : Promise.resolve()),
    [aberta, salvar]
  )

  return (
    <div
      className={`${poppins.className} min-h-screen bg-cover bg-center bg-fixed text-white`}
      style={{ backgroundImage: `url(${FUNDO_SRC})` }}
    >
      {/* Camada escurecedora sólida, sem blur */}
      <div className="min-h-screen flex flex-col bg-neutral-900/90">
        <div className="flex-1 flex flex-col max-w-[1680px] w-full mx-auto px-4 sm:px-6 py-5 sm:py-7">
          {/* ---- Painel principal Clássico/Quadrado ---- */}
          <div className="flex-1 min-h-0 flex flex-col rounded-none bg-[#111] border border-[#333] shadow-none overflow-hidden">
            {/* Logo + conta */}
            <div className="flex items-center justify-between gap-4 px-5 sm:px-7 py-5 bg-[#1a1a1a] border-b border-[#333]">
              <Image
                src="/logo-page-correcao.svg"
                alt="Correção — Fase 4"
                width={300}
                height={94}
                priority
                className="h-auto w-[180px] sm:w-[260px] shrink-0"
              />
              <div className="flex items-center gap-4 min-w-0">
                <div className="min-w-0 text-right">
                  <p className="text-sm font-bold uppercase tracking-wide truncate text-white">{sessao?.nome}</p>
                  <p className="text-xs text-neutral-400 truncate">{sessao?.email}</p>
                </div>
                <button
                  type="button"
                  aria-label="Abrir notificações"
                  aria-expanded={notificacoesAbertas}
                  onClick={() => setNotificacoesAbertas((aberta) => !aberta)}
                  className="relative shrink-0 p-2 text-[#ffc107] hover:text-[#ffda55] cursor-pointer"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
                  </svg>
                  {notificacoes.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-[#ffc107] text-black text-[10px] font-bold leading-4 text-center">
                      {notificacoes.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={aoTrocar}
                  className="shrink-0 px-4 py-2 text-xs font-bold uppercase rounded-none bg-[#242424] hover:bg-[#333] border border-[#444] text-white transition-none cursor-pointer"
                >
                  Trocar fase
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    localStorage.removeItem(CHAVE_SESSAO)
                    await signOut(auth)
                  }}
                  className="shrink-0 px-4 py-2 text-xs font-bold uppercase rounded-none bg-[#242424] hover:bg-[#333] border border-[#444] text-white transition-none cursor-pointer"
                >
                  Sair
                </button>
              </div>
            </div>

            {notificacoesAbertas && (
              <section className="fixed z-[60] right-4 top-20 w-[min(24rem,calc(100vw-2rem))] max-h-[70vh] overflow-y-auto bg-[#1a1a1a] border border-[#555] shadow-xl text-white">
                <h2 className="px-4 py-3 border-b border-[#444] text-sm font-bold uppercase text-[#ffc107]">Notificações</h2>
                {notificacoes.length ? (
                  <ul className="divide-y divide-[#333]">
                    {[...notificacoes].sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm))).map((n, i) => {
                      const nome = (id) => CORRETORES.find((c) => c.id === id)?.nome || id || '—'
                      return (
                        <li key={`${n.equipeId}-${n.tipo}-${i}`} className="px-4 py-3 text-sm leading-relaxed text-neutral-200">
                          O portfólio <strong className="text-white">{n.equipeNome}</strong> foi enviado por {nome(n.enviadoPor)} para {nome(n.para)} fazer a {n.tipo === 'terceira' ? 'terceira' : 'segunda'} correção.
                        </li>
                      )
                    })}
                  </ul>
                ) : (
                  <p className="px-4 py-5 text-sm text-neutral-400">Nenhuma notificação por enquanto.</p>
                )}
              </section>
            )}

            {semNome && (
              <div className="mx-5 sm:mx-7 mt-5 bg-[#401313] border-l-4 border-red-500 text-red-200 text-sm px-4 py-3 rounded-none">
                <strong>Não encontramos seu nome na comissão.</strong> Este acesso foi criado com “{sessao?.nome}”, que
                não corresponde a nenhum dos 7 corretores. Fale com o admin para ajustar o cadastro.
              </div>
            )}

            {!semNome && (
              <>
                {/* Identidade do corretor. Opção A: sem abas, cada um só corrige o que é dele. */}
                <nav className="px-5 sm:px-7 pt-5 flex items-center justify-between gap-4 border-b border-[#333] bg-[#141414]">
                  <div className="flex items-baseline gap-3 min-w-0">
                    <span className="px-5 py-3 -mb-px border-t-2 border-x border-t-[#82181A] border-x-[#333] border-b border-b-transparent bg-[#111] text-xs font-bold uppercase tracking-wide text-white">
                      {corretor.nome}
                    </span>
                    <span className="text-xs text-neutral-500 truncate">
                      campus que você não corrige: {corretor.campus}
                    </span>
                  </div>
                  <span className="shrink-0 text-xs text-neutral-500 tabular-nums">
                    {equipes.length} portfólio(s) na sua fila
                  </span>
                </nav>

                {erro && (
                  <div className="mx-5 sm:mx-7 mt-5 bg-[#401313] border-l-4 border-red-500 text-red-200 text-sm px-4 py-3 rounded-none">
                    {erro}
                  </div>
                )}
                {aviso && (
                  <div className="mx-5 sm:mx-7 mt-5 bg-[#00273f] border-l-4 border-[#007bff] text-sky-200 text-sm px-4 py-3 rounded-none">
                    {aviso}
                  </div>
                )}

                {corretor?.id === 'glayds' && (
                  <ExportZipFinalistas faseId={distribuicao?.faseId || FASE_ALVO} />
                )}

                {!distribuicao && !carregando ? (
                  <p className="m-5 sm:m-7 bg-[#242424] border border-[#333] text-neutral-400 text-sm px-4 py-3 rounded-none font-medium">
                    A distribuição ainda não foi gerada. Peça ao admin.
                  </p>
                ) : carregando ? (
                  <p className="m-5 sm:m-7 bg-[#242424] border border-[#333] text-neutral-400 text-sm px-4 py-3 rounded-none font-medium">
                    Carregando a fila…
                  </p>
                ) : (
                  <div className="flex-1 min-h-0 flex gap-4 p-5 sm:p-7 overflow-x-auto bg-[#111]">
                    {COLUNAS.map((col) => {
                      const lista = porColuna(col.id)
                      return (
                        <section
                          key={col.id}
                          className="shrink-0 w-[270px] flex flex-col rounded-none bg-[#1a1a1a] border border-[#333] overflow-hidden"
                        >
                          <div className="px-4 py-3 border-b border-[#333] flex items-center justify-between gap-2 bg-[#141414]">
                            <h2 className="text-[13px] font-bold uppercase text-neutral-200 tracking-wide">{col.titulo}</h2>
                            <span className="text-[11px] font-bold text-white bg-[#333] border border-[#444] px-2 py-0.5 rounded-none tabular-nums">
                              {lista.length}
                            </span>
                          </div>
                          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 min-h-0">
                            {lista.map((e) => (
                              <Card
                                key={e.id}
                                item={{
                                  ...e,
                                  minhaNota: notas[e.id]?.notas?.[aba],
                                  rascunhoIncompleto: rascunhoIncompleto(e.id, aba),
                                }}
                                aoAbrir={setAberta}
                              />
                            ))}
                            {!lista.length && (
                              <p className="text-xs font-bold uppercase text-neutral-600 text-center py-8">
                                {col.id === 'corrigidas' ? 'Nenhuma corrigida' : 'Fila Vazia'}
                              </p>
                            )}
                          </div>
                        </section>
                      )
                    })}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {aberta && (
        <div className="fixed inset-0 z-50 bg-[#000000cc] flex">
          <div className="w-1/2 min-w-0 border-r border-neutral-300 bg-white">
            <div className="h-full overflow-y-auto">
              <PortfolioWall
                portfolio={aberta.portfolio}
                temaId={aberta.design}
                nomeEquipe={aberta.nome}
                onClose={() => setAberta(null)}
              />
            </div>
          </div>
          <div className="w-1/2 min-w-0 bg-neutral-100">
            <Painel
              key={aberta.id}
              equipe={aberta}
              correcao={notas[aberta.id]}
              corretorId={aba}
              aoSalvar={corrigir}
              aoFechar={() => setAberta(null)}
            />
          </div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Página
// ---------------------------------------------------------------------------

function EscolherFase({ sessao, aoFase4, aoSair }) {
  const router = useRouter()
  const opcao =
    'w-full text-left border border-neutral-400 bg-white p-5 hover:border-[#82181A] cursor-pointer transition-none'
  return (
    <div className={poppins.className}>
      <div className="w-full min-h-screen bg-[#f5f5f5] text-[#000] flex flex-col">
        <main className="flex flex-col lg:flex-row flex-1">
          <div className="hidden lg:block lg:w-1/2 bg-white border-r border-neutral-200">
            <Image src="/bg-admin.svg" width={800} height={100} alt="" className="w-full h-screen object-cover" />
          </div>
          <div className="w-full lg:w-1/2 px-6 py-12 md:px-20 lg:pt-28 flex flex-col items-center lg:items-start bg-white lg:bg-transparent">
            <div className="w-full max-w-md">
              <h1 className="text-3xl md:text-[2.2rem] text-[#82181A] font-medium uppercase tracking-wide">Correção</h1>
              <p className="text-[#333] pt-2">Olá, {sessao.nome.trim()}. Escolha o que vai corrigir.</p>
              <div className="space-y-4 pt-8">
                <button type="button" onClick={aoFase4} className={opcao}>
                  <span className="block text-sm font-bold uppercase tracking-wider text-[#82181A]">Fase 4</span>
                  <span className="block pt-1 text-sm text-neutral-800">Portfólio Artístico</span>
                </button>
                <button type="button" onClick={() => router.push('/correcao-final')} className={opcao}>
                  <span className="block text-sm font-bold uppercase tracking-wider text-[#82181A]">Prova final</span>
                  <span className="block pt-1 text-sm text-neutral-800">Prova presencial — questão 1</span>
                </button>
              </div>
              <button
                type="button"
                onClick={aoSair}
                className="mt-8 text-sm font-bold uppercase tracking-wider text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                Sair
              </button>
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

function AreaCorrecao() {
  const [sessao, setSessao] = useState(null)
  const [verificando, setVerificando] = useState(true)
  const [destino, setDestino] = useState(null)

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        localStorage.removeItem(CHAVE_SESSAO)
        setSessao(null)
        setDestino(null)
        setVerificando(false)
        return
      }
      try {
        const snap = await getDoc(doc(db, 'users', user.uid))
        const dados = snap.exists() ? snap.data() : {}
        setSessao({ uid: user.uid, email: user.email, nome: dados.nomeCompleto || dados.nome || user.email })
      } catch {
        setSessao({ uid: user.uid, email: user.email, nome: user.email })
      }
      setVerificando(false)
    })
    return unsub
  }, [])

  const corretor = useMemo(() => identificarCorretor(sessao?.nome, sessao?.email), [sessao])

  if (verificando) {
    return (
      <div className={`${poppins.className} min-h-screen flex items-center justify-center bg-[#f5f5f5]`}>
        <p className="text-[#82181A] font-bold text-lg uppercase tracking-wide">Carregando…</p>
      </div>
    )
  }

  if (!sessao) return <TelaAcesso aoEntrar={setSessao} />
  if (destino !== 'fase4') {
    return (
      <EscolherFase
        sessao={sessao}
        aoFase4={() => setDestino('fase4')}
        aoSair={async () => {
          localStorage.removeItem(CHAVE_SESSAO)
          await signOut(auth)
        }}
      />
    )
  }
  return <Board sessao={sessao} corretor={corretor} aoTrocar={() => setDestino(null)} />
}

export default function Page() {
  return (
    <Suspense
      fallback={
        <div className={`${poppins.className} min-h-screen flex items-center justify-center bg-[#f5f5f5]`}>
          <p className="text-[#82181A] font-bold text-lg uppercase tracking-wide">Carregando...</p>
        </div>
      }
    >
      <AreaCorrecao />
    </Suspense>
  )
}
