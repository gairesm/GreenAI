'use strict';

const express = require('express');
const http = require('http');
const os = require('os');
const path = require('path');
const QRCode = require('qrcode');
const { WebSocketServer } = require('ws');

const store = require('./lib/store');
const calc = require('./lib/calc');

const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function localUrl() {
  const nets = os.networkInterfaces();
  for (const ifaceList of Object.values(nets)) {
    for (const iface of ifaceList || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return `http://${iface.address}:${PORT}`;
      }
    }
  }
  return `http://localhost:${PORT}`;
}

function buildPayload() {
  const mesa = store.getMesa();
  if (!mesa) return { mesa: null, resumo: {}, geral: null };
  const resumo = calc.resumoMesa(mesa);
  const geral = calc.totaisGerais(mesa, resumo);
  return { mesa, resumo, geral };
}

function broadcastState() {
  const payload = JSON.stringify({ type: 'state', ...buildPayload() });
  for (const client of wss.clients) {
    if (client.readyState === client.OPEN) client.send(payload);
  }
}

wss.on('connection', (ws) => {
  ws.send(JSON.stringify({ type: 'state', ...buildPayload() }));
});

function requireMesa(req, res, next) {
  if (!store.getMesa()) return res.status(404).json({ erro: 'Nenhuma mesa criada ainda.' });
  next();
}

app.get('/api/info', (req, res) => {
  res.json({ url: localUrl(), port: PORT });
});

app.get('/api/qrcode.png', async (req, res) => {
  try {
    const png = await QRCode.toBuffer(localUrl(), { width: 320, margin: 1 });
    res.type('png').send(png);
  } catch (err) {
    res.status(500).json({ erro: 'Falha ao gerar QR code.' });
  }
});

app.get('/api/state', (req, res) => {
  res.json(buildPayload());
});

app.post('/api/mesa', (req, res) => {
  const { taxaServico, cardapio, comandas } = req.body || {};
  if (taxaServico === undefined || Number.isNaN(Number(taxaServico))) {
    return res.status(400).json({ erro: 'Informe a taxa de serviço (%).' });
  }
  if (!Array.isArray(cardapio) || cardapio.length === 0) {
    return res.status(400).json({ erro: 'Cadastre ao menos um item no cardápio.' });
  }
  if (!Array.isArray(comandas) || comandas.length === 0) {
    return res.status(400).json({ erro: 'Cadastre ao menos uma comanda.' });
  }
  store.criarMesa({ taxaServico, cardapio, comandas });
  broadcastState();
  res.status(201).json(buildPayload());
});

app.post('/api/cardapio', requireMesa, (req, res) => {
  const { nome, valor } = req.body || {};
  if (!nome || Number.isNaN(Number(valor)) || Number(valor) <= 0) {
    return res.status(400).json({ erro: 'Informe nome e valor válidos para o prato.' });
  }
  const item = store.addCardapioItem({ nome, valor });
  broadcastState();
  res.status(201).json(item);
});

app.post('/api/comandas', requireMesa, (req, res) => {
  const { nome } = req.body || {};
  if (!nome || !nome.trim()) {
    return res.status(400).json({ erro: 'Informe o nome da comanda.' });
  }
  const mesa = store.getMesa();
  const existente = mesa.comandas.find(
    (c) => !c.especial && c.nome.trim().toLowerCase() === nome.trim().toLowerCase()
  );
  if (existente) return res.status(200).json(existente);
  const comanda = store.addComanda({ nome: nome.trim() });
  broadcastState();
  res.status(201).json(comanda);
});

