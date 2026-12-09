'use client'

import React, { useEffect, useState } from 'react'
import Image from 'next/image'
import { Poppins } from 'next/font/google';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/navigation';
import { doc, getDoc, setDoc, updateDoc, collection, query, where, getDocs, writeBatch } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import ModalQuestionarioIndividual from '@/components/ModalQuestionarioIndividual'

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

const Page = () => {
  const { authUser, userData, loading, logout, edicoes, refreshUserData } = useAuth()
  const router = useRouter()
  const [equipes, setEquipes] = useState({})
  const [showAvatares, setShowAvatares] = useState(false)
  const [edicaoQuestionarioPendente, setEdicaoQuestionarioPendente] = useState(null)
  const [abaAvatar, setAbaAvatar] = useState('avatares')
  const avatares = ['/avatar.svg', '/avatar2.svg', '/avatar3.svg', '/avatar4.svg', '/avatar5.svg']
  const cidades = [
    { src: '/cidades-avatar/joaopessoa.svg', nome: 'João Pessoa' },
    { src: '/cidades-avatar/cabedelo.svg', nome: 'Cabedelo' },
    { src: '/cidades-avatar/campina grande.svg', nome: 'Campina Grande' },
    { src: '/cidades-avatar/esperanca.svg', nome: 'Esperança' },
    { src: '/cidades-avatar/patos.svg', nome: 'Patos' },
    { src: '/cidades-avatar/picui.svg', nome: 'Picuí' },
    { src: '/cidades-avatar/sape.svg', nome: 'Sapé' },
    { src: '/cidades-avatar/sossego.svg', nome: 'Sossego' },
  ]
  const avatarAtual = userData?.avatar || '/avatar.svg'

  const trocarAvatar = async (src) => {
    try {
      await updateDoc(doc(db, 'users', authUser.uid), { avatar: src })
      await refreshUserData()
      setShowAvatares(false)
    } catch {}
  }

  useEffect(() => {
    if (!loading && !authUser) {
      router.push('/login')
    }
  }, [loading, authUser, router])

  useEffect(() => {
    if (!authUser) return
    ;(async () => {
      try {
        const snap = await getDocs(query(collection(db, 'users', authUser.uid, 'participacoes')))
        const mapa = {}
        snap.docs.forEach((d) => { mapa[d.id] = d.data() })
        setEquipes(mapa)
      } catch {}
    })()
  }, [authUser])

  const handleEdicaoClick = async (edicaoId) => {
    if (userData?.documentoStatus === 'pendente') {
      return
    }
    if (userData?.documentoStatus !== 'aprovado') {
      router.push('/enviar-documento')
      return
    }

    // Check individual questionnaire (professor)
    const qSnap = await getDoc(doc(db, 'users', authUser.uid, 'questionarios', edicaoId))
    if (!qSnap.exists()) {
      setEdicaoQuestionarioPendente(edicaoId)
      return
    }

    const verificarMembro = (data) => (data.membros || []).some(m => m.uid === authUser.uid && m.status === 'ativo')

    const irParaMontagem = async (equipeId, papel) => {
      try {
        const pExist = await getDoc(doc(db, 'users', authUser.uid, 'participacoes', edicaoId))
        if (!pExist.exists() && equipeId) {
          await setDoc(doc(db, 'users', authUser.uid, 'participacoes', edicaoId), {
            equipeId,
            papel: papel || 'professor_orientador',
          })
          setEquipes((prev) => ({ ...prev, [edicaoId]: { equipeId, papel: papel || 'professor_orientador' } }))
        }
      } catch {}
      router.push('/montagem-equipe')
    }

    // 1) Participações já carregadas em memória (zero leituras)
    const participacao = equipes[edicaoId]
    if (participacao?.equipeId) {
      try {
        const eqSnap = await getDoc(doc(db, 'equipes', participacao.equipeId))
        if (eqSnap.exists() && verificarMembro(eqSnap.data())) {
          router.push('/montagem-equipe')
          return
        }
      } catch {}
    }

    // 2) membro-index (e-mail original e lowercased)
    const emailsMi = [...new Set([authUser.email, String(authUser.email || '').trim().toLowerCase()].filter(Boolean))]
    let achouIndex = false
    for (const email of emailsMi) {
      const miKey = btoa(email).replace(/=+$/, '') + '_' + edicaoId
      try {
        const idxSnap = await getDoc(doc(db, 'membro-index', miKey))
        if (idxSnap.exists()) {
          const idxData = idxSnap.data()
          const eqSnap = await getDoc(doc(db, 'equipes', idxData.equipeId))
          if (eqSnap.exists() && verificarMembro(eqSnap.data())) {
            await setDoc(doc(db, 'users', authUser.uid, 'participacoes', edicaoId), {
              equipeId: idxData.equipeId,
              papel: idxData.papel || '',
            })
            setEquipes((prev) => ({ ...prev, [edicaoId]: { equipeId: idxData.equipeId, papel: idxData.papel } }))
            router.push('/montagem-equipe')
            achouIndex = true
            break
          }
        }
      } catch {}
    }
    if (achouIndex) return

    // 3) Equipes onde o professor é orientador (várias por edição)
    try {
      const oSnap = await getDocs(query(collection(db, 'equipes'), where('orientadorUids', 'array-contains', authUser.uid)))
      const daEdicao = oSnap.docs.find((d) => d.data().edicaoId === edicaoId)
      if (daEdicao) {
        await irParaMontagem(daEdicao.id, 'professor_orientador')
        return
      }
    } catch {}

    // 4) Equipes criadas pelo professor
    try {
      const cSnap = await getDocs(query(collection(db, 'equipes'), where('criadorUid', '==', authUser.uid)))
      const daEdicao = cSnap.docs.find((d) => d.data().edicaoId === edicaoId)
      if (daEdicao) {
        await irParaMontagem(daEdicao.id, 'professor_orientador')
        return
      }
    } catch {}

    window.alert('As inscrições do 4º DHPB foram encerradas em 10/09/2026.')
  }

  const handleQuestionarioComplete = () => {
    const edicaoId = edicaoQuestionarioPendente
    setEdicaoQuestionarioPendente(null)
    if (edicaoId) handleEdicaoClick(edicaoId)
  }

  if (loading || !authUser) {
    return (
      <div className={`${poppins.className} w-full min-h-screen bg-[#fff] text-[#000] flex items-center justify-center`}>
        <p className="text-[#82181A] text-lg font-medium">Carregando...</p>
      </div>
    )
  }

  const nome = userData?.nome || '(Nome)'

  return (
    <div className={poppins.className}>
      {edicaoQuestionarioPendente && (
        <ModalQuestionarioIndividual
          authUser={authUser}
          userData={userData}
          edicaoId={edicaoQuestionarioPendente}
          onComplete={handleQuestionarioComplete}
          onClose={() => setEdicaoQuestionarioPendente(null)}
        />
      )}
      <div className='w-full min-h-screen bg-[#fff] text-[#000]'>
        
        <header className='flex flex-col lg:flex-row justify-around items-center pt-5 gap-6 px-4'>
          <div>
            <Image
              src="/logo.svg"
              width={100}
              height={100}
              alt="Logo"
            />
          </div>

          <nav>
            <ul className='flex flex-wrap xl:flex-nowrap justify-center gap-3 md:gap-4 text-sm md:text-base'>
              <li className='hover:text-[#82181A] hover:underline transition-colors'><a href="/contato">Contato</a></li>
              <li className='hover:text-[#82181A] hover:underline transition-colors'><a href="/provas-antigas">Provas Antigas</a></li>
              <li className='hover:text-[#82181A] hover:underline transition-colors'><a href="/biblioteca">Biblioteca</a></li>
              <li className='hover:text-[#82181A] hover:underline transition-colors'><a href="/calendario">Calendário</a></li>
              <li className='hover:text-[#82181A] hover:underline transition-colors'><a href="/regulamento">Regulamento</a></li>
              <li className='hover:text-[#82181A] hover:underline transition-colors'><a href="/sistema-de-pontuacao">Sistema de pontuação</a></li>
            </ul>
          </nav>

          <div className='flex flex-col sm:flex-row items-center gap-5'>
            <div className='flex gap-4'>
              <div className='cursor-pointer hover:text-[#82181A] transition-colors'>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-instagram" viewBox="0 0 16 16">
                  <path d="M8 0C5.829 0 5.556.01 4.703.048 3.85.088 3.269.222 2.76.42a3.9 3.9 0 0 0-1.417.923A3.9 3.9 0 0 0 .42 2.76C.222 3.268.087 3.85.048 4.7.01 5.555 0 5.827 0 8.001c0 2.172.01 2.444.048 3.297.04.852.174 1.433.372 1.942.205.526.478.972.923 1.417.444.445.89.719 1.416.923.51.198 1.09.333 1.942.372C5.555 15.99 5.827 16 8 16s2.444-.01 3.298-.048c.851-.04 1.434-.174 1.943-.372a3.9 3.9 0 0 0 1.416-.923c.445-.445.718-.891.923-1.417.197-.509.332-1.09.372-1.942C15.99 10.445 16 10.173 16 8s-.01-2.445-.048-3.299c-.04-.851-.175-1.433-.372-1.941a3.9 3.9 0 0 0-.923-1.417A3.9 3.9 0 0 0 13.24.42c-.51-.198-1.092-.333-1.943-.372C10.443.01 10.172 0 7.998 0zm-.717 1.442h.718c2.136 0 2.389.007 3.232.046.78.035 1.204.166 1.486.275.373.145.64.319.92.599s.453.546.598.92c.11.281.24.705.275 1.485.039.843.047 1.096.047 3.231s-.008 2.389-.047 3.232c-.035.78-.166 1.203-.275 1.485a2.5 2.5 0 0 1-.599.919c-.28.28-.546.453-.92.598-.28.11-.704.24-1.485.276-.843.038-1.096.047-3.232.047s-2.39-.009-3.233-.047c-.78-.036-1.203-.166-1.485-.276a2.5 2.5 0 0 1-.92-.598 2.5 2.5 0 0 1-.6-.92c-.109-.281-.24-.705-.275-1.485-.038-.843-.046-1.096-.046-3.233s.008-2.388.046-3.231c.036-.78.166-1.204.276-1.486.145-.373.319-.64.599-.92s.546-.453.92-.598c.282-.11.705-.24 1.485-.276.738-.034 1.024-.044 2.515-.045zm4.988 1.328a.96.96 0 1 0 0 1.92.96.96 0 0 0 0-1.92m-4.27 1.122a4.109 4.109 0 1 0 0 8.217 4.109 4.109 0 0 0 0-8.217m0 1.441a2.667 2.667 0 1 1 0 5.334 2.667 2.667 0 0 1 0-5.334"/>
                </svg>
              </div>
              <div className='cursor-pointer hover:text-[#82181A] transition-colors'>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-tiktok" viewBox="0 0 16 16">
                  <path d="M9 0h1.98c.144.715.54 1.617 1.235 2.512C12.895 3.389 13.797 4 15 4v2c-1.753 0-3.07-.814-4-1.829V11a5 5 0 1 1-5-5v2a3 3 0 1 0 3 3z"/>
                </svg>
              </div>
              <div className='cursor-pointer hover:text-[#82181A] transition-colors'>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-youtube" viewBox="0 0 16 16">
                  <path d="M8.051 1.999h.089c.822.003 4.987.033 6.11.335a2.01 2.01 0 0 1 1.415 1.42c.101.38.172.883.22 1.402l.01.104.022.26.008.104c.065.914.073 1.77.074 1.957v.075c-.001.194-.01 1.108-.082 2.06l-.008.105-.009.104c-.05.572-.124 1.14-.235 1.558a2.01 2.01 0 0 1-1.415 1.42c-1.16.312-5.569.334-6.18.335h-.142c-.309 0-1.587-.006-2.927-.052l-.17-.006-.087-.004-.171-.007-.171-.007c-1.11-.049-2.167-.128-2.654-.26a2.01 2.01 0 0 1-1.415-1.419c-.111-.417-.185-.986-.235-1.558L.09 9.82l-.008-.104A31 31 0 0 1 0 7.68v-.123c.002-.215.01-.958.064-1.778l.007-.103.003-.052.008-.104.022-.26.01-.104c.048-.519.119-1.023.22-1.402a2.01 2.01 0 0 1 1.415-1.42c.487-.13 1.544-.21 2.654-.26l.17-.007.172-.006.086-.003.171-.007A100 100 0 0 1 7.858 2zM6.4 5.209v4.818l4.157-2.408z"/>
                </svg>
              </div>
            </div>

            <button
              onClick={logout}
              className='border-[#82181A] border-[3px] text-[#82181A] font-medium px-6 py-2 hover:bg-[#82181A] hover:text-[#fff] transition-colors cursor-pointer whitespace-nowrap'
            >
              Sair
            </button>
          </div>
        </header>

        <main className='pt-16 md:pt-30 px-4'>
            <div className='max-w-7xl mx-auto'>
                <div className='text-center'>
                    <h1 className='text-[1.2rem] md:text-[1.5rem] font-bold text-[#82181A] break-words'>
                      Bem vindo(a), Professor(a) {nome}
                    </h1>
                </div>

                <div className='flex flex-col items-center pt-5 relative'>
                    <Image
                      src={avatarAtual}
                      width={120}
                      height={120}
                      alt="Avatar"
                      className='rounded-full border-[#82181A] border-3 h-auto'
                    />
                    <button onClick={() => setShowAvatares(!showAvatares)} className='mt-2 text-xs text-[#82181A] font-semibold hover:underline cursor-pointer'>
                      Trocar avatar
                    </button>

                    {showAvatares && (
                      <div className='absolute top-32 z-10 bg-white rounded-2xl shadow-xl border border-neutral-200 p-4 min-w-[280px]'>
                        <p className='text-xs font-semibold text-neutral-500 mb-3 text-center'>Escolha seu avatar</p>
                        <div className='flex gap-1 mb-3 bg-neutral-100 rounded-lg p-1'>
                          <button onClick={() => setAbaAvatar('avatares')} className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${abaAvatar === 'avatares' ? 'bg-white text-[#82181A] shadow-sm' : 'text-neutral-500 hover:text-neutral-700'}`}>Avatares</button>
                          <button onClick={() => setAbaAvatar('cidades')} className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${abaAvatar === 'cidades' ? 'bg-white text-[#82181A] shadow-sm' : 'text-neutral-500 hover:text-neutral-700'}`}>Cidades Premiadas</button>
                        </div>
                        <div className='flex flex-wrap gap-3 justify-center'>
                          {(abaAvatar === 'avatares' ? avatares : cidades).map((item) => {
                            const src = typeof item === 'string' ? item : item.src
                            const nome = typeof item === 'string' ? '' : item.nome
                            const isSelected = avatarAtual === src
                            return (
                              <button key={src} onClick={() => trocarAvatar(src)} className='cursor-pointer hover:scale-110 transition-transform flex flex-col items-center gap-1'>
                                <Image src={src} width={60} height={60} alt={nome || 'Avatar'} className={`rounded-full border-3 ${isSelected ? 'border-[#82181A]' : 'border-transparent'}`} />
                                {nome && <span className='text-[10px] text-neutral-500 whitespace-nowrap'>{nome}</span>}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}
                </div>

                <div className='flex justify-center pt-7'>
                    <p className='text-[1rem] md:text-[1.1rem] text-[#313131] font-medium w-full max-w-[55rem] text-center leading-relaxed'>
                      Oi, Professor(a) {nome}! Receba nossas boas-vindas à sua área pessoal no Desafio em História da Paraíba. Aqui, informações atualizadas sobre sua participação em nossos programas.
                    </p>
                </div>

                {userData?.tipo === 'professor' && userData?.documentoStatus !== 'aprovado' && (
                  <div className='flex justify-center pt-6'>
                    {userData?.documentoStatus === 'pendente' ? (
                      <div className='bg-amber-50 rounded-r-xl p-4 max-w-lg w-full'>
                        <p className='text-sm font-semibold text-amber-800'>Documento em análise</p>
                        <p className='text-xs text-amber-700 mt-1'>Seu documento foi enviado e será analisado pela equipe administrativa. Em até 48 horas seu documento será aprovado para dar continuidade à sua inscrição.</p>
                      </div>
                    ) : userData?.documentoStatus === 'recusado' ? (
                      <div className='bg-red-50 rounded-r-xl p-4 max-w-lg w-full'>
                        <p className='text-sm font-semibold text-red-800'>Documento recusado</p>
                        {userData?.documentoRecusadoMotivo && (
                          <p className='text-xs text-red-700 mt-1'>Motivo: {userData.documentoRecusadoMotivo}</p>
                        )}
                        <p className='text-xs text-red-700 mt-1'>Envie um novo documento para dar continuidade à sua inscrição.</p>
                        <a href="/enviar-documento" className='text-xs font-bold text-red-800 hover:underline mt-2 inline-block'>Enviar novo documento</a>
                      </div>
                    ) : (
                      <div className='bg-amber-50 rounded-r-xl p-4 max-w-lg w-full'>
                        <p className='text-sm font-semibold text-amber-800'>Documento pendente de aprovação</p>
                        <p className='text-xs text-amber-700 mt-1'>Para acessar as edições, você precisa enviar um documento que comprove seu vínculo como professor.</p>
                        <a href="/enviar-documento" className='text-xs font-bold text-amber-800 hover:underline mt-2 inline-block'>Enviar documento</a>
                      </div>
                    )}
                  </div>
                )}

                <div className='pt-10'>
                    <div className='flex justify-center items-center'>
                        <p className='text-[1.3rem] md:text-[1.5rem] text-[#82181A] font-medium'>Edições</p>
                    </div>

                    <div className='flex flex-wrap justify-center gap-4 pt-5 pb-10'>
                      {edicoes.length === 0 ? (
                        <p className='text-neutral-500'>Nenhuma edição disponível no momento.</p>
                      ) : (
                        edicoes.map((ed) => (
                          <button
                            key={ed.id}
                            onClick={() => handleEdicaoClick(ed.id)}
                            className='bg-[#82181A] w-full max-w-[14rem] h-[4rem] text-[#fff] font-semibold cursor-pointer rounded-[5px] active:scale-95 transition-transform hover:bg-[#631214]'
                          >
                            {ed.nome}
                          </button>
                        ))
                      )}
                    </div>
                </div>
            </div>
        </main>

        <footer className="w-full pt-12 md:pt-20 pb-5">
          <div className="max-w-7xl mx-auto px-6 py-5">
            <div className="flex flex-col lg:flex-row items-center justify-between gap-8">

              <div className="flex flex-col items-center lg:items-start gap-4">
                <img
                  src="/logo.svg"
                  alt="DHPB"
                  className="h-14 w-auto object-contain"
                />
                <div className="flex items-center gap-4 text-black">
                  <a href="https://www.instagram.com/oficialdhpb/" target="_blank" rel="noopener noreferrer" className="hover:text-[#82181A] transition-transform duration-300">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" className="bi bi-instagram" viewBox="0 0 16 16">
                      <path d="M8 0C5.829 0 5.556.01 4.703.048 3.85.088 3.269.222 2.76.42a3.9 3.9 0 0 0-1.417.923A3.9 3.9 0 0 0 .42 2.76C.222 3.268.087 3.85.048 4.7.01 5.555 0 5.827 0 8.001c0 2.172.01 2.444.048 3.297.04.852.174 1.433.372 1.942.205.526.478.972.923 1.417.444.445.89.719 1.416.923.51.198 1.09.333 1.942.372C5.555 15.99 5.827 16 8 16s2.444-.01 3.298-.048c.851-.04 1.434-.174 1.943-.372a3.9 3.9 0 0 0 1.416-.923c.445-.445.718-.891.923-1.417.197-.509.332-1.09.372-1.942C15.99 10.445 16 10.173 16 8s-.01-2.445-.048-3.299c-.04-.851-.175-1.433-.372-1.941a3.9 3.9 0 0 0-.923-1.417A3.9 3.9 0 0 0 13.24.42c-.51-.198-1.092-.333-1.943-.372C10.443.01 10.172 0 7.998 0zm-.717 1.442h.718c2.136 0 2.389.007 3.232.046.78.035 1.204.166 1.486.275.373.145.64.319.92.599s.453.546.598.92c.11.281.24.705.275 1.485.039.843.047 1.096.047 3.231s-.008 2.389-.047 3.232c-.035.78-.166 1.203-.275 1.485a2.5 2.5 0 0 1-.599.919c-.28.28-.546.453-.92.598-.28.11-.704.24-1.485.276-.843.038-1.096.047-3.232.047s-2.39-.009-3.233-.047c-.78-.036-1.203-.166-1.485-.276a2.5 2.5 0 0 1-.92-.598 2.5 2.5 0 0 1-.6-.92c-.109-.281-.24-.705-.275-1.485-.038-.843-.046-1.096-.046-3.233s.008-2.388.046-3.231c.036-.78.166-1.204.276-1.486.145-.373.319-.64.599-.92s.546-.453.92-.598c.282-.11.705-.24 1.485-.276.738-.034 1.024-.044 2.515-.045zm4.988 1.328a.96.96 0 1 0 0 1.92.96.96 0 0 0 0-1.92m-4.27 1.122a4.109 4.109 0 1 0 0 8.217 4.109 4.109 0 0 0 0-8.217m0 1.441a2.667 2.667 0 1 1 0 5.334 2.667 2.667 0 0 1 0-5.334" />
                    </svg>
                  </a>
                  <a href="https://www.tiktok.com/@oficialdhpb" target="_blank" rel="noopener noreferrer" className="hover:text-[#82181A] transition-transform duration-300">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" className="bi bi-tiktok" viewBox="0 0 16 16">
                      <path d="M9 0h1.98c.144.715.54 1.617 1.235 2.512C12.895 3.389 13.797 4 15 4v2c-1.753 0-3.07-.814-4-1.829V11a5 5 0 1 1-5-5v2a3 3 0 1 0 3 3z" />
                    </svg>
                  </a>
                  <a href="#" className="hover:text-[#82181A] transition-transform duration-300">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" className="bi bi-youtube" viewBox="0 0 16 16">
                      <path d="M8.051 1.999h.089c.822.003 4.987.033 6.11.335a2.01 2.01 0 0 1 1.415 1.42c.101.38.172.883.22 1.402l.01.104.022.26.008.104c.065.914.073 1.77.074 1.957v.075c-.001.194-.01 1.108-.082 2.06l-.008.105-.009.104c-.05.572-.124 1.14-.235 1.558a2.01 2.01 0 0 1-1.415 1.42c-1.16.312-5.569.334-6.18.335h-.142c-.309 0-1.587-.006-2.927-.052l-.17-.006-.087-.004-.171-.007-.171-.007c-1.11-.049-2.167-.128-2.654-.26a2.01 2.01 0 0 1-1.415-1.419c-.111-.417-.185-.986-.235-1.558L.09 9.82l-.008-.104A31 31 0 0 1 0 7.68v-.123c.002-.215.01-.958.064-1.778l.007-.103.003-.052.008-.104.022-.26.01-.104c.048-.519.119-1.023.22-1.402a2.01 2.01 0 0 1 1.415-1.42c.487-.13 1.544-.21 2.654-.26l.17-.007.172-.006.086-.003.171-.007A100 100 0 0 1 7.858 2zM6.4 5.209v4.818l4.157-2.408z" />
                    </svg>
                  </a>
                </div>
              </div>

              <div className="hidden lg:block w-px h-20 bg-[#000]" />

              <div className="flex flex-col items-center gap-2">
                <span className="text-black font-semibold text-base">Realização:</span>
                <img src="/ifpb-logo.svg" alt="IFPB" className="h-10 w-auto object-contain" />
              </div>

              <div className="flex flex-col items-center gap-2">
                <span className="text-black font-semibold text-base">Apoio:</span>
                <div className="flex items-center gap-5 flex-wrap justify-center">
                  <img src="/comite-logo.svg" alt="Comitê" className="h-10 w-auto object-contain" />
                  <img src="/logo-nuhcl.svg" alt="NUHCL" className="h-10 w-auto object-contain" />
                  <img src="/logo-ufcg.svg" alt="HISTORIA-UFCG" className="h-12 w-auto object-contain" />
                  <img src="/logo-ndh.svg" alt="NDH" className="h-13 w-auto object-contain" />
                </div>
              </div>

              <div className="hidden lg:block w-px h-20 bg-[#000]" />

              <div className="flex flex-col items-center gap-2">
                <span className="text-black font-semibold text-base">Powered by:</span>
                <div className="flex items-center gap-4">
                  <img src="/logo-site-dhpb-kodeo.svg" alt="Kodeo" className="h-10 w-auto object-contain" />
                  <img src="/comite-logo.svg" alt="Comitê" className="h-10 w-auto object-contain" />
                </div>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}

export default Page
