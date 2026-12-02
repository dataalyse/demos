window.Pages = window.Pages || {};
// Produtos, preços e custos: ficha técnica (receita) mostra quanto custa cada item e a margem
Pages.produtos = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  const TIPOS = { producao: 'Produção própria', na_hora: 'Feito na hora', revenda: 'Revenda' };
  let ordem = 'categoria';

  function render(root, params) {
    const H = DB.hoje();
    const mv = {}; DB.maisVendidos(F.addDias(H, -29), H).forEach(x => { mv[x.p.id] = x; });
    let lista = DB.S.produtos.slice();
    if (ordem === 'margem') lista.sort((a, b) => DB.margem(a) - DB.margem(b));
    else if (ordem === 'vendas') lista.sort((a, b) => ((mv[b.id] || {}).valor || 0) - ((mv[a.id] || {}).valor || 0));
    else lista.sort((a, b) => DB.CATEGORIAS.findIndex(c => c[0] === a.categoria) - DB.CATEGORIAS.findIndex(c => c[0] === b.categoria));
    const f30 = DB.faturamento(F.addDias(H, -29), H);
    const baixas = DB.produtosAtivos().filter(p => p.tipo !== 'revenda' && DB.margem(p) < 45);
    root.innerHTML = `
      <div class="grid g-kpi" style="margin-bottom:16px">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-violet">${icon('percent', 17)}</span><div><div>Margem bruta (30 dias)</div><div class="term">venda menos o custo dos ingredientes e mercadorias</div></div></div><div class="kpi-value">${F.num(f30.margem, 0)}%</div><div class="kpi-foot">CMV ${F.moeda(f30.cmv)} de ${F.moeda(f30.total)}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-red">${icon('alert', 17)}</span><div><div>Margem abaixo de 45%</div><div class="term">produção própria: rever preço ou receita</div></div></div><div class="kpi-value">${baixas.length}</div><div class="kpi-foot">${baixas.slice(0, 3).map(p => e(p.nome)).join(', ') || 'nenhum'}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('tag', 17)}</span><div><div>Produtos ativos</div><div class="term">no balcão e nas encomendas</div></div></div><div class="kpi-value">${DB.produtosAtivos().length}</div><div class="kpi-foot">${DB.produzidos().length} de produção própria</div></div>
      </div>
      <div class="toolbar">
        <div class="tabs">${[['categoria', 'Por categoria'], ['margem', 'Menor margem primeiro'], ['vendas', 'Mais vendidos']].map(([k, l]) => `<button class="tab ${ordem === k ? 'on' : ''}" data-o="${k}">${l}</button>`).join('')}</div>
        <div class="topbar-spacer"></div>
        <button class="btn primary" id="pr-novo">${icon('plus', 16)} Novo produto</button>
      </div>
      <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Produto</th><th>Categoria</th><th>Tipo</th><th class="r">Preço</th><th class="r">Custo</th><th style="width:170px">Margem</th><th class="r">Vendas 30 dias</th></tr></thead><tbody>
        ${lista.map(p => { const m = DB.margem(p), x = mv[p.id]; return `<tr class="click" data-p="${p.id}" style="cursor:pointer;${p.ativo === false ? 'opacity:.5' : ''}">
          <td><b>${e(p.nome)}</b>${p.ativo === false ? ' <span class="badge tone-violet plain">inativo</span>' : ''}</td><td class="small">${DB.nomeCategoria(p.categoria)}</td>
          <td class="small">${TIPOS[p.tipo]}</td><td class="r">${F.moeda(p.preco)}${DB.porKg(p) ? '<span class="xs muted">/kg</span>' : ''}</td><td class="r muted">${F.moeda(DB.custoProduto(p))}</td>
          <td><div class="row" style="gap:8px"><div class="bar" style="flex:1;height:7px"><i style="width:${Math.max(0, Math.min(100, m)).toFixed(0)}%;${m < 45 ? 'background:var(--danger)' : m < 60 ? 'background:var(--warn)' : ''}"></i></div><b class="small ${m < 45 ? 'trend-down' : ''}" style="width:38px;text-align:right">${F.num(m, 0)}%</b></div></td>
          <td class="r">${x ? F.moeda(x.valor) : '<span class="muted">—</span>'}</td></tr>`; }).join('')}
      </tbody></table></div><div class="card-b xs muted">Custo = ingredientes da ficha técnica pelo custo médio de compra (não inclui gás, energia e mão de obra). Clique no produto para ver e ajustar a receita.</div></div>`;
    $$('[data-o]', root).forEach(b => b.onclick = () => { ordem = b.dataset.o; App.refresh(); });
    $('#pr-novo', root).onclick = () => editar();
    $$('[data-p]', root).forEach(tr => tr.onclick = () => detalhe(tr.dataset.p));
    if (params.id) { setTimeout(() => detalhe(params.id), 40); history.replaceState(null, '', '#/produtos'); }
  }

  function detalhe(id) {
    const p = DB.produto(id);
    if (!p) return;
    let ficha = (p.ficha || []).map(f => Object.assign({}, f));
    const m = UI.modal({
      title: p.nome, sub: `${DB.nomeCategoria(p.categoria)} · ${TIPOS[p.tipo]} · ${F.moeda(p.preco)}${DB.porKg(p) ? ' o quilo' : ''}`, size: 'wide',
      body: '<div id="pdx"></div>',
      footer: `<button class="btn left" id="pdx-edit">${icon('edit', 16)} Editar produto</button><button class="btn" data-close>Fechar</button>${p.tipo !== 'revenda' ? `<button class="btn primary" id="pdx-ok">${icon('check', 16)} Salvar receita</button>` : ''}`
    });
    const custoFicha = () => F.r2(ficha.reduce((s, f) => { const i = DB.insumo(f.insumo_id); return s + (i ? i.custo * (f.qtd || 0) : 0); }, 0));
    const desenhar = () => {
      const box = $('#pdx', m.el);
      if (p.tipo === 'revenda') {
        const mg = DB.margem(p);
        box.innerHTML = `<div class="stat-row"><div class="stat"><div class="l">Custo de compra</div><div class="v">${F.moeda(p.custo)}</div></div><div class="stat"><div class="l">Preço</div><div class="v">${F.moeda(p.preco)}</div></div><div class="stat"><div class="l">Margem</div><div class="v">${F.num(mg, 0)}%</div></div><div class="stat"><div class="l">Em estoque</div><div class="v">${DB.qtdTxt(p, p.estoque)}</div></div></div>
          <div class="xs muted mt">Mercadoria de revenda não tem receita: o custo vem da última compra (custo médio). Atualize em Estoque → Entrada.</div>`;
        return;
      }
      const c = custoFicha(), mg = p.preco ? (p.preco - c) / p.preco * 100 : 0;
      const sug = pct => Math.ceil(c / (1 - pct / 100) * 2) / 2;
      box.innerHTML = `
        <div class="stat-row">
          <div class="stat"><div class="l">Custo dos ingredientes</div><div class="v">${F.moeda(c)}${DB.porKg(p) ? '/kg' : ''}</div></div>
          <div class="stat"><div class="l">Preço de venda</div><div class="v">${F.moeda(p.preco)}</div></div>
          <div class="stat"><div class="l">Margem</div><div class="v ${mg < 45 ? 'trend-down' : 'trend-up'}">${F.num(mg, 0)}%</div></div>
          <div class="stat"><div class="l">Lucro bruto por ${DB.porKg(p) ? 'kg' : 'unidade'}</div><div class="v">${F.moeda(p.preco - c)}</div></div>
        </div>
        <div class="section-label mt">Ficha técnica · ingredientes para ${DB.porKg(p) ? '1 kg' : '1 unidade'}</div>
        <div class="table-wrap" style="border:1px solid var(--border);border-radius:12px"><table class="t"><thead><tr><th>Ingrediente</th><th style="width:120px">Quantidade</th><th class="r">Custo unit.</th><th class="r">Custo</th><th></th></tr></thead><tbody>
          ${ficha.map((f, k) => { const i = DB.insumo(f.insumo_id); return `<tr><td><select class="select" data-i="${k}" style="padding:6px 9px">${DB.insumosAtivos().map(x => `<option value="${x.id}" ${x.id === f.insumo_id ? 'selected' : ''}>${e(x.nome)}</option>`).join('')}</select></td>
            <td><div class="row" style="gap:6px"><input class="input num" data-q="${k}" value="${F.num(f.qtd, 3)}" inputmode="decimal" style="padding:6px 9px"><span class="xs muted">${i ? ({ KG: 'kg', L: 'L', UN: 'un' })[i.unidade] : ''}</span></div></td>
            <td class="r muted">${i ? F.moeda(i.custo) : '—'}</td><td class="r strong">${i ? F.moeda(i.custo * f.qtd) : '—'}</td>
            <td class="r"><button class="icon-btn" style="width:28px;height:28px;box-shadow:none" data-x="${k}" aria-label="Remover">${icon('x', 14)}</button></td></tr>`; }).join('')}
        </tbody></table></div>
        <button class="btn sm mt-s" id="pdx-add">${icon('plus', 14)} Ingrediente</button>
        <div class="card pad mt" style="background:var(--surface-2)"><div class="section-label">Preço sugerido pela margem</div>
          <div class="row wrap">${[50, 60, 70].map(x => `<span class="chip">${x}% → <b style="margin-left:4px">${F.moeda(sug(x))}</b></span>`).join('')}</div>
          <div class="xs muted mt-s">Lembre de comparar com o preço da concorrência do bairro. Custo não inclui gás, energia e mão de obra.</div></div>`;
      $$('[data-i]', box).forEach(s => s.onchange = () => { ficha[+s.dataset.i].insumo_id = s.value; desenhar(); });
      $$('[data-q]', box).forEach(i => i.onchange = () => { const v = F.parseNum(i.value); ficha[+i.dataset.q].qtd = isNaN(v) ? 0 : v; desenhar(); });
      $$('[data-x]', box).forEach(b => b.onclick = () => { ficha.splice(+b.dataset.x, 1); desenhar(); });
      $('#pdx-add', box).onclick = () => { const usado = new Set(ficha.map(f => f.insumo_id)); const i = DB.insumosAtivos().find(x => !usado.has(x.id)); if (i) { ficha.push({ insumo_id: i.id, qtd: 0.01 }); desenhar(); } };
    };
    desenhar();
    const ok = $('#pdx-ok', m.el);
    if (ok) ok.onclick = () => { if (UI.run(() => DB.salvarFicha(p.id, ficha), 'Receita salva. O custo e a margem já foram atualizados.')) { m.close(); App.refresh(); } };
    $('#pdx-edit', m.el).onclick = () => { m.close(); editar(p); };
  }

  function editar(p) {
    UI.form({ title: p ? 'Editar produto' : 'Novo produto', sub: p ? '' : 'Depois de salvar, monte a ficha técnica (receita) para o sistema calcular o custo',
      fields: [
        { name: 'nome', label: 'Nome', value: p ? p.nome : '', span: true, autofocus: true },
        { name: 'categoria', label: 'Categoria', type: 'select', value: p ? p.categoria : 'paes', options: DB.CATEGORIAS },
        { name: 'tipo', label: 'Tipo', type: 'select', value: p ? p.tipo : 'producao', options: Object.entries(TIPOS) },
        { name: 'unidade', label: 'Vende por', type: 'select', value: p ? p.unidade : 'UN', options: [['UN', 'Unidade'], ['KG', 'Quilo (balança)']] },
        { name: 'preco', label: 'Preço de venda (R$)', type: 'money', value: p ? p.preco : '' },
        { name: 'custo', label: 'Custo de compra (só revenda)', type: 'money', value: p && p.tipo === 'revenda' ? p.custo : '' },
        { name: 'estoque_minimo', label: 'Estoque mínimo (só revenda)', type: 'number', decimals: 3, value: p ? p.estoque_minimo : 0 },
        { name: 'encomenda', label: 'Aceita encomenda (aparece no link)', type: 'checkbox', value: p ? p.encomenda : true },
        { name: 'ativo', label: 'Ativo (aparece no balcão)', type: 'checkbox', value: p ? p.ativo !== false : true }
      ],
      onSubmit: d => { const r = UI.run(() => DB.salvarProduto(Object.assign({ id: p && p.id }, d)), 'Produto salvo.'); if (r) { App.refresh(); if (!p && r.tipo !== 'revenda') setTimeout(() => detalhe(r.id), 60); } return r; } });
  }

  return { title: 'Produtos e custos', render };
})();
