'use client'

import React from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { Poppins } from 'next/font/google'
import { useAuth } from '@/context/AuthContext'
import { useRouter } from 'next/navigation'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'] })

export default function Page() {
  const { authUser, userData } = useAuth()
  const router = useRouter()

  const handleGoToHome = () => {
    if (userData?.tipo === 'professor') {
      router.push('/home-professor')
    } else {
      router.push('/home')
    }
  }

  return (
    <div className={poppins.className}>
      <div className='w-full min-h-screen bg-[#fff] text-[#000] flex flex-col'>
        <header className='flex flex-col lg:flex-row justify-around items-center pt-5 pb-5 gap-6 px-4'>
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
              <li className='hover:text-[#82181A] hover:underline transition-colors'><Link href="/contato">Contato</Link></li>
              <li className='hover:text-[#82181A] hover:underline transition-colors'><Link href="/provas-antigas">Provas Antigas</Link></li>
              <li className='hover:text-[#82181A] hover:underline transition-colors'><Link href="/biblioteca">Biblioteca</Link></li>
              <li className='hover:text-[#82181A] hover:underline transition-colors'><a href="/calendario">Calendário</a></li>
              <li className='hover:text-[#82181A] hover:underline transition-colors'><Link href="/regulamento">Regulamento</Link></li>
              <li className='hover:text-[#82181A] hover:underline transition-colors'><Link href="/sistema-de-pontuacao">Sistema de pontuação</Link></li>
            </ul>
          </nav>

          <div className='flex flex-col sm:flex-row items-center gap-5'>
            <div className='flex gap-4'>
              <div className='cursor-pointer hover:text-[#82181A] transition-colors'>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-instagram" viewBox="0 0 16 16">
                  <path d="M8 0C5.829 0 5.556.01 4.703.048 3.85.088 3.269.222 2.76.42a3.9 3.9 0 0 0-1.417.923A3.9 3.9 0 0 0 .42 2.76C.222 3.268.087 3.85.048 4.7.01 5.555 0 5.827 0 8.001c0 2.172.01 2.444.048 3.297.04.852.174 1.433.372 1.942.205.526.478.972.923 1.417.444.445.89.719 1.416.923.51.198 1.09.333 1.942.372C5.555 15.99 5.827 16 8 16s2.444-.01 3.298-.048c.851-.04 1.434-.174 1.943-.372a3.9 3.9 0 0 0 1.416-.923c.445-.445.718-.891.923-1.417.197-.509.332-1.09.372-1.942C15.99 10.445 16 10.173 16 8s-.01-2.445-.048-3.299c-.04-.851-.175-1.433-.372-1.941a3.9 3.9 0 0 0-.923-1.417A3.9 3.9 0 0 0 13.24.42c-.51-.198-1.092-.333-1.943-.372C10.443.01 10.172 0 7.998 0zm-.717 1.442h.718c2.136 0 2.389.007 3.232.046.78.035 1.204.166 1.486.275.373.145.64.319.92.599s.453.546.598.92c.11.281.24.705.275 1.485.039.843.047 1.096.047 3.231s-.008 2.389-.047 3.232c-.035.78-.166 1.203-.275 1.485a2.5 2.5 0 0 1-.599.919c-.28.28-.546.453-.92.598-.28.11-.704.24-1.485.276-.843.038-1.096.047-3.232.047s-2.39-.009-3.233-.047c-.78-.036-1.203-.166-1.485-.276a2.5 2.5 0 0 1-.92-.598 2.5 2.5 0 0 1-.6-.92c-.109-.281-.24-.705-.275-1.485-.038-.843-.046-1.096-.046-3.233s.008-2.388.046-3.231c.036-.78.166-1.204.276-1.486.145-.373.319-.64.599-.92s.546-.453.92-.598c.282-.11.705-.24 1.485-.276.738-.034 1.024-.044 2.515-.045zm4.988 1.328a.96.96 0 1 0 0 1.92.96.96 0 0 0 0-1.92m-4.27 1.122a4.109 4.109 0 1 0 0 8.217 4.109 4.109 0 0 0 0-8.217m0 1.441a2.667 2.667 0 1 1 0 5.334 2.667 2.667 0 0 1 0-5.334" />
                </svg>
              </div>
              <div className='cursor-pointer hover:text-[#82181A] transition-colors'>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-tiktok" viewBox="0 0 16 16">
                  <path d="M9 0h1.98c.144.715.54 1.617 1.235 2.512C12.895 3.389 13.797 4 15 4v2c-1.753 0-3.07-.814-4-1.829V11a5 5 0 1 1-5-5v2a3 3 0 1 0 3 3z" />
                </svg>
              </div>
              <div className='cursor-pointer hover:text-[#82181A] transition-colors'>
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" className="bi bi-youtube" viewBox="0 0 16 16">
                  <path d="M8.051 1.999h.089c.822.003 4.987.033 6.11.335a2.01 2.01 0 0 1 1.415 1.42c.101.38.172.883.22 1.402l.01.104.022.26.008.104c.065.914.073 1.77.074 1.957v.075c-.001.194-.01 1.108-.082 2.06l-.008.105-.009.104c-.05.572-.124 1.14-.235 1.558a2.01 2.01 0 0 1-1.415 1.42c-1.16.312-5.569.334-6.18.335h-.142c-.309 0-1.587-.006-2.927-.052l-.17-.006-.087-.004-.171-.007-.171-.007c-1.11-.049-2.167-.128-2.654-.26a2.01 2.01 0 0 1-1.415-1.419c-.111-.417-.185-.986-.235-1.558L.09 9.82l-.008-.104A31 31 0 0 1 0 7.68v-.123c.002-.215.01-.958.064-1.778l.007-.103.003-.052.008-.104.022-.26.01-.104c.048-.519.119-1.023.22-1.402a2.01 2.01 0 0 1 1.415-1.42c.487-.13 1.544-.21 2.654-.26l.17-.007.172-.006.086-.003.171-.007A100 100 0 0 1 7.858 2zM6.4 5.209v4.818l4.157-2.408z" />
                </svg>
              </div>
            </div>

            {authUser ? (
              <button
                onClick={handleGoToHome}
                className='border-[#82181A] border-[3px] text-[#82181A] font-medium px-6 py-2 hover:bg-[#82181A] hover:text-[#fff] transition-colors cursor-pointer whitespace-nowrap'
              >
                Ir para home
              </button>
            ) : (
              <button className='border-[#82181A] border-[3px] text-[#82181A] font-medium px-6 py-2 hover:bg-[#82181A] hover:text-[#fff] transition-colors cursor-pointer whitespace-nowrap'>
                <a href="/login">Login & Cadastro</a>
              </button>
            )}
          </div>
        </header>

        <main className='flex-1' style={{ backgroundImage: 'url(/bg-dhpb.svg)' }}>
          <section className='max-w-7xl mx-auto py-16 px-6'>
            <h1 className='text-white font-bold text-4xl'>Provas Antigas</h1>
            <p className='text-white/80 text-lg mt-4 max-w-2xl'>Cadernos de questões e gabaritos das edições anteriores do DHPB.</p>

            <div className='mt-10 space-y-10'>
              <div>
                <h2 className='text-white text-xl font-semibold mb-4'>1° Desafio em História da Paraíba</h2>
                <div className='flex flex-col sm:flex-row gap-4'>
                  <a href="https://drive.google.com/file/d/12vrb-747-UbFDe3xq3vu2KFFsbAErdvk/view" target="_blank" rel="noopener noreferrer"
                    className='bg-[#82181A] text-white px-8 py-4 rounded-xl text-center font-bold hover:bg-[#631214] transition-colors'>Caderno de questões</a>
                  <a href="https://drive.google.com/file/d/197effPnxhQoO5Q8QEquObx-_zmvZSuA_/view" target="_blank" rel="noopener noreferrer"
                    className='bg-[#82181A] text-white px-8 py-4 rounded-xl text-center font-bold hover:bg-[#631214] transition-colors'>Gabarito</a>
                </div>
              </div>
              <div>
                <h2 className='text-white text-xl font-semibold mb-4'>2° Desafio em História da Paraíba</h2>
                <div className='flex flex-col sm:flex-row gap-4 flex-wrap'>
                  <a href="https://drive.google.com/file/d/1Hiq7FIKJxnw9WOVAb5zr8YiC9Kd5KDsp/view" target="_blank" rel="noopener noreferrer"
                    className='bg-[#82181A] text-white px-8 py-4 rounded-xl text-center font-bold hover:bg-[#631214] transition-colors'>Caderno de questões — Fase 1</a>
                  <a href="https://drive.google.com/file/d/1hHfN8cIM5oYBxnFHrkJtyts9ew5yL9ZD/view" target="_blank" rel="noopener noreferrer"
                    className='bg-[#82181A] text-white px-8 py-4 rounded-xl text-center font-bold hover:bg-[#631214] transition-colors'>Caderno de questões — Fase 2</a>
                  <a href="https://drive.google.com/file/d/1mr6QXyhEynVcr4JjnaU5VyJMXoeqxqD-/view" target="_blank" rel="noopener noreferrer"
                    className='bg-[#82181A] text-white px-8 py-4 rounded-xl text-center font-bold hover:bg-[#631214] transition-colors'>Gabarito</a>
                  <a href="https://drive.google.com/file/d/183cCTdxK1OP_YwmuGctFKeh07TCDzXp-/view" target="_blank" rel="noopener noreferrer"
                    className='bg-[#82181A] text-white px-8 py-4 rounded-xl text-center font-bold hover:bg-[#631214] transition-colors'>Prova Final</a>
                </div>
              </div>
              <div>
                <h2 className='text-white text-xl font-semibold mb-4'>3° Desafio em História da Paraíba</h2>
                <div className='flex flex-col sm:flex-row gap-4 flex-wrap'>
                  <a href="https://drive.google.com/file/d/1xX6OTL_2VlhiaBvovqHWIQXzN0lV2E5x/view" target="_blank" rel="noopener noreferrer"
                    className='bg-[#82181A] text-white px-8 py-4 rounded-xl text-center font-bold hover:bg-[#631214] transition-colors'>Caderno de questões — Fase 1</a>
                  <a href="https://drive.google.com/file/d/1J2waav0AfyBQcJaxJIc9t8jYBsk02SN3/view" target="_blank" rel="noopener noreferrer"
                    className='bg-[#82181A] text-white px-8 py-4 rounded-xl text-center font-bold hover:bg-[#631214] transition-colors'>Caderno de questões — Fase 2</a>
                  <a href="https://drive.google.com/file/d/1-59nl-L86pmKY3vxpolnlFo8OaUi7zOF/view" target="_blank" rel="noopener noreferrer"
                    className='bg-[#82181A] text-white px-8 py-4 rounded-xl text-center font-bold hover:bg-[#631214] transition-colors'>Caderno de questões — Fase 3</a>
                  <a href="https://drive.google.com/file/d/11lPyVQQQHUDVBYEyKEaYX4_052OAWeup/view" target="_blank" rel="noopener noreferrer"
                    className='bg-[#82181A] text-white px-8 py-4 rounded-xl text-center font-bold hover:bg-[#631214] transition-colors'>Prova Final</a>
                  <a href="https://drive.google.com/file/d/1fD-lonM0ks8uSPrZ87tokqmcv93HmsRp/view" target="_blank" rel="noopener noreferrer"
                    className='bg-[#82181A] text-white px-8 py-4 rounded-xl text-center font-bold hover:bg-[#631214] transition-colors'>Gabarito</a>
                  <Link href="/provas-antigas/recorte-iconografico"
                    className='bg-[#82181A] text-white px-8 py-4 rounded-xl text-center font-bold hover:bg-[#631214] transition-colors'>Recorte Iconográfico</Link>
                  <Link href="/provas-antigas/viagem-no-tempo"
                    className='bg-[#82181A] text-white px-8 py-4 rounded-xl text-center font-bold hover:bg-[#631214] transition-colors'>Viagem no Tempo</Link>
                </div>
              </div>
            </div>
          </section>
        </main>

        <footer className="w-full pt-12 md:pt-5 pb-5">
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
