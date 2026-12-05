import { NextResponse } from 'next/server'
import { autorizar } from '../chave.js'
import { professorFinal } from '@/lib/bancaFinal'
import { getAccessToken } from '@/lib/admin/main-auth-rest'
import { listarFinalistas } from '@/lib/scansFinalServidor'

function texto(valor) {
  return String(valor?.stringValue ?? '')
}

async function lerUsuario(uid) {
  const { token, projectId } = await getAccessToken()
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${encodeURIComponent(uid)}`
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } })
  if (!res.ok) return { nome: '', email: '' }
  const doc = await res.json()
  const f = doc.fields || {}
  return { nome: texto(f.nomeCompleto) || texto(f.nome), email: texto(f.email) }
}

async function listarTerceiras(professorId) {
  const { token, projectId } = await getAccessToken()
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/correcoes/final:runQuery`
  const res = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'vereditos' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'terceira' },
            op: 'EQUAL',
            value: { stringValue: professorId },
          },
        },
        limit: 100,
      },
    }),
  })
  if (!res.ok) return []
  const linhas = await res.json()
  return (Array.isArray(linhas) ? linhas : [])
    .filter((linha) => linha?.document && texto(linha.document.fields?.status) === 'aguardando-terceira')
    .map((linha) => {
      const id = String(linha.document.name || '').split('/').pop()
      const sala = linha.document.fields?.sala
      const numero = sala?.integerValue != null ? Number(sala.integerValue) : Number(sala?.doubleValue || 0)
      return { id, sala: numero }
    })
    .filter((item) => item.id)
}

export async function GET(req) {
  const auth = await autorizar(req)
  if (auth.erro) return NextResponse.json({ erro: auth.erro }, { status: auth.status })

  try {
    const usuario = await lerUsuario(auth.uid)
    const professor = professorFinal(usuario.nome, usuario.email)
    if (!professor) return NextResponse.json({ erro: 'Esta conta não é dos 6 professores da final.' }, { status: 403 })
    const finais = await listarFinalistas()
    const equipes = finais
      .filter((eq) => professor.salas.includes(Number(eq.sala)))
      .map((eq) => ({ id: eq.id, nome: eq.nome, sala: Number(eq.sala) }))
      .sort((a, b) => a.sala - b.sala || a.nome.localeCompare(b.nome, 'pt'))
    const terceiras = await listarTerceiras(professor.id)
    return NextResponse.json({ salas: professor.salas, equipes, terceiras })
  } catch (err) {
    console.error('[correcao-final/fila]', err)
    return NextResponse.json({ erro: 'Não foi possível montar a fila.' }, { status: 502 })
  }
}
