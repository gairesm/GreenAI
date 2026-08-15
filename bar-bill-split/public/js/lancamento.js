'use strict';

const app = document.getElementById('app');
let formConstruido = false;
let mesaCache = null;

function comandasAbertas(mesa) {
  return mesa.comandas.filter((c) => !c.especial && !c.fechada);
}

function montarForm(mesa) {
  app.innerHTML = '';

  const lancadoPorSel = Comum.el('select', { id: 'lancado-por' });
  const pratoSel = Comum.el('select', { id: 'prato-select' });
  const tipoIndividual = Comum.el('input', { type: 'radio', name: 'tipo', value: 'individual', id: 'tipo-individual', checked: 'checked' });
  const tipoCompartilhado = Comum.el('input', { type: 'radio', name: 'tipo', value: 'compartilhado', id: 'tipo-compartilhado' });
  const destinoSel = Comum.el('select', { id: 'destino-individual' });
  const checkboxesWrap = Comum.el('div', { id: 'checkboxes-compartilhado' });
  const previewWrap = Comum.el('div', { id: 'preview-divisao', class: 'card-alt espaco-topo' });

  const card = Comum.el('div', { class: 'card' },
    Comum.el('h2', {}, 'Novo lançamento'),

    Comum.el('label', {}, 'Lançado por'),
    lancadoPorSel,

    Comum.el('label', { class: 'espaco-topo' }, 'Prato'),
    pratoSel,

    Comum.el('div', { id: 'novo-prato-wrap', style: 'display:none' },
      Comum.el('label', {}, 'Nome do novo prato'),
      Comum.el('input', { type: 'text', id: 'novo-prato-nome' }),
      Comum.el('label', {}, 'Valor'),
      Comum.el('input', { type: 'number', id: 'novo-prato-valor', min: '0', step: '0.01' })
    ),
    Comum.el('button', { class: 'secundario pequeno espaco-topo', id: 'btn-toggle-novo-prato', onclick: toggleNovoPrato }, '+ novo prato'),

    Comum.el('h3', { class: 'espaco-topo' }, 'Tipo de lançamento'),
    Comum.el('div', { class: 'checkbox-linha' }, tipoIndividual, Comum.el('label', { style: 'margin:0' }, 'Individual (só na minha comanda)')),
    Comum.el('div', { class: 'checkbox-linha' }, tipoCompartilhado, Comum.el('label', { style: 'margin:0' }, 'Compartilhado (divide entre várias comandas)')),

    Comum.el('div', { id: 'bloco-individual' },
      Comum.el('label', {}, 'Comanda destino'),
      destinoSel
    ),
    Comum.el('div', { id: 'bloco-compartilhado', style: 'display:none' },
      Comum.el('label', {}, 'Quem divide esse item?'),
      checkboxesWrap
    ),

    previewWrap,

    Comum.el('button', { id: 'btn-lancar', class: 'espaco-topo', onclick: lancar }, 'Lançar item')
  );
  app.append(card);

  tipoIndividual.addEventListener('change', atualizarModoTipo);
  tipoCompartilhado.addEventListener('change', atualizarModoTipo);
  pratoSel.addEventListener('change', atualizarPreview);
  document.getElementById('novo-prato-valor')?.addEventListener('input', atualizarPreview);

  function toggleNovoPrato() {
    const wrap = document.getElementById('novo-prato-wrap');
    const visivel = wrap.style.display !== 'none';
    wrap.style.display = visivel ? 'none' : 'block';
    pratoSel.disabled = !visivel;
    document.getElementById('btn-toggle-novo-prato').textContent = visivel ? '+ novo prato' : 'usar prato do cardápio';
    atualizarPreview();
  }

  function atualizarModoTipo() {
    const individual = tipoIndividual.checked;
    document.getElementById('bloco-individual').style.display = individual ? 'block' : 'none';
    document.getElementById('bloco-compartilhado').style.display = individual ? 'none' : 'block';
    atualizarPreview();
  }

  function valorPratoAtual() {
    const usandoNovo = document.getElementById('novo-prato-wrap').style.display !== 'none';
    if (usandoNovo) return Number(document.getElementById('novo-prato-valor').value) || 0;
    const item = mesaCache.cardapio.find((i) => i.id === pratoSel.value);
    return item ? item.valor : 0;
  }

  function atualizarPreview() {
    const valor = valorPratoAtual();
    if (tipoIndividual.checked) {
      previewWrap.innerHTML = '';
      previewWrap.append(Comum.el('p', { class: 'dim' }, `Valor lançado: ${Comum.formatBRL(valor)}`));
      return;
    }
    const ids = [...checkboxesWrap.querySelectorAll('input:checked')].map((i) => i.value);
    previewWrap.innerHTML = '';
    if (ids.length === 0 || valor <= 0) {
      previewWrap.append(Comum.el('p', { class: 'dim' }, 'Selecione o prato e ao menos uma comanda.'));
      return;
    }
    const totalCents = Math.round(valor * 100);
    const perPersonCents = Math.floor(totalCents / ids.length);
    const leftoverCents = totalCents - perPersonCents * ids.length;
    previewWrap.append(
      Comum.el('p', { class: 'dim' }, `${ids.length} pessoa(s) × ${Comum.formatBRL(perPersonCents / 100)} = ${Comum.formatBRL((perPersonCents * ids.length) / 100)}`),
      leftoverCents > 0 ? Comum.el('p', { class: 'dim' }, `Sobra para "Restante": ${Comum.formatBRL(leftoverCents / 100)}`) : ''
    );
  }

  async function lancar() {
    const usandoNovo = document.getElementById('novo-prato-wrap').style.display !== 'none';
    const tipo = tipoIndividual.checked ? 'individual' : 'compartilhado';
    const body = { tipo };

    if (usandoNovo) {
      const nome = document.getElementById('novo-prato-nome').value.trim();
      const valor = Number(document.getElementById('novo-prato-valor').value);
      if (!nome || !(valor > 0)) return Comum.toast('Informe nome e valor do novo prato.', 'erro');
      body.novoItem = { nome, valor };
    } else {
      if (!pratoSel.value) return Comum.toast('Selecione um prato.', 'erro');
      body.itemCardapioId = pratoSel.value;
    }

    if (tipo === 'individual') {
      if (!destinoSel.value) return Comum.toast('Selecione a comanda destino.', 'erro');
      body.comandaId = destinoSel.value;
    } else {
      const ids = [...checkboxesWrap.querySelectorAll('input:checked')].map((i) => i.value);
      if (ids.length === 0) return Comum.toast('Selecione ao menos uma comanda.', 'erro');
      body.comandasCompartilhadas = ids;
    }

    const btn = document.getElementById('btn-lancar');
    btn.disabled = true;
    try {
      await Comum.apiPost('/api/itens', body);
      Comum.toast('Item lançado!', 'sucesso');
      document.getElementById('novo-prato-nome') && (document.getElementById('novo-prato-nome').value = '');
      document.getElementById('novo-prato-valor') && (document.getElementById('novo-prato-valor').value = '');
      atualizarPreview();
    } catch (err) {
      Comum.toast(err.message, 'erro');
    } finally {
      btn.disabled = false;
    }
  }

  formConstruido = true;
  atualizarOpcoes(mesa);
  atualizarModoTipo();
}

