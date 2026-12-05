// Adesivo = retângulo preto. A grade de 3 colunas é o anexo (elementos não usados).
// ponytail: a primeira linha com 3+ adesivos abre o anexo e o resto da folha vai junto.
// Se essa primeira linha perder um adesivo, os dois que sobrarem caem na lacuna.

const REF = 2480

function dilatar(ink, mw, mh, raio) {
  const h = new Uint8Array(mw * mh)
  const v = new Uint8Array(mw * mh)
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      let on = 0
      for (let dx = -raio; dx <= raio && !on; dx++) {
        const xx = x + dx
        if (xx >= 0 && xx < mw && ink[y * mw + xx]) on = 1
      }
      h[y * mw + x] = on
    }
  }
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      let on = 0
      for (let dy = -raio; dy <= raio && !on; dy++) {
        const yy = y + dy
        if (yy >= 0 && yy < mh && h[yy * mw + x]) on = 1
      }
      v[y * mw + x] = on
    }
  }
  return v
}

/** `data` é RGBA. Caixas na ordem bruta, em pixels da imagem. */
export function acharAdesivosTela(data, w, h) {
  const s = w / REF
  const passo = 2
  const mw = Math.floor(w / passo)
  const mh = Math.floor(h / passo)
  const ink = new Uint8Array(mw * mh)
  const preto = (x, y) => {
    const i = (y * w + x) * 4
    return data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11 < 128
  }
  for (let y = 0; y < mh; y++) {
    for (let x = 0; x < mw; x++) {
      if (preto(Math.min(w - 1, x * passo), Math.min(h - 1, y * passo))) ink[y * mw + x] = 1
    }
  }
  const dil = dilatar(ink, mw, mh, 4)
  const visto = new Uint8Array(mw * mh)
  const caixas = []
  const pilha = []
  for (let i = 0; i < dil.length; i++) {
    if (!dil[i] || visto[i]) continue
    let x0 = mw
    let x1 = 0
    let y0 = mh
    let y1 = 0
    let area = 0
    let pretos = 0
    pilha.push(i)
    visto[i] = 1
    while (pilha.length) {
      const p = pilha.pop()
      const x = p % mw
      const y = (p - x) / mw
      area++
      if (ink[p]) pretos++
      if (x < x0) x0 = x
      if (x > x1) x1 = x
      if (y < y0) y0 = y
      if (y > y1) y1 = y
      if (x > 0 && dil[p - 1] && !visto[p - 1]) { visto[p - 1] = 1; pilha.push(p - 1) }
      if (x + 1 < mw && dil[p + 1] && !visto[p + 1]) { visto[p + 1] = 1; pilha.push(p + 1) }
      if (y > 0 && dil[p - mw] && !visto[p - mw]) { visto[p - mw] = 1; pilha.push(p - mw) }
      if (y + 1 < mh && dil[p + mw] && !visto[p + mw]) { visto[p + mw] = 1; pilha.push(p + mw) }
    }
    const bw = x1 - x0 + 1
    const bh = y1 - y0 + 1
    const fill = pretos / (bw * bh)
    const ypx = y0 * passo
    if (bw < 90 * s || bh < 22 * s || bh > 160 * s || bw / bh < 1.3 || bw / bh > 8 || fill < 0.42) continue
    if (ypx < h * 0.02 || (y1 + 1) * passo > h * 0.995) continue
    caixas.push({ x: x0 * passo, y: ypx, w: bw * passo, h: bh * passo })
  }
  return caixas
}

/** Linha com 3 colunas (ou o que vier depois dela na mesma folha) é o anexo. */
export function separarAdesivos(caixas, tolerancia = 40) {
  const linhas = []
  for (const caixa of [...caixas].sort((a, b) => a.y - b.y || a.x - b.x)) {
    const linha = linhas.find((item) => Math.abs(item.y - caixa.y) < tolerancia)
    if (linha) linha.itens.push(caixa)
    else linhas.push({ y: caixa.y, itens: [caixa] })
  }
  const lacunas = []
  const anexo = []
  let noAnexo = false
  for (const linha of linhas) {
    const itens = linha.itens.sort((a, b) => a.x - b.x)
    if (itens.length >= 3) noAnexo = true
    ;(noAnexo ? anexo : lacunas).push(...itens)
  }
  return { lacunas, anexo }
}
