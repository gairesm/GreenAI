'use strict';

const app = document.getElementById('app');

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

  const minhaId = Comum.minhaComandaId();
  const comandas = mesa.comandas.filter((c) => !c.especial);

  const intro = Comum.el('div', { class: 'card' },
    Comum.el('h2', {}, 'Escolha seu nome'),
    Comum.el('p', { class: 'dim' }, 'Toque no seu nome para abrir sua comanda. Se você ainda não está na lista, crie abaixo.')
  );
  app.append(intro);

  const lista = Comum.el('div', { class: 'card' },
    comandas.length
      ? comandas.map((c) => {
          const r = resumo[c.id];
          const linha = Comum.el('div', { class: 'lista-linha', style: 'cursor:pointer' },
            Comum.el('span', {},
              c.nome,
              c.id === minhaId ? Comum.el('span', { class: 'badge' }, ' você') : ''
            ),
            Comum.el('span', {},
              Comum.el('span', { class: `badge ${c.fechada ? 'fechada' : 'aberta'}` }, c.fechada ? 'fechada' : 'aberta'),
              ' ',
              Comum.el('span', { class: 'valor' }, Comum.formatBRL(r ? r.total : 0))
            )
          );
          linha.addEventListener('click', () => entrar(c.id));
          return linha;
        })
      : Comum.el('p', { class: 'vazio' }, 'Nenhuma comanda cadastrada ainda.')
  );
  app.append(lista);

  const novo = Comum.el('div', { class: 'card' },
    Comum.el('h2', {}, 'Criar minha comanda'),
    Comum.el('div', { class: 'linha' },
      Comum.el('input', { type: 'text', id: 'novo-nome', placeholder: 'Seu nome' }),
      Comum.el('button', { onclick: criarComanda }, 'Criar')
    )
  );
  app.append(novo);

  async function criarComanda() {
    const nome = document.getElementById('novo-nome').value.trim();
    if (!nome) return Comum.toast('Digite seu nome.', 'erro');
    try {
      const comanda = await Comum.apiPost('/api/comandas', { nome });
      entrar(comanda.id);
    } catch (err) {
      Comum.toast(err.message, 'erro');
    }
  }

  function entrar(id) {
    Comum.setMinhaComandaId(id);
    location.href = `/comanda.html?id=${id}`;
  }
}

Comum.conectarWS(render);