function atualizarOpcoes(mesa) {
  const lancadoPorSel = document.getElementById('lancado-por');
  const pratoSel = document.getElementById('prato-select');
  const destinoSel = document.getElementById('destino-individual');
  const checkboxesWrap = document.getElementById('checkboxes-compartilhado');
  if (!lancadoPorSel) return;

  const minhaId = Comum.minhaComandaId();
  const abertas = comandasAbertas(mesa);

  function preencherSelectComandas(select) {
    const atual = select.value;
    select.innerHTML = '';
    for (const c of abertas) {
      select.append(Comum.el('option', { value: c.id }, c.nome));
    }
    if ([...select.options].some((o) => o.value === atual)) select.value = atual;
    else if ([...select.options].some((o) => o.value === minhaId)) select.value = minhaId;
  }

  preencherSelectComandas(lancadoPorSel);
  preencherSelectComandas(destinoSel);

  const pratoAtual = pratoSel.value;
  pratoSel.innerHTML = '';
  pratoSel.append(Comum.el('option', { value: '' }, '— selecione —'));
  for (const item of mesa.cardapio) {
    pratoSel.append(Comum.el('option', { value: item.id }, `${item.nome} — ${Comum.formatBRL(item.valor)}`));
  }
  if ([...pratoSel.options].some((o) => o.value === pratoAtual)) pratoSel.value = pratoAtual;

  const marcados = new Set([...checkboxesWrap.querySelectorAll('input:checked')].map((i) => i.value));
  checkboxesWrap.innerHTML = '';
  for (const c of abertas) {
    const checkbox = Comum.el('input', { type: 'checkbox', value: c.id, id: `chk-${c.id}` });
    if (marcados.has(c.id) || (marcados.size === 0 && c.id === minhaId)) checkbox.checked = true;
    checkbox.addEventListener('change', () => document.getElementById('prato-select').dispatchEvent(new Event('change')));
    checkboxesWrap.append(Comum.el('div', { class: 'checkbox-linha' }, checkbox, Comum.el('label', { for: `chk-${c.id}`, style: 'margin:0' }, c.nome)));
  }
  pratoSel.dispatchEvent(new Event('change'));
}

Comum.conectarWS((payload) => {
  const { mesa } = payload;
  mesaCache = mesa;
  if (!mesa) {
    app.innerHTML = '';
    app.append(Comum.el('div', { class: 'card' },
      Comum.el('p', { class: 'vazio' }, 'Nenhuma mesa criada ainda.'),
      Comum.el('a', { href: '/' }, Comum.el('button', {}, 'Ir para o setup'))
    ));
    formConstruido = false;
    return;
  }
  if (!formConstruido) montarForm(mesa);
  else atualizarOpcoes(mesa);
});
