window.Pages = window.Pages || {};
Pages.caixa = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let dia = null;

  function render(root, params, opts) {
    const H = DB.hoje(), meu = DB.meuBarbeiroId();
    if (!(opts && opts.refresh)) dia = params.data || H;
    const cmds = DB.comandasDoDia(dia).filter(c => !meu || c.barbeiro_id === meu)
      .sort((a, b) => (b.finalizada_em || b.aberta_em).localeCompare(a.finalizada_em || a.aberta_em));
    const fins = cmds.filter(c => c.status === 'finalizada'), abertas = cmds.filter(c => c.status === 'aberta');
    const fat = DB.faturamento(dia, dia, meu);
    const formas = Object.keys(F.FORMAS).filter(f => fat.por_forma[f]);
    const clubeHoje = fins.reduce((s, c) => s + c.itens.filter(i => i.coberto_plano).length, 0);

    root.innerHTML = `
      <div class="toolbar">
        <div class="ag-date">
          <button class="icon-btn" data-nav="-1" aria-label="Dia anterior">${icon('chevronDown', 18).replace('<svg', '<svg style="transform:rotate(90deg)"')}</button>
          <button class="btn sm" data-nav="0">Hoje</button>
          <button class="icon-btn" data-nav="1" aria-label="Próximo dia">${icon('chevronDown', 18).replace('<svg', '<svg style="transform:rotate(-90deg)"')}</button>
          <div class="lbl">${F.dataLonga(dia)}</div>
        </div>
        <div class="grow"></div>
        ${dia === H ? `<button class="btn primary" id="cx-enc">${icon('bolt', 16)} Encaixe: atender agora</button>` : ''}
      </div>
      <div class="grid g-kpi fixed" style="--cols:4">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('wallet', 17)}</span>Recebido no dia</div><div class="kpi-value">${F.moeda(fat.total)}</div><div class="kpi-foot">serviços ${F.moeda(fat.servicos)} · produtos ${F.moeda(fat.produtos)}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('scissors', 17)}</span>Atendimentos finalizados</div><div class="kpi-value">${fins.length}</div><div class="kpi-foot">${clubeHoje ? `${clubeHoje} serviço(s) pelo clube` : 'nenhum serviço pelo clube'}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-violet">${icon('receipt', 17)}</span>Ticket médio</div><div class="kpi-value">${F.moeda(fat.ticket)}</div><div class="kpi-foot">por atendimento</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-warn">${icon('clock', 17)}</span>Em atendimento</div><div class="kpi-value">${abertas.length}</div><div class="kpi-foot">${abertas.length ? 'conta(s) para fechar' : 'nenhuma conta aberta'}</div></div>
      </div>

      ${abertas.length ? `<div class="card mt"><div class="card-h"><span class="kpi-icon tone-lime">${icon('play', 16)}</span><div style="flex:1"><h3>Em atendimento agora</h3><div class="sub">Feche a conta quando o cliente terminar</div></div></div>
        <div class="card-b flush list">${abertas.map(c => {
          const cl = DB.cliente(c.cliente_id), b = DB.barbeiro(c.barbeiro_id);
          return `<div class="li"><span class="avatar">${F.iniciais(cl.nome)}</span><div class="li-main"><b>${e(cl.nome)}</b><span>${e(c.itens.map(i => i.nome).join(' + '))} · ${e(b.nome.split(' ')[0])} · desde ${F.hora(c.aberta_em)}</span></div>
            <b>${F.moeda(DB.totalComanda(c))}</b><button class="btn primary sm" data-fechar="${c.id}">${icon('receipt', 14)} Fechar conta</button></div>`;
        }).join('')}</div></div>` : ''}

      <div class="grid ${meu ? '' : 'g-2'} mt">
          <div class="card">
            <div class="card-h"><div style="flex:1"><h3>Por forma de pagamento</h3><div class="sub">Confira com a maquininha e a gaveta</div></div></div>
            <div class="card-b">${formas.length ? `<div class="row" style="gap:18px;align-items:center">${UI.donut(formas.map(f => ({ label: F.forma(f), value: fat.por_forma[f], color: UI.FORMA_COR[f] })), { size: 132, thick: 18, center: F.moedaCurta(fat.total) })}
              <div class="col" style="gap:8px;flex:1">${formas.map(f => `<div class="row between small"><span><span class="dot-c" style="background:${UI.FORMA_COR[f]};margin-right:6px"></span>${F.forma(f)}</span><b>${F.moeda(fat.por_forma[f])}</b></div>`).join('')}</div></div>`
              : UI.empty('Sem recebimentos.', 'wallet')}</div>
          </div>
          ${meu ? '' : `<div class="card"><div class="card-h"><div style="flex:1"><h3>Por profissional</h3><div class="sub">Atendimentos finalizados no dia</div></div></div><div class="card-b flush list">
            ${DB.barbeirosAtivos().map(b => { const f = DB.faturamento(dia, dia, b.id); return `<div class="li">${UI.avatarBarbeiro(b, 30)}<div class="li-main"><b>${e(b.nome)}</b><span>${f.atendimentos} atendimento(s) · ticket ${F.moeda(f.ticket)}</span></div><b>${F.moeda(f.total)}</b></div>`; }).join('')}</div></div>`}
      </div>
      <div class="card mt">
          <div class="card-h"><div style="flex:1"><h3>Atendimentos do dia</h3><div class="sub">Clique para ver o comprovante</div></div>
            <button class="btn ghost sm" id="cx-csv">${icon('download', 14)} Exportar</button></div>
          ${fins.length || cmds.some(c => c.status === 'cancelada') ? `<div class="table-wrap" style="margin-top:12px"><table class="t"><thead><tr><th>Nº</th><th>Hora</th><th>Cliente</th><th>Profissional</th><th>Serviços e produtos</th><th>Pagamento</th><th class="r">Total</th></tr></thead><tbody>
            ${cmds.filter(c => c.status !== 'aberta').map(c => {
              const cl = DB.cliente(c.cliente_id), b = DB.barbeiro(c.barbeiro_id);
              return `<tr class="click" data-rec="${c.id}" ${c.status === 'cancelada' ? 'style="opacity:.55"' : ''}><td class="muted">${c.numero}</td><td>${F.hora(c.finalizada_em || c.aberta_em)}</td>
                <td><b>${e(cl.nome)}</b></td><td><span class="dot-c" style="background:${b.cor};margin-right:6px"></span>${e(b.nome.split(' ')[0])}</td>
                <td class="small">${e(c.itens.map(i => (i.qtd > 1 ? i.qtd + 'x ' : '') + i.nome + (i.coberto_plano ? ' (Clube)' : '')).join(' + '))}</td>
                <td class="small">${c.status === 'cancelada' ? UI.badge('cancelada') : c.pagamentos.length ? e(c.pagamentos.map(p => F.forma(p.forma)).join(' + ')) : '<span class="muted">Clube</span>'}</td>
                <td class="r strong">${F.moeda(c.total)}</td></tr>`;
            }).join('')}</tbody><tfoot><tr><td colspan="6">Total do dia</td><td class="r">${F.moeda(fat.total)}</td></tr></tfoot></table></div>`
            : UI.empty(dia > H ? 'Dia ainda não chegou.' : 'Nenhum atendimento finalizado neste dia.', 'receipt')}
      </div>`;

    $$('[data-nav]', root).forEach(b => b.onclick = () => { const n = +b.dataset.nav; App.go('caixa', { data: n === 0 ? H : F.addDias(dia, n) }); });
    const enc = $('#cx-enc', root);
    if (enc) enc.onclick = () => { App.go('agenda'); setTimeout(() => Pages.agenda.encaixe(), 60); };
    $$('[data-fechar]', root).forEach(b => b.onclick = () => fechar(b.dataset.fechar));
    $$('[data-rec]', root).forEach(tr => tr.onclick = () => recibo(tr.dataset.rec));
    $('#cx-csv', root).onclick = () => UI.exportCSV('atendimentos-' + dia, [
      { label: 'Nº', get: c => c.numero }, { label: 'Hora', get: c => F.hora(c.finalizada_em || c.aberta_em) },
      { label: 'Cliente', get: c => DB.cliente(c.cliente_id).nome }, { label: 'Profissional', get: c => DB.barbeiro(c.barbeiro_id).nome },
      { label: 'Itens', get: c => c.itens.map(i => i.nome).join(' + ') }, { label: 'Pagamento', get: c => c.pagamentos.map(p => F.forma(p.forma)).join(' + ') },
      { label: 'Status', get: c => c.status }, { label: 'Total', get: c => c.total }
    ], cmds.filter(c => c.status !== 'aberta'));
  }

  // ------------------------------------------------------------ fechar conta
  function fechar(id) {
    const c0 = DB.comanda(id);
    if (!c0 || c0.status !== 'aberta') return UI.toast('Esta conta não está aberta.', 'err');
    const cl = DB.cliente(c0.cliente_id), b = DB.barbeiro(c0.barbeiro_id);
    const ass = DB.assinaturaDe(cl.id), pl = ass && DB.plano(ass.plano_id);
    const admin = DB.pode('admin'), descOk = DB.pode('admin', 'recepcao');
    let pags = null, recebido = '';
    const m = UI.modal({
      title: 'Fechar conta', sub: `${e(cl.nome)} · ${e(b.nome)} · atendimento nº ${c0.numero}`, size: 'xwide',
      body: `<div class="grid" style="grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:20px" id="fc"></div>`,
      footer: `<button class="btn" data-close>Voltar</button><button class="btn primary lg" id="fc-ok">${icon('check', 18)} Finalizar</button>`
    });
    const box = $('#fc', m.el);
    if (window.matchMedia('(max-width: 760px)').matches) box.style.gridTemplateColumns = '1fr';

    function desenhar() {
      const c = DB.comanda(id);
      const total = DB.totalComanda(c), sub = DB.subtotal(c);
      if (!pags) pags = total > 0 ? [{ forma: 'pix', valor: total }] : [];
      const soma = F.r2(pags.reduce((s, p) => s + (p.valor || 0), 0)), falta = F.r2(total - soma);
      const din = pags.find(p => p.forma === 'dinheiro');
      const troco = din && recebido !== '' ? F.r2(F.parseNum(recebido) - din.valor) : null;
      box.innerHTML = `
        <div>
          ${pl ? `<div class="alert ok mb">${icon('crown', 16)}<div>Assinante do <b>${e(pl.nome)}</b>: ${DB.usosNoMes(cl.id, c.data.slice(0, 7))} de ${pl.usos_mes} usos neste mês (contando esta conta).</div></div>` : ''}
          <div class="section-label">Itens</div>
          <div class="list" style="border:1px solid var(--border);border-radius:12px">${c.itens.map((i, k) => `
            <div class="li"><span class="li-ico ${i.tipo === 'servico' ? 'tone-green' : 'tone-violet'}">${icon(i.tipo === 'servico' ? 'scissors' : 'package', 16)}</span>
              <div class="li-main"><b>${e(i.nome)}</b><span>${i.coberto_plano ? `Clube · tabela ${F.moeda(i.preco_tabela)}` : i.tipo === 'produto' ? F.moeda(i.preco) + ' cada' : 'Serviço'}</span></div>
              ${i.tipo === 'produto' ? `<div class="stepper"><button type="button" data-q="${k}" data-d="-1" aria-label="Menos">−</button><input value="${i.qtd}" readonly aria-label="Quantidade"><button type="button" data-q="${k}" data-d="1" aria-label="Mais">+</button></div>` : ''}
              <b class="nowrap" ${admin && !i.coberto_plano ? `data-preco="${k}" style="cursor:pointer;border-bottom:1px dashed var(--border-strong)" title="Alterar preço"` : ''}>${i.coberto_plano ? '<span class="badge tone-lime plain">R$ 0</span>' : F.moeda(i.preco * i.qtd)}</b>
              <button class="icon-btn" style="width:30px;height:30px;box-shadow:none" data-rm="${k}" aria-label="Remover">${icon('trash', 15)}</button></div>`).join('') || UI.empty('Nenhum item.')}</div>
          <div class="form-grid mt">
            <div class="field"><label>Adicionar serviço</label><select class="select" id="fc-srv"><option value="">Escolha...</option>${DB.servicosAtivos().map(s => `<option value="${s.id}">${e(s.nome)} · ${F.moeda(s.preco)}</option>`).join('')}</select></div>
            <div class="field"><label>Adicionar produto</label><select class="select" id="fc-prd"><option value="">Escolha...</option>${DB.produtosAtivos().map(p => `<option value="${p.id}" ${p.estoque <= 0 ? 'disabled' : ''}>${e(p.nome)} · ${F.moeda(p.preco)} (${p.estoque} em estoque)</option>`).join('')}</select></div>
          </div>
          <div class="xs muted mt-s">Dica: indicar o produto usado no atendimento aumenta o ticket. Meta do salão: 20% dos atendimentos com produto.</div>
        </div>
        <div>
          <div class="pay-summary">
            <span class="muted">Subtotal</span><b class="r">${F.moeda(sub)}</b>
            <span class="muted">Desconto</span><span class="r">${descOk ? `<input class="input num" id="fc-desc" style="width:110px;padding:5px 9px" value="${c.desconto ? F.num(c.desconto, 2) : ''}" placeholder="0,00" inputmode="decimal">` : F.moeda(c.desconto || 0)}</span>
          </div>
          <div class="row between mt" style="align-items:flex-end"><span class="muted">Total</span><span class="total-big">${F.moeda(total)}</span></div>
          ${total > 0 ? `
          <div class="section-label mt">Pagamento</div>
          <div class="pay-forms" style="grid-template-columns:repeat(4,1fr)">${['pix', 'dinheiro', 'cartao_debito', 'cartao_credito'].map(f => `<button type="button" class="pay-btn" data-f="${f}">${icon(UI.FORMA_ICON[f], 20)}${F.forma(f)}</button>`).join('')}</div>
          <div class="mt-s">${pags.map((p, k) => `<div class="pay-line" style="grid-template-columns:1fr 130px auto"><span class="row" style="gap:8px">${icon(UI.FORMA_ICON[p.forma], 16)}<b>${F.forma(p.forma)}</b></span>
            <input class="input num" data-v="${k}" value="${F.num(p.valor, 2)}" inputmode="decimal" aria-label="Valor em ${F.forma(p.forma)}">
            <button class="icon-btn" style="width:30px;height:30px;box-shadow:none" data-x="${k}" aria-label="Remover forma">${icon('x', 15)}</button></div>`).join('')}</div>
          ${din ? `<div class="row between mt-s"><label class="small" for="fc-rec">Recebido em dinheiro</label><input class="input num" id="fc-rec" style="width:130px" value="${e(recebido)}" placeholder="${F.num(din.valor, 2)}" inputmode="decimal"></div>
            ${troco != null && troco >= 0 ? `<div class="row between mt-s"><span class="muted">Troco</span><b style="font-size:20px" class="diff-ok">${F.moeda(troco)}</b></div>` : ''}` : ''}
          <div class="row between mt"><span class="muted">${falta > 0 ? 'Falta lançar' : falta < 0 ? 'Passou do total' : 'Pagamentos'}</span><b class="${falta === 0 ? 'diff-ok' : 'diff-bad'}">${falta === 0 ? 'conferem com o total' : F.moeda(Math.abs(falta))}</b></div>`
          : `<div class="alert ok mt">${icon('crown', 16)}<div>Tudo coberto pelo clube: não há valor a cobrar.</div></div>`}
        </div>`;

      $$('[data-q]', box).forEach(bt => bt.onclick = () => { const k = +bt.dataset.q, q = c.itens[k].qtd + +bt.dataset.d; if (q >= 1 && UI.run(() => DB.alterarQtd(id, k, q))) reset(); });
      $$('[data-rm]', box).forEach(bt => bt.onclick = () => { if (UI.run(() => DB.removerItem(id, +bt.dataset.rm))) reset(); });
      $$('[data-preco]', box).forEach(el => el.onclick = () => {
        const k = +el.dataset.preco, it = c.itens[k];
        UI.form({ title: 'Alterar preço', sub: e(it.nome), cols: 1, fields: [{ name: 'preco', label: 'Preço unitário (R$)', type: 'money', value: it.preco, autofocus: true }],
          onSubmit: d => { const ok = UI.run(() => DB.alterarPrecoItem(id, k, d.preco)); if (ok) reset(); return ok; } });
      });
      $('#fc-srv', box).onchange = ev => { if (ev.target.value && UI.run(() => DB.adicionarItem(id, 'servico', ev.target.value))) reset(); };
      $('#fc-prd', box).onchange = ev => { if (ev.target.value && UI.run(() => DB.adicionarItem(id, 'produto', ev.target.value))) reset(); };
      const desc = $('#fc-desc', box);
      if (desc) desc.onchange = () => { if (UI.run(() => DB.definirDesconto(id, desc.value.trim() ? F.parseNum(desc.value) : 0))) reset(); else desenhar(); };
      $$('[data-f]', box).forEach(bt => bt.onclick = () => {
        const f = bt.dataset.f;
        const restante = F.r2(total - pags.reduce((s, p) => s + (p.valor || 0), 0));
        if (pags.length === 1 && restante <= 0) pags[0].forma = f;
        else if (pags.some(p => p.forma === f)) { const p = pags.find(x => x.forma === f); p.valor = F.r2(p.valor + Math.max(0, restante)); }
        else pags.push({ forma: f, valor: Math.max(0, restante) });
        desenhar();
      });
      $$('[data-v]', box).forEach(inp => inp.onchange = () => { const v = F.parseNum(inp.value); pags[+inp.dataset.v].valor = isNaN(v) ? 0 : F.r2(v); desenhar(); });
      $$('[data-x]', box).forEach(bt => bt.onclick = () => { pags.splice(+bt.dataset.x, 1); desenhar(); });
      const rec = $('#fc-rec', box);
      if (rec) rec.onchange = () => { recebido = rec.value; desenhar(); };
    }
    // Mudou a conta: refaz a sugestão de pagamento com o novo total
    function reset() { pags = null; desenhar(); }
    desenhar();

    $('#fc-ok', m.el).onclick = () => {
      const c = UI.run(() => DB.finalizarComanda(id, pags || []));
      if (!c) return;
      m.close();
      if (App.atual && ['caixa', 'agenda', 'painel'].includes(App.atual.id)) App.refresh();
      recibo(c.id, { novo: true });
    };
  }

  // ------------------------------------------------------------ comprovante
  function reciboHtml(c) {
    const L = DB.S.loja, cl = DB.cliente(c.cliente_id), b = DB.barbeiro(c.barbeiro_id);
    return `<div class="receipt"><h4>${e(L.nome)}</h4><div class="c">${e(L.endereco)}<br>WhatsApp ${F.whats(L.whatsapp)}</div><hr>
      <div class="ln"><span>Atendimento nº ${c.numero}</span><span>${F.dataHora(c.finalizada_em)}</span></div>
      <div>Cliente: ${e(cl.nome)}</div><div>Profissional: ${e(b.nome)}</div><hr>
      ${c.itens.map(i => `<div class="ln"><span>${i.qtd > 1 ? i.qtd + 'x ' : ''}${e(i.nome)}${i.coberto_plano ? ' (Clube)' : ''}</span><span>${F.moeda(i.preco * i.qtd)}</span></div>`).join('')}
      <hr>${c.desconto ? `<div class="ln"><span>Desconto</span><span>- ${F.moeda(c.desconto)}</span></div>` : ''}
      <div class="ln"><b>TOTAL</b><b>${F.moeda(c.total)}</b></div>
      ${c.pagamentos.map(p => `<div class="ln"><span>${F.forma(p.forma)}</span><span>${F.moeda(p.valor)}</span></div>`).join('')}
      <hr><div class="c">Comprovante sem valor fiscal<br>Valeu pela visita!</div></div>`;
  }
  function resumoWhats(c) {
    const cl = DB.cliente(c.cliente_id);
    return `Olá, ${cl.nome.split(' ')[0]}! Resumo do seu atendimento na ${DB.S.loja.nome} em ${F.data(c.data)}: ` +
      c.itens.map(i => (i.qtd > 1 ? i.qtd + 'x ' : '') + i.nome + (i.coberto_plano ? ' (Clube)' : '')).join(', ') +
      `. Total: ${F.moeda(c.total)}. Valeu pela visita!`;
  }

  function recibo(id, { novo } = {}) {
    const c = DB.comanda(id);
    if (!c) return;
    const cl = DB.cliente(c.cliente_id);
    const sug = novo ? DB.sugestaoRetorno(c) : null;
    const wpp = UI.whatsLink(cl.whatsapp, resumoWhats(c));
    const m = UI.modal({
      title: novo ? 'Atendimento finalizado' : `Atendimento nº ${c.numero}`, sub: `${e(cl.nome)} · ${F.dataHora(c.finalizada_em || c.aberta_em)}`, size: 'wide',
      body: `<div class="grid" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px;align-items:start" id="rc">
        <div>${novo ? `<div class="success-ring">${icon('check', 34)}</div><div class="c strong" style="font-size:18px">${F.moeda(c.total)} recebido</div>` : ''}
          ${c.status === 'cancelada' ? `<div class="alert err">${icon('alert', 16)}<div>Atendimento cancelado: ${e(c.cancel_motivo || '')}</div></div>` : ''}
          ${sug ? `<div class="card pad mt" style="background:var(--surface-2)"><div class="row" style="gap:10px"><span class="kpi-icon tone-lime">${icon('repeat', 16)}</span><div><b>Já deixe o próximo marcado</b><div class="xs muted">${e(cl.nome.split(' ')[0])} costuma voltar a cada ${sug.intervalo} dias</div></div></div>
            <div class="mt-s" style="font-size:15px"><b>${F.dataLonga(sug.data)}</b> às <b>${sug.inicio}</b> com ${e(DB.barbeiro(sug.barbeiro_id).nome.split(' ')[0])}</div>
            <div class="row wrap mt-s"><button class="btn primary sm" id="rc-ag">${icon('calendar', 14)} Agendar retorno</button><button class="btn sm" id="rc-outro">Outro horário</button></div></div>` : ''}
          ${!novo && c.status === 'finalizada' && c.itens.some(i => i.comissao_valor) ? `<div class="small muted mt">Comissão de ${e(DB.barbeiro(c.barbeiro_id).nome.split(' ')[0])}: <b>${F.moeda(c.itens.reduce((s, i) => s + (i.comissao_valor || 0), 0))}</b>${c.itens.some(i => i.comissao_paga) ? ' (já paga)' : ''}</div>` : ''}
        </div>
        <div>${reciboHtml(c)}</div></div>`,
      footer: `${!novo && c.status === 'finalizada' && DB.pode('admin') ? `<button class="btn danger left" id="rc-canc">${icon('x', 16)} Cancelar atendimento</button>` : ''}
        <button class="btn" id="rc-print">${icon('printer', 16)} Imprimir</button>
        ${wpp ? `<a class="btn" href="${wpp}" target="_blank" rel="noopener">${icon('message', 16)} Enviar no WhatsApp</a>` : ''}
        <button class="btn primary" data-close>Pronto</button>`
    });
    if (window.matchMedia('(max-width: 760px)').matches) $('#rc', m.el).style.gridTemplateColumns = '1fr';
    $('#rc-print', m.el).onclick = () => { $('#print-area').innerHTML = reciboHtml(c); window.print(); };
    const ag = $('#rc-ag', m.el);
    if (ag) ag.onclick = () => {
      const a = UI.run(() => DB.criarAgendamento({ cliente: { id: c.cliente_id }, barbeiro_id: sug.barbeiro_id, servicos: sug.servicos, data: sug.data, inicio: sug.inicio, origem: 'balcao' }));
      if (!a) return;
      const link = UI.whatsLink(cl.whatsapp, DB.msgAgendamento(a, 'retorno'));
      $('#rc-ag', m.el).parentElement.innerHTML = `<span class="badge tone-green">${icon('check', 13)} Retorno agendado</span>${link ? `<a class="btn sm" href="${link}" target="_blank" rel="noopener">${icon('message', 14)} Avisar no WhatsApp</a>` : ''}`;
      UI.toast('Retorno agendado para ' + DB.quando(a.data) + ' às ' + a.inicio + '.');
      if (App.atual && ['agenda', 'painel'].includes(App.atual.id)) App.refresh();
    };
    const outro = $('#rc-outro', m.el);
    if (outro) outro.onclick = () => { m.close(); Pages.agenda.novo({ cliente_id: c.cliente_id, servicos: sug.servicos, barbeiro_id: sug.barbeiro_id, data: sug.data }); };
    const canc = $('#rc-canc', m.el);
    if (canc) canc.onclick = () => UI.form({
      title: 'Cancelar atendimento', sub: 'Devolve os produtos ao estoque e reabre o horário na agenda', submit: 'Cancelar atendimento', danger: true, cols: 1,
      fields: [{ name: 'motivo', label: 'Motivo', placeholder: 'Ex.: lançado no cliente errado' }],
      onSubmit: d => { const ok = UI.run(() => DB.cancelarComanda(id, d.motivo), 'Atendimento cancelado.'); if (ok) { m.close(); App.refresh(); } return ok; }
    });
  }

  return { title: 'Atendimentos e caixa', render, fechar, recibo };
})();
