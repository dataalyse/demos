window.Pages = window.Pages || {};
// Estoque de insumos (baixa automática pela ficha técnica) e de mercadorias de revenda
Pages.estoque = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let aba = 'insumos';
  const UN = { KG: 'kg', L: 'L', UN: 'un' };

  function render(root) {
    const ins = DB.insumosAtivos().slice().sort((a, b) => ({ zerado: 0, baixo: 1, ok: 2 }[DB.situacaoEstoque(a)] - { zerado: 0, baixo: 1, ok: 2 }[DB.situacaoEstoque(b)]) || a.nome.localeCompare(b.nome));
    const rev = DB.produtosAtivos().filter(p => p.tipo === 'revenda');
    const admin = DB.pode('admin');
    const valorIns = ins.reduce((s, i) => s + Math.max(0, i.estoque) * i.custo, 0);
    const valorRev = rev.reduce((s, p) => s + Math.max(0, p.estoque) * p.custo, 0);
    root.innerHTML = `
      <div class="grid g-kpi" style="margin-bottom:16px">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-red">${icon('alert', 17)}</span>Abaixo do mínimo</div><div class="kpi-value">${DB.insumosBaixos().length + DB.revendaBaixa().length}</div><div class="kpi-foot">${DB.insumosBaixos().length} insumo(s) · ${DB.revendaBaixa().length} mercadoria(s)</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-lime">${icon('package', 17)}</span>Valor em insumos</div><div class="kpi-value">${F.moeda(valorIns)}</div><div class="kpi-foot">pelo custo médio de compra</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('store', 17)}</span>Valor em mercadorias</div><div class="kpi-value">${F.moeda(valorRev)}</div><div class="kpi-foot">leite, frios, bebidas</div></div>
      </div>
      <div class="toolbar">
        <div class="tabs">${[['insumos', 'Insumos da produção'], ['revenda', 'Mercadorias de revenda'], ['ajustes', 'Ajustes e contagens']].map(([k, l]) => `<button class="tab ${aba === k ? 'on' : ''}" data-a="${k}">${l}</button>`).join('')}</div>
        <div class="topbar-spacer"></div>
        <button class="btn" id="es-lista">${icon('truck', 16)} Lista de compras</button>
        ${admin && aba === 'insumos' ? `<button class="btn primary" id="es-novo">${icon('plus', 16)} Novo insumo</button>` : ''}
      </div>
      <div class="card" id="es-corpo"></div>`;
    $$('[data-a]', root).forEach(b => b.onclick = () => { aba = b.dataset.a; App.refresh(); });
    $('#es-lista', root).onclick = listaCompras;
    const nv = $('#es-novo', root); if (nv) nv.onclick = () => editarInsumo();
    const corpo = $('#es-corpo', root);
    if (aba === 'insumos') {
      corpo.innerHTML = `<div class="table-wrap"><table class="t"><thead><tr><th>Insumo</th><th>Fornecedor</th><th class="r">Em estoque</th><th class="r">Mínimo</th><th class="r">Usa por dia</th><th class="r">Dura</th><th class="r">Custo</th><th>Situação</th><th></th></tr></thead><tbody>
        ${ins.map(i => { const c = DB.consumoMedio(i.id), dura = c ? i.estoque / c : null; return `<tr>
          <td><b>${e(i.nome)}</b></td><td class="small muted">${e(i.fornecedor || '—')}</td>
          <td class="r strong">${F.qtd(i.estoque, i.unidade)} ${UN[i.unidade]}</td><td class="r muted">${F.qtd(i.estoque_minimo, i.unidade)}</td>
          <td class="r">${c ? F.num(c, c < 1 ? 2 : 1) + ' ' + UN[i.unidade] : '—'}</td>
          <td class="r ${dura != null && dura < 3 ? 'trend-down strong' : ''}">${dura != null ? (dura > 60 ? '+60 dias' : F.num(dura, 1) + ' dia(s)') : '—'}</td>
          <td class="r">${F.moeda(i.custo)}/${UN[i.unidade]}</td><td>${UI.badge(DB.situacaoEstoque(i))}</td>
          <td class="r nowrap"><button class="btn sm" data-ent="${i.id}">${icon('plus', 14)} Entrada</button> <button class="btn sm ghost" data-aj="${i.id}" title="Contagem / ajuste">${icon('edit', 14)}</button>${admin ? ` <button class="btn sm ghost" data-ed="${i.id}" title="Editar cadastro">${icon('settings', 14)}</button>` : ''}</td></tr>`; }).join('')}
      </tbody></table></div><div class="card-b xs muted">O estoque de insumos baixa sozinho quando a produção é registrada (pela ficha técnica de cada produto) e quando sai café, suco ou misto quente no balcão.</div>`;
      $$('[data-ent]', corpo).forEach(b => b.onclick = () => entradaInsumo(b.dataset.ent));
      $$('[data-aj]', corpo).forEach(b => b.onclick = () => ajustar('insumo', b.dataset.aj));
      $$('[data-ed]', corpo).forEach(b => b.onclick = () => editarInsumo(DB.insumo(b.dataset.ed)));
    } else if (aba === 'revenda') {
      corpo.innerHTML = `<div class="table-wrap"><table class="t"><thead><tr><th>Mercadoria</th><th class="r">Em estoque</th><th class="r">Mínimo</th><th class="r">Custo</th><th class="r">Preço</th><th class="r">Margem</th><th>Situação</th><th></th></tr></thead><tbody>
        ${rev.map(p => `<tr><td><b>${e(p.nome)}</b></td><td class="r strong">${DB.qtdTxt(p, p.estoque)}</td><td class="r muted">${DB.qtdTxt(p, p.estoque_minimo)}</td>
          <td class="r">${F.moeda(p.custo)}</td><td class="r">${F.moeda(p.preco)}</td><td class="r">${F.num(DB.margem(p), 0)}%</td><td>${UI.badge(DB.situacaoEstoque(p))}</td>
          <td class="r nowrap"><button class="btn sm" data-ent="${p.id}">${icon('plus', 14)} Entrada</button> <button class="btn sm ghost" data-aj="${p.id}" title="Contagem / ajuste">${icon('edit', 14)}</button></td></tr>`).join('')}
      </tbody></table></div><div class="card-b xs muted">Mercadorias de revenda baixam a cada venda no balcão. Frios são controlados em kg.</div>`;
      $$('[data-ent]', corpo).forEach(b => b.onclick = () => entradaProduto(b.dataset.ent));
      $$('[data-aj]', corpo).forEach(b => b.onclick = () => ajustar('produto', b.dataset.aj));
    } else {
      const aj = DB.S.ajustes.slice().reverse();
      corpo.innerHTML = aj.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Data</th><th>Item</th><th class="r">Antes</th><th class="r">Contado</th><th>Motivo</th><th>Quem</th></tr></thead><tbody>
        ${aj.map(a => { const x = a.tipo === 'insumo' ? DB.insumo(a.item_id) : DB.produto(a.item_id); return `<tr><td>${F.data(a.data)}</td><td>${e(x ? x.nome : '?')}</td><td class="r">${F.num(a.de, 3)}</td><td class="r strong">${F.num(a.para, 3)}</td><td>${e(a.motivo)}</td><td>${e((DB.S.usuarios.find(u => u.id === a.usuario_id) || {}).nome || '')}</td></tr>`; }).join('')}
      </tbody></table></div>` : UI.empty('Nenhum ajuste ainda. Use o lápis ao lado de cada item para registrar uma contagem.', 'edit');
    }
  }

  function entradaInsumo(id) {
    const i = DB.insumo(id), admin = DB.pode('admin');
    UI.form({ title: 'Entrada de ' + i.nome, sub: `Estoque atual: ${F.qtd(i.estoque, i.unidade)} ${UN[i.unidade]} · custo médio ${F.moeda(i.custo)}/${UN[i.unidade]}`,
      fields: [{ name: 'qtd', label: `Quantidade que chegou (${UN[i.unidade]})`, type: 'number', decimals: 3, autofocus: true }, { name: 'custo', label: `Custo por ${UN[i.unidade]} (R$)`, type: 'money', value: i.custo, hint: 'Atualiza o custo médio e o custo dos produtos' },
        admin ? { name: 'lancar', label: 'Lançar a compra no financeiro', type: 'checkbox', value: true, span: true } : null].filter(Boolean),
      onSubmit: d => { const r = UI.run(() => DB.entradaInsumo(id, d.qtd, d.custo, d.lancar), 'Entrada registrada.'); if (r) App.refresh(); return r; } });
  }
  function entradaProduto(id) {
    const p = DB.produto(id);
    UI.form({ title: 'Entrada de ' + p.nome, sub: `Estoque atual: ${DB.qtdTxt(p, p.estoque)} · custo ${F.moeda(p.custo)}`,
      fields: [{ name: 'qtd', label: `Quantidade que chegou (${DB.porKg(p) ? 'kg' : 'un'})`, type: 'number', decimals: DB.porKg(p) ? 3 : 0, autofocus: true }, { name: 'custo', label: 'Custo de compra por unidade (R$)', type: 'money', value: p.custo }],
      onSubmit: d => { const r = UI.run(() => DB.entradaProduto(id, d.qtd, d.custo), 'Entrada registrada.'); if (r) App.refresh(); return r; } });
  }
  function ajustar(tipo, id) {
    const x = tipo === 'insumo' ? DB.insumo(id) : DB.produto(id);
    UI.form({ title: 'Contagem de ' + x.nome, sub: `O sistema diz ${F.num(x.estoque, 3)}. Digite o que foi contado.`, cols: 1,
      fields: [{ name: 'novo', label: 'Quantidade contada', type: 'number', decimals: 3, autofocus: true }, { name: 'motivo', label: 'Motivo', type: 'select', options: ['Contagem do estoque', 'Quebra / caiu no chão', 'Vencido', 'Consumo interno (funcionários)', 'Erro de lançamento'] }],
      onSubmit: d => { const r = UI.run(() => DB.ajustarEstoque(tipo, id, d.novo, d.motivo), 'Estoque ajustado.'); if (r) App.refresh(); return r; } });
  }
  function editarInsumo(i) {
    UI.form({ title: i ? 'Editar insumo' : 'Novo insumo',
      fields: [{ name: 'nome', label: 'Nome', value: i ? i.nome : '', span: true, autofocus: true }, { name: 'unidade', label: 'Unidade', type: 'select', value: i ? i.unidade : 'KG', options: [['KG', 'Quilo (kg)'], ['L', 'Litro (L)'], ['UN', 'Unidade']] },
        { name: 'custo', label: 'Custo por unidade (R$)', type: 'money', value: i ? i.custo : '' }, { name: 'estoque_minimo', label: 'Estoque mínimo', type: 'number', decimals: 3, value: i ? i.estoque_minimo : 0 },
        { name: 'fornecedor', label: 'Fornecedor', value: i ? i.fornecedor : '' }],
      onSubmit: d => { const r = UI.run(() => DB.salvarInsumo(Object.assign({ id: i && i.id }, d)), 'Insumo salvo.'); if (r) App.refresh(); return r; } });
  }

  // Pedido sugerido: o que está abaixo do mínimo, para cobrir 7 dias de consumo, separado por fornecedor
  function listaCompras() {
    const porForn = {};
    DB.insumosBaixos().forEach(i => {
      const c = DB.consumoMedio(i.id);
      const q = Math.max(i.estoque_minimo * 2 - i.estoque, c * 7 - i.estoque, 0);
      const qq = i.unidade === 'UN' ? Math.ceil(q / 10) * 10 : Math.ceil(q);
      (porForn[i.fornecedor || 'Sem fornecedor'] = porForn[i.fornecedor || 'Sem fornecedor'] || []).push(`${F.qtd(qq, i.unidade)} ${UN[i.unidade]} de ${i.nome}`);
    });
    DB.revendaBaixa().forEach(p => { (porForn['Mercadorias de revenda'] = porForn['Mercadorias de revenda'] || []).push(`${DB.qtdTxt(p, Math.max(p.estoque_minimo * 2 - p.estoque, 1))} de ${p.nome}`); });
    const blocos = Object.entries(porForn);
    const texto = blocos.map(([f, l]) => `*${f}*\n` + l.map(x => '• ' + x).join('\n')).join('\n\n');
    UI.modal({ title: 'Lista de compras', sub: 'O que está abaixo do mínimo, em quantidade para cerca de 1 semana',
      body: blocos.length ? blocos.map(([f, l]) => `<div class="section-label mt-s">${e(f)}</div><div class="list" style="border:1px solid var(--border);border-radius:12px">${l.map(x => `<div class="li">${icon('check', 15)}<div class="li-main"><b>${e(x)}</b></div></div>`).join('')}</div>`).join('') : UI.empty('Nada abaixo do mínimo. Estoque em dia!', 'check'),
      footer: blocos.length ? `<button class="btn" data-close>Fechar</button><button class="btn primary" id="lc-copy">${icon('copy', 16)} Copiar para o WhatsApp</button>` : '<button class="btn primary" data-close>Fechar</button>' });
    const cp = document.getElementById('lc-copy');
    if (cp) cp.onclick = () => UI.copiar('Pedido ' + DB.S.loja.nome + ' (' + F.data(DB.hoje()) + ')\n\n' + texto, 'Lista copiada. Cole na conversa com o fornecedor.');
  }

  return { title: 'Estoque', render };
})();
