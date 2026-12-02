window.Pages = window.Pages || {};
// Encomendas: bolos, salgados para festa, pão em quantidade. Sinal entra no caixa no dia em que é pago.
Pages.encomendas = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let periodo = 'semana';
  const COLS = [['pendente', 'A fazer', 'clock'], ['em_producao', 'Em produção', 'oven'], ['pronta', 'Prontas', 'check'], ['entregue', 'Entregues', 'gift']];

  function filtrar() {
    const H = DB.hoje(), am = F.addDias(H, 1);
    return DB.S.encomendas.filter(x => {
      if (x.status === 'cancelada') return false;
      const atrasada = DB.encomendaAtrasada(x) && x.retirada_data < H;
      if (periodo === 'hoje') return x.retirada_data === H || atrasada;
      if (periodo === 'amanha') return x.retirada_data === am;
      if (periodo === 'semana') return (x.retirada_data >= H && x.retirada_data <= F.addDias(H, 7)) || atrasada;
      return x.status !== 'entregue' || x.retirada_data >= F.addDias(H, -7);
    }).sort((a, b) => (a.retirada_data + a.retirada_hora).localeCompare(b.retirada_data + b.retirada_hora));
  }

  function cartao(x) {
    const c = DB.cliente(x.cliente_id), H = DB.hoje();
    const atras = DB.encomendaAtrasada(x);
    return `<div class="enc" data-id="${x.id}" tabindex="0" role="button">
      <div class="t1"><span class="${atras ? 'late' : ''}">${atras ? 'Atrasada · ' : ''}${x.retirada_data === H ? 'Hoje' : DB.quando(x.retirada_data)} · ${x.retirada_hora}</span><span>#${x.numero}</span></div>
      <b>${e(c.nome)}</b>
      <div class="it">${e(x.itens.map(DB.itemEnc).join(', '))}</div>
      ${x.obs ? `<div class="xs muted mt-s">“${e(x.obs)}”</div>` : ''}
      <div class="ft"><span class="strong">${F.moeda(DB.totalEncomenda(x))}</span>${x.status === 'entregue' ? '<span class="muted">pago</span>' : x.sinal ? `<span class="muted">sinal ${F.moeda(x.sinal)}</span>` : '<span class="trend-down">sem sinal</span>'}</div></div>`;
  }

  function render(root, params) {
    const lista = filtrar();
    const H = DB.hoje();
    // o que a produção precisa fazer para as encomendas abertas do período
    const prod = {};
    lista.filter(x => ['pendente', 'em_producao'].includes(x.status)).forEach(x => x.itens.forEach(i => {
      const k = i.produto_id || i.descricao;
      const p = prod[k] = prod[k] || { nome: i.descricao, qtd: 0, p: i.produto_id && DB.produto(i.produto_id), dias: new Set() };
      p.qtd += i.qtd; p.dias.add(x.retirada_data);
    }));
    const aReceber = lista.filter(x => x.status !== 'entregue').reduce((s, x) => s + DB.restanteEncomenda(x), 0);
    root.innerHTML = `
      <div class="toolbar">
        <div class="tabs">${[['hoje', 'Hoje'], ['amanha', 'Amanhã'], ['semana', 'Próximos 7 dias'], ['todas', 'Todas em aberto']].map(([k, l]) => `<button class="tab ${periodo === k ? 'on' : ''}" data-p="${k}">${l}</button>`).join('')}</div>
        <div class="topbar-spacer"></div>
        <button class="btn" data-go="encomendar">${icon('link', 16)} Link para o cliente</button>
        <button class="btn primary" id="en-nova">${icon('plus', 16)} Nova encomenda</button>
      </div>
      <div class="grid g-kpi" style="margin-bottom:16px">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('cake', 17)}</span>Encomendas no período</div><div class="kpi-value">${lista.length}</div><div class="kpi-foot">${lista.filter(x => x.status !== 'entregue').length} ainda não entregues</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-lime">${icon('banknote', 17)}</span>A receber na retirada</div><div class="kpi-value">${F.moeda(aReceber)}</div><div class="kpi-foot">já descontado o sinal</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-red">${icon('alert', 17)}</span>Atrasadas</div><div class="kpi-value">${DB.S.encomendas.filter(DB.encomendaAtrasada).length}</div><div class="kpi-foot">passou da hora e não foi retirada</div></div>
      </div>
      <div class="board">${COLS.map(([st, l, ic]) => { const xs = lista.filter(x => x.status === st); return `
        <div class="board-col"><h4>${icon(ic, 15)} ${l}<span class="n">${xs.length}</span></h4>${xs.map(cartao).join('') || `<div class="xs muted c" style="padding:14px 4px">Nada aqui</div>`}</div>`; }).join('')}</div>
      ${Object.keys(prod).length ? `<div class="card mt"><div class="card-h"><span class="kpi-icon tone-warn">${icon('oven', 16)}</span><div style="flex:1"><h3>Para a produção</h3><div class="sub">Total a fazer para as encomendas ainda não prontas deste período (a sugestão da produção do dia já soma isso)</div></div></div>
        <div class="card-b flush list">${Object.values(prod).sort((a, b) => b.qtd - a.qtd).map(p => `<div class="li"><span class="li-ico tone-lime">${icon(p.p ? 'bread' : 'cake', 16)}</span><div class="li-main"><b>${e(p.nome)}</b><span>${[...p.dias].sort().map(d => d === H ? 'hoje' : DB.quando(d)).join(', ')}</span></div><b>${p.p ? DB.qtdTxt(p.p, F.r3(p.qtd)) : p.qtd + ' un'}</b></div>`).join('')}</div></div>` : ''}`;
    $$('[data-p]', root).forEach(b => b.onclick = () => { periodo = b.dataset.p; App.refresh(); });
    $$('[data-go]', root).forEach(b => b.onclick = () => App.goStr(b.dataset.go));
    $('#en-nova', root).onclick = () => nova();
    $$('.enc', root).forEach(c => { c.onclick = () => detalhe(c.dataset.id); c.onkeydown = ev => { if (ev.key === 'Enter') detalhe(c.dataset.id); }; });
    if (params.id) { setTimeout(() => detalhe(params.id), 40); history.replaceState(null, '', '#/encomendas'); }
  }

  // ------------------------------------------------------------ nova encomenda
  function nova(pre = {}) {
    const H = DB.hoje();
    let cli = pre.cliente_id ? { id: pre.cliente_id } : null;
    const itens = [];
    let data = null, hora = null, sinalForma = 'pix';
    const dias = []; for (let k = 0; k <= 20; k++) dias.push(F.addDias(H, k));
    const opcoes = DB.produtosAtivos().filter(p => p.encomenda);
    const m = UI.modal({
      title: 'Nova encomenda', size: 'wide',
      body: `<div class="grid g-2" style="gap:18px;align-items:start" id="ne">
        <div class="col">
          <div><div class="section-label">Cliente</div><div id="ne-cli"></div></div>
          <div><div class="section-label">Itens</div><div id="ne-itens"></div>
            <div class="form-grid mt-s" style="grid-template-columns:1fr 90px auto">
              <select class="select" id="ne-prod"><option value="">Produto do cardápio...</option>${opcoes.map(p => `<option value="${p.id}">${e(p.nome)} · ${F.moeda(p.preco)}${DB.porKg(p) ? '/kg' : ''}</option>`).join('')}</select>
              <input class="input num" id="ne-qtd" placeholder="Qtd." inputmode="decimal">
              <button class="btn" id="ne-add">${icon('plus', 15)}</button>
            </div>
            <button class="btn sm ghost mt-s" id="ne-pers">${icon('cake', 14)} Item personalizado (bolo de aniversário, torta...)</button>
          </div>
          <div class="field"><label for="ne-obs">Observações</label><textarea class="input" id="ne-obs" rows="2" placeholder="Ex.: escrever “Parabéns, Ana!”, sem coco, bem assado"></textarea></div>
        </div>
        <div class="col">
          <div><div class="section-label">Dia da retirada</div><div class="days" id="ne-dias">${dias.map(d => `<button type="button" class="day" data-d="${d}" ${DB.horarioDia(d) ? '' : 'disabled'}><small>${d === H ? 'hoje' : F.diaSemanaCurto(d)}</small><b>${d.slice(8)}</b></button>`).join('')}</div></div>
          <div><div class="section-label">Horário</div><div class="slots" id="ne-horas"><div class="xs muted">Escolha o dia</div></div></div>
          <div class="card pad" style="background:var(--surface-2)">
            <div class="row between"><span class="muted">Total</span><span class="total-big" id="ne-total">${F.moeda(0)}</span></div>
            <div class="form-grid mt" style="grid-template-columns:1fr 1fr">
              <div class="field"><label for="ne-sinal">Sinal (R$)</label><input class="input num" id="ne-sinal" inputmode="decimal" placeholder="0,00"></div>
              <div class="field"><label for="ne-sf">Forma do sinal</label><select class="select" id="ne-sf">${['pix', 'dinheiro', 'cartao_debito', 'cartao_credito'].map(f => `<option value="${f}">${F.forma(f)}</option>`).join('')}</select></div>
            </div>
            <div class="xs muted mt-s" id="ne-sinal-hint">A partir de ${F.moeda(DB.S.loja.sinal_acima)}, peça sinal de pelo menos 30%.</div>
          </div>
        </div></div>`,
      footer: '<button class="btn" data-close>Cancelar</button><button class="btn primary" id="ne-ok">Salvar encomenda</button>'
    });
    if (window.matchMedia('(max-width: 760px)').matches) $('#ne', m.el).style.gridTemplateColumns = '1fr';
    UI.clientePicker($('#ne-cli', m.el), { id: cli && cli.id, onChange: v => { cli = v; } });
    const desenharItens = () => {
      $('#ne-itens', m.el).innerHTML = itens.length ? `<div class="list" style="border:1px solid var(--border);border-radius:12px">${itens.map((i, k) => `<div class="li"><div class="li-main"><b>${e(DB.itemEnc(i))}</b><span>${F.moeda(i.preco)}${i.produto_id && DB.porKg(DB.produto(i.produto_id)) ? '/kg' : ' cada'}</span></div><b>${F.moeda(F.r2(i.preco * i.qtd))}</b><button class="icon-btn" style="width:28px;height:28px;box-shadow:none" data-rm="${k}" aria-label="Remover">${icon('x', 14)}</button></div>`).join('')}</div>`
        : '<div class="xs muted">Nenhum item ainda.</div>';
      $$('[data-rm]', m.el).forEach(b => b.onclick = () => { itens.splice(+b.dataset.rm, 1); desenharItens(); });
      const tot = F.r2(itens.reduce((s, i) => s + i.preco * i.qtd, 0));
      $('#ne-total', m.el).textContent = F.moeda(tot);
      $('#ne-sinal', m.el).placeholder = tot >= DB.S.loja.sinal_acima ? F.num(Math.ceil(tot * 0.3), 2) : '0,00';
    };
    $('#ne-add', m.el).onclick = () => {
      const p = DB.produto($('#ne-prod', m.el).value);
      if (!p) { UI.toast('Escolha o produto.', 'err'); return; }
      const q = F.parseNum($('#ne-qtd', m.el).value || '1');
      if (!(q > 0)) { UI.toast('Informe a quantidade.', 'err'); return; }
      if (!DB.porKg(p) && q !== Math.round(q)) { UI.toast(`${p.nome} é por unidade.`, 'err'); return; }
      const ex = itens.find(i => i.produto_id === p.id);
      if (ex) ex.qtd = F.r3(ex.qtd + q); else itens.push({ produto_id: p.id, descricao: p.nome, qtd: q, preco: p.preco });
      $('#ne-qtd', m.el).value = ''; desenharItens();
    };
    $('#ne-pers', m.el).onclick = () => UI.form({
      title: 'Item personalizado', cols: 1,
      fields: [{ name: 'descricao', label: 'Descrição', placeholder: 'Ex.: Bolo de aniversário 2 kg, recheio de brigadeiro', autofocus: true }, { name: 'qtd', label: 'Quantidade', type: 'number', value: 1 }, { name: 'preco', label: 'Preço de cada (R$)', type: 'money' }],
      onSubmit: d => {
        if (String(d.descricao).trim().length < 3) { UI.toast('Descreva o item.', 'err'); return null; }
        if (!(d.preco > 0)) { UI.toast('Informe o preço.', 'err'); return null; }
        itens.push({ produto_id: null, descricao: d.descricao.trim(), qtd: Math.max(1, Math.round(d.qtd || 1)), preco: d.preco }); desenharItens(); return true;
      }
    });
    const desenharHoras = () => {
      const hs = DB.horariosRetirada(data);
      $('#ne-horas', m.el).innerHTML = hs.length ? hs.map(h => `<button type="button" class="slot ${hora === h ? 'on' : ''}" data-h="${h}">${h}</button>`).join('') : '<div class="xs muted">Sem horário disponível neste dia (encomendas pedem ' + DB.S.loja.antecedencia_encomenda_h + 'h de antecedência).</div>';
      $$('[data-h]', m.el).forEach(b => b.onclick = () => { hora = b.dataset.h; desenharHoras(); });
    };
    $$('[data-d]', m.el).forEach(b => b.onclick = () => { data = b.dataset.d; hora = null; $$('[data-d]', m.el).forEach(x => x.classList.toggle('on', x === b)); desenharHoras(); });
    $('#ne-sf', m.el).onchange = ev => { sinalForma = ev.target.value; };
    desenharItens();
    $('#ne-ok', m.el).onclick = () => {
      const sinal = $('#ne-sinal', m.el).value.trim() ? F.parseNum($('#ne-sinal', m.el).value) : 0;
      const en = UI.run(() => DB.criarEncomenda({ cliente: cli, itens, retirada_data: data, retirada_hora: hora, obs: $('#ne-obs', m.el).value, sinal, sinal_forma: sinalForma, origem: 'balcao' }));
      if (!en) return;
      m.close();
      UI.toast(`Encomenda nº ${en.numero} salva para ${DB.quando(en.retirada_data)} às ${en.retirada_hora}.`);
      if (App.atual && App.atual.id === 'encomendas') App.refresh(); else App.go('encomendas');
      setTimeout(() => detalhe(en.id, { nova: true }), 60);
    };
  }

  // ------------------------------------------------------------ detalhe
  function detalhe(id, { nova: recem } = {}) {
    const x = DB.encomenda(id);
    if (!x) return;
    const c = DB.cliente(x.cliente_id);
    const prox = { pendente: ['em_producao', 'Começar a produzir', 'oven'], em_producao: ['pronta', 'Marcar como pronta', 'check'] }[x.status];
    const zap = t => UI.whatsLink(c.whatsapp, DB.msgEncomenda(x, t));
    const m = UI.modal({
      title: `Encomenda nº ${x.numero}`, sub: `${e(c.nome)} · ${F.whats(c.whatsapp)} · ${UI.ORIGENS[x.origem] || x.origem}`, size: 'wide',
      body: `<div class="grid g-2" style="gap:18px;align-items:start" id="dt">
        <div>
          ${recem ? `<div class="alert ok mb">${icon('check', 16)}<div>Encomenda salva. Mande a confirmação para o cliente pelo WhatsApp.</div></div>` : ''}
          ${x.status === 'cancelada' ? `<div class="alert err mb">${icon('alert', 16)}<div>Cancelada: ${e(x.cancel_motivo || '')}</div></div>` : ''}
          ${DB.encomendaAtrasada(x) ? `<div class="alert warn mb">${icon('clock', 16)}<div>Passou do horário combinado e ainda não foi retirada.</div></div>` : ''}
          <div class="list" style="border:1px solid var(--border);border-radius:12px">${x.itens.map(i => `<div class="li"><span class="li-ico tone-lime">${icon(i.produto_id ? 'bread' : 'cake', 16)}</span><div class="li-main"><b>${e(DB.itemEnc(i))}</b><span>${F.moeda(i.preco)}${i.produto_id && DB.porKg(DB.produto(i.produto_id)) ? '/kg' : ' cada'}</span></div><b>${F.moeda(F.r2(i.preco * i.qtd))}</b></div>`).join('')}</div>
          ${x.obs ? `<div class="alert info mt">${icon('info', 16)}<div>${e(x.obs)}</div></div>` : ''}
        </div>
        <div>
          <dl class="kv"><dt>Retirada</dt><dd>${F.dataLonga(x.retirada_data)} às ${x.retirada_hora}</dd><dt>Situação</dt><dd>${UI.badge(x.status)}</dd><dt>Feita em</dt><dd>${F.dataHora(x.criado_em)}</dd></dl>
          <div class="pay-summary mt">
            <span class="muted">Total</span><b class="r">${F.moeda(DB.totalEncomenda(x))}</b>
            <span class="muted">Sinal${x.sinal_forma ? ' (' + F.forma(x.sinal_forma) + ')' : ''}</span><span class="r">${F.moeda(x.sinal || 0)}</span>
            <span class="muted">${x.status === 'entregue' ? 'Pago na retirada' : 'Falta pagar'}</span><span class="r big">${F.moeda(DB.restanteEncomenda(x))}</span>
          </div>
          <div class="section-label mt">WhatsApp</div>
          <div class="row wrap">${['confirmacao', 'lembrete', 'pronta'].map(t => zap(t) ? `<a class="btn sm" target="_blank" rel="noopener" href="${zap(t)}">${icon('message', 14)} ${{ confirmacao: 'Confirmação', lembrete: 'Lembrete', pronta: 'Está pronta' }[t]}</a>` : '').join('')}</div>
        </div></div>`,
      footer: `${['pendente', 'em_producao', 'pronta'].includes(x.status) ? `<button class="btn danger left" id="dt-canc">${icon('x', 16)} Cancelar</button>` : ''}
        ${x.status === 'entregue' && x.venda_entrega_id ? `<button class="btn" id="dt-venda">${icon('receipt', 16)} Ver venda</button>` : ''}
        ${prox ? `<button class="btn" id="dt-prox">${icon(prox[2], 16)} ${prox[1]}</button>` : ''}
        ${['pronta', 'em_producao', 'pendente'].includes(x.status) && DB.pode('admin', 'caixa') ? `<button class="btn primary" id="dt-entregar">${icon('gift', 16)} Entregar e receber</button>` : ''}
        ${x.status === 'cancelada' ? `<button class="btn" id="dt-reabrir">${icon('refresh', 16)} Reabrir</button>` : ''}
        <button class="btn ${['entregue', 'cancelada'].includes(x.status) ? 'primary' : ''}" data-close>Fechar</button>`
    });
    if (window.matchMedia('(max-width: 760px)').matches) $('#dt', m.el).style.gridTemplateColumns = '1fr';
    const pr = $('#dt-prox', m.el);
    if (pr) pr.onclick = () => { if (UI.run(() => DB.mudarStatusEncomenda(x.id, prox[0]), prox[0] === 'pronta' ? 'Marcada como pronta. Avise o cliente pelo WhatsApp.' : 'Encomenda em produção.')) { m.close(); App.refresh(); detalhe(x.id); } };
    const re = $('#dt-reabrir', m.el);
    if (re) re.onclick = () => { if (UI.run(() => DB.mudarStatusEncomenda(x.id, 'pendente'), 'Encomenda reaberta.')) { m.close(); App.refresh(); } };
    const cc = $('#dt-canc', m.el);
    if (cc) cc.onclick = () => UI.form({
      title: 'Cancelar encomenda', sub: x.sinal ? `O sinal de ${F.moeda(x.sinal)} continua registrado. Se for devolver, cancele a venda do sinal em "Vendas e caixa".` : '', submit: 'Cancelar encomenda', danger: true, cols: 1,
      fields: [{ name: 'motivo', label: 'Motivo', placeholder: 'Ex.: cliente desistiu' }],
      onSubmit: d => { const ok = UI.run(() => DB.mudarStatusEncomenda(x.id, 'cancelada', d.motivo), 'Encomenda cancelada.'); if (ok) { m.close(); App.refresh(); } return ok; }
    });
    const vv = $('#dt-venda', m.el);
    if (vv) vv.onclick = () => Pages.vendas.comprovante(x.venda_entrega_id);
    const en = $('#dt-entregar', m.el);
    if (en) en.onclick = () => entregar(x, m);
  }

  function entregar(x, mPai) {
    const rest = DB.restanteEncomenda(x);
    let forma = 'pix';
    const m = UI.modal({ title: `Entregar encomenda nº ${x.numero}`, sub: `${e(DB.cliente(x.cliente_id).nome)} · falta pagar ${F.moeda(rest)}`,
      body: rest > 0 ? `<div class="section-label">Forma de pagamento</div><div class="pay-forms" id="eg-f">${['pix', 'dinheiro', 'cartao_debito', 'cartao_credito', 'fiado'].map(f => `<button type="button" class="pay-btn ${f === forma ? 'on' : ''}" data-f="${f}" style="${f === forma ? 'border-color:var(--primary);color:var(--primary)' : ''}">${icon(UI.FORMA_ICON[f], 20)}${F.forma(f)}</button>`).join('')}</div>`
        : `<div class="alert ok">${icon('check', 16)}<div>Já foi tudo pago no sinal. É só entregar.</div></div>`,
      footer: '<button class="btn" data-close>Voltar</button><button class="btn primary" id="eg-ok">Confirmar entrega</button>' });
    $$('[data-f]', m.el).forEach(b => b.onclick = () => { forma = b.dataset.f; $$('[data-f]', m.el).forEach(z => { const on = z === b; z.style.borderColor = on ? 'var(--primary)' : ''; z.style.color = on ? 'var(--primary)' : ''; }); });
    $('#eg-ok', m.el).onclick = () => {
      const v = UI.run(() => DB.entregarEncomenda(x.id, rest > 0 ? [{ forma, valor: rest }] : []), 'Encomenda entregue.');
      if (!v) return;
      m.close(); mPai.close(); App.refresh();
      Pages.vendas.comprovante(v.id);
    };
  }

  return { title: 'Encomendas', render, nova, detalhe };
})();
