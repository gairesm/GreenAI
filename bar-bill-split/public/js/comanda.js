'use strict';

const app = document.getElementById('app');

function comandaIdAtual() {
  return Comum.param('id') || Comum.minhaComandaId();
}

function itensDaComanda(mesa, comandaId) {
  const linhas = [];
  for (const item of mesa.itens) {
    const cardapioItem = mesa.cardapio.find((c) => c.id === item.itemCardapioId);
    const nome = cardapioItem ? cardapioItem.nome : '(prato removido)';
    if (item.tipo === 'individual' && item.comandaId === comandaId) {
      linhas.push({ nome, valor: item.valorTotal, detalhe: 'individual' });
    } else if (item.tipo === 'compartilhado' && item.valorPorComanda[comandaId]) {
      const n = item.comandasCompartilhadas.length;
      linhas.push({ nome, valor: item.valorPorComanda[comandaId], detalhe: `dividido entre ${n} pessoa(s)` });
    }
  }
  return linhas;
}

function render(payload) {
  app.innerHTML = '';
  const { mesa, resumo } = payload;

  if (!mesa) {
    app.append(Comum.el('div', { class: 'card' },
      Comum.el('p', { class: 'vazio' }, 'Nenhuma mesa criada ainda.'),
      Comum.el('a', { href: '/' }, Comum.el('button', {}, 'Ir para o setup'))
    ));
    return;
  }

  const comandas = mesa.comandas.filter((c) => !c.especial);
  const id = comandaIdAtual();
  const comanda = comandas.find((c) => c.id === id);

  const seletor = Comum.el('select', { id: 'seletor-comanda' },
    Comum.el('option', { value: '' }, '— escolher comanda —'),
    comandas.map((c) => Comum.el('option', { value: c.id, ...(c.id === id ? { selected: 'selected' } : {}) }, c.nome))
  );
  seletor.addEventListener('change', () => {
    if (seletor.value) location.href = `/comanda.html?id=${seletor.value}`;
  });
  app.append(Comum.el('div', { class: 'card' },
    Comum.el('label', {}, 'Ver comanda de'),
    seletor
  ));

  if (!comanda) {
    app.append(Comum.el('div', { class: 'card' }, Comum.el('p', { class: 'vazio' }, 'Escolha uma comanda acima.')));
    return;
  }

  const r = resumo[comanda.id];
  const linhas = itensDaComanda(mesa, comanda.id);

  app.append(Comum.el('div', { class: 'card' },
    Comum.el('h2', {}, comanda.nome, ' ', Comum.el('span', { class: `badge ${comanda.fechada ? 'fechada' : 'aberta'}` }, comanda.fechada ? 'fechada' : 'aberta')),
    Comum.el('div', { id: 'lista-itens' },
      linhas.length
        ? linhas.map((l) => Comum.el('div', { class: 'lista-linha' },
            Comum.el('span', {}, l.nome, Comum.el('div', { class: 'item-detalhe' }, l.detalhe)),
            Comum.el('span', { class: 'valor' }, Comum.formatBRL(l.valor))
          ))
        : Comum.el('p', { class: 'vazio' }, 'Nenhum item lançado ainda.')
    ),
    Comum.el('div', { class: 'espaco-topo' },
      Comum.el('div', { class: 'resumo-linha' }, Comum.el('span', {}, 'Subtotal'), Comum.el('span', { class: 'valor' }, Comum.formatBRL(r.subtotal))),
      Comum.el('div', { class: 'resumo-linha' }, Comum.el('span', {}, `Taxa de serviço (${mesa.taxaServico}%)`), Comum.el('span', { class: 'valor' }, Comum.formatBRL(r.taxa))),
      Comum.el('div', { class: 'resumo-linha total' }, Comum.el('span', {}, 'Total a pagar'), Comum.el('span', { class: 'valor' }, Comum.formatBRL(r.total)))
    ),
    Comum.el('a', { href: `/fechar.html?id=${comanda.id}`, class: 'espaco-topo', style: 'display:block' },
      Comum.el('button', { class: comanda.fechada ? 'secundario' : 'sucesso' }, comanda.fechada ? 'Ver fechamento / reabrir' : 'Fechar comanda')
    )
  ));
}

Comum.conectarWS(render);
