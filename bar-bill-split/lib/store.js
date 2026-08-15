'use strict';

const fs = require('fs');
const path = require('path');
const { randomUUID } = require('crypto');
const { RESTANTE_ID } = require('./calc');

const DATA_FILE = path.join(__dirname, '..', 'data', 'mesa.json');

let mesa = load();

function load() {
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    return null;
  }
}

function persist() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(mesa, null, 2));
}

function restanteComanda() {
  return { id: RESTANTE_ID, nome: 'Restante', fechada: false, especial: true, itensLancados: [] };
}

function criarMesa({ taxaServico, cardapio, comandas }) {
  mesa = {
    id: randomUUID(),
    taxaServico: Number(taxaServico) || 0,
    cardapio: (cardapio || []).map((i) => ({ id: randomUUID(), nome: i.nome, valor: Number(i.valor) })),
    comandas: [
      ...(comandas || []).map((c) => ({ id: randomUUID(), nome: c.nome, fechada: false, itensLancados: [] })),
      restanteComanda(),
    ],
    itens: [],
    criadaEm: new Date().toISOString(),
  };
  persist();
  return mesa;
}

function getMesa() {
  return mesa;
}

function addCardapioItem({ nome, valor }) {
  const item = { id: randomUUID(), nome, valor: Number(valor) };
  mesa.cardapio.push(item);
  persist();
  return item;
}

function addComanda({ nome }) {
  const comanda = { id: randomUUID(), nome, fechada: false, itensLancados: [] };
  mesa.comandas.push(comanda);
  persist();
  return comanda;
}

function findComanda(id) {
  return mesa.comandas.find((c) => c.id === id);
}

function addItem(item) {
  const registro = { id: randomUUID(), ...item };
  mesa.itens.push(registro);
  if (registro.tipo === 'individual') {
    findComanda(registro.comandaId).itensLancados.push(registro.id);
  } else {
    for (const cid of registro.comandasCompartilhadas) {
      const c = findComanda(cid);
      if (c) c.itensLancados.push(registro.id);
    }
  }
  persist();
  return registro;
}

function removeItem(id) {
  const idx = mesa.itens.findIndex((i) => i.id === id);
  if (idx === -1) return null;
  const [removido] = mesa.itens.splice(idx, 1);
  for (const comanda of mesa.comandas) {
    comanda.itensLancados = comanda.itensLancados.filter((iid) => iid !== id);
  }
  persist();
  return removido;
}

function fecharComanda(id, valorFechado) {
  const comanda = findComanda(id);
  if (!comanda) return null;
  comanda.fechada = true;
  comanda.valorFechado = valorFechado;
  comanda.fechadaEm = new Date().toISOString();
  persist();
  return comanda;
}

function reabrirComanda(id) {
  const comanda = findComanda(id);
  if (!comanda) return null;
  comanda.fechada = false;
  delete comanda.valorFechado;
  delete comanda.fechadaEm;
  persist();
  return comanda;
}

module.exports = {
  criarMesa,
  getMesa,
  addCardapioItem,
  addComanda,
  findComanda,
  addItem,
  removeItem,
  fecharComanda,
  reabrirComanda,
};
