'use client'

import { useEffect, useState } from 'react'
import { Poppins } from 'next/font/google'

const poppins = Poppins({ subsets: ['latin'], weight: ['400', '600', '700'] })

const KEY = 'prova-visual-porta'
const SENHA = 'glaydsomelhor01@'

export default function PortaoProva({ children }) {
  const [pronto, setPronto] = useState(false)
  const [ok, setOk] = useState(false)
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState(false)

  useEffect(() => {
    try {
      setOk(localStorage.getItem(KEY) === '1')
    } catch { /* */ }
    setPronto(true)
  }, [])

  function entrar(e) {
    e.preventDefault()
    if (senha !== SENHA) {
      setErro(true)
      return
    }
    try {
      localStorage.setItem(KEY, '1')
    } catch { /* */ }
    setOk(true)
    setErro(false)
  }

  if (!pronto) {
    return <p className={`${poppins.className} p-8 text-neutral-400`}>Carregando…</p>
  }

  if (!ok) {
    return (
      <div className={`${poppins.className} min-h-screen bg-[#111] text-white flex items-center justify-center p-4`}>
        <form onSubmit={entrar} className="w-full max-w-sm space-y-4 border border-[#333] bg-[#1a1a1a] p-6">
          <h1 className="text-lg font-bold uppercase">Prova visual</h1>
          <p className="text-xs text-neutral-400">Digite a senha para entrar. Fica salva neste navegador.</p>
          <label className="block text-xs uppercase text-neutral-500">Senha</label>
          <input
            type="password"
            autoFocus
            value={senha}
            onChange={(e) => { setSenha(e.target.value); setErro(false) }}
            className="w-full bg-[#242424] border border-[#444] px-3 py-2 text-sm"
          />
          {erro && <p className="text-sm text-red-300">Senha incorreta.</p>}
          <button
            type="submit"
            className="w-full px-3 py-2 text-xs font-bold uppercase bg-[#82181A] border border-[#540f11] hover:bg-[#631214] cursor-pointer"
          >
            Entrar
          </button>
        </form>
      </div>
    )
  }

  return children
}
