import { NextResponse } from 'next/server'
import { chaveOk } from '@/lib/scansFinal'
import { listarFinalistas } from '@/lib/scansFinalServidor'

export async function GET(req) {
  if (!chaveOk(req.headers.get('x-api-key'), process.env.SCAN_INGEST_KEY || '')) {
    return NextResponse.json({ erro: 'Não autorizado.' }, { status: 401 })
  }
  try {
    const equipes = await listarFinalistas()
    return NextResponse.json({ equipes })
  } catch (err) {
    console.error('[scans] equipes', err)
    return NextResponse.json({ erro: 'Falha ao listar as equipes finalistas.' }, { status: 502 })
  }
}
