'use strict';

const app = document.getElementById('app');

function render(payload) {
  app.innerHTML = '';
  const { mesa, resumo, geral } = payload;

  if (!mesa) {
    app.append(Comum.el('div', { class: 'card' },
      Comum.el('p', { class: 'vazio' }, 'Nenhuma mesa criada ainda.'),
      Comum.el('a', { href: '/' }, Comum.el('button', {}, 'Ir para o setup'))
    ));
    return;
  }

  app.append(Comum.el('div', { class: 'card' },
    Comum.el('h2', {}, 'Resumo'),
    Comum.el('div', { class: 'grid-stats' },
      Comum.el('div', { class: 'stat' }, Comum.el('div', { class: 'label' }, 'Total lançado'), Comum.el('div', { class: 'num' }, Comum.formatBRL(geral.totalLancado))),
      Comum.el('div', { class: 'stat' }, Comum.el('div', { class: 'label' }, 'Já fechado'), Comum.el('div', { class: 'num' }, Comum.formatBRL(geral.totalFechado))),
      Comum.el('div', { class: 'stat' }, Comum.el('div', { class: 'label' }, 'Falta fechar'), Comum.el('div', { class: 'num' }, Comum.formatBRL(geral.totalEmAberto))),
      Comum.el('div', { class: 'stat' }, Comum.el('div', { class: 'label' }, 'Acumulado em "Restante"'), Comum.el('div', { class: 'num' }, Comum.formatBRL(geral.restante)))
    )
  ));

  const comandas = mesa.comandas.filter((c) => !c.especial);
  app.append(Comum.el('div', { class: 'card' },
    Comum.el('h2', {}, 'Comandas'),
    comandas.length
      ? comandas.map((c) => {
          const r = resumo[c.id];
          return Comum.el('div', { class: 'lista-linha' },
            Comum.el('span', {},
              c.nome,
              Comum.el('div', { class: 'item-detalhe' }, `subtotal ${Comum.formatBRL(r.subtotal)} + taxa ${Comum.formatBRL(r.taxa)}`)
            ),
            Comum.el('span', {},
              Comum.el('span', { class: `badge ${c.fechada ? 'fechada' : 'aberta'}` }, c.fechada ? 'fechada' : 'aberta'),
              ' ',
              Comum.el('span', { class: 'valor' }, Comum.formatBRL(r.total))
            )
          );
        })
      : Comum.el('p', { class: 'vazio' }, 'Nenhuma comanda cadastrada ainda.')
  ));
}

Comum.conectarWS(render);
