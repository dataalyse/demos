window.Pages = window.Pages || {};
// Balcão: venda rápida. Produto por quilo pede o peso OU o valor (o sistema faz a conta, como a balança).
Pages.balcao = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  // carrinho fica na memória enquanto a página estiver aberta
  let carrinho = { itens: [], cliente: null, desconto: 0 };
  let cat = 'todos';
  const ATALHOS = { F6: 'pix', F7: 'dinheiro', F8: 'cartao_debito', F9: 'cartao_credito' };

  function subtotal() { return F.r2(carrinho.itens.reduce((s, i) => s + F.r2(i.preco * i.qtd), 0)); }
  function total() { return F.r2(Math.max(0, subtotal() - (carrinho.desconto || 0))); }

  function adicionar(pid, qtd, root) {
    const p = DB.produto(pid);
    if (!p) return;
    if (DB.porKg(p) && qtd == null) return pedirPeso(p, null, root);
    const q = qtd == null ? 1 : qtd;
    const ex = !DB.porKg(p) && carrinho.itens.find(i => i.produto_id === pid);
    if (ex) ex.qtd += q; else carrinho.itens.push({ produto_id: pid, qtd: q, preco: p.preco });
    if (p.tipo === 'revenda') {
      const noCarrinho = carrinho.itens.filter(i => i.produto_id === pid).reduce((s, i) => s + i.qtd, 0);
      if (noCarrinho > p.estoque) UI.toast(`Atenção: o estoque de ${p.nome} é ${DB.qtdTxt(p, p.estoque)}. Confira antes de fechar.`, 'info');
    }
    desenharCarrinho(root);
  }

  // Peso ou valor: digite um e o outro aparece (para quem não tem balança que imprime etiqueta)
  function pedirPeso(p, idx, root) {
    const atualQ = idx != null ? carrinho.itens[idx].qtd : '';
    const m = UI.modal({
      title: p.nome, sub: `${F.moeda(p.preco)} o quilo`,
      body: `<div class="kg-modes">
          <div class="field"><label for="kg-peso">Peso (kg)</label><input class="input num" id="kg-peso" inputmode="decimal" placeholder="0,000" value="${atualQ ? F.num(atualQ, 3) : ''}" autofocus></div>
          <div class="field"><label for="kg-valor">ou valor (R$)</label><input class="input num" id="kg-valor" inputmode="decimal" placeholder="0,00" value="${atualQ ? F.num(atualQ * p.preco, 2) : ''}"></div>
        </div>
        <div class="row wrap mt-s">${[0.1, 0.25, 0.5, 0.75, 1].map(k => `<button type="button" class="chip" data-kg="${k}">${k < 1 ? k * 1000 + ' g' : '1 kg'}</button>`).join('')}
          ${[5, 10, 20].map(v => `<button type="button" class="chip" data-rs="${v}">${F.moeda(v)}</button>`).join('')}</div>
        <div class="kg-hero mt"><div class="xs muted">Vai entrar na venda</div><div class="v" id="kg-res">—</div></div>
        <div class="xs muted c">Pela balança do balcão, digite o peso. Se o cliente pedir "R$ 10 de pão", digite o valor.</div>`,
      footer: `<button class="btn" data-close>Cancelar</button><button class="btn primary" id="kg-ok">${idx != null ? 'Atualizar' : 'Adicionar'} <kbd>Enter</kbd></button>`
    });
    const peso = $('#kg-peso', m.el), valor = $('#kg-valor', m.el), res = $('#kg-res', m.el);
    let q = atualQ || 0;
    const mostrar = () => { res.textContent = q > 0 ? `${F.qtd(q, 'KG')} kg · ${F.moeda(F.r2(q * p.preco))}` : '—'; };
    peso.oninput = () => { const v = F.parseNum(peso.value); q = v > 0 ? F.r3(v) : 0; valor.value = q ? F.num(q * p.preco, 2) : ''; mostrar(); };
    valor.oninput = () => { const v = F.parseNum(valor.value); q = v > 0 ? F.r3(v / p.preco) : 0; peso.value = q ? F.num(q, 3) : ''; mostrar(); };
    $$('[data-kg]', m.el).forEach(b => b.onclick = () => { peso.value = F.num(+b.dataset.kg, 3); peso.oninput(); });
    $$('[data-rs]', m.el).forEach(b => b.onclick = () => { valor.value = F.num(+b.dataset.rs, 2); valor.oninput(); });
    const ok = () => {
      if (!(q > 0)) { UI.toast('Digite o peso ou o valor.', 'err'); return; }
      if (q > 30) { UI.toast('Peso muito alto. Confira o que foi digitado.', 'err'); return; }
      if (idx != null) carrinho.itens[idx].qtd = q; else carrinho.itens.push({ produto_id: p.id, qtd: q, preco: p.preco });
      m.close(); desenharCarrinho(root);
      const s = $('#pdv-q', root); if (s) s.focus();
    };
    $('#kg-ok', m.el).onclick = ok;
    [peso, valor].forEach(i => i.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); ok(); } }));
    mostrar();
  }

  function tile(p) {
    const semEstoque = p.tipo === 'revenda' && p.estoque <= 0;
    const flag = p.tipo === 'revenda' && DB.situacaoEstoque(p) !== 'ok' ? UI.badge(DB.situacaoEstoque(p)) : '';
    return `<button class="prod-tile ${semEstoque ? 'off' : ''}" data-p="${p.id}" type="button">
      ${flag ? `<span class="flag">${flag}</span>` : ''}
      <span class="li-ico tone-${p.categoria === 'paes' ? 'lime' : p.categoria === 'doces' ? 'violet' : p.categoria === 'salgados' ? 'warn' : p.categoria === 'bebidas' ? 'blue' : 'green'}" style="width:30px;height:30px">${icon(p.categoria === 'paes' ? 'bread' : p.categoria === 'doces' ? 'cake' : p.categoria === 'bebidas' ? 'coffee' : p.categoria === 'mercearia' ? 'package' : 'wheat', 16)}</span>
      <span class="nm">${e(p.nome)}</span>
      <span class="pr">${F.moeda(p.preco)}${DB.porKg(p) ? '<span class="un"> /kg</span>' : ''}</span>
      <span class="st">${p.tipo === 'revenda' ? 'estoque: ' + DB.qtdTxt(p, p.estoque) : p.tipo === 'na_hora' ? 'feito na hora' : DB.porKg(p) ? 'pesar' : 'produção do dia'}</span></button>`;
  }

  function render(root, params) {
    const H = DB.hoje();
    const fechado = DB.caixaFechado(H);
    const cats = [['todos', 'Todos']].concat(DB.CATEGORIAS);
    root.innerHTML = `
      ${fechado ? `<div class="alert warn mb">${icon('lock', 16)}<div>O caixa de hoje já foi fechado. Para vender, o administrador reabre o caixa em <a href="#/vendas">Vendas e caixa</a>.</div></div>` : ''}
      <div class="pdv">
        <div>
          <div class="pdv-search">${icon('search', 20)}<input class="input" id="pdv-q" placeholder="Digite o produto (ex.: pão, coxinha, leite)" autocomplete="off" aria-label="Buscar produto">
            <div class="hint-keys"><kbd>Enter</kbd> adiciona</div><div class="results hide" id="pdv-res"></div></div>
          <div class="chips cat-chips mt">${cats.map(([k, l]) => `<button class="chip ${cat === k ? 'on' : ''}" data-cat="${k}">${e(l)}</button>`).join('')}</div>
          <div class="prod-grid" id="pdv-grid"></div>
        </div>
        <div class="card cart" id="cart"></div>
      </div>`;
    desenharGrade(root);
    $$('[data-cat]', root).forEach(b => b.onclick = () => { cat = b.dataset.cat; $$('[data-cat]', root).forEach(x => x.classList.toggle('on', x === b)); desenharGrade(root); });
    ligarBusca(root);
    desenharCarrinho(root);
    if (params.add) { adicionar(params.add, null, root); history.replaceState(null, '', '#/balcao'); }
    setTimeout(() => { const q = $('#pdv-q', root); if (q && !document.querySelector('.overlay')) q.focus(); }, 30);
    document.onkeydown = ev => {
      if (!App.atual || App.atual.id !== 'balcao' || document.querySelector('.overlay')) return;
      if (ATALHOS[ev.key]) { ev.preventDefault(); pagar(ATALHOS[ev.key], root); }
      if (ev.key === 'F10') { ev.preventDefault(); pagar('fiado', root); }
    };
  }

  function desenharGrade(root) {
    const lista = DB.produtosAtivos().filter(p => cat === 'todos' || p.categoria === cat);
    // mais vendidos primeiro (ordem do cadastro já segue o balcão)
    $('#pdv-grid', root).innerHTML = lista.map(tile).join('');
    $$('[data-p]', root).forEach(b => b.onclick = () => adicionar(b.dataset.p, null, root));
  }

  function ligarBusca(root) {
    const inp = $('#pdv-q', root), res = $('#pdv-res', root);
    let itens = [], sel = 0;
    const marcar = () => $$('.res', res).forEach(r => r.classList.toggle('sel', +r.dataset.i === sel));
    const buscar = () => {
      const q = F.semAcento(inp.value.trim());
      if (!q) { res.classList.add('hide'); itens = []; return; }
      // "2 coxinha" ou "coxinha 2": quantidade junto
      const mq = q.match(/^(\d+)\s*x?\s+(.+)$/) || q.match(/^(.+?)\s+(\d+)$/);
      let termo = q, qtd = null;
      if (mq) { if (/^\d+$/.test(mq[1])) { qtd = +mq[1]; termo = mq[2]; } else { termo = mq[1]; qtd = +mq[2]; } }
      itens = DB.produtosAtivos().filter(p => F.semAcento(p.nome).includes(termo)).slice(0, 8).map(p => ({ p, qtd }));
      sel = 0;
      res.innerHTML = itens.length ? itens.map((x, i) => `<div class="res" data-i="${i}"><span class="li-ico tone-green" style="width:30px;height:30px">${icon('bread', 16)}</span>
        <div class="li-main"><b>${x.qtd && !DB.porKg(x.p) ? x.qtd + 'x ' : ''}${e(x.p.nome)}</b><span>${DB.nomeCategoria(x.p.categoria)}${x.p.tipo === 'revenda' ? ' · estoque ' + DB.qtdTxt(x.p, x.p.estoque) : ''}</span></div>
        <span class="price">${F.moeda(x.p.preco)}${DB.porKg(x.p) ? '/kg' : ''}</span></div>`).join('') : `<div class="empty" style="padding:18px">Nenhum produto com "${e(inp.value)}".</div>`;
      res.classList.remove('hide');
      marcar();
      $$('.res', res).forEach(r => r.onmousedown = ev => { ev.preventDefault(); escolher(+r.dataset.i); });
    };
    const escolher = i => {
      const x = itens[i]; if (!x) return;
      inp.value = ''; res.classList.add('hide'); itens = [];
      adicionar(x.p.id, DB.porKg(x.p) ? null : (x.qtd || 1), root);
    };
    inp.addEventListener('input', UI.debounce(buscar, 60));
    inp.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowDown' && itens.length) { ev.preventDefault(); sel = Math.min(itens.length - 1, sel + 1); marcar(); }
      if (ev.key === 'ArrowUp' && itens.length) { ev.preventDefault(); sel = Math.max(0, sel - 1); marcar(); }
      if (ev.key === 'Enter') { ev.preventDefault(); if (itens.length) escolher(sel); }
      if (ev.key === 'Escape') { inp.value = ''; res.classList.add('hide'); }
    });
    inp.addEventListener('blur', () => setTimeout(() => res.classList.add('hide'), 150));
  }

  function desenharCarrinho(root) {
    const box = $('#cart', root);
    if (!box) return;
    const c = carrinho.cliente && carrinho.cliente.id ? DB.cliente(carrinho.cliente.id) : null;
    const tot = total();
    box.innerHTML = `
      <div class="cart-h"><span class="kpi-icon tone-green">${icon('cart', 16)}</span><div style="flex:1"><b>Venda</b><div class="xs muted">${carrinho.itens.length} item(ns)</div></div>
        ${carrinho.itens.length ? `<button class="btn sm ghost" id="cart-limpar">${icon('trash', 14)} Limpar</button>` : ''}</div>
      <div class="cart-items">${carrinho.itens.length ? carrinho.itens.map((i, k) => {
        const p = DB.produto(i.produto_id);
        return `<div class="ci"><div><div class="ci-name" data-edit="${k}" title="Alterar">${e(p.nome)}</div>
          <div class="ci-meta">${DB.porKg(p) ? `${F.qtd(i.qtd, 'KG')} kg × ${F.moeda(i.preco)}/kg` : `${F.moeda(i.preco)} cada`}</div></div>
          <div class="ci-total">${F.moeda(F.r2(i.qtd * i.preco))}</div>
          <div>${DB.porKg(p) ? `<button class="btn sm" data-edit="${k}">${icon('scale', 14)} Peso</button>`
            : `<div class="stepper"><button type="button" data-q="${k}" data-d="-1" aria-label="Menos">−</button><input value="${i.qtd}" data-qi="${k}" inputmode="numeric" aria-label="Quantidade"><button type="button" data-q="${k}" data-d="1" aria-label="Mais">+</button></div>`}</div>
          <div class="r"><button class="icon-btn" style="width:28px;height:28px;box-shadow:none" data-rm="${k}" aria-label="Remover">${icon('x', 14)}</button></div></div>`;
      }).join('') : UI.empty('Toque nos produtos ou digite o nome para começar a venda.', 'cart')}</div>
      <div class="cart-f">
        <div class="cust-box ${c ? 'set' : ''}" id="cart-cli">${c
          ? `<span class="avatar" style="width:30px;height:30px;font-size:11px">${F.iniciais(c.nome)}</span><div class="li-main" style="flex:1"><b>${e(c.nome)}</b><span class="xs muted" style="display:block">${UI.infoCliente(c)}</span></div><button class="btn sm ghost" id="cart-cli-x">${icon('x', 14)}</button>`
          : `${icon('user', 18)}<span class="small muted">Cliente (opcional; obrigatório para fiado)</span>`}</div>
        <div class="row between mt"><span class="muted small">Subtotal ${F.moeda(subtotal())}${carrinho.desconto ? ` · desconto ${F.moeda(carrinho.desconto)}` : ''}</span>
          <button class="btn sm ghost" id="cart-desc" ${carrinho.itens.length ? '' : 'disabled'}>${icon('percent', 14)} Desconto</button></div>
        <div class="row between" style="align-items:flex-end"><span class="muted">Total</span><span class="total-big">${F.moeda(tot)}</span></div>
        <div class="pay-forms mt">
          ${[['pix', 'F6'], ['dinheiro', 'F7'], ['cartao_debito', 'F8'], ['cartao_credito', 'F9'], ['fiado', 'F10']].map(([f, k]) => `<button class="pay-btn" data-pay="${f}" ${carrinho.itens.length ? '' : 'disabled'}>${icon(UI.FORMA_ICON[f], 20)}${F.forma(f)} <kbd>${k}</kbd></button>`).join('')}
          <button class="pay-btn" data-pay="dividir" ${carrinho.itens.length ? '' : 'disabled'}>${icon('swap', 20)}Dividir</button>
        </div>
      </div>`;
    const lim = $('#cart-limpar', box);
    if (lim) lim.onclick = () => { carrinho = { itens: [], cliente: null, desconto: 0 }; desenharCarrinho(root); };
    $$('[data-q]', box).forEach(b => b.onclick = () => { const i = carrinho.itens[+b.dataset.q]; i.qtd = Math.max(1, i.qtd + +b.dataset.d); desenharCarrinho(root); });
    $$('[data-qi]', box).forEach(inp => inp.onchange = () => { const v = parseInt(inp.value, 10); const i = carrinho.itens[+inp.dataset.qi]; if (v > 0) i.qtd = v; desenharCarrinho(root); });
    $$('[data-rm]', box).forEach(b => b.onclick = () => { carrinho.itens.splice(+b.dataset.rm, 1); if (!carrinho.itens.length) carrinho.desconto = 0; desenharCarrinho(root); });
    $$('[data-edit]', box).forEach(b => b.onclick = () => {
      const k = +b.dataset.edit, i = carrinho.itens[k], p = DB.produto(i.produto_id);
      if (DB.porKg(p)) return pedirPeso(p, k, root);
      UI.form({ title: p.nome, cols: 1, fields: [{ name: 'qtd', label: 'Quantidade', type: 'number', value: i.qtd, autofocus: true }],
        onSubmit: d => { if (!(d.qtd >= 1) || d.qtd !== Math.round(d.qtd)) { UI.toast('Quantidade inteira, a partir de 1.', 'err'); return null; } i.qtd = d.qtd; desenharCarrinho(root); return true; } });
    });
    $('#cart-cli', box).onclick = ev => { if (ev.target.closest('#cart-cli-x')) return; escolherCliente(root); };
    const cx = $('#cart-cli-x', box);
    if (cx) cx.onclick = ev => { ev.stopPropagation(); carrinho.cliente = null; desenharCarrinho(root); };
    $('#cart-desc', box).onclick = () => UI.form({
      title: 'Desconto', sub: `Subtotal ${F.moeda(subtotal())}. Acima de 15% só o administrador.`, cols: 1,
      fields: [{ name: 'v', label: 'Desconto em R$', type: 'money', value: carrinho.desconto || '', autofocus: true }],
      onSubmit: d => {
        const v = isNaN(d.v) ? 0 : F.r2(d.v);
        if (v < 0 || v > subtotal()) { UI.toast('Desconto inválido.', 'err'); return null; }
        carrinho.desconto = v; desenharCarrinho(root); return true;
      }
    });
    $$('[data-pay]', box).forEach(b => b.onclick = () => pagar(b.dataset.pay, root));
  }

  function escolherCliente(root, depois) {
    let ref = carrinho.cliente;
    const m = UI.modal({ title: 'Cliente da venda', sub: 'Busque pelo nome ou WhatsApp, ou cadastre na hora',
      body: '<div id="bc-pick"></div>', footer: '<button class="btn" data-close>Cancelar</button><button class="btn primary" id="bc-ok">Usar este cliente</button>' });
    UI.clientePicker($('#bc-pick', m.el), { id: ref && ref.id, onChange: v => { ref = v; } });
    $('#bc-ok', m.el).onclick = () => {
      if (!ref) { UI.toast('Escolha ou cadastre o cliente.', 'err'); return; }
      if (ref.novo) {
        const c = UI.run(() => DB.salvarCliente({ nome: ref.novo.nome, whatsapp: ref.novo.whatsapp }));
        if (!c) return;
        ref = { id: c.id };
      }
      carrinho.cliente = ref; m.close(); desenharCarrinho(root);
      if (depois) depois();
    };
  }

  function pagar(forma, root) {
    if (!carrinho.itens.length) { UI.toast('Adicione produtos antes de cobrar.', 'err'); return; }
    const tot = total();
    if (forma === 'fiado') {
      const c = carrinho.cliente && carrinho.cliente.id ? DB.cliente(carrinho.cliente.id) : null;
      if (!c) { UI.toast('Venda fiado precisa de cliente. Escolha quem vai pagar depois.', 'info'); return escolherCliente(root, () => pagar('fiado', root)); }
      return finalizar([{ forma: 'fiado', valor: tot }], root);
    }
    if (forma === 'dinheiro') return pagarDinheiro(root, tot);
    if (forma === 'dividir') return dividir(root, tot);
    finalizar([{ forma, valor: tot }], root);
  }

  function pagarDinheiro(root, tot) {
    const m = UI.modal({ title: 'Pagamento em dinheiro', sub: `Total ${F.moeda(tot)}`,
      body: `<div class="field"><label for="pd-rec">Recebido</label><input class="input num" id="pd-rec" inputmode="decimal" placeholder="${F.num(tot, 2)}" autofocus style="font-size:22px;padding:12px"></div>
        <div class="row wrap mt-s">${[5, 10, 20, 50, 100].filter(v => v >= tot || v === 100).map(v => `<button class="chip" data-v="${v}">${F.moeda(v)}</button>`).join('')}</div>
        <div class="kg-hero mt"><div class="xs muted">Troco</div><div class="v diff-ok" id="pd-troco">${F.moeda(0)}</div></div>`,
      footer: `<button class="btn" data-close>Voltar</button><button class="btn primary" id="pd-ok">Finalizar <kbd>Enter</kbd></button>` });
    const inp = $('#pd-rec', m.el), tr = $('#pd-troco', m.el);
    const calc = () => { const v = inp.value.trim() ? F.parseNum(inp.value) : tot; const t = F.r2(v - tot); tr.textContent = t >= 0 ? F.moeda(t) : 'faltam ' + F.moeda(-t); tr.className = 'v ' + (t >= 0 ? 'diff-ok' : 'diff-bad'); return t; };
    inp.oninput = calc;
    $$('[data-v]', m.el).forEach(b => b.onclick = () => { inp.value = F.num(+b.dataset.v, 2); calc(); });
    const ok = () => { const t = calc(); if (t < 0) { UI.toast('O valor recebido é menor que o total.', 'err'); return; } m.close(); finalizar([{ forma: 'dinheiro', valor: tot }], root, t); };
    $('#pd-ok', m.el).onclick = ok;
    inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); ok(); } });
  }

  function dividir(root, tot) {
    const linhas = [{ forma: 'pix', valor: tot }];
    const m = UI.modal({ title: 'Dividir o pagamento', sub: `Total ${F.moeda(tot)} · ex.: parte no Pix, parte em dinheiro`, body: '<div id="dv"></div>',
      footer: '<button class="btn" data-close>Voltar</button><button class="btn primary" id="dv-ok">Finalizar</button>' });
    const desenhar = () => {
      const soma = F.r2(linhas.reduce((s, l) => s + (l.valor || 0), 0)), falta = F.r2(tot - soma);
      $('#dv', m.el).innerHTML = linhas.map((l, k) => `<div class="pay-line" style="grid-template-columns:1fr 130px auto">
          <select class="select" data-f="${k}">${Object.keys(UI.FORMA_ICON).map(f => `<option value="${f}" ${l.forma === f ? 'selected' : ''}>${F.forma(f)}</option>`).join('')}</select>
          <input class="input num" data-v="${k}" value="${F.num(l.valor, 2)}" inputmode="decimal">
          <button class="icon-btn" style="width:30px;height:30px;box-shadow:none" data-x="${k}" ${linhas.length < 2 ? 'disabled' : ''} aria-label="Remover">${icon('x', 14)}</button></div>`).join('')
        + `<button class="btn sm mt-s" id="dv-add">${icon('plus', 14)} Outra forma</button>
          <div class="row between mt"><span class="muted">${falta > 0 ? 'Falta lançar' : falta < 0 ? 'Passou do total' : 'Pagamentos'}</span><b class="${falta === 0 ? 'diff-ok' : 'diff-bad'}">${falta === 0 ? 'conferem com o total' : F.moeda(Math.abs(falta))}</b></div>`;
      $$('[data-f]', m.el).forEach(s => s.onchange = () => { linhas[+s.dataset.f].forma = s.value; });
      $$('[data-v]', m.el).forEach(i => i.onchange = () => { const v = F.parseNum(i.value); linhas[+i.dataset.v].valor = isNaN(v) ? 0 : F.r2(v); desenhar(); });
      $$('[data-x]', m.el).forEach(b => b.onclick = () => { linhas.splice(+b.dataset.x, 1); desenhar(); });
      $('#dv-add', m.el).onclick = () => { const s = F.r2(linhas.reduce((t, l) => t + l.valor, 0)); linhas.push({ forma: 'dinheiro', valor: Math.max(0, F.r2(tot - s)) }); desenhar(); };
    };
    desenhar();
    $('#dv-ok', m.el).onclick = () => {
      if (linhas.some(l => l.forma === 'fiado') && !(carrinho.cliente && carrinho.cliente.id)) { UI.toast('Parte no fiado precisa de cliente. Escolha o cliente na venda.', 'err'); return; }
      if (finalizar(linhas.map(l => Object.assign({}, l)), root)) m.close();
    };
  }

  function finalizar(pagamentos, root, troco) {
    const v = UI.run(() => DB.finalizarVenda({ itens: carrinho.itens, desconto: carrinho.desconto, pagamentos, cliente: carrinho.cliente }));
    if (!v) return false;
    carrinho = { itens: [], cliente: null, desconto: 0 };
    App.refresh();
    const m = UI.modal({ title: 'Venda finalizada', sub: `Venda nº ${v.numero} · ${v.hora}`,
      body: `<div class="success-ring">${icon('check', 34)}</div><div class="c strong" style="font-size:20px">${F.moeda(v.total)}</div>
        <div class="c muted">${v.pagamentos.map(p => F.forma(p.forma) + (v.pagamentos.length > 1 ? ' ' + F.moeda(p.valor) : '')).join(' + ')}</div>
        ${troco ? `<div class="kg-hero mt"><div class="xs muted">Troco</div><div class="v diff-ok">${F.moeda(troco)}</div></div>` : ''}
        ${v.pagamentos.some(p => p.forma === 'fiado') ? `<div class="alert info mt">${icon('book', 16)}<div>Anotado na caderneta de ${e(DB.cliente(v.cliente_id).nome)}: agora deve ${F.moeda(DB.saldoFiado(v.cliente_id))}.</div></div>` : ''}`,
      footer: `<button class="btn" id="vf-print">${icon('printer', 16)} Comprovante</button><button class="btn primary" data-close autofocus>Nova venda <kbd>Enter</kbd></button>`,
      onClose: () => { const q = document.querySelector('#pdv-q'); if (q) q.focus(); } });
    $('#vf-print', m.el).onclick = () => Pages.vendas.comprovante(v.id);
    setTimeout(() => { const b = $('[data-close].primary', m.el); if (b) b.focus(); }, 40);
    return true;
  }

  return { title: 'Balcão', render };
})();
