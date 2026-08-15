'use strict';

const app = document.getElementById('app');

function render(payload) {
  app.innerHTML = '';
  const { mesa, resumo } = payload;
  const id = Comum.param('id') || Comum.minhaComandaId();

  if (!mesa) {
    app.append(Comum.el('div', { class: 'card' }, Comum.el('p', { class: 'vazio' }, 'Nenhuma mesa criada ainda.')));
    return;
  }
  const comanda = mesa.comandas.find((c) => c.id === id && !c.especial);
  if (!comanda) {
    app.append(Comum.el('div', { class: 'card' }, Comum.el('p', { class: 'vazio' }, 'Comanda não encontrada.'),
      Comum.el('a', { href: '/comandas.html' }, Comum.el('button', {}, 'Ver comandas'))));
    return;
  }

  const r = resumo[comanda.id];

  const card = Comum.el('div', { class: 'card' },
    Comum.el('h2', {}, comanda.nome),
    Comum.el('div', { class: 'resumo-linha' }, Comum.el('span', {}, 'Subtotal'), Comum.el('span', { class: 'valor' }, Comum.formatBRL(r.subtotal))),
    Comum.el('div', { class: 'resumo-linha' }, Comum.el('span', {}, `Taxa de serviço (${mesa.taxaServico}%)`), Comum.el('span', { class: 'valor' }, Comum.formatBRL(r.taxa))),
    Comum.el('div', { class: 'resumo-linha total' }, Comum.el('span', {}, 'Total a pagar'), Comum.el('span', { class: 'valor grande' }, Comum.formatBRL(r.total)))
  );
  app.append(card);

  if (comanda.fechada) {
    app.append(Comum.el('div', { class: 'card' },
      Comum.el('p', {}, Comum.el('span', { class: 'badge fechada' }, 'comanda fechada')),
      Comum.el('p', { class: 'dim' }, `Fechada em ${new Date(comanda.fechadaEm).toLocaleString('pt-BR')}`),
      Comum.el('button', { class: 'secundario', onclick: reabrir }, 'Reabrir comanda')
    ));
  } else {
    app.append(Comum.el('div', { class: 'card' },
      Comum.el('p', { class: 'dim' }, 'Ao fechar, essa comanda é marcada como paga e trava novos lançamentos. É possível reabrir depois, se necessário.'),
      Comum.el('button', { class: 'sucesso', onclick: fechar }, 'Confirmar fechamento')
    ));
  }

  async function fechar() {
    if (!confirm(`Confirmar fechamento de "${comanda.nome}" no valor de ${Comum.formatBRL(r.total)}?`)) return;
    try {
      await Comum.apiPost(`/api/comandas/${comanda.id}/fechar`, {});
      Comum.toast('Comanda fechada!', 'sucesso');
    } catch (err) {
      Comum.toast(err.message, 'erro');
    }
  }

  async function reabrir() {
    if (!confirm(`Reabrir a comanda "${comanda.nome}"?`)) return;
    try {
      await Comum.apiPost(`/api/comandas/${comanda.id}/reabrir`, {});
      Comum.toast('Comanda reaberta!', 'sucesso');
    } catch (err) {
      Comum.toast(err.message, 'erro');
    }
  }
}

Comum.conectarWS(render);
