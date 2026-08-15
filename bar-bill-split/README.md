# Bar Bill Split

App de divisão de conta em bar sem comanda individual. Rodando localmente na
rede Wi-Fi do bar, cada pessoa acessa pelo próprio celular, lança os itens
pedidos e acompanha sua comanda e o painel geral em tempo real (WebSocket).

## Stack

- Frontend: HTML + CSS + JS puro (sem framework), servido como arquivos
  estáticos pelo próprio Express.
- Backend: Node.js + Express.
- Tempo real: WebSocket (`ws`), broadcast do estado da mesa a cada alteração.
- Persistência: `data/mesa.json` (arquivo local, sem banco de dados).
- QR code de acesso gerado no servidor (`qrcode`), sem depender de internet.

## Como rodar

```bash
cd bar-bill-split
npm install
node server.js
```

O terminal mostra a URL da rede local, por exemplo:

```
Bar Bill Split rodando em http://localhost:3000
Acesse pela rede local em: http://192.168.0.42:3000
```

Todos os celulares conectados na mesma rede Wi-Fi do bar acessam essa URL —
diretamente ou escaneando o QR code exibido na tela inicial (`/`).

Use `PORT=xxxx node server.js` para escolher outra porta.

## Fluxo de uso

1. **Setup (`/`)** — quem abre a mesa cadastra o cardápio (prato + valor), a
   taxa de serviço (%) e os nomes das comandas iniciais. Depois de criada, a
   tela mostra o QR code/URL para convidar o resto da mesa, e permite
   adicionar novos pratos ou reiniciar a mesa.
2. **Comandas (`/comandas.html`)** — cada pessoa escolhe seu nome na lista
   (ou cria o próprio) para abrir sua comanda. A escolha fica salva no
   celular (`localStorage`).
3. **Lançar item (`/lancamento.html`)** — qualquer pessoa lança um pedido:
   escolhe o prato do cardápio (ou cria um novo na hora), marca se é
   individual ou compartilhado e, se compartilhado, quais comandas dividem o
   item. O valor compartilhado é dividido e truncado em 2 casas decimais; a
   sobra de arredondamento vai para a comanda virtual "Restante".
4. **Comanda (`/comanda.html?id=...`)** — mostra os itens lançados na
   comanda (próprios e frações de compartilhados), subtotal, taxa de serviço
   sobre o subtotal e total a pagar. Dá para ver a comanda de qualquer
   pessoa pelo seletor no topo.
5. **Fechamento (`/fechar.html?id=...`)** — confirma o pagamento da comanda,
   travando novos lançamentos nela (com opção de reabrir).
6. **Painel geral (`/painel.html`)** — total lançado, total já fechado,
   total em aberto por comanda e valor acumulado em "Restante", atualizado
   em tempo real para todos.

## Modelo de dados (`data/mesa.json`)

```
Mesa            { id, taxaServico, cardapio: [], comandas: [], itens: [] }
ItemCardapio    { id, nome, valor }
ItemLancado     { id, itemCardapioId, valorTotal, tipo,
                  comandaId?, comandasCompartilhadas?, valorPorComanda? }
Comanda         { id, nome, fechada, itensLancados: [] }
```

A comanda especial `restante` é criada automaticamente com a mesa, nunca
fecha e só acumula sobras de arredondamento de itens compartilhados.

## Regras de cálculo

- Item individual: valor total vai inteiro para a comanda de quem lançou.
- Item compartilhado: `valor / número de pessoas`, truncado para baixo em 2
  casas decimais por pessoa; a diferença entre o valor original e a soma das
  partes vai para "Restante" (ex.: R$ 10,00 ÷ 3 → R$ 3,33 por comanda + R$
  0,01 em "Restante").
- Taxa de serviço aplicada sobre o subtotal de cada comanda individualmente
  (não sobre o total geral da mesa).

## Múltiplas mesas

Esta versão suporta uma mesa ativa por instância do servidor. Para mais de
uma mesa simultânea no mesmo bar, rode uma instância por mesa em portas
diferentes (`PORT=3001 node server.js`, `PORT=3002 node server.js`, ...).
