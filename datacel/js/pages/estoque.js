// Estoque: peças, acessórios, aparelhos, fornecedores e RMA; entrada de mercadoria, ajuste, cotação
window.Pages = window.Pages || {};
Pages.estoque = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let aba = 'pecas', q = '', soBaixo = false;
  const CAT_PECA = ['Tela', 'Bateria', 'Conector', 'Câmera', 'Flex', 'Tampa', 'Alto-falante', 'Outro'];
  const CAT_ACESS = ['Películas', 'Capinhas', 'Carregadores', 'Cabos', 'Fones', 'Suportes', 'Outros'];

  function render(root, params) {
    if (params.aba) aba = params.aba;
    if (params.q != null) q = params.q;
    if (params.aba || params.q) history.replaceState(null, '', '#/estoque');
    const adm = DB.pode('custo');
    const baixo = DB.abaixoMinimo();
    const valorEstoque = DB.S.pecas.reduce((s, p) => s + p.qtd * p.custo, 0) + DB.S.acessorios.reduce((s, a) => s + a.qtd * a.custo, 0);
    const rmaAbertas = DB.S.rma.filter(r => ['aberto', 'enviado'].includes(r.status));
    root.innerHTML = `
      <div class="kpis ${adm ? '' : 'k3'}">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('package', 16)}</span>Peças</div><div class="kpi-value">${DB.S.pecas.reduce((s, p) => s + p.qtd, 0)}</div><div class="kpi-foot">${DB.S.pecas.length} itens cadastrados</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-violet">${icon('tag', 16)}</span>Acessórios</div><div class="kpi-value">${DB.S.acessorios.reduce((s, a) => s + a.qtd, 0)}</div><div class="kpi-foot">${DB.S.acessorios.length} itens cadastrados</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-warn">${icon('alert', 16)}</span>Abaixo do mínimo</div><div class="kpi-value">${baixo.length}</div><div class="kpi-foot">${rmaAbertas.length} RMA em andamento</div></div>
        ${adm ? `<div class="card kpi adm-only"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('wallet', 16)}</span>Valor em estoque</div><div class="kpi-value">${F.moeda(valorEstoque)}</div><div class="kpi-foot">peças e acessórios, a custo</div></div>` : ''}
      </div>
      <div class="page-h">
        <div class="tabs" role="tablist">${[['pecas', 'Peças'], ['acessorios', 'Acessórios'], ['aparelhos', 'Aparelhos'], ['fornecedores', 'Fornecedores'], ['rma', `RMA${rmaAbertas.length ? ' (' + rmaAbertas.length + ')' : ''}`]].map(([k, l]) => `<button class="tab ${aba === k ? 'on' : ''}" data-aba="${k}">${l}</button>`).join('')}</div>
        <div class="input-icon grow">${icon('search', 16)}<input class="input" id="es-q" placeholder="Buscar item, modelo compatível, código" value="${e(q)}"></div>
        <button class="btn" id="es-cot">${icon('doc', 16)} Lista de cotação</button>
        ${adm ? `<button class="btn primary" id="es-ent">${icon('download', 16)} Entrada de mercadoria</button>` : ''}
      </div>
      <div id="es-area"></div>`;
    const desenhar = () => area($('#es-area'));
    desenhar();
    $$('[data-aba]', root).forEach(b => b.onclick = () => { aba = b.dataset.aba; $$('[data-aba]', root).forEach(x => x.classList.toggle('on', x === b)); desenhar(); });
    $('#es-q').oninput = UI.debounce(ev => { q = ev.target.value; desenhar(); }, 120);
    $('#es-cot').onclick = () => cotacao();
    if ($('#es-ent')) $('#es-ent').onclick = () => entrada();
  }

  function sitItem(atual, min) { return atual <= 0 ? 'zerado' : atual < min ? 'baixo' : 'ok'; }
  function area(box) {
    const adm = DB.pode('custo'), tec = DB.U.perfil === 'tecnico';
    const t = F.semAcento(q.trim());
    const filtro = `<label class="check small"><input type="checkbox" id="es-baixo" ${soBaixo ? 'checked' : ''}> Só abaixo do mínimo</label>`;
    if (aba === 'pecas') {
      const l = DB.S.pecas.filter(p => (!t || F.semAcento(p.nome + ' ' + p.compativel.join(' ') + ' ' + p.categoria).includes(t)) && (!soBaixo || DB.disponivel(p.id) < p.minimo)).sort((a, b) => a.categoria.localeCompare(b.categoria) || a.nome.localeCompare(b.nome));
      box.innerHTML = `<div class="row between mb wrap">${filtro}${adm ? `<button class="btn sm" id="es-nova">${icon('plus', 14)} Nova peça</button>` : ''}</div>
        <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Peça</th><th class="hide-sm">Compatível</th><th class="hide-sm">Local</th><th class="r">Estoque</th><th class="r">Reserv.</th><th class="r">Livre</th><th class="r">Mín.</th>${adm ? '<th class="r">Custo</th>' : ''}${tec ? '' : '<th class="r">Preço sug.</th>'}<th class="r hide-sm">Saídas 30d</th></tr></thead><tbody>
        ${l.map(p => { const d = DB.disponivel(p.id), s = sitItem(d, p.minimo); return `<tr class="click" data-it="${p.id}" data-tp="peca"><td><b>${e(p.nome)}</b><div class="sub">${e(p.categoria)} · ${e(p.qualidade)} · ${e((DB.fornecedor(p.fornecedorId) || {}).nome || '—')}</div></td><td class="hide-sm small">${e(p.compativel.join(', '))}</td><td class="hide-sm small">${e(p.localizacao || '—')}</td><td class="r">${p.qtd}</td><td class="r muted">${p.qtd - d || ''}</td><td class="r strong ${s === 'zerado' ? 'txt-danger' : s === 'baixo' ? 'txt-warn' : ''}">${d}</td><td class="r">${p.minimo}</td>${adm ? `<td class="r muted">${F.moeda(p.custo)}</td>` : ''}${tec ? '' : `<td class="r">${F.moeda(p.precoSugerido)}</td>`}<td class="r hide-sm">${DB.giro30('peca', p.id)}</td></tr>`; }).join('') || `<tr><td colspan="10">${UI.empty('Nenhuma peça encontrada.', 'package')}</td></tr>`}
        </tbody></table></div></div>`;
    } else if (aba === 'acessorios') {
      const l = DB.S.acessorios.filter(a => (!t || F.semAcento(a.nome + ' ' + a.categoria + ' ' + a.codigoBarras).includes(t)) && (!soBaixo || a.qtd < a.minimo)).sort((a, b) => a.categoria.localeCompare(b.categoria) || a.nome.localeCompare(b.nome));
      box.innerHTML = `<div class="row between mb wrap">${filtro}${adm ? `<button class="btn sm" id="es-nova">${icon('plus', 14)} Novo acessório</button>` : ''}</div>
        <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Acessório</th><th class="hide-sm">Código de barras</th><th class="r">Estoque</th><th class="r">Mín.</th>${adm ? '<th class="r">Custo</th>' : ''}${tec ? '' : '<th class="r">Preço</th>'}${adm ? '<th class="r">Margem</th>' : ''}<th class="r hide-sm">Saídas 30d</th></tr></thead><tbody>
        ${l.map(a => { const s = sitItem(a.qtd, a.minimo); return `<tr class="click" data-it="${a.id}" data-tp="acessorio"><td><b>${e(a.nome)}</b><div class="sub">${e(a.categoria)} · ${e((DB.fornecedor(a.fornecedorId) || {}).nome || '—')}</div></td><td class="hide-sm mono small">${a.codigoBarras || '—'}</td><td class="r strong ${s === 'zerado' ? 'txt-danger' : s === 'baixo' ? 'txt-warn' : ''}">${a.qtd}</td><td class="r">${a.minimo}</td>${adm ? `<td class="r muted">${F.moeda(a.custo)}</td>` : ''}${tec ? '' : `<td class="r">${F.moeda(a.preco)}</td>`}${adm ? `<td class="r">${F.pct(a.preco ? (a.preco - a.custo) / a.preco * 100 : 0)}</td>` : ''}<td class="r hide-sm">${DB.giro30('acessorio', a.id)}</td></tr>`; }).join('') || `<tr><td colspan="8">${UI.empty('Nenhum acessório encontrado.', 'tag')}</td></tr>`}
        </tbody></table></div></div>`;
    } else if (aba === 'aparelhos') {
      const l = DB.S.aparelhos.filter(a => ['a_venda', 'em_revisao', 'reservado'].includes(a.status) && (!t || F.semAcento(DB.descAparelho(a) + ' ' + a.cor + ' ' + a.imei).includes(t)));
      box.innerHTML = `<div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Aparelho</th><th class="hide-sm">IMEI</th><th class="r">Dias na loja</th>${tec ? '' : '<th class="r">Preço</th>'}${adm ? '<th class="r">Custo total</th>' : ''}<th>Situação</th></tr></thead><tbody>
        ${l.map(a => `<tr class="click" data-ap="${a.id}"><td><b>${e(DB.descAparelho(a))}</b><div class="sub">${e(a.cor)} · ${e(a.condicao)}</div></td><td class="hide-sm mono small">${a.imei}</td><td class="r">${DB.diasNaLoja(a)}</td>${tec ? '' : `<td class="r">${a.preco ? F.moeda(a.preco) : '—'}</td>`}${adm ? `<td class="r muted">${F.moeda(DB.custoTotalAparelho(a))}</td>` : ''}<td>${UI.badge(a.status)}</td></tr>`).join('') || `<tr><td colspan="6">${UI.empty('Nenhum aparelho em estoque.', 'phone2')}</td></tr>`}
        </tbody></table></div></div><div class="xs muted mt-s">Compra, troca, revisão e venda de aparelhos ficam em <a href="#/seminovos">Seminovos</a>.</div>`;
      $$('[data-ap]', box).forEach(tr => tr.onclick = () => Pages.seminovos.ficha(tr.dataset.ap));
    } else if (aba === 'fornecedores') {
      const mes = DB.hoje().slice(0, 7);
      box.innerHTML = `${adm ? `<div class="row mb"><button class="btn sm" id="es-forn">${icon('plus', 14)} Novo fornecedor</button></div>` : ''}
        <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Fornecedor</th><th class="hide-sm">Contato</th><th class="r">Prazo</th><th class="r">Itens no mês</th>${adm ? '<th class="r">Comprado no mês</th>' : ''}<th class="r">RMA no mês</th><th class="r">RMA telas</th><th></th></tr></thead><tbody>
        ${DB.S.fornecedores.filter(f => !t || F.semAcento(f.nome).includes(t)).map(f => { const i = DB.indicadoresFornecedor(f.id, mes); return `<tr ${adm ? `class="click" data-fn="${f.id}"` : ''}><td><b>${e(f.nome)}</b><div class="sub">${f.cnpj ? F.doc(f.cnpj) : ''}${f.obs ? ' · ' + e(f.obs) : ''}</div></td><td class="hide-sm">${e(f.contato || '—')}<div class="sub">${F.fone(f.telefone)}</div></td><td class="r">${f.prazoEntregaDias} dia(s)</td><td class="r">${i.qtdMes}</td>${adm ? `<td class="r">${F.moeda(i.valorMes)}</td>` : ''}<td class="r ${i.rmaPct >= 10 ? 'txt-danger strong' : ''}">${F.pct(i.rmaPct)}</td><td class="r ${i.rmaTelasPct >= 15 ? 'txt-danger strong' : ''}">${F.pct(i.rmaTelasPct)}${i.rmaTelasPct >= 15 ? ' ⚠' : ''}</td><td class="r"><button class="btn sm wa" data-wafn="${f.id}" aria-label="WhatsApp">${icon('message', 13)}</button></td></tr>`; }).join('')}
        </tbody></table></div></div>`;
      $$('[data-fn]', box).forEach(tr => tr.onclick = ev => { if (ev.target.closest('button')) return; fornecedor(tr.dataset.fn); });
      $$('[data-wafn]', box).forEach(b => b.onclick = ev => { ev.stopPropagation(); const f = DB.fornecedor(b.dataset.wafn); UI.abrirWhats(UI.whatsLink(f.telefone, `Olá, ${f.contato || f.nome}! Aqui é da ${DB.S.cfg.loja.nome}.`)); });
      if ($('#es-forn')) $('#es-forn').onclick = () => fornecedor();
    } else {
      const l = DB.S.rma.slice().sort((a, b) => (['aberto', 'enviado'].includes(b.status) - ['aberto', 'enviado'].includes(a.status)) || b.dt.localeCompare(a.dt)).filter(r => !t || F.semAcento(DB.nomeItem('peca', r.pecaId) + ' ' + (DB.fornecedor(r.fornecedorId) || {}).nome).includes(t));
      box.innerHTML = `<div class="row mb"><button class="btn sm" id="es-rma">${icon('plus', 14)} Nova RMA</button><span class="xs muted">Peça com defeito volta ao fornecedor: Aberto → Enviado → Trocado / Reembolsado / Negado.</span></div>
        <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>RMA</th><th>Peça</th><th class="hide-sm">Fornecedor</th><th class="r">Qtd</th><th class="hide-sm">Motivo</th>${adm ? '<th class="r">Valor</th>' : ''}<th>Status</th><th></th></tr></thead><tbody>
        ${l.map(r => `<tr><td><b>#${r.num}</b><div class="sub">${F.data(r.dt)}${r.osId ? ' · OS #' + (DB.os(r.osId) || {}).num : ''}</div></td><td>${e(DB.nomeItem('peca', r.pecaId))}</td><td class="hide-sm">${e((DB.fornecedor(r.fornecedorId) || {}).nome || '—')}</td><td class="r">${r.qtd}</td><td class="hide-sm small">${e(r.motivo)}</td>${adm ? `<td class="r">${F.moeda(r.valor)}</td>` : ''}<td>${UI.badge(r.status)}${r.resolvidoEm ? `<div class="sub">${F.dataCurta(r.resolvidoEm)}</div>` : ''}</td>
          <td class="r" style="white-space:nowrap">${r.status === 'aberto' ? `<button class="btn sm" data-rm="${r.id}" data-para="enviado">Marcar enviado</button>` : r.status === 'enviado' ? `<button class="btn sm ok" data-rm="${r.id}" data-para="trocado">Trocado</button> <button class="btn sm" data-rm="${r.id}" data-para="reembolsado">Reembolsado</button> <button class="btn sm danger" data-rm="${r.id}" data-para="negado">Negado</button>` : ''}</td></tr>`).join('') || `<tr><td colspan="8">${UI.empty('Nenhuma RMA.', 'undo')}</td></tr>`}
        </tbody></table></div></div>`;
      $('#es-rma').onclick = () => novaRMA({});
      $$('[data-rm]', box).forEach(b => b.onclick = () => {
        const r = UI.run(() => DB.moverRMA(b.dataset.rm, b.dataset.para));
        if (!r) return;
        UI.toast(`RMA #${r.r.num}: ${DB.RMA_ST[r.r.status]}.${r.r.status === 'trocado' ? ' A peça voltou para o estoque.' : ''}`);
        App.refresh();
        if (r.liberadas.length) avisarLiberadas(r.liberadas);
      });
    }
    const b = $('#es-baixo'); if (b) b.onchange = () => { soBaixo = b.checked; area(box); };
    const nv = $('#es-nova'); if (nv) nv.onclick = () => aba === 'pecas' ? editarPeca() : editarAcessorio();
    $$('[data-it]', box).forEach(tr => tr.onclick = () => itemFicha(tr.dataset.tp, tr.dataset.it));
  }

  // ------------------------------------------------------------ ficha do item: histórico, edição, ajuste
  function itemFicha(tipo, id) {
    const it = DB.itemEstoque(tipo, id); if (!it) return;
    const adm = DB.pode('custo');
    const mv = DB.movimentosItem(tipo, id).slice(0, 40);
    const TIPOS = { entrada: 'Entrada', saida_venda: 'Venda', saida_os: 'Usada em OS', ajuste: 'Ajuste', devolucao_rma: 'RMA' };
    const m = UI.modal({ title: it.nome, sub: `${tipo === 'peca' ? 'Peça · ' + e(it.qualidade) : 'Acessório · ' + e(it.categoria)} · estoque ${it.qtd}${tipo === 'peca' ? ` (${DB.disponivel(id)} livre)` : ''} · mínimo ${it.minimo}`, size: 'wide',
      body: `${adm ? `<div class="row wrap mb"><button class="btn sm" data-a="edit">${icon('edit', 14)} Editar</button><button class="btn sm" data-a="ajuste">${icon('refresh', 14)} Ajustar estoque</button><button class="btn sm" data-a="entrada">${icon('download', 14)} Dar entrada</button>${tipo === 'peca' ? `<button class="btn sm" data-a="rma">${icon('undo', 14)} Abrir RMA</button>` : ''}</div>` : tipo === 'peca' ? `<div class="row mb"><button class="btn sm" data-a="rma">${icon('undo', 14)} Peça com defeito (RMA)</button></div>` : ''}
        <div class="sec-t" style="margin-top:0">Movimentações</div>
        <div class="table-wrap"><table class="t"><thead><tr><th>Data</th><th>Tipo</th><th class="r">Qtd</th>${adm ? '<th class="r">Custo un.</th>' : ''}<th>Referência</th><th class="hide-sm">Usuário</th></tr></thead><tbody>
        ${mv.map(x => `<tr><td>${F.dataHora(x.dt)}</td><td>${TIPOS[x.tipo] || x.tipo}</td><td class="r strong ${x.qtd < 0 ? 'txt-danger' : 'txt-ok'}">${x.qtd > 0 ? '+' : ''}${x.qtd}</td>${adm ? `<td class="r muted">${F.moeda(x.custo)}</td>` : ''}<td class="small">${e(x.ref)}</td><td class="hide-sm small">${e(DB.nomeUsuario(x.usuario))}</td></tr>`).join('') || `<tr><td colspan="6">${UI.empty('Sem movimentações.')}</td></tr>`}
        </tbody></table></div>` });
    $$('[data-a]', m.el).forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'edit') tipo === 'peca' ? editarPeca(it) : editarAcessorio(it);
      else if (a === 'entrada') { m.close(); entrada({ itemTipo: tipo, itemId: id }); }
      else if (a === 'rma') novaRMA({ pecaId: id });
      else UI.form({ title: 'Ajustar estoque', sub: `${it.nome} · no sistema: ${it.qtd}`, cols: 1, size: 'sm',
        fields: [{ name: 'qtd', label: 'Quantidade contada', type: 'number', value: it.qtd, autofocus: true }, { name: 'motivo', label: 'Motivo', placeholder: 'Ex.: contagem do mês, quebra, perda' }],
        onSubmit: d => { const r = UI.run(() => DB.ajustarEstoque(tipo, id, d.qtd, d.motivo), 'Estoque ajustado.'); if (r) { App.refresh(); setTimeout(() => itemFicha(tipo, id), 20); } return r; } });
    });
  }
  function editarPeca(p) {
    const forn = DB.S.fornecedores.map(f => [f.id, f.nome]);
    UI.form({ title: p ? 'Editar peça' : 'Nova peça', cols: 3,
      fields: [{ name: 'nome', label: 'Nome', value: p && p.nome, span: true, autofocus: true }, { name: 'categoria', label: 'Categoria', type: 'select', options: CAT_PECA, value: p ? p.categoria : 'Tela' },
        { name: 'compativel', label: 'Modelos compatíveis (separe por vírgula)', value: p ? p.compativel.join(', ') : '', span: true }, { name: 'qualidade', label: 'Qualidade', type: 'select', options: ['Original', 'Premium', 'Incell', 'OLED', 'Paralela'], value: p ? p.qualidade : 'Premium' },
        { name: 'fornecedorId', label: 'Fornecedor', type: 'select', options: forn, value: p && p.fornecedorId }, { name: 'custo', label: 'Custo', type: 'money', value: p ? p.custo : '' }, { name: 'precoSugerido', label: 'Preço sugerido', type: 'money', value: p ? p.precoSugerido : '' },
        { name: 'minimo', label: 'Estoque mínimo', type: 'number', value: p ? p.minimo : 1 }, { name: 'localizacao', label: 'Localização', value: p && p.localizacao, placeholder: 'Gaveta A2' }, { name: 'ncm', label: 'NCM', value: p ? p.ncm : '85177099' }],
      onSubmit: d => { const r = UI.run(() => DB.salvarPeca(Object.assign({ id: p && p.id }, d)), 'Peça salva.'); if (r) App.refresh(); return r; } });
  }
  function editarAcessorio(a) {
    UI.form({ title: a ? 'Editar acessório' : 'Novo acessório', cols: 3,
      fields: [{ name: 'nome', label: 'Nome', value: a && a.nome, span: true, autofocus: true }, { name: 'categoria', label: 'Categoria', type: 'select', options: CAT_ACESS, value: a ? a.categoria : 'Películas' },
        { name: 'codigoBarras', label: 'Código de barras', value: a && a.codigoBarras }, { name: 'fornecedorId', label: 'Fornecedor', type: 'select', options: DB.S.fornecedores.map(f => [f.id, f.nome]), value: a && a.fornecedorId }, { name: 'ncm', label: 'NCM', value: a ? a.ncm : '' },
        { name: 'custo', label: 'Custo', type: 'money', value: a ? a.custo : '' }, { name: 'preco', label: 'Preço de venda', type: 'money', value: a ? a.preco : '' }, { name: 'minimo', label: 'Estoque mínimo', type: 'number', value: a ? a.minimo : 3 }],
      onSubmit: d => { const r = UI.run(() => DB.salvarAcessorio(Object.assign({ id: a && a.id }, d)), 'Acessório salvo.'); if (r) App.refresh(); return r; } });
  }
  function fornecedor(id) {
    const f = id && DB.fornecedor(id);
    UI.form({ title: f ? 'Editar fornecedor' : 'Novo fornecedor', cols: 3,
      fields: [{ name: 'nome', label: 'Nome', value: f && f.nome, autofocus: true }, { name: 'contato', label: 'Contato', value: f && f.contato }, { name: 'telefone', label: 'WhatsApp', value: f ? F.fone(f.telefone) : '' },
        { name: 'cnpj', label: 'CNPJ', value: f ? F.doc(f.cnpj) : '' }, { name: 'prazoEntregaDias', label: 'Prazo de entrega (dias)', type: 'number', value: f ? f.prazoEntregaDias : 2 }, { name: 'obs', label: 'Observações', value: f && f.obs }],
      onSubmit: d => { const r = UI.run(() => DB.salvarFornecedor(Object.assign({ id }, d)), 'Fornecedor salvo.'); if (r) App.refresh(); return r; } });
  }

  // ------------------------------------------------------------ entrada de mercadoria
  function entrada(pre) {
    if (!DB.pode('estoqueEditar')) return UI.toast('Só o dono dá entrada de mercadoria.', 'err');
    const preIt = pre && DB.itemEstoque(pre.itemTipo, pre.itemId);
    // Itens que as OS estão esperando vêm sugeridos
    const esperando = [];
    DB.S.os.filter(o => o.status === 'aguardando_peca').forEach(o => o.pecasAguardando.forEach(pa => { if (!esperando.some(x => x.itemId === pa.pecaId)) esperando.push({ itemTipo: 'peca', itemId: pa.pecaId, os: o.num }); }));
    let linhas = preIt ? [{ itemTipo: pre.itemTipo, itemId: pre.itemId, qtd: Math.max(1, preIt.minimo * 2 - preIt.qtd), custo: preIt.custo }] : [{ itemTipo: 'peca', itemId: '', qtd: 1, custo: 0 }];
    let fid = preIt ? preIt.fornecedorId : (esperando[0] && DB.peca(esperando[0].itemId) ? DB.peca(esperando[0].itemId).fornecedorId : DB.S.fornecedores[0].id);
    const opts = (tp, sel) => `<option value="">Escolha…</option>` + (tp === 'peca' ? DB.S.pecas : DB.S.acessorios).slice().sort((a, b) => (b.fornecedorId === fid) - (a.fornecedorId === fid) || a.nome.localeCompare(b.nome)).map(i => `<option value="${i.id}" ${i.id === sel ? 'selected' : ''}>${e(i.nome)}${i.qualidade ? ' · ' + e(i.qualidade) : ''} (tem ${i.qtd})</option>`).join('');
    const m = UI.modal({ title: 'Entrada de mercadoria', sub: 'Atualiza o estoque e o custo; pode gerar a conta a pagar.', size: 'wide',
      body: `<div class="form-grid g3"><div class="field"><label>Fornecedor</label><select class="select" id="en-f">${DB.S.fornecedores.map(f => `<option value="${f.id}" ${f.id === fid ? 'selected' : ''}>${e(f.nome)}</option>`).join('')}</select></div>
          <div class="field"><label>Conta a pagar</label><select class="select" id="en-c"><option value="prazo">Gerar conta a prazo</option><option value="avista">Pago à vista (registra como paga)</option><option value="">Não gerar conta</option></select></div>
          <div class="field" id="en-v-f"><label>Vencimento</label><input type="date" class="input" id="en-v" value="${F.addDias(DB.hoje(), 15)}"></div></div>
        ${esperando.length ? `<div class="alert info mt">${icon('info', 15)}<div>OS aguardando peça: ${esperando.map(x => `<a href="#" data-esp="${x.itemId}">${e(DB.nomeItem('peca', x.itemId))} (OS #${x.os})</a>`).join(', ')}. Clique para adicionar.</div></div>` : ''}
        <div class="sec-t">Itens</div><div id="en-l"></div>
        <div class="row mt-s"><button class="btn sm" data-add="peca">${icon('plus', 14)} Peça</button><button class="btn sm" data-add="acessorio">${icon('plus', 14)} Acessório</button><b style="margin-left:auto" id="en-t"></b></div>`,
      footer: `<button class="btn" data-close>Cancelar</button><button class="btn primary" data-submit>${icon('check', 16)} Dar entrada</button>` });
    const box = $('#en-l', m.el);
    const des = () => {
      box.innerHTML = linhas.map((l, k) => `<div class="orc-row" data-k="${k}" style="grid-template-columns:110px 1fr 80px 110px 34px">
        <select class="select" data-f="itemTipo"><option value="peca" ${l.itemTipo === 'peca' ? 'selected' : ''}>Peça</option><option value="acessorio" ${l.itemTipo === 'acessorio' ? 'selected' : ''}>Acessório</option></select>
        <select class="select" data-f="itemId">${opts(l.itemTipo, l.itemId)}</select>
        <input class="input num" data-f="qtd" value="${l.qtd}" inputmode="numeric" aria-label="Quantidade">
        <input class="input num" data-f="custo" value="${F.num(l.custo || 0, 2)}" inputmode="decimal" aria-label="Custo unitário">
        <button class="icon-btn" data-rm="${k}" aria-label="Remover">${icon('trash', 14)}</button></div>`).join('');
      $('#en-t', m.el).textContent = 'Total ' + F.moeda(linhas.reduce((s, l) => s + (l.qtd || 0) * (l.custo || 0), 0));
      $$('[data-f]', box).forEach(inp => inp.onchange = () => {
        const l = linhas[+inp.closest('[data-k]').dataset.k], f = inp.dataset.f;
        if (f === 'itemTipo') { l.itemTipo = inp.value; l.itemId = ''; l.custo = 0; }
        else if (f === 'itemId') { l.itemId = inp.value; const it = DB.itemEstoque(l.itemTipo, l.itemId); if (it) { l.custo = it.custo; if (!l.qtd || l.qtd === 1) l.qtd = Math.max(1, it.minimo * 2 - it.qtd); } }
        else l[f] = Math.max(0, F.parseNum(inp.value) || 0);
        des();
      });
      $$('[data-rm]', box).forEach(b => b.onclick = () => { linhas.splice(+b.dataset.rm, 1); des(); });
    };
    des();
    $$('[data-add]', m.el).forEach(b => b.onclick = () => { linhas.push({ itemTipo: b.dataset.add, itemId: '', qtd: 1, custo: 0 }); des(); });
    $$('[data-esp]', m.el).forEach(a => a.onclick = ev => { ev.preventDefault(); const p = DB.peca(a.dataset.esp); linhas = linhas.filter(l => l.itemId); if (!linhas.some(l => l.itemId === p.id)) linhas.push({ itemTipo: 'peca', itemId: p.id, qtd: 1, custo: p.custo }); fid = p.fornecedorId; $('#en-f', m.el).value = fid; des(); });
    $('#en-f', m.el).onchange = ev => { fid = ev.target.value; des(); };
    $('#en-c', m.el).onchange = ev => { $('#en-v-f', m.el).style.visibility = ev.target.value === 'prazo' ? '' : 'hidden'; };
    $('[data-submit]', m.el).onclick = () => {
      const r = UI.run(() => DB.entradaMercadoria({ fornecedorId: $('#en-f', m.el).value, itens: linhas, gerarConta: $('#en-c', m.el).value, vencimento: $('#en-v', m.el).value }));
      if (!r) return;
      m.close(); App.refresh();
      UI.toast(`Entrada de ${F.moeda(r.total)} registrada.${r.conta ? (r.conta.pagoEm ? ' Conta lançada como paga.' : ' Conta a pagar vence em ' + F.data(r.conta.vencimento) + '.') : ''}`);
      if (r.liberadas.length) avisarLiberadas(r.liberadas);
    };
  }
  // "Chegou a peça da OS #x. Mover para Em reparo?"
  function avisarLiberadas(lista) {
    const m = UI.modal({ title: 'Chegou peça para OS em espera', size: 'sm',
      body: `<div class="col">${lista.map(o => `<div class="nota-box" data-lo="${o.id}"><span class="li-ico tone-violet">${icon('package', 15)}</span><div class="li-main"><b>Chegou a peça da OS #${o.num}.</b><span>${e(DB.descOS(o))} · ${e(DB.nomeCliente(o.clienteId))} · técnico ${e(DB.nomeUsuario(o.tecnicoId))}</span></div><button class="btn sm primary" data-mv="${o.id}">Mover para Em reparo</button></div>`).join('')}</div>`,
      footer: `<button class="btn" data-close>Depois</button>` });
    $$('[data-mv]', m.el).forEach(b => b.onclick = () => {
      const o = UI.run(() => DB.moverOS(b.dataset.mv, 'em_reparo', 'Peça chegou: reparo liberado'));
      if (!o) return;
      UI.toast(`OS #${o.num} em reparo. Peças reservadas.`);
      b.closest('[data-lo]').remove(); App.refresh();
      if (!$('[data-lo]', m.el)) m.close();
    });
  }

  // ------------------------------------------------------------ lista de cotação (agrupada por fornecedor)
  function cotacao() {
    const grupos = DB.listaCotacao();
    const m = UI.modal({ title: 'Lista de cotação', sub: 'Itens abaixo do mínimo e peças que as OS estão esperando, por fornecedor. Ajuste as quantidades antes de enviar.', size: 'wide',
      body: grupos.length ? grupos.map((g, gi) => `<div class="card mb"><div class="card-h"><h3>${icon('truck', 15)} ${e(g.fornecedor.nome)}</h3><span class="sub">${g.itens.length} item(ns)${g.fornecedor.prazoEntregaDias != null ? ' · entrega em ' + g.fornecedor.prazoEntregaDias + ' dia(s)' : ''}</span>
          <div class="row" style="margin-left:auto"><button class="btn sm" data-cp="${gi}">${icon('copy', 13)} Copiar</button><button class="btn sm wa" data-wa="${gi}">${icon('message', 13)} WhatsApp</button></div></div>
          <div class="table-wrap"><table class="t"><thead><tr><th>Item</th><th class="r">Atual</th><th class="r">Mín.</th><th class="r">Saídas 30d</th><th class="r" style="width:90px">Pedir</th></tr></thead><tbody>
          ${g.itens.map((x, k) => `<tr><td>${e(x.item.nome)}${x.item.qualidade ? ` <span class="muted small">${e(x.item.qualidade)}</span>` : ''}${x.os.length ? `<div class="sub txt-warn">OS aguardando: #${x.os.join(', #')}</div>` : ''}</td><td class="r ${x.atual <= 0 ? 'txt-danger' : ''}">${x.atual}</td><td class="r">${x.minimo}</td><td class="r">${x.giro}</td><td class="r"><input class="input num" style="width:70px;padding:5px 8px" data-g="${gi}" data-k="${k}" value="${x.qtd}" inputmode="numeric" aria-label="Quantidade a pedir"></td></tr>`).join('')}
          </tbody></table></div></div>`).join('') : UI.empty('Nada para cotar: todos os itens estão acima do mínimo.', 'check'),
      footer: `<button class="btn" data-close>Fechar</button>${grupos.length ? `<button class="btn primary" data-print>${icon('printer', 15)} Imprimir lista</button>` : ''}` });
    $$('[data-g]', m.el).forEach(inp => inp.onchange = () => { grupos[+inp.dataset.g].itens[+inp.dataset.k].qtd = Math.max(0, Math.round(F.parseNum(inp.value) || 0)); });
    const g = i => Object.assign({}, grupos[i], { itens: grupos[i].itens.filter(x => x.qtd > 0) });
    $$('[data-cp]', m.el).forEach(b => b.onclick = () => UI.copiar(DB.textoCotacao(g(+b.dataset.cp)), 'Lista copiada! Cole no WhatsApp do fornecedor.'));
    $$('[data-wa]', m.el).forEach(b => b.onclick = () => { const x = g(+b.dataset.wa); UI.abrirWhats(UI.whatsLink(x.fornecedor.telefone, DB.textoCotacao(x))); });
    const p = $('[data-print]', m.el); if (p) p.onclick = () => Print.abrir('Lista de cotação', Print.listaCotacao(grupos.map((x, i) => g(i))));
  }

  // ------------------------------------------------------------ RMA
  function novaRMA({ pecaId, osId }) {
    const p = pecaId && DB.peca(pecaId);
    UI.form({ title: 'Nova RMA (peça com defeito)', sub: osId ? `Peça usada na OS #${DB.os(osId).num}` : 'Devolução ao fornecedor', cols: 1,
      fields: [{ name: 'pecaId', label: 'Peça', type: 'select', options: DB.S.pecas.map(x => [x.id, `${x.nome} · ${x.qualidade}`]), value: pecaId },
        { name: 'qtd', label: 'Quantidade', type: 'number', value: 1 },
        { name: 'motivo', label: 'Defeito', type: 'textarea', placeholder: 'Ex.: touch fantasma, manchas, não carrega', autofocus: true },
        { name: 'doEstoque', label: 'Tirar do estoque (peça ainda estava na prateleira)', type: 'checkbox', value: !osId && p && p.qtd > 0, label2: true }],
      onSubmit: d => { const r = UI.run(() => DB.abrirRMA(Object.assign(d, { osId })), 'RMA aberta.'); if (r) { if (App.atual && App.atual.id === 'estoque') App.refresh(); } return r; } });
  }

  return { title: 'Estoque', render, cotacao, novaRMA, entrada };
})();
