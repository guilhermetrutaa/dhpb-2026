// Chave da Questão 1 da prova final (spec 065). SÓ SERVIDOR: importar apenas de
// `src/app/api/correcao-final/*`. No bundle do cliente o gabarito vazaria antes da prova.
// Um adesivo por caixa: nome (N-) ou conceito (C-). Sem foto.

import { verificarTokenFirebase } from '@/lib/support/server/verify-token'

const LIBERA_EM = Date.parse(process.env.PROVA_FINAL_LIBERA_EM || '2026-12-05T12:00:00-03:00')

const A = (id, rotulo, nome) => ({ id, rotulo, nome: `N-${nome}` })
const C = (id, rotulo, codigo) => ({ id, rotulo, codigo: `C-${codigo}` })

export const CHAVE = {
  artistas: [
    A('antonio-barros', 'Antônio Barros', '927'),
    A('chico-cesar', 'Chico César', 'RVK'),
    A('augusto-dos-anjos', 'Augusto dos Anjos', '2XV'),
    A('flavio-tavares', 'Flávio Tavares', 'GVY'),
    A('frankleyson-brasileiro', 'Frankleyson Brasileiro', 'Y9P'),
    A('paulo-pontes', 'Paulo Pontes', '8FK'),
    A('shiko', 'Shiko', 'DPU'),
    A('aline-cardoso', 'Aline Cardoso', '6Y3'),
    A('alice-vinagre', 'Alice Vinagre', 'YQ9'),
    A('amelinha-theorga', 'Amelinha Theorga', '53G'),
    A('elizabeth-marinheiro', 'Elizabeth Marinheiro', '5BT'),
    A('adelia-de-franca', 'Adélia de França', 'HYM'),
    A('catia-de-franca', 'Cátia de França', 'PM6'),
    A('marines', 'Marinês', 'YUD'),
    A('luis-nunes', 'Luís Nunes', 'KVY'),
    A('tomas-santa-rosa', 'Tomás Santa Rosa', 'EWV'),
    A('anayde-beiriz', 'Anayde Beiriz', 'P46'),
    A('ze-ramalho', 'Zé Ramalho', '23A'),
  ],
  conceitos: [
    C('biografia', 'Biografia', '78G'),
    C('identidade', 'Identidade', 'FG4'),
    C('cultura', 'Cultura', 'AXB'),
    C('decolonial', 'Decolonial', '9QD'),
    C('fontes-historicas', 'Fontes Históricas', 'BZE'),
    C('invisibilidade', 'Invisibilidade', '49M'),
    C('memoria', 'Memória', 'RMC'),
    C('patrimonio', 'Patrimônio', 'NY7'),
    C('representacoes', 'Representações', '79J'),
    C('resistencia', 'Resistência', 'GPG'),
  ],
  // Lacuna → item. 18 nomes e 10 conceitos, um adesivo por caixa:
  // 9 nomes + 7 conceitos no texto, 9 nomes + 3 conceitos no anexo (12 caixas, todas ocupadas).
  gabarito: {
    1: 'cultura',
    2: 'invisibilidade',
    3: 'anayde-beiriz',
    4: 'biografia',
    5: 'marines',
    6: 'resistencia',
    7: 'antonio-barros',
    8: 'catia-de-franca',
    9: 'tomas-santa-rosa',
    10: 'luis-nunes',
    11: 'patrimonio',
    12: 'flavio-tavares',
    13: 'shiko',
    14: 'elizabeth-marinheiro',
    15: 'fontes-historicas',
    16: 'decolonial',
  },
}

/** Token Firebase do projeto principal + trava de horário. Devolve `{ erro, status }` ou `{ uid }`. */
export async function autorizar(req) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '')
  try {
    const payload = await verificarTokenFirebase(token)
    if (Date.now() < LIBERA_EM) return { erro: 'A correção só abre depois do fim da prova.', status: 403 }
    return { uid: payload.sub }
  } catch {
    return { erro: 'Sessão inválida. Entre de novo em /correcao.', status: 401 }
  }
}
