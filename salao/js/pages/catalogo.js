window.Pages = window.Pages || {};
Pages.catalogo = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let aba = 'servicos';
  const CATS = DB.CATEGORIAS;
  const nomeCat = k => (CATS.find(c => c[0] === k) || [k, k])[1];

  function vendidos30() {
    const H = DB.hoje(), de = F.addDias(H, -29), r = {};
    DB.S.comandas.forEach(c => {
      if (c.status !== 'finalizada' || c.data < de) return;
      c.itens.forEach(i => { const x = r[i.ref_id] = r[i.ref_id] || { qtd: 0, valor: 0 }; x.qtd += i.qtd; x.valor += i.valor_liquido || 0; });
    });
    return r;
  }

  function render(root, params, opts) {
    if (!(opts && opts.refresh) && params.aba) aba = params.aba;
    const admin = DB.pode('admin'), v = vendidos30();
    const baixo = DB.S.produtos.filter(p => p.ativo !== false && p.estoque <= p.estoque_minimo);
    let corpo;
    if (aba === 'servicos') {
      corpo = `<div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Serviço</th><th>Tipo</th><th class="r">Duração</th><th class="r">Preço</th><th class="r">Últimos 30 dias</th><th>No link</th><th></th></tr></thead><tbody>
        ${DB.S.servicos.map(s => `<tr ${s.ativo === false ? 'style="opacity:.5"' : ''}><td><b>${e(s.nome)}</b>${s.ativo === false ? ' <span class="badge tone-violet plain">inativo</span>' : ''}</td>
          <td>${nomeCat(s.categoria)}<div class="sub">${e(DB.quemFaz([s.id]).map(b => b.nome.split(' ')[0]).join(', ') || 'ninguém faz')}</div></td><td class="r">${F.duracao(s.duracao)}</td><td class="r strong">${F.moeda(s.preco)}</td>
          <td class="r">${v[s.id] ? `${v[s.id].qtd}x <div class="sub">${F.moeda(v[s.id].valor)}</div>` : '—'}</td>
          <td>${s.no_link !== false ? UI.badge('confirmado', 'Sim') : '<span class="muted small">Só no balcão</span>'}</td>
          <td class="r">${admin ? `<button class="btn sm" data-srv="${s.id}">${icon('edit', 14)} Editar</button>` : ''}</td></tr>`).join('')}
        </tbody></table></div></div>`;
    } else {
      corpo = `${baixo.length ? `<div class="alert warn mb">${icon('package', 16)}<div><b>Repor estoque:</b> ${baixo.map(p => `${e(p.nome)} (${p.estoque} un.)`).join(', ')}.</div></div>` : ''}
        <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Produto</th><th class="r">Preço</th><th class="r">Custo</th><th class="r">Margem</th><th class="r">Estoque</th><th class="r">Vendidos (30 dias)</th><th></th></tr></thead><tbody>
        ${DB.S.produtos.map(p => `<tr ${p.ativo === false ? 'style="opacity:.5"' : ''}><td><b>${e(p.nome)}</b></td><td class="r strong">${F.moeda(p.preco)}</td><td class="r">${F.moeda(p.custo)}</td>
          <td class="r">${p.preco ? F.num((p.preco - p.custo) / p.preco * 100, 0) + '%' : '—'}</td>
          <td class="r"><b>${p.estoque}</b> ${p.estoque <= 0 ? UI.badge('zerado') : p.estoque <= p.estoque_minimo ? UI.badge('baixo') : ''}<div class="sub">mínimo ${p.estoque_minimo}</div></td>
          <td class="r">${v[p.id] ? `${v[p.id].qtd} un. <div class="sub">${F.moeda(v[p.id].valor)}</div>` : '—'}</td>
          <td class="r nowrap">${admin ? `<button class="btn sm" data-ent="${p.id}">${icon('plus', 14)} Entrada</button> <button class="btn sm ghost" data-prd="${p.id}">${icon('edit', 14)}</button>` : ''}</td></tr>`).join('')}
        </tbody></table></div></div>`;
    }
    root.innerHTML = `
      <div class="row wrap between mb">
        <div class="tabs"><button class="tab ${aba === 'servicos' ? 'on' : ''}" data-aba="servicos">Serviços <span class="muted">${DB.S.servicos.length}</span></button>
          <button class="tab ${aba === 'produtos' ? 'on' : ''}" data-aba="produtos">Produtos ${baixo.length ? `<span class="badge tone-red plain">${baixo.length}</span>` : `<span class="muted">${DB.S.produtos.length}</span>`}</button></div>
        ${admin ? `<button class="btn primary" id="ct-novo">${icon('plus', 16)} ${aba === 'servicos' ? 'Novo serviço' : 'Novo produto'}</button>` : '<span class="small muted">Só o administrador altera preços e estoque.</span>'}
      </div>${corpo}`;
    $$('[data-aba]', root).forEach(t => t.onclick = () => { aba = t.dataset.aba; App.refresh(); });
    $$('[data-srv]', root).forEach(b => b.onclick = () => editarServico(b.dataset.srv));
    $$('[data-prd]', root).forEach(b => b.onclick = () => editarProduto(b.dataset.prd));
    $$('[data-ent]', root).forEach(b => b.onclick = () => {
      const p = DB.produto(b.dataset.ent);
      UI.form({ title: 'Entrada de estoque', sub: `${e(p.nome)} · hoje: ${p.estoque} un.`, cols: 1, submit: 'Dar entrada',
        fields: [{ name: 'qtd', label: 'Quantidade que chegou', type: 'number', autofocus: true }],
        onSubmit: d => { const ok = UI.run(() => DB.entradaEstoque(p.id, d.qtd), 'Estoque atualizado.'); if (ok) App.refresh(); return ok; } });
    });
    const nv = $('#ct-novo', root);
    if (nv) nv.onclick = () => aba === 'servicos' ? editarServico() : editarProduto();
  }

  function editarServico(id) {
    const s = id ? DB.servico(id) : { categoria: 'cabelo', duracao: 30, no_link: true };
    UI.form({
      title: id ? 'Editar serviço' : 'Novo serviço', sub: 'A duração define quanto espaço o serviço ocupa na agenda',
      fields: [
        { name: 'nome', label: 'Nome', value: s.nome || '', span: true },
        { name: 'categoria', label: 'Tipo', type: 'select', options: CATS, value: s.categoria, hint: 'O clube cobre por tipo de serviço' },
        { name: 'duracao', label: 'Duração (minutos)', type: 'number', value: s.duracao },
        { name: 'preco', label: 'Preço (R$)', type: 'money', value: s.preco },
        { name: 'no_link', label: 'Aparece no link de agendamento', type: 'checkbox', value: s.no_link !== false },
        { name: 'ativo', label: 'Ativo', type: 'checkbox', value: s.ativo !== false }
      ],
      onSubmit: d => { const ok = UI.run(() => DB.salvarServico(Object.assign({ id }, d)), 'Serviço salvo.'); if (ok) App.refresh(); return ok; }
    });
  }
  function editarProduto(id) {
    const p = id ? DB.produto(id) : { estoque_minimo: 3 };
    UI.form({
      title: id ? 'Editar produto' : 'Novo produto', sub: id ? '' : 'O estoque entra pelo botão "Entrada"',
      fields: [
        { name: 'nome', label: 'Nome', value: p.nome || '', span: true },
        { name: 'preco', label: 'Preço de venda (R$)', type: 'money', value: p.preco },
        { name: 'custo', label: 'Custo (R$)', type: 'money', value: p.custo },
        { name: 'estoque_minimo', label: 'Estoque mínimo', type: 'number', value: p.estoque_minimo },
        { name: 'ativo', label: 'Ativo', type: 'checkbox', value: p.ativo !== false }
      ],
      onSubmit: d => { const ok = UI.run(() => DB.salvarProduto(Object.assign({ id }, d)), 'Produto salvo.'); if (ok) App.refresh(); return ok; }
    });
  }

  return { title: 'Serviços e produtos', render };
})();
