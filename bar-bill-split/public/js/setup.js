'use strict';

const app = document.getElementById('app');
let estadoAtual = null;

function renderFormCriacao() {
  app.innerHTML = '';

  const cardapioRows = [];
  const comandaRows = [];

  const card = Comum.el('div', { class: 'card' },
    Comum.el('h2', {}, 'Criar mesa'),
    Comum.el('p', { class: 'dim' }, 'Cadastre o cardápio, a taxa de serviço e os nomes das comandas para começar.'),

    Comum.el('label', {}, 'Taxa de serviço (%)'),
    (() => { const i = Comum.el('input', { type: 'number', id: 'taxaServico', min: '0', step: '0.1', value: '10' }); return i; })(),

    Comum.el('h3', { class: 'espaco-topo' }, 'Cardápio'),
    Comum.el('div', { id: 'lista-cardapio' }),
    Comum.el('button', { class: 'secundario pequeno', onclick: () => adicionarLinhaCardapio() }, '+ item do cardápio'),

    Comum.el('h3', { class: 'espaco-topo' }, 'Comandas (nomes das pessoas)'),
    Comum.el('div', { id: 'lista-comandas-form' }),
    Comum.el('button', { class: 'secundario pequeno', onclick: () => adicionarLinhaComanda() }, '+ comanda'),

    Comum.el('div', { class: 'espaco-topo' },
      Comum.el('button', { id: 'btn-criar-mesa', onclick: criarMesa }, 'Criar mesa')
    )
  );
  app.append(card);

  function adicionarLinhaCardapio(nome = '', valor = '') {
    const wrap = document.getElementById('lista-cardapio');
    const linha = Comum.el('div', { class: 'linha espaco-topo' });
    const nomeInput = Comum.el('input', { type: 'text', placeholder: 'Prato (ex: Cerveja 600ml)', value: nome });
    const valorInput = Comum.el('input', { type: 'number', placeholder: 'Valor', min: '0', step: '0.01', value: valor });
    const remover = Comum.el('button', { class: 'secundario pequeno', onclick: () => linha.remove() }, '✕');
    linha.append(nomeInput, valorInput, remover);
    cardapioRows.push({ linha, nomeInput, valorInput });
    wrap.append(linha);
  }

  function adicionarLinhaComanda(nome = '') {
    const wrap = document.getElementById('lista-comandas-form');
    const linha = Comum.el('div', { class: 'linha espaco-topo' });
    const nomeInput = Comum.el('input', { type: 'text', placeholder: 'Nome da pessoa', value: nome });
    const remover = Comum.el('button', { class: 'secundario pequeno', onclick: () => linha.remove() }, '✕');
    linha.append(nomeInput, remover);
    comandaRows.push({ linha, nomeInput });
    wrap.append(linha);
  }

  adicionarLinhaCardapio();
  adicionarLinhaCardapio();
  adicionarLinhaComanda();
  adicionarLinhaComanda();

  async function criarMesa() {
    const taxaServico = Number(document.getElementById('taxaServico').value);
    const cardapio = cardapioRows
      .filter((r) => r.linha.isConnected && r.nomeInput.value.trim() && Number(r.valorInput.value) > 0)
      .map((r) => ({ nome: r.nomeInput.value.trim(), valor: Number(r.valorInput.value) }));
    const comandas = comandaRows
      .filter((r) => r.linha.isConnected && r.nomeInput.value.trim())
      .map((r) => ({ nome: r.nomeInput.value.trim() }));

    const btn = document.getElementById('btn-criar-mesa');
    btn.disabled = true;
    try {
      await Comum.apiPost('/api/mesa', { taxaServico, cardapio, comandas });
      Comum.toast('Mesa criada!', 'sucesso');
    } catch (err) {
      Comum.toast(err.message, 'erro');
    } finally {
      btn.disabled = false;
    }
  }
}

