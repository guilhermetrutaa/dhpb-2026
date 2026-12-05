// Só servidor: usa a service account para ler `equipes` e validar o scan.
// O watcher do pendrive chama as rotas com `x-api-key`; as rotas conferem
// finalista e sala antes de assinar ou registrar o PDF.

import { getAccessToken } from '@/lib/admin/main-auth-rest'
import { EQUIPE_EXCLUIDA_RECALC_ID } from '@/lib/recalcularPontuacao'

const documentos = (projectId) =>
  `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents`

function texto(valor) {
  return String(valor?.stringValue ?? '')
}

function numero(valor) {
  if (valor?.integerValue != null) return Number(valor.integerValue)
  if (valor?.doubleValue != null) return Number(valor.doubleValue)
  return 0
}

export function equipeDosCampos(id, fields = {}) {
  const sala = fields.salaFinal?.mapValue?.fields || {}
  return {
    id,
    nome: texto(fields.nome),
    aprovadoAte: texto(fields.aprovadoAte),
    sala: numero(sala.numero),
    grupo: texto(sala.grupo),
  }
}

export async function lerEquipe(id) {
  const { token, projectId } = await getAccessToken()
  const res = await fetch(`${documentos(projectId)}/equipes/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`firestore ${res.status}`)
  const doc = await res.json()
  return equipeDosCampos(id, doc.fields)
}

export async function listarFinalistas() {
  const { token, projectId } = await getAccessToken()
  const res = await fetch(`${documentos(projectId)}:runQuery`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'equipes' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'aprovadoAte' },
            op: 'EQUAL',
            value: { stringValue: 'fase_final' },
          },
        },
        limit: 500,
      },
    }),
  })
  if (!res.ok) throw new Error(`firestore ${res.status}`)
  const linhas = await res.json()
  return (Array.isArray(linhas) ? linhas : [])
    .filter((linha) => linha?.document)
    .map((linha) => {
      const id = String(linha.document.name || '').split('/').pop()
      return equipeDosCampos(id, linha.document.fields)
    })
    .filter((equipe) => equipe.id && equipe.id !== EQUIPE_EXCLUIDA_RECALC_ID)
}

/** Devolve a mensagem de erro, ou '' quando pode subir. */
export function validarScan(equipe, sala) {
  if (!equipe) return 'Equipe não encontrada.'
  if (equipe.id === EQUIPE_EXCLUIDA_RECALC_ID) return 'Equipe excluída da final.'
  if (equipe.aprovadoAte !== 'fase_final') return 'Equipe não é finalista.'
  if (sala != null && sala !== '') {
    const numero = Number(sala)
    if (!Number.isInteger(numero) || !equipe.sala) {
      return 'Equipe sem sala definida na final.'
    }
    if (numero !== equipe.sala) {
      return `Sala ${numero} não confere com a sala ${equipe.sala} da equipe.`
    }
  }
  return ''
}
