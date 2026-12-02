window.Pages = window.Pages || {};
// Vendas do dia, conferência e fechamento do caixa
Pages.vendas = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let dia = null, filtro = 'todas';

  function render(root, params) {
    const H = DB.hoje();
    if (params.data) dia = params.data;
    if (!dia || dia > H) dia = H;
    const r = DB.resumoCaixa(dia);
    const admin = DB.pode('admin');
    let vs = DB.vendasDoDia(dia).slice().sort((a, b) => b.hora.localeCompare(a.hora) || b.numero - a.numero);
    if (filtro !== 'todas') vs = vs.filter(v => filtro === 'cancelada' ? v.status === 'cancelada' : v.status === 'finalizada' && v.pagamentos.some(p => p.forma === filtro));
    const receb = DB.S.fiado.filter(m => m.tipo === 'pagamento' && m.data === dia);
    const fech = r.fechamento;
    const formas = ['dinheiro', 'pix', 'cartao_debito', 'cartao_credito', 'fiado'];

    root.innerHTML = `
      <div class="toolbar">
        <div class="row" style="gap:6px">
          <button class="icon-btn" id="vd-prev" aria-label="Dia anterior">${icon('arrowRight', 16)}</button>
          <input type="date" class="input" id="vd-dia" value="${dia}" max="${H}" style="width:170px" aria-label="Dia">
          <button class="icon-btn" id="vd-next" aria-label="Próximo dia" ${dia >= H ? 'disabled' : ''}>${icon('arrowRight', 16)}</button>
          ${dia !== H ? `<button class="btn sm" id="vd-hoje">Hoje</button>` : ''}
        </div>
        <div class="topbar-spacer"></div>
        <button class="btn" id="vd-csv">${icon('download', 16)} Planilha do dia</button>
        <button class="btn primary" data-go="balcao">${icon('cart', 16)} Vender</button>
      </div>

      <div class="grid g-main">
        <div class="cash-hero">
          <div class="lbl">${F.dataLonga(dia)}${!DB.horarioDia(dia) ? ' · fechado' : ''}</div>
          <div class="val">${F.moeda(r.total)}</div>
          <div style="opacity:.85">${r.vendas} venda(s)${r.canceladas ? ` · ${r.canceladas} cancelada(s)` : ''}${r.fiado_recebido_total ? ` · + ${F.moeda(r.fiado_recebido_total)} de fiado recebido` : ''}</div>
          <div class="stat-row mt" style="position:relative;z-index:1">${formas.map(f => `<div class="stat" style="background:rgba(255,255,255,.1);border-color:rgba(255,255,255,.14)"><div class="l" style="color:inherit;opacity:.75">${F.forma(f)}</div><div class="v">${F.moeda(r.formas[f] || 0)}</div></div>`).join('')}</div>
        </div>

        <div class="card">
          <div class="card-h"><span class="kpi-icon ${fech ? 'tone-violet' : 'tone-green'}">${icon('lock', 16)}</span><div style="flex:1"><h3>Fechamento do caixa</h3><div class="sub">${fech ? `Fechado por ${e(DB.S.usuarios.find(u => u.id === fech.usuario_id).nome.split(' ')[0])} às ${F.hora(fech.fechado_em)}` : 'Conte o dinheiro da gaveta e compare'}</div></div>${fech ? UI.badge('fechado') : UI.badge('aberto')}</div>
          <div class="card-b">
            <div class="pay-summary">
              <span class="muted">Fundo de troco</span><span class="r">${F.moeda(r.fundo)}</span>
              <span class="muted">Vendas em dinheiro</span><span class="r">${F.moeda(r.formas.dinheiro)}</span>
              <span class="muted">Fiado recebido em dinheiro</span><span class="r">${F.moeda(r.fiado_recebido.dinheiro)}</span>
              <b>Deve ter na gaveta</b><b class="r">${F.moeda(r.esperado_dinheiro)}</b>
            </div>
            ${fech ? `
              <div class="pay-summary mt">
                <span class="muted">Contado</span><b class="r">${F.moeda(fech.contado)}</b>
                <span class="muted">Diferença</span><b class="r ${Math.abs(fech.diferenca) < 0.01 ? 'diff-ok' : 'diff-bad'}">${Math.abs(fech.diferenca) < 0.01 ? 'bateu certinho' : F.moeda(fech.diferenca)}</b>
              </div>${fech.obs ? `<div class="small muted mt-s">Obs.: ${e(fech.obs)}</div>` : ''}
              ${admin ? `<button class="btn sm danger mt" id="vd-reabrir">${icon('refresh', 14)} Reabrir caixa</button>` : ''}`
            : `
              <div class="form-grid mt" style="grid-template-columns:1fr">
                ${UI.campo({ name: 'contado', label: 'Dinheiro contado na gaveta (com o fundo)', type: 'money', value: '' })}
                ${UI.campo({ name: 'obs', label: 'Observação (obrigatória se a diferença passar de R$ 20)', value: '' })}
              </div>
              <div class="row between mt-s"><span class="muted">Diferença</span><b id="vd-dif">—</b></div>
              <div class="xs muted mt-s">Pix e cartão conferem pelo extrato da maquininha e do banco: ${F.moeda(r.formas.pix + r.fiado_recebido.pix)} no Pix, ${F.moeda(r.formas.cartao_debito + r.formas.cartao_credito + r.fiado_recebido.cartao_debito + r.fiado_recebido.cartao_credito)} no cartão.</div>
              <button class="btn primary mt" id="vd-fechar" style="width:100%">${icon('lock', 16)} Fechar o caixa de ${dia === H ? 'hoje' : F.data(dia)}</button>`}
          </div>
        </div>
      </div>

      <div class="card mt">
        <div class="card-h"><div style="flex:1"><h3>Vendas</h3><div class="sub">Clique numa venda para ver o comprovante${admin ? ' ou cancelar' : ''}</div></div>
          <div class="chips">${[['todas', 'Todas']].concat(formas.map(f => [f, F.forma(f)])).concat([['cancelada', 'Canceladas']]).map(([k, l]) => `<button class="chip ${filtro === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('')}</div></div>
        <div class="table-wrap"><table class="t"><thead><tr><th>Nº</th><th>Hora</th><th>Itens</th><th>Cliente</th><th>Pagamento</th><th class="r">Total</th></tr></thead><tbody>
          ${vs.slice(0, 300).map(v => `<tr class="click" data-v="${v.id}" style="cursor:pointer;${v.status === 'cancelada' ? 'opacity:.55;text-decoration:line-through' : ''}">
            <td class="muted">${v.numero}</td><td>${v.hora}</td>
            <td><div class="ellipsis" style="max-width:360px">${v.tipo === 'sinal' ? `<span class="badge tone-lime plain">Sinal</span> ` : v.tipo === 'encomenda' ? `<span class="badge tone-green plain">Encomenda</span> ` : ''}${e(v.itens.map(i => (i.produto_id && DB.porKg(DB.produto(i.produto_id)) ? F.qtd(i.qtd, 'KG') + ' kg ' : i.qtd > 1 ? i.qtd + 'x ' : '') + DB.nomeItem(i)).join(', '))}</div></td>
            <td>${v.cliente_id ? e(DB.cliente(v.cliente_id).nome) : '<span class="muted">—</span>'}</td>
            <td>${v.pagamentos.map(p => `<span class="row" style="gap:5px;display:inline-flex;margin-right:6px">${icon(UI.FORMA_ICON[p.forma], 14)}${F.forma(p.forma)}</span>`).join('') || '<span class="muted">—</span>'}</td>
            <td class="r strong">${F.moeda(v.total)}</td></tr>`).join('') || `<tr><td colspan="6">${UI.empty(DB.horarioDia(dia) ? 'Nenhuma venda neste filtro.' : 'A padaria não abre neste dia.', 'receipt')}</td></tr>`}
        </tbody></table></div>
      </div>

      ${receb.length ? `<div class="card mt"><div class="card-h"><span class="kpi-icon tone-warn">${icon('book', 16)}</span><div style="flex:1"><h3>Fiado recebido</h3><div class="sub">Pagamentos da caderneta neste dia (entram no caixa)</div></div></div>
        <div class="card-b flush list">${receb.map(m => `<div class="li"><span class="li-ico tone-green">${icon(UI.FORMA_ICON[m.forma], 16)}</span><div class="li-main"><b>${e(DB.cliente(m.cliente_id).nome)}</b><span>${m.hora || ''} · ${F.forma(m.forma)}</span></div><b>${F.moeda(m.valor)}</b></div>`).join('')}</div></div>` : ''}`;

    $('#vd-prev', root).firstElementChild.style.transform = 'rotate(180deg)';
    $('#vd-prev', root).onclick = () => { dia = F.addDias(dia, -1); App.refresh(); };
    $('#vd-next', root).onclick = () => { if (dia < H) { dia = F.addDias(dia, 1); App.refresh(); } };
    $('#vd-dia', root).onchange = ev => { if (ev.target.value) { dia = ev.target.value; App.refresh(); } };
    const hj = $('#vd-hoje', root); if (hj) hj.onclick = () => { dia = H; App.refresh(); };
    $$('[data-go]', root).forEach(b => b.onclick = () => App.goStr(b.dataset.go));
    $$('[data-f]', root).forEach(b => b.onclick = () => { filtro = b.dataset.f; App.refresh(); });
    $$('[data-v]', root).forEach(tr => tr.onclick = () => comprovante(tr.dataset.v));
    $('#vd-csv', root).onclick = () => UI.exportCSV('vendas-' + dia, [
      { label: 'Nº', get: v => v.numero }, { label: 'Data', get: v => F.data(v.data) }, { label: 'Hora', get: v => v.hora },
      { label: 'Itens', get: v => v.itens.map(i => i.qtd + ' ' + DB.nomeItem(i)).join(' + ') }, { label: 'Cliente', get: v => v.cliente_id ? DB.cliente(v.cliente_id).nome : '' },
      { label: 'Pagamento', get: v => v.pagamentos.map(p => F.forma(p.forma)).join(' + ') }, { label: 'Total', get: v => v.total }, { label: 'Situação', get: v => v.status }
    ], DB.vendasDoDia(dia));
    const fe = $('#vd-fechar', root);
    if (fe) {
      const inp = $('[name="contado"]', root), dif = $('#vd-dif', root);
      inp.oninput = () => { const v = F.parseNum(inp.value); if (isNaN(v)) { dif.textContent = '—'; dif.className = ''; return; } const d = F.r2(v - r.esperado_dinheiro); dif.textContent = Math.abs(d) < 0.01 ? 'bateu certinho' : (d > 0 ? 'sobrando ' : 'faltando ') + F.moeda(Math.abs(d)); dif.className = Math.abs(d) < 0.01 ? 'diff-ok' : 'diff-bad'; };
      fe.onclick = async () => {
        const v = F.parseNum(inp.value);
        if (isNaN(v)) { UI.toast('Conte o dinheiro da gaveta e digite o valor.', 'err'); inp.focus(); return; }
        const sem = DB.produzidos().filter(p => { const x = DB.registroProducao(dia, p.id); return x && x.sobra == null; }).length;
        if (sem && !(await UI.confirmar(`Ainda faltam as sobras de ${sem} produto(s) da produção de hoje. Fechar o caixa assim mesmo? (dá para registrar as sobras depois)`, { ok: 'Fechar caixa' }))) return;
        if (UI.run(() => DB.fecharCaixa(dia, v, $('[name="obs"]', root).value), 'Caixa fechado.')) App.refresh();
      };
    }
    const re = $('#vd-reabrir', root);
    if (re) re.onclick = async () => { if (await UI.confirmar(`Reabrir o caixa de ${F.data(dia)}? Ele precisará ser conferido e fechado de novo.`, { ok: 'Reabrir', danger: true })) { if (UI.run(() => DB.reabrirCaixa(dia), 'Caixa reaberto.')) App.refresh(); } };
    if (params.fechar && $('[name="contado"]', root)) setTimeout(() => $('[name="contado"]', root).focus(), 80);
  }

  // ------------------------------------------------------------ comprovante
  function reciboHtml(v) {
    const L = DB.S.loja, cl = v.cliente_id ? DB.cliente(v.cliente_id) : null;
    const bruto = F.r2(v.itens.reduce((s, i) => s + F.r2(i.preco * i.qtd), 0));
    return `<div class="receipt"><h4>${e(L.nome)}</h4><div class="c">${e(L.endereco)}<br>WhatsApp ${F.whats(L.whatsapp)}</div><hr>
      <div class="ln"><span>Venda nº ${v.numero}</span><span>${F.data(v.data)} ${v.hora}</span></div>
      ${cl ? `<div>Cliente: ${e(cl.nome)}</div>` : ''}<hr>
      ${v.itens.map(i => { const p = i.produto_id && DB.produto(i.produto_id); return `<div class="ln"><span>${p && DB.porKg(p) ? F.qtd(i.qtd, 'KG') + ' kg ' : i.qtd > 1 ? i.qtd + 'x ' : ''}${e(DB.nomeItem(i))}</span><span>${F.moeda(F.r2(i.preco * i.qtd))}</span></div>`; }).join('')}
      <hr>${v.desconto ? `<div class="ln"><span>Subtotal</span><span>${F.moeda(bruto)}</span></div><div class="ln"><span>${v.tipo === 'encomenda' ? 'Sinal já pago' : 'Desconto'}</span><span>- ${F.moeda(v.desconto)}</span></div>` : ''}
      <div class="ln"><b>TOTAL</b><b>${F.moeda(v.total)}</b></div>
      ${v.pagamentos.map(p => `<div class="ln"><span>${F.forma(p.forma)}</span><span>${F.moeda(p.valor)}</span></div>`).join('')}
      ${v.pagamentos.some(p => p.forma === 'fiado') ? `<div class="c">Anotado na caderneta</div>` : ''}
      <hr><div class="c">Comprovante sem valor fiscal<br>Obrigado e volte sempre!</div></div>`;
  }
  function comprovante(id) {
    const v = DB.venda(id);
    if (!v) return;
    const cl = v.cliente_id ? DB.cliente(v.cliente_id) : null;
    const m = UI.modal({
      title: `Venda nº ${v.numero}`, sub: `${F.data(v.data)} ${v.hora} · por ${e((DB.S.usuarios.find(u => u.id === v.usuario_id) || { nome: '—' }).nome.split(' ')[0])}`,
      body: `${v.status === 'cancelada' ? `<div class="alert err mb">${icon('alert', 16)}<div>Venda cancelada: ${e(v.cancel_motivo || '')}</div></div>` : ''}
        ${v.encomenda_id && DB.encomenda(v.encomenda_id) ? `<div class="alert ok mb">${icon('cake', 16)}<div>${v.tipo === 'sinal' ? 'Sinal' : 'Entrega'} da encomenda nº ${DB.encomenda(v.encomenda_id).numero}.</div></div>` : ''}
        ${reciboHtml(v)}`,
      footer: `${v.status === 'finalizada' && DB.pode('admin') ? `<button class="btn danger left" id="cv-canc">${icon('x', 16)} Cancelar venda</button>` : ''}
        <button class="btn" id="cv-print">${icon('printer', 16)} Imprimir</button>
        ${cl && UI.whatsLink(cl.whatsapp) ? `<a class="btn" target="_blank" rel="noopener" href="${UI.whatsLink(cl.whatsapp, `Olá, ${cl.nome.split(' ')[0]}! Sua compra na ${DB.S.loja.nome} em ${F.data(v.data)}: ${v.itens.map(i => DB.nomeItem(i)).join(', ')}. Total ${F.moeda(v.total)}. Obrigado!`)}">${icon('message', 16)} WhatsApp</a>` : ''}
        <button class="btn primary" data-close>Pronto</button>`
    });
    $('#cv-print', m.el).onclick = () => { $('#print-area').innerHTML = reciboHtml(v); window.print(); };
    const c = $('#cv-canc', m.el);
    if (c) c.onclick = () => UI.form({
      title: 'Cancelar venda', sub: 'Devolve ao estoque os itens de revenda e tira da caderneta o que foi fiado', submit: 'Cancelar venda', danger: true, cols: 1,
      fields: [{ name: 'motivo', label: 'Motivo', placeholder: 'Ex.: lançado errado, cliente desistiu' }],
      onSubmit: d => { const ok = UI.run(() => DB.cancelarVenda(v.id, d.motivo), 'Venda cancelada.'); if (ok) { m.close(); App.refresh(); } return ok; }
    });
  }

  return { title: 'Vendas e caixa', render, comprovante };
})();