function renderMesaAtiva(payload) {
  app.innerHTML = '';
  const { mesa } = payload;

  const qr = Comum.el('div', { class: 'card qr-wrap' },
    Comum.el('h2', {}, 'Convide a mesa'),
    Comum.el('img', { src: '/api/qrcode.png', alt: 'QR code de acesso' }),
    Comum.el('div', { id: 'url-acesso', class: 'url-grande' }, 'carregando…'),
    Comum.el('p', { class: 'dim' }, 'Cada pessoa acessa essa URL pelo próprio celular para escolher/criar sua comanda.')
  );
  app.append(qr);

  Comum.apiGet('/api/info').then((info) => {
    document.getElementById('url-acesso').textContent = info.url;
  });

  const infoCard = Comum.el('div', { class: 'card' },
    Comum.el('h2', {}, 'Taxa de serviço'),
    Comum.el('p', { class: 'valor grande' }, `${mesa.taxaServico}%`)
  );
  app.append(infoCard);

  const cardapioCard = Comum.el('div', { class: 'card' },
    Comum.el('h2', {}, 'Cardápio'),
    Comum.el('div', { id: 'lista-cardapio-atual' },
      mesa.cardapio.length
        ? mesa.cardapio.map((i) => Comum.el('div', { class: 'lista-linha' },
            Comum.el('span', {}, i.nome),
            Comum.el('span', { class: 'valor' }, Comum.formatBRL(i.valor))
          ))
        : Comum.el('p', { class: 'vazio' }, 'Nenhum item ainda.')
    ),
    Comum.el('h3', { class: 'espaco-topo' }, 'Adicionar prato'),
    Comum.el('div', { class: 'linha' },
      Comum.el('input', { type: 'text', id: 'novo-prato-nome', placeholder: 'Nome do prato' }),
      Comum.el('input', { type: 'number', id: 'novo-prato-valor', placeholder: 'Valor', min: '0', step: '0.01' })
    ),
    Comum.el('button', { class: 'secundario espaco-topo', onclick: adicionarPrato }, 'Adicionar ao cardápio')
  );
  app.append(cardapioCard);

  const comandasCard = Comum.el('div', { class: 'card' },
    Comum.el('h2', {}, 'Comandas'),
    Comum.el('div', {},
      mesa.comandas.filter((c) => !c.especial).length
        ? mesa.comandas.filter((c) => !c.especial).map((c) => Comum.el('div', { class: 'lista-linha' },
            Comum.el('span', {}, c.nome),
            Comum.el('span', { class: `badge ${c.fechada ? 'fechada' : 'aberta'}` }, c.fechada ? 'fechada' : 'aberta')
          ))
        : Comum.el('p', { class: 'vazio' }, 'Nenhuma comanda ainda.')
    ),
    Comum.el('a', { href: '/comandas.html' }, Comum.el('button', { class: 'secundario espaco-topo' }, 'Gerenciar comandas →'))
  );
  app.append(comandasCard);

  const perigo = Comum.el('div', { class: 'card' },
    Comum.el('h2', {}, 'Nova mesa'),
    Comum.el('p', { class: 'dim' }, 'Encerra a mesa atual e começa do zero. Todos os lançamentos e comandas serão perdidos.'),
    Comum.el('button', { class: 'perigo', onclick: confirmarNovaMesa }, 'Iniciar nova mesa')
  );
  app.append(perigo);

  async function adicionarPrato() {
    const nome = document.getElementById('novo-prato-nome').value.trim();
    const valor = Number(document.getElementById('novo-prato-valor').value);
    if (!nome || !(valor > 0)) return Comum.toast('Informe nome e valor válidos.', 'erro');
    try {
      await Comum.apiPost('/api/cardapio', { nome, valor });
      Comum.toast('Prato adicionado!', 'sucesso');
    } catch (err) {
      Comum.toast(err.message, 'erro');
    }
  }

  function confirmarNovaMesa() {
    if (confirm('Tem certeza? Isso vai apagar a mesa atual e todos os lançamentos.')) {
      renderFormCriacao();
    }
  }
}

Comum.conectarWS((payload) => {
  estadoAtual = payload;
  if (!payload.mesa) renderFormCriacao();
  else renderMesaAtiva(payload);
});
