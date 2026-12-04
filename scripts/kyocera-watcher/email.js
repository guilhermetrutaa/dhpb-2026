import { closeSync, createWriteStream, existsSync, openSync, readSync, renameSync, unlinkSync } from 'node:fs'
import path from 'node:path'
import { pipeline } from 'node:stream/promises'
import { ImapFlow } from 'imapflow'
import { MAX_BYTES, cabecalhoPdf, idDoAnexo, partesPdf } from './regras.js'

const ignorados = new Set()
let ocupado = false

export function emailConfigurado() {
  return !!(process.env.IMAP_HOST && process.env.IMAP_USER && process.env.IMAP_PASS)
}

async function gravar(stream, destino) {
  const tmp = `${destino}.baixando`
  try {
    await pipeline(stream, createWriteStream(tmp))
    renameSync(tmp, destino)
  } catch (err) {
    if (existsSync(tmp)) unlinkSync(tmp)
    throw err
  }
}

function comecaPdf(arquivo) {
  const head = Buffer.alloc(5)
  const fd = openSync(arquivo, 'r')
  try { readSync(fd, head, 0, 5, 0) } finally { closeSync(fd) }
  return cabecalhoPdf(head)
}

async function baixarUm(client, uid, entrada, assunto) {
  const msg = await client.fetchOne(uid, { bodyStructure: true }, { uid: true })
  const partes = partesPdf(msg.bodyStructure).filter((p) => idDoAnexo(p.nome, assunto))
  if (!partes.length) {
    ignorados.add(uid)
    return
  }
  const falhas = path.join(path.dirname(entrada), 'falhas')
  let prontos = 0
  for (const parte of partes) {
    const id = idDoAnexo(parte.nome, assunto)
    const destino = path.join(entrada, `${id}.pdf`)
    if (existsSync(destino) || existsSync(path.join(falhas, `${id}.pdf`))) {
      prontos += 1
      continue
    }
    if (parte.size > MAX_BYTES) {
      console.error('[email]', id, 'maior que 10 MB, deixado no e-mail')
      ignorados.add(uid)
      return
    }
    const { content } = await client.download(uid, parte.part, { uid: true })
    await gravar(content, destino)
    if (!comecaPdf(destino)) {
      const falha = path.join(falhas, `${id}.pdf`)
      renameSync(destino, existsSync(falha) ? path.join(falhas, `${Date.now()}-${id}.pdf`) : falha)
      console.error('[email]', id, 'anexo sem %PDF-, foi para falhas')
    } else {
      console.log('[email]', id, 'na pasta de entrada')
    }
    prontos += 1
  }
  if (prontos === partes.length) await client.messageFlagsAdd(uid, ['\\Seen'], { uid: true })
}

export async function puxarEmail(entrada) {
  if (ocupado || !emailConfigurado()) return
  ocupado = true
  const client = new ImapFlow({
    host: process.env.IMAP_HOST,
    port: Number(process.env.IMAP_PORT || 993),
    secure: true,
    auth: { user: process.env.IMAP_USER, pass: process.env.IMAP_PASS },
    logger: false,
  })
  try {
    await client.connect()
    const lock = await client.getMailboxLock('INBOX')
    try {
      const desde = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000)
      const uids = await client.search({ seen: false, since: desde }, { uid: true })
      for (const uid of uids || []) {
        if (ignorados.has(uid)) continue
        const env = await client.fetchOne(uid, { envelope: true }, { uid: true })
        await baixarUm(client, uid, entrada, env.envelope?.subject || '')
      }
    } finally {
      lock.release()
    }
    await client.logout()
  } catch (err) {
    console.error('[email]', err.message)
  } finally {
    ocupado = false
  }
}
