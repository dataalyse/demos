// PDV: venda de aparelhos, acessórios, peças, serviços e entrega de OS; troca, pagamento dividido, nota simulada
window.Pages = window.Pages || {};
Pages.vender = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let st = null, aba = 'acessorios';
  const novo = () => ({ itens: [], cliente: null, clienteDoc: '', descontoGeral: 0, troca: null, pags: [], vendedorId: DB.U ? DB.U.id : null, picker: null });

  const subtotal = () => F.r2(st.itens.reduce((s, i) => s + i.preco * i.qtd, 0));
  const descItens = () => F.r2(st.itens.reduce((s, i) => s + (i.desconto || 0), 0));
  const total = () => F.r2(subtotal() - descItens() - (st.descontoGeral || 0));
  const credito = () => st.troca ? st.troca.valorFinal : 0;
  const aPagar = () => F.r2(Math.max(0, total() - credito()));
  const pago = () => F.r2(st.pags.reduce((s, p) => s + (p.valor || 0), 0));
  const pctDesc = () => subtotal() ? (descItens() + (st.descontoGeral || 0)) / subtotal() * 100 : 0;

  function addItem(it) {
    if (it.tipo === 'aparelho' || it.tipo === 'os') { if (st.itens.some(x => x.tipo === it.tipo && x.ref === it.ref)) return UI.toast('Esse item já está no carrinho.', 'info'); }
    else { const ex = st.itens.find(x => x.tipo === it.tipo && x.ref && x.ref === it.ref); if (ex) { if (it.max != null && ex.qtd + 1 > it.max) return UI.toast(`Só há ${it.max} em estoque.`, 'err'); ex.qtd++; desenharCarrinho(); return; } }
    if (it.max != null && it.max < 1) return UI.toast('Sem estoque desse item.', 'err');
    st.itens.push(Object.assign({ qtd: 1, desconto: 0 }, it));
    if (it.clienteId && !st.cliente) { st.cliente = { id: it.clienteId }; if (st.picker) st.picker.set(st.cliente); }
    desenharCarrinho();
  }
  const itemAparelho = a => ({ tipo: 'aparelho', ref: a.id, desc: `${DB.descAparelho(a)} · ${a.cor}`, preco: a.preco, custo: DB.custoTotalAparelho(a), max: 1, sub: `IMEI ${a.imei} · bateria ${a.bateriaSaude || '—'}% · garantia ${DB.S.cfg.garantia.aparelhoDias} dias` });
  const itemAcess = a => ({ tipo: 'acessorio', ref: a.id, desc: a.nome, preco: a.preco, custo: a.custo, max: a.qtd, sub: `${a.qtd} em estoque` });
  const itemPeca = p => ({ tipo: 'peca', ref: p.id, desc: p.nome, preco: p.precoSugerido, custo: p.custo, max: DB.disponivel(p.id), sub: `Peça avulsa · ${p.qualidade}` });
  const itemOS = o => ({ tipo: 'os', ref: o.id, desc: `OS #${o.num} · ${DB.descOS(o)}${o.semReparo ? ' (devolução sem reparo)' : ''}`, preco: DB.valorOS(o), custo: DB.custoPecasOS(o), max: 1, clienteId: o.clienteId, sub: o.semReparo ? (o.taxaDiagnostico ? 'Taxa de diagnóstico' : 'Sem custo') : (o.orcamento ? o.orcamento.itens.map(i => i.desc).join(' + ') : '') + ` · garantia ${DB.S.cfg.garantia.servicoDias} dias` });

  function render(root, params) {
    if (!st) st = novo();
    if (!DB.pode('custo')) st.vendedorId = DB.U.id;
    if (params.os) {
      const o = DB.os(params.os);
      history.replaceState(null, '', '#/vender');
      if (o && o.status === 'pronto') { addItem(itemOS(o)); aba = 'acessorios'; setTimeout(() => UI.toast('OS na venda. Ofereça uma película ou capinha!', 'info'), 50); }
      else if (o) UI.toast(`A OS #${o.num} não está pronta para entrega.`, 'err');
    }
    if (params.cli && DB.cliente(params.cli)) { st.cliente = { id: params.cli }; history.replaceState(null, '', '#/vender'); }
    if (params.ap) { const a = DB.aparelho(params.ap); history.replaceState(null, '', '#/vender'); if (a && a.status === 'a_venda') addItem(itemAparelho(a)); }
    if (params.troca) { const av = DB.avaliacao(params.troca); history.replaceState(null, '', '#/vender'); if (av && av.tipo === 'troca' && !av.vendaId) { st.troca = av; if (!st.cliente && av.clienteId) st.cliente = { id: av.clienteId }; } }
    const cx = DB.caixaAberto();
    const prontas = DB.S.os.filter(o => o.status === 'pronto' && !o.interna);
    root.innerHTML = `
      ${cx ? '' : `<div class="alert warn mb">${icon('wallet', 18)}<div style="flex:1"><b>O caixa está fechado.</b> Abra o caixa para poder vender.</div><button class="btn sm primary" id="pdv-abrir">Abrir caixa</button></div>`}
      <div class="pdv-grid">
        <div class="col" style="gap:14px">
          <div class="pdv-search">${icon('search', 22)}<input class="input" id="pdv-q" placeholder="Busque por nome, modelo, IMEI ou código de barras" autocomplete="off" aria-label="Buscar produto"><div class="hint-keys hide-sm"><span class="kbd-in">Enter</span></div></div>
          <div id="pdv-res"></div>
          <div class="tabs lg" role="tablist">${[['acessorios', 'Acessórios', 'tag'], ['aparelhos', 'Aparelhos', 'phone2'], ['retiradas', `Retiradas (${prontas.length})`, 'tool'], ['pecas', 'Peças', 'package']].map(([k, l, ic]) => `<button class="tab ${aba === k ? 'on' : ''}" data-aba="${k}">${icon(ic, 14)} ${l}</button>`).join('')}</div>
          <div id="pdv-cat"></div>
        </div>
        <div class="card cart" id="pdv-cart"></div>
      </div>`;
    if ($('#pdv-abrir')) $('#pdv-abrir').onclick = () => Pages.caixa.abrir(() => App.refresh());
    $$('[data-aba]', root).forEach(b => b.onclick = () => { aba = b.dataset.aba; $$('[data-aba]', root).forEach(x => x.classList.toggle('on', x === b)); catalogo(); });
    const q = $('#pdv-q');
    q.oninput = UI.debounce(() => busca(q.value), 100);
    q.onkeydown = ev => {
      if (ev.key !== 'Enter') return;
      ev.preventDefault();
      const v = q.value.trim(), dg = v.replace(/\D/g, '');
      const cod = dg.length >= 8 && DB.S.acessorios.find(a => a.codigoBarras === dg);
      if (cod) { addItem(itemAcess(cod)); q.value = ''; busca(''); return; }
      const ap = dg.length >= 6 && DB.S.aparelhos.find(a => a.status === 'a_venda' && (a.imei.includes(dg)));
      if (ap) { addItem(itemAparelho(ap)); q.value = ''; busca(''); return; }
      const first = $('#pdv-res [data-add]'); if (first) first.click();
    };
    catalogo();
    desenharCarrinho();
    setTimeout(() => q.focus(), 50);
  }

  function tile(it, extra = '') {
    return `<button class="prod-tile ap-tile ${it.max != null && it.max < 1 ? 'off' : ''}" data-add='${e(JSON.stringify({ tipo: it.tipo, ref: it.ref }))}'><span class="nm">${e(it.desc)}</span><span class="st">${e(it.sub || '')}</span>${extra}<span class="pr">${F.moeda(it.preco)}</span></button>`;
  }
  function ligarAdd(root) {
    $$('[data-add]', root).forEach(b => b.onclick = () => {
      const { tipo, ref } = JSON.parse(b.dataset.add);
      if (tipo === 'aparelho') addItem(itemAparelho(DB.aparelho(ref)));
      else if (tipo === 'acessorio') addItem(itemAcess(DB.acessorio(ref)));
      else if (tipo === 'peca') addItem(itemPeca(DB.peca(ref)));
      else if (tipo === 'os') addItem(itemOS(DB.os(ref)));
      const q = $('#pdv-q'); if (q && q.value) { q.value = ''; busca(''); }
    });
  }
  function catalogo() {
    const box = $('#pdv-cat'); if (!box) return;
    let html = '';
    if (aba === 'acessorios') {
      const l = DB.S.acessorios.slice().sort((a, b) => DB.giro30('acessorio', b.id) - DB.giro30('acessorio', a.id));
      html = `<div class="xs muted mb">Mais vendidos primeiro. Dica: leia o código de barras direto na busca.</div><div class="prod-grid">${l.map(a => tile(itemAcess(a))).join('')}</div>
        <button class="btn sm ghost mt" id="pdv-serv">${icon('plus', 14)} Serviço avulso (sem OS)</button>`;
    } else if (aba === 'aparelhos') {
      const l = DB.S.aparelhos.filter(a => a.status === 'a_venda').sort((a, b) => a.preco - b.preco);
      html = l.length ? `<div class="prod-grid">${l.map(a => tile(itemAparelho(a), DB.pode('custo') ? `<span class="xs adm-only">custo ${F.moeda(DB.custoTotalAparelho(a))} · mín. ${F.moeda(a.precoMinimo)}</span>` : '')).join('')}</div>` : UI.empty('Nenhum aparelho à venda.', 'phone2');
    } else if (aba === 'retiradas') {
      const l = DB.S.os.filter(o => o.status === 'pronto' && !o.interna);
      html = l.length ? `<div class="prod-grid">${l.map(o => tile(Object.assign(itemOS(o), { sub: DB.nomeCliente(o.clienteId) + ' · ' + DB.descOS(o) }))).join('')}</div>` : UI.empty('Nenhuma OS pronta para retirada.', 'tool');
    } else {
      const l = DB.S.pecas.filter(p => DB.disponivel(p.id) > 0).sort((a, b) => a.nome.localeCompare(b.nome));
      html = `<div class="xs muted mb">Venda de peça avulsa (sem instalação). Para reparo, abra uma OS.</div><div class="prod-grid">${l.map(p => tile(itemPeca(p))).join('')}</div>`;
    }
    box.innerHTML = html;
    ligarAdd(box);
    const sv = $('#pdv-serv'); if (sv) sv.onclick = servicoAvulso;
  }
  function busca(q) {
    const box = $('#pdv-res'); if (!box) return;
    q = q.trim();
    if (!q) { box.innerHTML = ''; return; }
    const t = F.semAcento(q), dg = q.replace(/\D/g, '');
    const aps = DB.S.aparelhos.filter(a => a.status === 'a_venda' && ((dg.length >= 4 && a.imei.includes(dg)) || F.semAcento(DB.descAparelho(a) + ' ' + a.cor).includes(t)));
    const acs = DB.S.acessorios.filter(a => F.semAcento(a.nome + ' ' + a.categoria).includes(t) || (dg.length >= 4 && a.codigoBarras.includes(dg)));
    const pcs = DB.S.pecas.filter(p => F.semAcento(p.nome).includes(t) && DB.disponivel(p.id) > 0);
    const oss = DB.S.os.filter(o => o.status === 'pronto' && !o.interna && (String(o.num) === dg || F.semAcento(DB.nomeCliente(o.clienteId) + ' ' + DB.descOS(o)).includes(t)));
    const its = oss.map(itemOS).concat(aps.map(itemAparelho), acs.map(itemAcess), pcs.map(itemPeca)).slice(0, 12);
    box.innerHTML = its.length ? `<div class="card"><div class="list">${its.map(it => `<button class="li click" style="width:100%;text-align:left;border-left:0;border-right:0;border-bottom:0;background:none;color:inherit" data-add='${e(JSON.stringify({ tipo: it.tipo, ref: it.ref }))}'><span class="li-ico ${{ aparelho: 'tone-blue', acessorio: 'tone-violet', peca: 'tone-warn', os: 'tone-green' }[it.tipo]}">${icon({ aparelho: 'phone2', acessorio: 'tag', peca: 'package', os: 'tool' }[it.tipo], 15)}</span><div class="li-main"><b>${e(it.desc)}</b><span>${e(it.sub || '')}</span></div><b>${F.moeda(it.preco)}</b></button>`).join('')}</div></div>`
      : `<div class="card pad muted small">Nada encontrado para "${e(q)}".</div>`;
    ligarAdd(box);
  }
  function servicoAvulso() {
    UI.form({ title: 'Serviço avulso', sub: 'Ex.: aplicação de película, configuração, backup', cols: 1,
      fields: [{ name: 'desc', label: 'Descrição', value: 'Aplicação de película', autofocus: true }, { name: 'preco', label: 'Valor', type: 'money', value: 20 }],
      onSubmit: d => { if (!d.desc.trim() || !(d.preco >= 0)) { UI.toast('Preencha descrição e valor.', 'err'); return null; } addItem({ tipo: 'servico', ref: null, desc: d.desc.trim(), preco: d.preco, custo: 0, sub: 'Serviço' }); return true; } });
  }

  // ------------------------------------------------------------ carrinho
  function desenharCarrinho() {
    const box = $('#pdv-cart'); if (!box) return;
    const adm = DB.pode('custo'), lim = DB.limiteDesconto();
    const temAp = st.itens.some(i => i.tipo === 'aparelho');
    const creditos = DB.S.avaliacoes.filter(a => a.status === 'aceita' && a.tipo === 'troca' && !a.vendaId && (!st.troca || a.id !== st.troca.id));
    const fp = aPagar() - pago();
    box.innerHTML = `
      <div class="cart-h">${icon('cart', 18)}<b>Venda</b><span class="pill">${st.itens.reduce((s, i) => s + i.qtd, 0)} item(ns)</span>${st.itens.length ? `<button class="btn sm ghost" style="margin-left:auto" id="ct-limpar">${icon('trash', 14)} Limpar</button>` : ''}</div>
      <div class="cart-items">
        <div style="padding:12px 16px;border-bottom:1px solid var(--border)"><div class="sec-t" style="margin-top:0">Cliente ${temAp ? '<span class="txt-danger xs">(obrigatório com aparelho)</span>' : '<span class="muted xs">(opcional)</span>'}</div><div id="ct-cli"></div>
          <div class="row mt-s"><input class="input" id="ct-doc" placeholder="CPF/CNPJ na nota (opcional)" inputmode="numeric" value="${e(st.clienteDoc)}" style="flex:1">
          ${adm ? `<select class="select" id="ct-vend" style="width:auto" title="Vendedor">${DB.usuariosAtivos().filter(u => u.perfil !== 'tecnico').map(u => `<option value="${u.id}" ${u.id === st.vendedorId ? 'selected' : ''}>${e(F.primeiro(u.nome))}</option>`).join('')}</select>` : ''}</div></div>
        ${st.itens.length ? st.itens.map((i, k) => `<div class="ci" data-k="${k}">
            <div><div class="ci-name" data-edit="${k}" title="Clique para dar desconto">${e(i.desc)}</div><div class="ci-meta">${e(i.sub || '')}${i.desconto ? ` · <span class="txt-danger">desconto −${F.moeda(i.desconto)}</span>` : ''}${adm && i.custo != null ? ` · <span class="adm-only">custo ${F.moeda(i.custo * (i.tipo === 'aparelho' || i.tipo === 'os' ? 1 : i.qtd))}</span>` : ''}</div></div>
            <div class="ci-total">${F.moeda(i.preco * i.qtd - (i.desconto || 0))}</div>
            <div class="row">${i.tipo === 'aparelho' || i.tipo === 'os' ? '<span class="xs muted">1 un.</span>' : `<div class="stepper"><button data-menos="${k}" aria-label="Menos">−</button><input value="${i.qtd}" data-qtd="${k}" inputmode="numeric" aria-label="Quantidade"><button data-mais="${k}" aria-label="Mais">+</button></div>`}<span class="xs muted">${F.moeda(i.preco)} un.</span></div>
            <div class="r"><button class="icon-btn" data-rm="${k}" aria-label="Remover item" style="width:30px;height:30px">${icon('trash', 14)}</button></div>
          </div>`).join('') : `<div class="empty" style="padding:24px">${icon('cart', 30)}<div>Busque ou toque nos produtos para adicionar.</div></div>`}
      </div>
      <div class="cart-f">
        <div class="row between"><span class="small">Desconto geral</span><div class="row" style="gap:6px"><input class="input num" id="ct-desc" style="width:96px;padding:6px 8px" value="${st.descontoGeral ? F.num(st.descontoGeral, 2) : ''}" placeholder="R$ 0,00" inputmode="decimal" aria-label="Desconto geral em reais"><button class="btn sm ghost" id="ct-desc-pct" title="Desconto em %">%</button></div></div>
        ${pctDesc() > lim + 0.001 && !adm ? `<div class="alert warn mt-s" style="padding:8px 10px">${icon('lock', 14)}<div class="xs">Desconto de ${F.pct(pctDesc())} passa do seu limite (${lim}%). Vai pedir o PIN do dono.</div></div>` : ''}
        ${st.troca ? `<div class="troca-box">${icon('swap', 18)}<div style="flex:1">Troca: <b>${e(st.troca.aparelho.modelo)} ${e(st.troca.aparelho.armazenamento)}</b><br>crédito de <b>${F.moeda(st.troca.valorFinal)}</b></div><button class="icon-btn" id="ct-troca-x" aria-label="Remover troca" style="width:28px;height:28px">${icon('x', 14)}</button></div>`
          : `<div class="row mt-s wrap">${DB.pode('avaliar') ? `<button class="btn sm" id="ct-troca">${icon('swap', 14)} Receber aparelho na troca</button>` : ''}${creditos.length ? `<select class="select" id="ct-cred" style="width:auto;flex:1;min-width:150px"><option value="">Usar crédito de troca…</option>${creditos.map(a => `<option value="${a.id}">${e(DB.nomeCliente(a.clienteId))} · ${e(a.aparelho.modelo)} · ${F.moeda(a.valorFinal)}</option>`).join('')}</select>` : ''}</div>`}
        <div class="sec-t">Pagamento</div>
        <div class="pay-quick">${['pix', 'dinheiro', 'debito', 'credito'].map(f => `<button class="btn sm" data-qp="${f}">${icon(UI.FORMA_ICON[f], 14)} ${UI.FORMA_NOME[f].replace(' à vista', '')}</button>`).join('')}</div>
        <div class="pay-rows">${st.pags.map((p, k) => `<div class="pay-row">
            <select class="select" data-pf="${k}">${Object.keys(F.FORMAS).map(f => `<option value="${f}" ${p.forma === f ? 'selected' : ''}>${UI.FORMA_NOME[f].replace(' à vista', '')}</option>`).join('')}</select>
            <input class="input num" data-pv="${k}" value="${F.num(p.valor || 0, 2)}" inputmode="decimal" aria-label="Valor">
            ${p.forma === 'credito' ? `<select class="select" data-pp="${k}" aria-label="Parcelas">${Array.from({ length: 12 }, (_, n) => n + 1).map(n => `<option value="${n}" ${p.parcelas === n ? 'selected' : ''}>${n}x</option>`).join('')}</select>` : '<span></span>'}
            <button class="icon-btn" data-prm="${k}" aria-label="Remover pagamento">${icon('x', 14)}</button>
            ${adm && p.forma !== 'dinheiro' && p.forma !== 'pix' ? `<div class="tx adm-only">Taxa ${F.pct(DB.taxaPct(p.forma, p.parcelas || 1))}: −${F.moeda((p.valor || 0) * DB.taxaPct(p.forma, p.parcelas || 1) / 100)} · líquido ${F.moeda((p.valor || 0) * (1 - DB.taxaPct(p.forma, p.parcelas || 1) / 100))}</div>` : p.forma === 'credito' && p.parcelas > 1 ? `<div class="tx">${p.parcelas}x de ${F.moeda((p.valor || 0) / p.parcelas)}</div>` : ''}
          </div>`).join('')}</div>
        <div class="pay-sum">
          <span>Subtotal</span><span>${F.moeda(subtotal())}</span>
          ${descItens() + st.descontoGeral ? `<span>Descontos (${F.pct(pctDesc())})</span><span class="txt-danger">−${F.moeda(descItens() + st.descontoGeral)}</span>` : ''}
          ${st.troca ? `<span>Crédito da troca</span><span class="txt-danger">−${F.moeda(credito())}</span>` : ''}
          <span class="big">A pagar</span><span class="big">${F.moeda(aPagar())}</span>
          ${st.pags.length ? (fp > 0.009 ? `<span class="falta">Falta</span><span class="falta">${F.moeda(fp)}</span>` : fp < -0.009 ? `<span class="troco">Troco</span><span class="troco">${F.moeda(-fp)}</span>` : `<span class="troco">Pagamento fechado</span><span class="troco">${icon('check', 14)}</span>`) : ''}
        </div>
        <button class="btn primary lg block mt" id="ct-fin" ${st.itens.length ? '' : 'disabled'}>${icon('check', 18)} Finalizar venda</button>
      </div>`;
    st.picker = UI.clientePicker($('#ct-cli', box), { id: st.cliente && st.cliente.id, onChange: v => { st.cliente = v; if (v && v.id && !st.clienteDoc) { const c = DB.cliente(v.id); if (c && c.cpfCnpj) { st.clienteDoc = c.cpfCnpj; $('#ct-doc').value = F.doc(c.cpfCnpj); } } } });
    if (st.cliente && st.cliente.novo) st.picker.set(st.cliente);
    $('#ct-doc').oninput = ev => { st.clienteDoc = ev.target.value; };
    if ($('#ct-vend')) $('#ct-vend').onchange = ev => { st.vendedorId = ev.target.value; };
    if ($('#ct-limpar')) $('#ct-limpar').onclick = () => { st = novo(); desenharCarrinho(); };
    $$('[data-rm]', box).forEach(b => b.onclick = () => { st.itens.splice(+b.dataset.rm, 1); desenharCarrinho(); });
    $$('[data-mais]', box).forEach(b => b.onclick = () => { const i = st.itens[+b.dataset.mais]; if (i.max != null && i.qtd + 1 > i.max) return UI.toast(`Só há ${i.max} em estoque.`, 'err'); i.qtd++; desenharCarrinho(); });
    $$('[data-menos]', box).forEach(b => b.onclick = () => { const i = st.itens[+b.dataset.menos]; if (i.qtd > 1) i.qtd--; else st.itens.splice(+b.dataset.menos, 1); desenharCarrinho(); });
    $$('[data-qtd]', box).forEach(inp => inp.onchange = () => { const i = st.itens[+inp.dataset.qtd]; const q = Math.max(1, Math.round(F.parseNum(inp.value) || 1)); if (i.max != null && q > i.max) { UI.toast(`Só há ${i.max} em estoque.`, 'err'); i.qtd = i.max; } else i.qtd = q; desenharCarrinho(); });
    $$('[data-edit]', box).forEach(n => n.onclick = () => editarItem(+n.dataset.edit));
    $('#ct-desc').onchange = ev => { st.descontoGeral = Math.max(0, F.parseNum(ev.target.value) || 0); ajustarPags(); desenharCarrinho(); };
    $('#ct-desc-pct').onclick = () => UI.form({ title: 'Desconto em %', cols: 1, size: 'sm', fields: [{ name: 'p', label: 'Percentual sobre o subtotal', type: 'number', decimals: 1, autofocus: true, hint: DB.pode('custo') ? '' : `Seu limite é ${DB.limiteDesconto()}%. Acima disso, o dono autoriza com PIN.` }],
      onSubmit: d => { st.descontoGeral = F.r2(Math.max(0, subtotal() - descItens()) * Math.min(100, d.p || 0) / 100); ajustarPags(); desenharCarrinho(); return true; } });
    if ($('#ct-troca')) $('#ct-troca').onclick = () => Pages.seminovos.avaliar({ troca: true, clienteId: st.cliente && st.cliente.id, onAceita: av => { st.troca = av; if (!st.cliente && av.clienteId) st.cliente = { id: av.clienteId }; ajustarPags(); desenharCarrinho(); } });
    if ($('#ct-cred')) $('#ct-cred').onchange = ev => { const av = DB.avaliacao(ev.target.value); if (av) { st.troca = av; if (!st.cliente && av.clienteId) st.cliente = { id: av.clienteId }; ajustarPags(); desenharCarrinho(); } };
    if ($('#ct-troca-x')) $('#ct-troca-x').onclick = () => { st.troca = null; ajustarPags(); desenharCarrinho(); };
    $$('[data-qp]', box).forEach(b => b.onclick = () => {
      const falta = F.r2(aPagar() - pago());
      const ex = st.pags.find(p => p.forma === b.dataset.qp);
      if (falta <= 0 && ex) return;
      if (ex) ex.valor = F.r2(ex.valor + Math.max(0, falta));
      else st.pags.push({ forma: b.dataset.qp, valor: Math.max(0, falta), parcelas: 1 });
      desenharCarrinho();
    });
    $$('[data-pf]', box).forEach(s => s.onchange = () => { const p = st.pags[+s.dataset.pf]; p.forma = s.value; p.parcelas = 1; desenharCarrinho(); });
    $$('[data-pv]', box).forEach(s => s.onchange = () => { st.pags[+s.dataset.pv].valor = Math.max(0, F.parseNum(s.value) || 0); desenharCarrinho(); });
    $$('[data-pp]', box).forEach(s => s.onchange = () => { st.pags[+s.dataset.pp].parcelas = +s.value; desenharCarrinho(); });
    $$('[data-prm]', box).forEach(b => b.onclick = () => { st.pags.splice(+b.dataset.prm, 1); desenharCarrinho(); });
    $('#ct-fin').onclick = finalizar;
  }
  // Se há um único pagamento, acompanha o total
  function ajustarPags() { if (st.pags.length === 1) st.pags[0].valor = aPagar(); }
  function editarItem(k) {
    const i = st.itens[k], adm = DB.pode('custo');
    const fields = [];
    if (adm || i.tipo === 'servico') fields.push({ name: 'preco', label: 'Preço unitário', type: 'money', value: i.preco });
    fields.push({ name: 'desconto', label: 'Desconto neste item (R$)', type: 'money', value: i.desconto || '', hint: adm ? (i.custo != null ? `Custo ${F.moeda(i.custo)}${i.tipo === 'aparelho' ? ` · preço mínimo ${F.moeda((DB.aparelho(i.ref) || {}).precoMinimo || 0)}` : ''}` : '') : `Seu limite de desconto é ${DB.limiteDesconto()}% da venda.` });
    UI.form({ title: i.desc, sub: 'Ajuste de preço e desconto', cols: 1, size: 'sm', fields,
      onSubmit: d => {
        if (d.preco != null && !isNaN(d.preco)) i.preco = Math.max(0, d.preco);
        const ds = isNaN(d.desconto) ? 0 : Math.max(0, d.desconto);
        if (ds > i.preco * i.qtd) { UI.toast('O desconto é maior que o item.', 'err'); return null; }
        i.desconto = F.r2(ds); ajustarPags(); desenharCarrinho(); return true;
      } });
  }

  async function finalizar() {
    if (!DB.caixaAberto()) { if (DB.pode('caixa')) return Pages.caixa.abrir(() => { App.refresh(); UI.toast('Caixa aberto. Agora é só finalizar.', 'info'); }); return UI.toast('Abra o caixa antes de vender.', 'err'); }
    if (!st.itens.length) return;
    if (!st.pags.length && aPagar() > 0) { st.pags.push({ forma: 'pix', valor: aPagar(), parcelas: 1 }); desenharCarrinho(); return UI.toast('Confira a forma de pagamento e finalize.', 'info'); }
    let clienteId = null;
    if (st.cliente) { clienteId = UI.run(() => UI.resolverCliente(st.cliente)); if (!clienteId) return; st.cliente = { id: clienteId }; }
    let autorizadoPor = null;
    if (pctDesc() > DB.limiteDesconto() + 0.001 && !DB.pode('descontoLivre')) {
      autorizadoPor = await UI.pinDono(`Desconto de ${F.pct(pctDesc())} (${F.moeda(descItens() + st.descontoGeral)}) passa do limite de ${DB.limiteDesconto()}% da atendente.`);
      if (!autorizadoPor) return;
    }
    // Desconto geral é rateado como desconto total; itens levam o próprio desconto
    const v = UI.run(() => DB.finalizarVenda({
      itens: st.itens.map(i => ({ tipo: i.tipo, ref: i.ref, desc: i.desc, qtd: i.qtd, preco: i.preco, desconto: i.desconto })),
      clienteId, clienteDoc: st.clienteDoc, descontoTotal: st.descontoGeral, troca: st.troca ? { avaliacaoId: st.troca.id } : null,
      pagamentos: st.pags.map(p => ({ forma: p.forma, valor: p.valor, parcelas: p.parcelas })), vendedorId: st.vendedorId, autorizadoPor
    }));
    if (!v) return;
    st = novo();
    App.refresh();
    sucesso(v);
  }

  function sucesso(v) {
    const temGar = v.itens.some(l => l.tipo === 'aparelho' || (l.tipo === 'os' && !(DB.os(l.ref) || {}).semReparo));
    const osL = v.itens.find(l => l.tipo === 'os'), c = DB.cliente(v.clienteId);
    const m = UI.modal({ title: `Venda nº ${v.num} concluída`, size: 'sm',
      body: `<div class="sucesso"><div class="success-ring">${icon('check', 34)}</div><h3>${F.moeda(v.total)}</h3>
        <p class="muted small">${v.pagamentos.filter(p => p.valor).map(p => F.forma(p.forma, p.parcelas) + ' ' + F.moeda(p.valor)).join(' + ')}${v.trocaAbatimento ? ' + troca ' + F.moeda(v.trocaAbatimento.valor) : ''}${v.troco ? ` · <b>troco ${F.moeda(v.troco)}</b>` : ''}</p></div>
        <div id="sc-notas"></div>`,
      footer: `<button class="btn" data-p="cp">${icon('printer', 15)} Comprovante</button>${temGar ? `<button class="btn" data-p="tg">${icon('shield', 15)} Termo de garantia</button>` : ''}${c ? `<button class="btn wa" data-wa>${icon('message', 15)} WhatsApp</button>` : ''}<button class="btn primary" data-close>Nova venda</button>` });
    const notas = () => {
      const pend = Fiscal.pendentes(v), emit = Fiscal.notasDaVenda(v).filter(n => n.status === 'emitida');
      $('#sc-notas', m.el).innerHTML = emit.map(n => `<div class="nota-box"><span class="li-ico tone-green">${icon('doc', 15)}</span><div class="li-main"><b>${n.tipo} nº ${n.numero} emitida</b><span>simulação — sem valor fiscal</span></div><button class="btn sm" data-nf="${n.id}">${icon('printer', 13)}</button></div>`).join('')
        + (pend.length ? `<div class="nota-box"><span class="li-ico tone-blue">${icon('doc', 15)}</span><div class="li-main"><b>Emitir ${pend.join(' + ')}</b><span>${pend.includes('NFS-e') && pend.includes('NFC-e') ? 'venda mista: produto e serviço' : pend.includes('NFS-e') ? 'serviço' : 'produtos'} · modo simulação</span></div><button class="btn sm primary" data-emitir>Emitir</button></div>` : '');
      const b = $('[data-emitir]', m.el); if (b) b.onclick = () => { if (UI.run(() => Fiscal.emitirTodas(v))) { UI.toast('Nota(s) emitida(s) em modo simulação.'); notas(); } };
      $$('[data-nf]', m.el).forEach(x => x.onclick = () => Print.abrir('Nota fiscal (simulação)', Fiscal.htmlNota(DB.nota(x.dataset.nf))));
    };
    notas();
    $$('[data-p]', m.el).forEach(b => b.onclick = () => b.dataset.p === 'cp' ? Print.abrir(`Comprovante da venda nº ${v.num}`, Print.comprovante(v)) : Print.abrir('Termo de garantia', Print.termoGarantia(v)));
    const wa = $('[data-wa]', m.el);
    if (wa) wa.onclick = () => UI.abrirWhats(osL ? DB.whatsOS('entregue', DB.os(osL.ref)) : UI.whatsLink(c.telefone, `Obrigado pela compra, ${F.primeiro(c.nome)}! Venda nº ${v.num} na ${DB.S.cfg.loja.nome}: ${F.moeda(v.total)}.${v.itens.some(l => l.tipo === 'aparelho') ? ` Seu aparelho tem garantia de ${DB.S.cfg.garantia.aparelhoDias} dias.` : ''} Qualquer coisa, é só chamar!`));
  }

  // ------------------------------------------------------------ ver venda (busca global, histórico)
  function verVenda(id) {
    const v = DB.venda(id); if (!v) return;
    if (!DB.pode('vender')) return UI.toast('Seu perfil não acessa vendas.', 'err');
    UI.fecharTodos();
    const adm = DB.pode('custo');
    const custo = v.itens.reduce((s, l) => s + l.custo, 0), taxas = v.pagamentos.reduce((s, p) => s + p.taxaValor, 0), com = v.comissao.reduce((s, c) => s + c.valor, 0);
    const notas = Fiscal.notasDaVenda(v);
    const m = UI.modal({ title: `Venda nº ${v.num}`, sub: `${F.dataHora(v.dt)} · ${e(DB.nomeUsuario(v.vendedorId))} ${v.status === 'cancelada' ? UI.badge('cancelada') : ''}`, size: 'wide',
      body: `${v.status === 'cancelada' ? `<div class="alert err mb">${icon('x', 15)}<div>Cancelada por ${e(DB.nomeUsuario(v.canceladaPor))} em ${F.dataHora(v.canceladaEm)}: ${e(v.motivoCancelamento)}</div></div>` : ''}
        <dl class="kv"><dt>Cliente</dt><dd>${v.clienteId ? `<a href="#" data-cli>${e(DB.nomeCliente(v.clienteId))}</a>` : 'Consumidor'}${v.clienteDoc ? ' · ' + F.doc(v.clienteDoc) : ''}</dd>${v.autorizadoPor ? `<dt>Desconto autorizado</dt><dd>${e(DB.nomeUsuario(v.autorizadoPor))} (PIN)</dd>` : ''}</dl>
        <div class="table-wrap mt"><table class="t"><thead><tr><th>Item</th><th class="r">Qtd</th><th class="r">Valor</th>${adm ? '<th class="r">Custo</th>' : ''}</tr></thead><tbody>
        ${v.itens.map(l => `<tr><td>${e(l.desc)}<div class="sub">${DB.AREAS[l.area]}${l.desconto ? ' · desconto −' + F.moeda(l.desconto) : ''}</div></td><td class="r">${l.qtd}</td><td class="r">${F.moeda(l.preco * l.qtd - l.desconto)}</td>${adm ? `<td class="r muted">${F.moeda(l.custo)}</td>` : ''}</tr>`).join('')}
        </tbody><tfoot><tr><td>Total${v.desconto ? ` (descontos −${F.moeda(v.desconto)})` : ''}</td><td></td><td class="r">${F.moeda(v.total)}</td>${adm ? `<td class="r">${F.moeda(custo)}</td>` : ''}</tr></tfoot></table></div>
        <div class="sec-t">Pagamento</div><div class="small">${v.pagamentos.filter(p => p.valor || !v.total).map(p => `${F.forma(p.forma, p.parcelas)}: <b>${F.moeda(p.valor)}</b>${adm && p.taxaValor ? ` <span class="muted adm-only">(taxa ${F.moeda(p.taxaValor)})</span>` : ''}`).join(' · ')}${v.trocaAbatimento ? ` · Troca: <b>${F.moeda(v.trocaAbatimento.valor)}</b>` : ''}${v.troco ? ` · Troco ${F.moeda(v.troco)}` : ''}</div>
        ${adm ? `<div class="alert info mt adm-only">${icon('chart', 15)}<div>Lucro da venda (só o ADM vê): <b>${F.moeda(v.total - custo - taxas - com)}</b> · custo ${F.moeda(custo)} · taxas ${F.moeda(taxas)} · comissões ${F.moeda(com)}</div></div>` : ''}
        <div class="sec-t">Notas fiscais (simulação)</div>${notas.length ? notas.map(n => `<div class="nota-box"><span class="li-ico ${n.status === 'emitida' ? 'tone-green' : 'tone-red'}">${icon('doc', 15)}</span><div class="li-main"><b>${n.tipo} nº ${n.numero} · ${F.moeda(n.valor)}</b><span>${n.status === 'emitida' ? 'emitida' : 'cancelada'} ${F.dataHora(n.emitidaEm)}</span></div><button class="btn sm" data-nf="${n.id}">${icon('printer', 13)}</button></div>`).join('') : '<div class="small muted">Nenhuma nota emitida.</div>'}`,
      footer: `${v.status === 'ok' && Fiscal.pendentes(v).length ? `<button class="btn" data-emitir>${icon('doc', 15)} Emitir ${Fiscal.pendentes(v).join(' + ')}</button>` : ''}${v.status === 'ok' ? `<button class="btn danger left" data-cancel>${icon('x', 15)} Cancelar venda</button>` : ''}<button class="btn" data-tg>${icon('shield', 15)} Termo</button><button class="btn primary" data-cp>${icon('printer', 15)} Comprovante</button>` });
    $('[data-cp]', m.el).onclick = () => Print.abrir(`Comprovante da venda nº ${v.num}`, Print.comprovante(v));
    $('[data-tg]', m.el).onclick = () => Print.abrir('Termo de garantia', Print.termoGarantia(v));
    $$('[data-nf]', m.el).forEach(x => x.onclick = () => Print.abrir('Nota fiscal (simulação)', Fiscal.htmlNota(DB.nota(x.dataset.nf))));
    const cl = $('[data-cli]', m.el); if (cl) cl.onclick = ev => { ev.preventDefault(); Pages.clientes.ficha(v.clienteId); };
    const em = $('[data-emitir]', m.el); if (em) em.onclick = () => { if (UI.run(() => Fiscal.emitirTodas(v), 'Nota(s) emitida(s) em modo simulação.')) verVenda(v.id); };
    const cc = $('[data-cancel]', m.el);
    if (cc) cc.onclick = async () => {
      let aut = null;
      if (!DB.pode('cancelarVenda')) { aut = await UI.pinDono('Cancelar uma venda precisa do PIN do dono.'); if (!aut) return; }
      UI.form({ title: `Cancelar venda nº ${v.num}`, sub: 'Os itens voltam para o estoque e as notas são canceladas.', cols: 1, danger: true, submit: 'Cancelar venda',
        fields: [{ name: 'motivo', label: 'Motivo', type: 'textarea', placeholder: 'Ex.: cliente desistiu, erro no lançamento' }],
        onSubmit: d => { const r = UI.run(() => DB.cancelarVenda(v.id, d.motivo, aut), 'Venda cancelada.'); if (r) { App.refresh(); setTimeout(() => verVenda(v.id), 20); } return r; } });
    };
  }

  return { title: 'Vender', render, verVenda };
})();
