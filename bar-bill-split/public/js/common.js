'use strict';

const Comum = (() => {
  async function apiGet(path) {
    const res = await fetch(path);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.erro || 'Erro na requisição.');
    return data;
  }

  async function apiPost(path, body) {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.erro || 'Erro na requisição.');
    return data;
  }

  async function apiDelete(path) {
    const res = await fetch(path, { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.erro || 'Erro na requisição.');
    return data;
  }

  function formatBRL(valor) {
    return (Number(valor) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function conectarWS(onState) {
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    let ws;
    let tentativas = 0;

    function conectar() {
      ws = new WebSocket(`${proto}://${location.host}/ws`);
      ws.addEventListener('open', () => {
        tentativas = 0;
        setStatusConexao(true);
      });
      ws.addEventListener('message', (evt) => {
        const msg = JSON.parse(evt.data);
        if (msg.type === 'state') onState(msg);
      });
      ws.addEventListener('close', () => {
        setStatusConexao(false);
        tentativas += 1;
        const delay = Math.min(1000 * tentativas, 5000);
        setTimeout(conectar, delay);
      });
      ws.addEventListener('error', () => ws.close());
    }
    conectar();
  }

  function setStatusConexao(online) {
    const el = document.getElementById('status-conexao');
    if (!el) return;
    el.textContent = online ? '● conectado' : '● reconectando…';
    el.className = online ? 'status-conexao online' : 'status-conexao offline';
  }

  function minhaComandaId() {
    return localStorage.getItem('minhaComandaId') || '';
  }

  function setMinhaComandaId(id) {
    localStorage.setItem('minhaComandaId', id);
  }

  function param(nome) {
    return new URLSearchParams(location.search).get(nome);
  }

  function toast(msg, tipo) {
    let el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.className = `toast show ${tipo || ''}`;
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  function el(tag, attrs, ...filhos) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') node.className = v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== null) node.setAttribute(k, v);
    }
    for (const filho of filhos.flat()) {
      if (filho === undefined || filho === null) continue;
      node.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
    }
    return node;
  }

  return { apiGet, apiPost, apiDelete, formatBRL, conectarWS, minhaComandaId, setMinhaComandaId, param, toast, el };
})();
