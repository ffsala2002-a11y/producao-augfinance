// ============================================================
// AVISO DE BASE ATUALIZADA
// O heartbeat (a cada 30 s e ao voltar para o app) informa a data
// da última importação da loja. Se for diferente da que este
// aparelho já viu → recarrega a base e mostra o popup.
// (Primeira vez neste aparelho: só registra, sem avisar.)
// ============================================================

import { ler, gravar, CHAVES } from '../../core/storage.js';
import { ouvir } from '../../core/eventos.js';
import { carregarCatalogo, listaProdutos, garantiasSalvas } from '../produtos/catalogo.js';
import { mostrarPopupBase } from '../../ui/popupBase.js';

let processando = false;

const diferenca = (atual, antes) => (Number.isFinite(antes) ? atual - antes : null);

async function aoReceberDadosLoja({ sigla, ultima_importacao: data }) {
    if (!data || processando) return;

    const visto = ler(CHAVES.baseVista, null);
    const mesmaLoja = visto?.sigla === sigla;

    // já conhecida: só mantém os totais em dia para comparar na próxima vez
    if (mesmaLoja && visto.data === data) {
        if (listaProdutos().length) {
            gravar(CHAVES.baseVista, { ...visto, produtos: listaProdutos().length, garantias: garantiasSalvas().length });
        }
        return;
    }

    // primeira vez neste aparelho (ou outra loja): registra sem avisar
    if (!mesmaLoja || !visto?.data) {
        await registrarSemAviso(sigla, data);
        return;
    }

    processando = true;
    try {
        await carregarCatalogo();                     // traz a base nova já
        const produtos = listaProdutos().length;
        const garantias = garantiasSalvas().length;
        gravar(CHAVES.baseVista, { sigla, data, produtos, garantias });
        mostrarPopupBase({
            data,
            produtos,
            garantias,
            difProdutos: diferenca(produtos, visto.produtos),
            difGarantias: diferenca(garantias, visto.garantias),
        });
    } catch { /* sem rede / sessão inválida: tenta no próximo ciclo (a guarda trata sessão) */ }
    finally { processando = false; }
}

async function registrarSemAviso(sigla, data) {
    // espera a base inicial só se ainda não chegou, para guardar os totais
    gravar(CHAVES.baseVista, {
        sigla, data,
        produtos: listaProdutos().length || null,
        garantias: listaProdutos().length ? garantiasSalvas().length : null,
    });
}

export function iniciarAvisoBase() {
    ouvir('loja:dados', dados => { aoReceberDadosLoja(dados); });
}