// Chave da Questão 1 da prova final (spec 065). SÓ SERVIDOR: importar apenas de
// `src/app/api/correcao-final/*`. No bundle do cliente o gabarito vazaria antes da prova.
// Foto e nome do mesmo artista têm códigos diferentes: o par só existe aqui.

import { verificarTokenFirebase } from '@/lib/support/server/verify-token'

const LIBERA_EM = Date.parse(process.env.PROVA_FINAL_LIBERA_EM || '2026-12-05T12:00:00-03:00')

const A = (id, rotulo, foto, nome) => ({ id, rotulo, foto: `F-${foto}`, nome: `N-${nome}` })
const C = (id, rotulo, codigo) => ({ id, rotulo, codigo: `C-${codigo}` })

export const CHAVE = {
  artistas: [
    A('antonio-barros', 'Antônio Barros', 'NHY', '927'),
    A('chico-cesar', 'Chico César', 'XRR', 'RVK'),
    A('augusto-dos-anjos', 'Augusto dos Anjos', 'WQW', '2XV'),
    A('flavio-tavares', 'Flávio Tavares', '56S', 'GVY'),
    A('frankleyson-brasileiro', 'Frankleyson Brasileiro', 'M2R', 'Y9P'),
    A('paulo-pontes', 'Paulo Pontes', 'JAW', '8FK'),
    A('shiko', 'Shiko', '5PR', 'DPU'),
    A('aline-cardoso', 'Aline Cardoso', 'ADB', '6Y3'),
    A('alice-vinagre', 'Alice Vinagre', 'VPT', 'YQ9'),
    A('amelinha-theorga', 'Amelinha Theorga', 'XZT', '53G'),
    A('elizabeth-marinheiro', 'Elizabeth Marinheiro', 'WZC', '5BT'),
    A('adelia-de-franca', 'Adélia de França', 'SMM', 'HYM'),
    A('catia-de-franca', 'Cátia de França', '99K', 'PM6'),
    A('marines', 'Marinês', 'N42', 'YUD'),
    A('luis-nunes', 'Luís Nunes', 'S37', 'KVY'),
    A('tomas-santa-rosa', 'Tomás Santa Rosa', 'YHC', 'EWV'),
    A('anayde-beiriz', 'Anayde Beiriz', 'G6M', 'P46'),
    A('ze-ramalho', 'Zé Ramalho', '64W', '23A'),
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
  // Lacuna → item. Fonte: gabarito1-3.jpeg. 18 artistas e 10 conceitos:
  // 9 artistas + 7 conceitos no texto, 9 artistas + 3 conceitos no anexo (12 caixas, todas ocupadas).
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