app.post('/api/itens', requireMesa, (req, res) => {
  const mesa = store.getMesa();
  const { tipo, novoItem, comandaId, comandasCompartilhadas } = req.body || {};
  let { itemCardapioId } = req.body || {};

  if (tipo !== 'individual' && tipo !== 'compartilhado') {
    return res.status(400).json({ erro: 'Tipo deve ser "individual" ou "compartilhado".' });
  }

  let cardapioItem;
  if (novoItem && novoItem.nome && Number(novoItem.valor) > 0) {
    cardapioItem = store.addCardapioItem({ nome: novoItem.nome, valor: novoItem.valor });
    itemCardapioId = cardapioItem.id;
  } else {
    cardapioItem = mesa.cardapio.find((i) => i.id === itemCardapioId);
  }
  if (!cardapioItem) {
    return res.status(400).json({ erro: 'Selecione um prato do cardápio ou informe um novo prato.' });
  }

  if (tipo === 'individual') {
    const comanda = store.findComanda(comandaId);
    if (!comanda || comanda.especial) return res.status(400).json({ erro: 'Comanda inválida.' });
    if (comanda.fechada) return res.status(409).json({ erro: `A comanda "${comanda.nome}" está fechada.` });
    const registro = store.addItem({
      itemCardapioId,
      valorTotal: cardapioItem.valor,
      tipo: 'individual',
      comandaId,
    });
    broadcastState();
    return res.status(201).json(registro);
  }

  // compartilhado
  const ids = Array.isArray(comandasCompartilhadas) ? [...new Set(comandasCompartilhadas)] : [];
  if (ids.length === 0) return res.status(400).json({ erro: 'Selecione ao menos uma comanda para dividir.' });
  for (const id of ids) {
    const comanda = store.findComanda(id);
    if (!comanda || comanda.especial) return res.status(400).json({ erro: 'Comanda inválida na divisão.' });
    if (comanda.fechada) return res.status(409).json({ erro: `A comanda "${comanda.nome}" está fechada.` });
  }
  const valorPorComanda = calc.splitValor(cardapioItem.valor, ids);
  const registro = store.addItem({
    itemCardapioId,
    valorTotal: cardapioItem.valor,
    tipo: 'compartilhado',
    comandasCompartilhadas: ids,
    valorPorComanda,
  });
  broadcastState();
  res.status(201).json(registro);
});

app.delete('/api/itens/:id', requireMesa, (req, res) => {
  const mesa = store.getMesa();
  const item = mesa.itens.find((i) => i.id === req.params.id);
  if (!item) return res.status(404).json({ erro: 'Lançamento não encontrado.' });
  const idsEnvolvidas = item.tipo === 'individual' ? [item.comandaId] : item.comandasCompartilhadas;
  const fechada = idsEnvolvidas.some((id) => store.findComanda(id)?.fechada);
  if (fechada) return res.status(409).json({ erro: 'Não é possível excluir: uma das comandas envolvidas está fechada.' });
  store.removeItem(req.params.id);
  broadcastState();
  res.json({ ok: true });
});

app.post('/api/comandas/:id/fechar', requireMesa, (req, res) => {
  const comanda = store.findComanda(req.params.id);
  if (!comanda || comanda.especial) return res.status(400).json({ erro: 'Comanda inválida.' });
  if (comanda.fechada) return res.status(409).json({ erro: 'Comanda já está fechada.' });
  const resumo = calc.resumoMesa(store.getMesa());
  const fechada = store.fecharComanda(req.params.id, resumo[req.params.id]);
  broadcastState();
  res.json(fechada);
});

app.post('/api/comandas/:id/reabrir', requireMesa, (req, res) => {
  const comanda = store.findComanda(req.params.id);
  if (!comanda || comanda.especial) return res.status(400).json({ erro: 'Comanda inválida.' });
  if (!comanda.fechada) return res.status(409).json({ erro: 'Comanda já está aberta.' });
  const reaberta = store.reabrirComanda(req.params.id);
  broadcastState();
  res.json(reaberta);
});

server.listen(PORT, () => {
  console.log(`Bar Bill Split rodando em http://localhost:${PORT}`);
  console.log(`Acesse pela rede local em: ${localUrl()}`);
});
