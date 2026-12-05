import { agruparPorSala } from './salasFinal.js'

function texto(valor) {
  return String(valor ?? '').replace(/\s+/g, ' ').trim()
}

function fichaDe(portfolio) {
  const p = portfolio && typeof portfolio === 'object' && !Array.isArray(portfolio) ? portfolio : {}
  return {
    artista: texto(p.nomeArtista),
    obra2: texto(p.tituloObra2) || texto(p.link2),
    obra3: texto(p.tituloObra3) || texto(p.link3),
  }
}

function vazia(ficha) {
  return !ficha.artista && !ficha.obra2 && !ficha.obra3
}

function assinatura(ficha) {
  return `${ficha.artista}\0${ficha.obra2}\0${ficha.obra3}`
}

/** Entrega do portfólio usada na correção da final. Fontes iguais contam uma vez. */
export function levantamentoPortfolio(eq) {
  const fontes = []
  const respostas = eq?.respostas
  if (respostas && typeof respostas === 'object' && !Array.isArray(respostas)) {
    for (const [chave, valor] of Object.entries(respostas)) {
      if (!valor || typeof valor !== 'object' || Array.isArray(valor)) continue
      const ficha = fichaDe(valor.portfolio)
      if (vazia(ficha)) continue
      fontes.push({ chave, status: texto(valor.status), ficha })
    }
  }
  const raiz = fichaDe(eq?.portfolio)
  if (!vazia(raiz)) fontes.push({ chave: 'equipe.portfolio', status: '', ficha: raiz })

  const unicas = []
  for (const fonte of fontes) {
    if (!unicas.some((item) => assinatura(item.ficha) === assinatura(fonte.ficha))) unicas.push(fonte)
  }
  const preferida = unicas.find((item) => item.status === 'entregue' && item.chave.startsWith('tarefa_'))
    || unicas.find((item) => item.chave.startsWith('tarefa_'))
    || unicas[0]
    || null
  return {
    ficha: preferida?.ficha || { artista: '', obra2: '', obra3: '' },
    status: preferida?.status || '',
    divergente: unicas.length > 1,
    fontes: unicas,
  }
}

function esc(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function celula(valor) {
  return esc(valor) || '—'
}

export function htmlLevantamentoPortfolio(equipes) {
  const blocos = agruparPorSala(equipes)
  const secoes = blocos.map((bloco) => {
    const titulo = bloco.numero ? `Sala ${bloco.numero}` : 'Sem sala'
    const linhas = bloco.equipes.map((eq) => {
      const lev = levantamentoPortfolio(eq)
      const aviso = lev.divergente
        ? `<div class="aviso">Fontes diferentes: ${esc(lev.fontes.map((f) => f.chave).join(', '))}</div>`
        : (!lev.status ? '' : lev.status !== 'entregue' ? `<div class="aviso">${esc(lev.status)}</div>` : '')
      return `<tr>
<td>${celula(eq.nome)}</td>
<td class="id">${esc(eq.id)}</td>
<td>${celula(lev.ficha.artista)}${aviso}</td>
<td>${celula(lev.ficha.obra2)}</td>
<td>${celula(lev.ficha.obra3)}</td>
<td class="nota"><input type="text" inputmode="decimal" aria-label="Nota de ${esc(eq.nome || eq.id)}"></td>
</tr>`
    }).join('\n')
    return `<h2>${titulo}</h2>
<table>
<thead><tr><th>Equipe</th><th>ID</th><th>Artista</th><th>Obra representativa</th><th>Obra sob análise</th><th>Nota</th></tr></thead>
<tbody>
${linhas}
</tbody>
</table>`
  }).join('\n')
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<title>Portfólios das finalistas</title>
<style>
  body { font-family: sans-serif; margin: 32px; color: #111; }
  h1 { color: #82181A; font-size: 22px; margin: 0; }
  h2 { color: #82181A; font-size: 18px; margin: 28px 0 0; }
  p { margin: 8px 0 0; max-width: 70rem; }
  table { border-collapse: collapse; width: 100%; margin-top: 8px; }
  th, td { border: 1px solid #ccc; padding: 8px 10px; text-align: left; vertical-align: top; }
  th { background: #82181A; color: #fff; }
  td.id { font-family: ui-monospace, monospace; font-size: 12px; }
  td.nota { width: 5.5rem; }
  td.nota input { width: 100%; box-sizing: border-box; border: 0; font: inherit; padding: 4px 2px; background: transparent; }
  .aviso { margin-top: 6px; color: #82181A; font-size: 12px; font-weight: 700; }
  @media print { td.nota input { border-bottom: 1px solid #999; } }
</style>
</head>
<body>
<h1>Portfólios das equipes finalistas</h1>
<p>Artista e obras saem da entrega do portfólio. Obra representativa é o título da seção 2. Obra sob análise é o título da seção 3. Coluna Nota: cada professor preenche a sua. Dentro de cada sala, as equipes estão em ordem alfabética.</p>
${secoes}
</body>
</html>`
}
