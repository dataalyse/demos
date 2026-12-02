window.Pages = window.Pages || {};
// Clientes e caderneta (fiado): quem deve, desde quando, limite e cobrança pelo WhatsApp
Pages.clientes = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let filtro = 'devendo', busca = '';

  function render(root, params) {
    if (params.f) filtro = params.f;
    if (params.id) return ficha(root, params.id);
    const fiado = DB.vwFiado();
    const porCli = {}; fiado.forEach(x => { porCli[x.cliente.id] = x; });
    const total = fiado.reduce((s, x) => s + x.saldo, 0);
    const venc = fiado.filter(x => x.situacao === 'vencido');
    let lista;
    if (filtro === 'devendo') lista = fiado.map(x => x.cliente);
    else if (filtro === 'vencido') lista = venc.map(x => x.cliente);
    else if (filtro === 'liberado') lista = DB.S.clientes.filter(c => c.aceita_fiado);
    else lista = DB.S.clientes.slice().sort((a, b) => a.nome.localeCompare(b.nome));
    if (busca) { const q = F.semAcento(busca), d = busca.replace(/\D/g, ''); lista = lista.filter(c => F.semAcento(c.nome).includes(q) || (d.length >= 3 && c.whatsapp.includes(d))); }

    root.innerHTML = `
      <div class="grid g-kpi" style="margin-bottom:16px">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-warn">${icon('book', 17)}</span><div><div>Fiado a receber</div><div class="term">soma de todas as cadernetas</div></div></div><div class="kpi-value">${F.moeda(total)}</div><div class="kpi-foot">${fiado.length} cliente(s) devendo</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-red">${icon('alert', 17)}</span><div><div>Há mais de 30 dias</div><div class="term">compra antiga ainda sem pagar</div></div></div><div class="kpi-value">${F.moeda(venc.reduce((s, x) => s + x.saldo, 0))}</div><div class="kpi-foot">${venc.length} cliente(s) para cobrar</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('users', 17)}</span><div><div>Clientes cadastrados</div><div class="term">fiado, encomendas e WhatsApp</div></div></div><div class="kpi-value">${DB.S.clientes.length}</div><div class="kpi-foot">${DB.S.clientes.filter(c => c.aceita_fiado).length} com fiado liberado</div></div>
      </div>
      <div class="toolbar">
        <div class="input-icon grow">${icon('search', 16)}<input class="input" id="cl-q" placeholder="Buscar por nome ou WhatsApp" value="${e(busca)}"></div>
        <div class="chips">${[['devendo', 'Devendo', fiado.length], ['vencido', 'Mais de 30 dias', venc.length], ['liberado', 'Fiado liberado'], ['todos', 'Todos']].map(([k, l, n]) => `<button class="chip ${filtro === k ? 'on' : ''}" data-f="${k}">${l}${n != null ? `<span class="count">${n}</span>` : ''}</button>`).join('')}</div>
        <button class="btn primary" id="cl-novo">${icon('plus', 16)} Novo cliente</button>
      </div>
      <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Cliente</th><th>WhatsApp</th><th>Caderneta</th><th>Deve desde</th><th>Último pagamento</th><th></th></tr></thead><tbody>
        ${lista.slice(0, 200).map(c => { const f = porCli[c.id]; const sd = f ? f.saldo : 0; return `<tr>
          <td><a href="#/clientes?id=${c.id}" class="strong">${e(c.nome)}</a>${c.obs ? `<div class="xs muted ellipsis" style="max-width:260px">${e(c.obs)}</div>` : ''}</td>
          <td class="nowrap">${F.whats(c.whatsapp)}</td>
          <td style="min-width:170px">${c.aceita_fiado ? `<div class="row between small"><b>${F.moeda(sd)}</b><span class="muted">de ${F.moeda(c.limite_fiado)}</span></div><div class="bar mt-s" style="height:6px"><i style="width:${Math.min(100, sd / (c.limite_fiado || 1) * 100).toFixed(0)}%;${sd / (c.limite_fiado || 1) > 0.85 ? 'background:var(--danger)' : ''}"></i></div>` : '<span class="muted small">sem fiado</span>'}</td>
          <td>${f ? `${F.data(f.desde)} ${UI.badge(f.situacao, f.situacao === 'aberto' ? f.dias + ' dias' : null)}` : '<span class="muted">—</span>'}</td>
          <td class="small">${f ? f.ult_pagamento : '<span class="muted">—</span>'}</td>
          <td class="r nowrap">${sd > 0 ? `<button class="btn sm" data-rec="${c.id}">${icon('banknote', 14)} Receber</button> ${UI.whatsLink(c.whatsapp) ? `<a class="btn sm ghost" target="_blank" rel="noopener" href="${UI.whatsLink(c.whatsapp, DB.msgFiado(c.id))}" title="Cobrar pelo WhatsApp">${icon('message', 14)}</a>` : ''}` : ''}</td></tr>`; }).join('') || `<tr><td colspan="6">${UI.empty(filtro === 'devendo' ? 'Ninguém devendo. Caderneta zerada!' : 'Nenhum cliente encontrado.', 'users')}</td></tr>`}
      </tbody></table></div></div>
      <div class="xs muted mt-s">Regra combinada: compras fiado acima do limite são bloqueadas no balcão; só o administrador libera fiado ou muda o limite.</div>`;
    const q = $('#cl-q', root);
    q.oninput = UI.debounce(() => { busca = q.value; App.refresh(); setTimeout(() => { const n = $('#cl-q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 0); }, 250);
    $$('[data-f]', root).forEach(b => b.onclick = () => { filtro = b.dataset.f; App.go('clientes', { f: filtro }); });
    $('#cl-novo', root).onclick = () => editar();
    $$('[data-rec]', root).forEach(b => b.onclick = () => receber(b.dataset.rec));
  }

  function ficha(root, id) {
    const c = DB.cliente(id);
    if (!c) { root.innerHTML = UI.empty('Cliente não encontrado.'); return; }
    const h = DB.historicoCliente(id);
    const sd = DB.saldoFiado(id);
    const f = DB.vwFiado().find(x => x.cliente.id === id);
    const gasto90 = h.vendas.filter(v => v.status === 'finalizada' && v.data >= F.addDias(DB.hoje(), -90)).reduce((s, v) => s + v.total, 0);
    root.innerHTML = `
      <div class="toolbar"><button class="btn ghost" data-go="clientes">${icon('arrowRight', 16)} Voltar</button><div class="topbar-spacer"></div>
        <button class="btn" id="cf-enc">${icon('cake', 16)} Nova encomenda</button><button class="btn" id="cf-edit">${icon('edit', 16)} Editar</button>
        ${sd > 0 ? `<button class="btn primary" id="cf-rec">${icon('banknote', 16)} Receber fiado</button>` : ''}</div>
      <div class="grid g-main">
        <div class="card pad">
          <div class="profile"><span class="avatar" style="width:54px;height:54px;font-size:18px">${F.iniciais(c.nome)}</span>
            <div><h2 style="margin:0">${e(c.nome)}</h2><div class="muted">${F.whats(c.whatsapp)} · cliente desde ${F.data(c.criado_em)}</div></div></div>
          ${c.obs ? `<div class="alert info mt">${icon('info', 16)}<div>${e(c.obs)}</div></div>` : ''}
          <div class="stat-row mt">
            <div class="stat"><div class="l">Deve na caderneta</div><div class="v ${sd > 0 ? 'trend-down' : ''}">${F.moeda(sd)}</div></div>
            <div class="stat"><div class="l">Limite do fiado</div><div class="v">${c.aceita_fiado ? F.moeda(c.limite_fiado) : 'não liberado'}</div></div>
            <div class="stat"><div class="l">Compras em 90 dias</div><div class="v">${F.moeda(gasto90)}</div></div>
            <div class="stat"><div class="l">Encomendas</div><div class="v">${h.encomendas.length}</div></div>
          </div>
          ${f ? `<div class="alert ${f.situacao === 'vencido' ? 'err' : 'warn'} mt">${icon('book', 16)}<div>Deve desde ${F.data(f.desde)} (${f.dias} dias). Último pagamento: ${f.ult_pagamento}.
            ${UI.whatsLink(c.whatsapp) ? ` <a target="_blank" rel="noopener" href="${UI.whatsLink(c.whatsapp, DB.msgFiado(c.id))}"><b>Cobrar pelo WhatsApp</b></a>` : ''}</div></div>` : ''}
        </div>
        <div class="card"><div class="card-h"><span class="kpi-icon tone-warn">${icon('book', 16)}</span><div style="flex:1"><h3>Caderneta</h3><div class="sub">Compras fiado e pagamentos</div></div></div>
          <div class="card-b flush list" style="max-height:330px;overflow:auto">${h.fiado.length ? h.fiado.slice(0, 60).map(m => `<div class="li"><span class="li-ico ${m.tipo === 'compra' ? 'tone-warn' : 'tone-green'}">${icon(m.tipo === 'compra' ? 'cart' : 'banknote', 15)}</span>
            <div class="li-main"><b>${m.tipo === 'compra' ? 'Compra fiado' : 'Pagamento · ' + F.forma(m.forma)}</b><span>${F.data(m.data)}</span></div><b class="${m.tipo === 'compra' ? 'trend-down' : 'trend-up'}">${m.tipo === 'compra' ? '+' : '−'} ${F.moeda(m.valor)}</b></div>`).join('') : UI.empty('Nenhum movimento na caderneta.', 'book')}</div></div>
      </div>
      <div class="grid g-2 mt">
        <div class="card"><div class="card-h"><h3 style="flex:1">Encomendas</h3></div><div class="card-b flush list">${h.encomendas.length ? h.encomendas.slice(0, 10).map(x => `<div class="li click" data-enc="${x.id}"><div class="li-main"><b>#${x.numero} · ${F.data(x.retirada_data)} ${x.retirada_hora}</b><span>${e(x.itens.map(DB.itemEnc).join(', '))}</span></div>${UI.badge(x.status)}</div>`).join('') : UI.empty('Nenhuma encomenda.', 'cake')}</div></div>
        <div class="card"><div class="card-h"><h3 style="flex:1">Compras identificadas</h3></div><div class="card-b flush list">${h.vendas.length ? h.vendas.slice(0, 10).map(v => `<div class="li click" data-v="${v.id}"><div class="li-main"><b>${F.data(v.data)} ${v.hora} · nº ${v.numero}</b><span>${e(v.itens.map(i => DB.nomeItem(i)).join(', '))}</span></div><b>${F.moeda(v.total)}</b></div>`).join('') : UI.empty('Sem compras com o nome do cliente.', 'receipt')}</div></div>
      </div>`;
    $('[data-go]', root).firstElementChild.style.transform = 'rotate(180deg)';
    $('[data-go]', root).onclick = () => App.go('clientes', { f: filtro });
    $('#cf-edit', root).onclick = () => editar(c);
    $('#cf-enc', root).onclick = () => Pages.encomendas.nova({ cliente_id: c.id });
    const r = $('#cf-rec', root); if (r) r.onclick = () => receber(c.id);
    $$('[data-enc]', root).forEach(x => x.onclick = () => Pages.encomendas.detalhe(x.dataset.enc));
    $$('[data-v]', root).forEach(x => x.onclick = () => Pages.vendas.comprovante(x.dataset.v));
  }

  function editar(c) {
    const admin = DB.pode('admin');
    UI.form({
      title: c ? 'Editar cliente' : 'Novo cliente', sub: admin ? '' : 'Liberar fiado e mudar limite: só o administrador',
      fields: [
        { name: 'nome', label: 'Nome', value: c ? c.nome : '', span: true, autofocus: true },
        { name: 'whatsapp', label: 'WhatsApp', value: c ? F.whats(c.whatsapp) : '', placeholder: '(24) 99999-9999' },
        { name: 'limite_fiado', label: 'Limite do fiado (R$)', type: 'money', value: c ? c.limite_fiado : 0 },
        { name: 'aceita_fiado', label: 'Pode comprar fiado', type: 'checkbox', value: c ? c.aceita_fiado : false, span: true },
        { name: 'obs', label: 'Observações', type: 'textarea', value: c ? c.obs : '', span: true, placeholder: 'Ex.: leva 1 kg de pão todo dia às 6h30' }
      ],
      onSubmit: d => { const r = UI.run(() => DB.salvarCliente(Object.assign({ id: c && c.id }, d)), 'Cliente salvo.'); if (r) App.refresh(); return r; }
    });
  }

  function receber(id) {
    const c = DB.cliente(id), sd = DB.saldoFiado(id);
    let forma = 'pix';
    const m = UI.modal({ title: 'Receber fiado', sub: `${e(c.nome)} deve ${F.moeda(sd)}`,
      body: `<div class="field"><label for="rf-v">Valor recebido</label><input class="input num" id="rf-v" value="${F.num(sd, 2)}" inputmode="decimal" style="font-size:22px;padding:12px" autofocus></div>
        <div class="section-label mt">Forma</div><div class="pay-forms" style="grid-template-columns:repeat(4,1fr)">${['pix', 'dinheiro', 'cartao_debito', 'cartao_credito'].map(f => `<button class="pay-btn" data-f="${f}" style="${f === forma ? 'border-color:var(--primary);color:var(--primary)' : ''}">${icon(UI.FORMA_ICON[f], 20)}${F.forma(f)}</button>`).join('')}</div>
        <div class="xs muted mt-s">Pagamento parcial pode: o saldo continua na caderneta. O valor entra no caixa de hoje.</div>`,
      footer: '<button class="btn" data-close>Cancelar</button><button class="btn primary" id="rf-ok">Confirmar recebimento</button>' });
    $$('[data-f]', m.el).forEach(b => b.onclick = () => { forma = b.dataset.f; $$('[data-f]', m.el).forEach(z => { z.style.borderColor = z === b ? 'var(--primary)' : ''; z.style.color = z === b ? 'var(--primary)' : ''; }); });
    $('#rf-ok', m.el).onclick = () => {
      const v = F.parseNum($('#rf-v', m.el).value);
      const r = UI.run(() => DB.receberFiado(id, v, forma));
      if (!r) return;
      m.close();
      const resta = DB.saldoFiado(id);
      UI.toast(resta > 0 ? `Recebido ${F.moeda(v)}. Ainda deve ${F.moeda(resta)}.` : `Recebido ${F.moeda(v)}. Caderneta zerada!`);
      App.refresh();
    };
  }

  return { title: 'Clientes e fiado', render, editar, receber };
})();
