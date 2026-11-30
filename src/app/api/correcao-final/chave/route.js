import { NextResponse } from 'next/server'
import { CHAVE, autorizar } from '../chave.js'

export async function GET(req) {
  const auth = await autorizar(req)
  if (auth.erro) return NextResponse.json({ erro: auth.erro }, { status: auth.status })
  // Decisão de 30/11/2026: o horário não abre o gabarito. Só `PROVA_FINAL_GABARITO=1`.
  if (process.env.PROVA_FINAL_GABARITO !== '1') {
    return NextResponse.json({ erro: 'O gabarito está fechado.' }, { status: 403 })
  }
  return NextResponse.json(CHAVE, { headers: { 'Cache-Control': 'no-store' } })
}
