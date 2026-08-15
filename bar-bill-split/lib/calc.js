'use strict';

const RESTANTE_ID = 'restante';

function toCents(reais) {
  return Math.round(reais * 100);
}

function centsToReais(cents) {
  return Math.round(cents) / 100;
}

/**
 * Splits a value (in reais) across N comandas, truncating each share to
 * 2 decimal places (down). The leftover from truncation goes entirely to
 * the "Restante" comanda.
 * Returns a map of comandaId -> valor (reais), including RESTANTE_ID when
 * there is a leftover.
 */
function splitValor(valorTotal, comandaIds) {
  const n = comandaIds.length;
  if (n === 0) return {};
  const totalCents = toCents(valorTotal);
  const perPersonCents = Math.floor(totalCents / n);
  const distributedCents = perPersonCents * n;
  const leftoverCents = totalCents - distributedCents;

  const valorPorComanda = {};
  for (const id of comandaIds) {
    valorPorComanda[id] = centsToReais(perPersonCents);
  }
  if (leftoverCents > 0) {
    valorPorComanda[RESTANTE_ID] = centsToReais(leftoverCents);
  }
  return valorPorComanda;
}

/** Sum (in reais) that a given comanda accumulated across all itens lançados. */
function subtotalComanda(mesa, comandaId) {
  let cents = 0;
  for (const item of mesa.itens) {
    if (item.tipo === 'individual') {
      if (item.comandaId === comandaId) {
        cents += toCents(item.valorTotal);
      }
    } else if (item.tipo === 'compartilhado') {
      const parte = item.valorPorComanda[comandaId];
      if (parte) cents += toCents(parte);
    }
  }
  return centsToReais(cents);
}

function taxaSobre(subtotal, taxaServicoPercentual) {
  return centsToReais(toCents(subtotal) * (taxaServicoPercentual / 100));
}

/** Full computed resumo (subtotal/taxa/total) for every comanda in the mesa. */
function resumoMesa(mesa) {
  const resumo = {};
  for (const comanda of mesa.comandas) {
    const subtotal = subtotalComanda(mesa, comanda.id);
    if (comanda.especial) {
      resumo[comanda.id] = { subtotal, taxa: 0, total: subtotal };
      continue;
    }
    if (comanda.fechada && comanda.valorFechado) {
      resumo[comanda.id] = { ...comanda.valorFechado };
      continue;
    }
    const taxa = taxaSobre(subtotal, mesa.taxaServico);
    resumo[comanda.id] = { subtotal, taxa, total: centsToReais(toCents(subtotal) + toCents(taxa)) };
  }
  return resumo;
}

function totaisGerais(mesa, resumo) {
  let totalLancado = 0;
  for (const item of mesa.itens) totalLancado += toCents(item.valorTotal);

  let totalFechado = 0;
  let totalEmAberto = 0;
  for (const comanda of mesa.comandas) {
    if (comanda.especial) continue;
    const r = resumo[comanda.id];
    if (comanda.fechada) totalFechado += toCents(r.total);
    else totalEmAberto += toCents(r.total);
  }

  const restante = resumo[RESTANTE_ID] ? resumo[RESTANTE_ID].subtotal : 0;

  return {
    totalLancado: centsToReais(totalLancado),
    totalFechado: centsToReais(totalFechado),
    totalEmAberto: centsToReais(totalEmAberto),
    restante,
  };
}

module.exports = {
  RESTANTE_ID,
  splitValor,
  subtotalComanda,
  taxaSobre,
  resumoMesa,
  totaisGerais,
  toCents,
  centsToReais,
};
