// Clientes: cadastro, histórico de OS e compras, garantias ativas, aparelhos vendidos para a loja
window.Pages = window.Pages || {};
Pages.clientes = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let q = '', ordem = 'recentes';

  function render(root) {
    const adm = DB.pode('custo');
    const H = DB.hoje(), mes = H.slice(0, 7);
    const novosMes = DB.S.clientes.filter(c => (c.criadoEm || '').slice(0, 7) === mes).length;
    const comGar = DB.S.clientes.filter(c => DB.statsCliente(c.id).garantias.length).length;
    root.innerHTML = `
      <div class="kpis k3">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('users', 16)}</span>Clientes</div><div class="kpi-value">${DB.S.clientes.length}</div><div class="kpi-foot">${novosMes} novo(s) no mês</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('shield', 16)}</span>Com garantia ativa</div><div class="kpi-value">${comGar}</div><div class="kpi-foot">aparelho ou serviço</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-cyan">${icon('tool', 16)}</span>Com OS em aberto</div><div class="kpi-value">${new Set(DB.osAbertas().filter(o => o.clienteId).map(o => o.clienteId)).size}</div><div class="kpi-foot">aguardando serviço</div></div>
      </div>
      <div class="page-h">
        <div class="input-icon grow">${icon('search', 16)}<input class="input" id="cl-q" placeholder="Nome, telefone ou CPF" value="${e(q)}" autocomplete="off"></div>
        <select class="select" id="cl-ord" style="width:auto"><option value="recentes">Visita mais recente</option><option value="nome" ${ordem === 'nome' ? 'selected' : ''}>Nome (A–Z)</option>${adm ? `<option value="gasto" ${ordem === 'gasto' ? 'selected' : ''}>Quem mais gastou</option>` : ''}</select>
        <button class="btn primary" id="cl-novo">${icon('plus', 16)} Novo cliente</button>
      </div>
      <div id="cl-lista"></div>`;
    const desenhar = () => {
      const t = F.semAcento(q.trim()), dg = q.replace(/\D/g, '');
      let l = DB.S.clientes.filter(c => !t || F.semAcento(c.nome).includes(t) || (dg.length >= 3 && (c.telefone.includes(dg) || (c.cpfCnpj || '').includes(dg)))).map(c => ({ c, s: DB.statsCliente(c.id) }));
      l.sort((a, b) => ordem === 'nome' ? a.c.nome.localeCompare(b.c.nome) : ordem === 'gasto' ? b.s.total - a.s.total : (b.s.ultima || '').localeCompare(a.s.ultima || ''));
      $('#cl-lista').innerHTML = `<div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Cliente</th><th class="hide-sm">CPF</th><th class="r">OS</th><th class="hide-sm">Última visita</th><th>Garantias</th>${adm ? '<th class="r">Total gasto</th>' : ''}<th></th></tr></thead><tbody>
        ${l.slice(0, 150).map(({ c, s }) => `<tr class="click" data-cl="${c.id}"><td><div class="row">${UI.avatar(c.nome, 'sm')}<div><b>${e(c.nome)}</b><div class="sub">${F.fone(c.telefone)}</div></div></div></td><td class="hide-sm small">${c.cpfCnpj ? F.doc(c.cpfCnpj) : '—'}</td><td class="r">${s.oss.length}${s.osAbertas ? ` <span class="badge tone-blue">${s.osAbertas} aberta</span>` : ''}</td><td class="hide-sm">${s.ultima ? F.data(s.ultima) : '—'}</td><td>${s.garantias.length ? `<span class="badge tone-green">${s.garantias.length} ativa(s)</span>` : '<span class="muted small">—</span>'}</td>${adm ? `<td class="r">${F.moeda(s.total)}</td>` : ''}<td class="r">${DB.pode('mensagemCliente') ? `<button class="btn sm wa" data-wa="${c.id}" aria-label="WhatsApp">${icon('message', 13)}</button>` : ''}</td></tr>`).join('') || `<tr><td colspan="7">${UI.empty('Nenhum cliente encontrado.', 'users')}</td></tr>`}
        </tbody></table></div></div>`;
      $$('[data-cl]', root).forEach(tr => tr.onclick = ev => { if (ev.target.closest('button')) return; ficha(tr.dataset.cl); });
      $$('[data-wa]', root).forEach(b => b.onclick = ev => { ev.stopPropagation(); const c = DB.cliente(b.dataset.wa); UI.abrirWhats(UI.whatsLink(c.telefone, `Olá, ${F.primeiro(c.nome)}! Aqui é da ${DB.S.cfg.loja.nome}.`)); });
    };
    desenhar();
    $('#cl-q').oninput = UI.debounce(ev => { q = ev.target.value; desenhar(); }, 120);
    $('#cl-ord').onchange = ev => { ordem = ev.target.value; desenhar(); };
    $('#cl-novo').onclick = () => editar();
  }

  function editar(c, depois) {
    UI.form({ title: c ? 'Editar cliente' : 'Novo cliente', cols: 3,
      fields: [{ name: 'nome', label: 'Nome', value: c && c.nome, autofocus: true }, { name: 'telefone', label: 'WhatsApp', value: c ? F.fone(c.telefone) : '', placeholder: '(24) 99999-9999' }, { name: 'cpfCnpj', label: 'CPF / CNPJ', value: c ? F.doc(c.cpfCnpj) : '' },
        { name: 'email', label: 'E-mail', type: 'email', value: c && c.email }, { name: 'nascimento', label: 'Nascimento', type: 'date', value: c && c.nascimento }, { name: 'endereco', label: 'Endereço', value: c && c.endereco },
        { name: 'obs', label: 'Observações', type: 'textarea', value: c && c.obs, span: true }],
      onSubmit: d => { const r = UI.run(() => DB.salvarCliente(Object.assign({ id: c && c.id }, d)), 'Cliente salvo.'); if (r) { if (App.atual && App.atual.id === 'clientes') App.refresh(); if (depois) depois(r); } return r; } });
  }

  function ficha(id) {
    const c = DB.cliente(id); if (!c) return;
    UI.fecharTodos();
    const s = DB.statsCliente(id), adm = DB.pode('custo'), tec = DB.U.perfil === 'tecnico', vend = DB.pode('vender');
    const m = UI.modal({ title: c.nome, sub: `${F.fone(c.telefone)}${c.cpfCnpj ? ' · ' + F.doc(c.cpfCnpj) : ''} · cliente desde ${F.data(c.criadoEm)}`, size: 'wide',
      body: `<div class="row wrap mb">${DB.pode('mensagemCliente') ? `<button class="btn wa" data-a="wa">${icon('message', 15)} WhatsApp</button>` : ''}<button class="btn" data-a="os">${icon('tool', 15)} Nova OS</button>${vend ? `<button class="btn" data-a="venda">${icon('cart', 15)} Nova venda</button>` : ''}<button class="btn ghost" data-a="edit">${icon('edit', 15)} Editar</button></div>
        <div class="stat-row mb">
          <div class="stat"><div class="l">Ordens de serviço</div><div class="v">${s.oss.length}</div></div>
          <div class="stat"><div class="l">Compras</div><div class="v">${s.compras}</div></div>
          ${adm ? `<div class="stat adm-only"><div class="l">Total gasto</div><div class="v">${F.moeda(s.total)}</div></div>` : ''}
          <div class="stat"><div class="l">Vendeu para a loja</div><div class="v">${s.vendeuParaLoja}</div></div>
          <div class="stat"><div class="l">Última visita</div><div class="v">${s.ultima ? F.data(s.ultima) : '—'}</div></div>
        </div>
        ${c.obs ? `<div class="alert info mb">${icon('info', 15)}<div>${e(c.obs)}</div></div>` : ''}
        ${s.garantias.length ? `<div class="sec-t">Garantias ativas</div><div class="list card mb">${s.garantias.map(g => `<div class="li click" data-g="${g.tipo}" data-ref="${g.ref}"><span class="li-ico tone-green">${icon('shield', 15)}</span><div class="li-main"><b>${g.tipo}: ${e(g.desc)}</b><span>até ${F.data(g.ate)} · faltam ${F.diasEntre(DB.hoje(), g.ate)} dia(s)</span></div>${icon('chevronRight', 15)}</div>`).join('')}</div>` : ''}
        <div class="sec-t">Ordens de serviço</div>
        <div class="card mb"><div class="list">${s.oss.slice().sort((a, b) => b.dt.localeCompare(a.dt)).map(o => `<div class="li click" data-os="${o.id}"><span class="li-ico tone-blue">${icon('tool', 15)}</span><div class="li-main"><b>OS #${o.num} · ${e(DB.descOS(o))}${o.garantiaDe ? ' <span class="tag-g">Garantia</span>' : ''}</b><span>${F.data(o.dt)} · ${e(o.defeitos.join(', ') || o.defeitoRelatado)}${tec ? '' : ' · ' + F.moeda(DB.valorOS(o))}</span></div>${UI.badge(o.status)}</div>`).join('') || UI.empty('Nenhuma OS.', 'tool')}</div></div>
        ${tec ? '' : `<div class="sec-t">Compras</div>
        <div class="card mb"><div class="list">${s.vendas.slice().sort((a, b) => b.dt.localeCompare(a.dt)).map(v => `<div class="li click" data-vd="${v.id}"><span class="li-ico tone-green">${icon('receipt', 15)}</span><div class="li-main"><b>Venda #${v.num} · ${F.data(v.dt)}</b><span>${e(v.itens.map(l => l.desc).join(', '))}</span></div><b>${F.moeda(v.total)}</b></div>`).join('') || UI.empty('Nenhuma compra.', 'receipt')}</div></div>`}
        ${s.avs.length ? `<div class="sec-t">Aparelhos avaliados</div><div class="card"><div class="list">${s.avs.map(a => `<div class="li ${a.aparelhoId ? 'click' : ''}" ${a.aparelhoId ? `data-ap="${a.aparelhoId}"` : ''}><span class="li-ico tone-violet">${icon('swap', 15)}</span><div class="li-main"><b>${e(a.aparelho.modelo)} ${e(a.aparelho.armazenamento)} · ${a.tipo}</b><span>${F.data(a.dt)}${tec ? '' : ' · ' + F.moeda(a.valorFinal)}${a.motivoRecusa ? ' · ' + e(a.motivoRecusa) : ''}</span></div>${UI.badge(a.status)}</div>`).join('')}</div></div>` : ''}` });
    $$('[data-os]', m.el).forEach(x => x.onclick = () => Pages.assistencia.ficha(x.dataset.os));
    $$('[data-vd]', m.el).forEach(x => x.onclick = () => Pages.vender.verVenda(x.dataset.vd));
    $$('[data-ap]', m.el).forEach(x => x.onclick = () => Pages.seminovos.ficha(x.dataset.ap));
    $$('[data-g]', m.el).forEach(x => x.onclick = () => x.dataset.g === 'Aparelho' ? Pages.seminovos.ficha(x.dataset.ref) : Pages.assistencia.ficha(x.dataset.ref));
    $$('[data-a]', m.el).forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'wa') UI.abrirWhats(UI.whatsLink(c.telefone, `Olá, ${F.primeiro(c.nome)}! Aqui é da ${DB.S.cfg.loja.nome}.`));
      else if (a === 'os') { m.close(); Pages.assistencia.nova({ clienteId: c.id }); }
      else if (a === 'venda') { m.close(); App.go('vender', { cli: c.id }); }
      else editar(c, () => ficha(c.id));
    });
  }

  return { title: 'Clientes', render, ficha, editar };
})();
