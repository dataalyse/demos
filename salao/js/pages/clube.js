window.Pages = window.Pages || {};
Pages.clube = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let aba = 'assinantes';
  const CATS = Object.fromEntries(DB.CATEGORIAS);

  function proximaAberta(a) {
    return DB.S.mensalidades.filter(m => m.assinatura_id === a.id && !m.pago_em).sort((x, y) => x.vencimento.localeCompare(y.vencimento))[0] || null;
  }
  function candidatos() { return DB.candidatosClube(); }

  function render(root, params, opts) {
    if (!(opts && opts.refresh)) aba = params.aba || 'assinantes';
    const H = DB.hoje(), mes1 = H.slice(0, 8) + '01';
    const lista = DB.vwClube();
    const atras = lista.filter(x => x.sit.status === 'atrasada');
    const cand = candidatos();
    const usoMedio = lista.length ? lista.reduce((s, x) => s + x.usos, 0) / lista.length : 0;
    const recMes = DB.faturamento(mes1, H).clube;
    const admin = DB.pode('admin');

    let corpo = '';
    if (aba === 'assinantes' || aba === 'atrasadas') {
      const ls = (aba === 'atrasadas' ? atras : lista).slice().sort((a, b) => b.sit.dias_atraso - a.sit.dias_atraso || a.cliente.nome.localeCompare(b.cliente.nome));
      corpo = `<div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Assinante</th><th>Plano</th><th>Desde</th><th>Mensalidade do mês</th><th>Uso no mês</th><th></th></tr></thead><tbody>
        ${ls.map(x => {
          const ab = proximaAberta(x.a);
          const sitMes = x.sit.status === 'atrasada' ? UI.badge('atrasada', `Atrasada há ${x.sit.dias_atraso}d`) : x.sit.situacao_mes === 'paga' ? UI.badge('paga') : x.sit.situacao_mes === 'a_vencer' ? UI.badge('a_vencer', 'Vence ' + F.data(x.sit.mensalidade_mes.vencimento).slice(0, 5)) : '—';
          const cob = x.sit.status === 'atrasada' ? UI.whatsLink(x.cliente.whatsapp, DB.mensagem('cobranca', { nome: x.cliente.nome.split(' ')[0], salao: DB.S.loja.nome })) : null;
          return `<tr><td><b class="click" data-cli="${x.cliente.id}" style="cursor:pointer">${e(x.cliente.nome)}</b><div class="sub">${F.whats(x.cliente.whatsapp)}</div></td>
            <td>${e(x.plano.nome)}<div class="sub">${F.moeda(x.plano.preco)}/mês · vence dia ${x.a.dia_venc}</div></td><td>${F.data(x.a.desde)}</td>
            <td>${sitMes}${x.sit.status === 'atrasada' && !x.sit.cobre ? '<div class="sub trend-down">plano não cobre até pagar</div>' : ''}</td>
            <td style="min-width:120px"><div class="small">${x.usos} de ${x.plano.usos_mes}</div><div class="bar ${x.usos >= x.plano.usos_mes ? 'warn' : ''}" style="margin-top:4px"><i style="width:${Math.min(100, x.usos / x.plano.usos_mes * 100)}%"></i></div></td>
            <td class="r nowrap">${cob ? `<a class="btn sm" href="${cob}" target="_blank" rel="noopener">${icon('message', 14)} Cobrar</a> ` : ''}${ab ? `<button class="btn sm primary" data-pagar="${ab.id}">${icon('check', 14)} Recebi</button> ` : ''}<button class="btn sm ghost" data-cancel="${x.a.id}" title="Cancelar assinatura">${icon('x', 14)}</button></td></tr>`;
        }).join('') || `<tr><td colspan="6">${UI.empty(aba === 'atrasadas' ? 'Nenhuma mensalidade atrasada.' : 'Nenhum assinante ainda.', 'check')}</td></tr>`}
        </tbody></table></div></div>`;
    } else if (aba === 'candidatos') {
      corpo = `<div class="alert info mb">${icon('target', 16)}<div>Clientes que, nos últimos 90 dias, usaram pelo menos 4 vezes um serviço que o clube cobre e já gastam por mês quase o preço do plano, pagando avulso. Para elas o clube é vantagem; para o salão, receita garantida todo mês.</div></div>
        <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Cliente</th><th>Plano indicado</th><th class="r">Usos em 90 dias</th><th class="r">Gasta por mês nisso</th><th class="r">Plano custa</th><th></th></tr></thead><tbody>
        ${cand.slice(0, 80).map(c => {
          const p = c.plano;
          const msg = `Oi, ${c.cliente.nome.split(' ')[0]}! Vi que você vem bastante aqui. No ${p.nome} você paga ${F.moeda(p.preco)} por mês (${p.descricao.toLowerCase()}) e hoje você gasta uns ${F.moeda(c.gasto_mes)}. Quer que eu ative pra você?`;
          const link = UI.whatsLink(c.cliente.whatsapp, msg);
          return `<tr><td><b class="click" data-cli="${c.cliente.id}" style="cursor:pointer">${e(c.cliente.nome)}</b><div class="sub">${F.whats(c.cliente.whatsapp)}</div></td><td>${e(p.nome)}</td><td class="r">${c.usos_90d}</td>
            <td class="r strong">${F.moeda(c.gasto_mes)}</td><td class="r">${F.moeda(p.preco)}${c.gasto_mes > p.preco ? `<div class="sub trend-up">economiza ${F.moeda(c.gasto_mes - p.preco)}</div>` : ''}</td>
            <td class="r nowrap">${link ? `<a class="btn sm" href="${link}" target="_blank" rel="noopener">${icon('message', 14)} Oferecer</a> ` : ''}<button class="btn sm primary" data-assinar="${c.cliente.id}" data-plano-sug="${p.id}">${icon('crown', 14)} Assinar</button></td></tr>`;
        }).join('') || `<tr><td colspan="6">${UI.empty('Nenhum candidato no momento.', 'check')}</td></tr>`}
        </tbody></table></div></div>`;
    } else {
      corpo = `<div class="grid g-3">${DB.S.planos.map(p => {
        const n = lista.filter(x => x.plano.id === p.id).length;
        return `<div class="card pad ${p.ativo === false ? 'muted' : ''}"><div class="row between"><span class="kpi-icon tone-lime">${icon('crown', 17)}</span>${p.ativo === false ? UI.badge('cancelado', 'Inativo') : ''}</div>
          <h3 style="margin:12px 0 2px">${e(p.nome)}</h3><div class="total-big" style="font-size:28px">${F.moeda(p.preco)}<span class="small muted" style="font-weight:600">/mês</span></div>
          <div class="small mt-s">${e(p.descricao || '')}</div><div class="xs muted mt-s">Cobre: ${p.categorias.map(c => CATS[c]).join(', ')} · ${p.usos_mes} usos/mês</div>
          <div class="row between mt"><span class="small"><b>${n}</b> assinante(s) · ${F.moeda(n * p.preco)}/mês</span>${admin ? `<button class="btn sm" data-plano="${p.id}">${icon('edit', 14)} Editar</button>` : ''}</div></div>`;
      }).join('')}</div>${admin ? `<button class="btn mt" id="cb-np">${icon('plus', 16)} Novo plano</button>` : ''}`;
    }

    root.innerHTML = `
      <div class="grid g-kpi fixed" style="--cols:4">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-lime">${icon('crown', 17)}</span><div><div>MRR</div><div class="term">receita recorrente mensal garantida pelo clube</div></div></div><div class="kpi-value">${F.moeda(DB.mrr())}</div><div class="kpi-foot">recebido neste mês: ${F.moeda(recMes)}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('users', 17)}</span><div><div>Assinantes</div><div class="term">clientes com plano ativo</div></div></div><div class="kpi-value">${lista.length}</div><div class="kpi-foot">${cand.length} candidatos ao clube</div></div>
        <div class="card kpi clickable" data-aba="atrasadas"><div class="kpi-top"><span class="kpi-icon tone-red">${icon('alert', 17)}</span><div><div>Inadimplência</div><div class="term">mensalidades vencidas e não pagas</div></div></div><div class="kpi-value">${F.moeda(atras.reduce((s, x) => s + x.sit.em_aberto, 0))}</div><div class="kpi-foot">${atras.length} assinante(s) atrasado(s)</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('scissors', 17)}</span><div><div>Uso médio</div><div class="term">serviços usados por assinante neste mês</div></div></div><div class="kpi-value">${F.num(usoMedio, 1)}</div><div class="kpi-foot">quanto menor, mais o plano rende para o salão</div></div>
      </div>
      <div class="row wrap between mt mb">
        <div class="tabs">${[['assinantes', 'Assinantes', lista.length], ['atrasadas', 'Atrasadas', atras.length], ['candidatos', 'Candidatos', cand.length], ['planos', 'Planos', DB.S.planos.length]].map(([k, l, n]) => `<button class="tab ${aba === k ? 'on' : ''}" data-aba="${k}">${l} <span class="muted">${n}</span></button>`).join('')}</div>
        <button class="btn primary" id="cb-nova">${icon('plus', 16)} Nova assinatura</button>
      </div>
      ${corpo}`;

    $$('[data-aba]', root).forEach(t => t.onclick = () => { aba = t.dataset.aba; App.refresh(); });
    $$('[data-cli]', root).forEach(x => x.onclick = () => Pages.clientes.ficha(x.dataset.cli));
    $$('[data-pagar]', root).forEach(b => b.onclick = () => pagar(b.dataset.pagar));
    $$('[data-cancel]', root).forEach(b => b.onclick = async () => {
      const a = DB.S.assinaturas.find(x => x.id === b.dataset.cancel);
      if (await UI.confirmar(`Cancelar a assinatura de <b>${e(DB.cliente(a.cliente_id).nome)}</b>? Ele volta a pagar avulso.`, { title: 'Cancelar assinatura', ok: 'Cancelar assinatura', danger: true })
        && UI.run(() => DB.cancelarAssinatura(a.id), 'Assinatura cancelada.')) App.refresh();
    });
    $$('[data-assinar]', root).forEach(b => b.onclick = () => nova(b.dataset.assinar, b.dataset.planoSug));
    $$('[data-plano]', root).forEach(b => b.onclick = () => editarPlano(b.dataset.plano));
    const np = $('#cb-np', root);
    if (np) np.onclick = () => editarPlano();
    $('#cb-nova', root).onclick = () => nova();
  }

  function pagar(mid) {
    const m = DB.S.mensalidades.find(x => x.id === mid);
    const a = DB.S.assinaturas.find(x => x.id === m.assinatura_id);
    UI.form({
      title: 'Registrar mensalidade', sub: `${e(DB.cliente(a.cliente_id).nome)} · ${F.mesAno(m.competencia)} · ${F.moeda(m.valor)}`, cols: 1, submit: 'Registrar pagamento',
      fields: [{ name: 'forma', label: 'Forma de pagamento', type: 'select', options: [['pix', 'Pix'], ['dinheiro', 'Dinheiro'], ['cartao_debito', 'Débito'], ['cartao_credito', 'Crédito']] }],
      onSubmit: d => { const ok = UI.run(() => DB.registrarMensalidade(mid, d.forma), 'Mensalidade registrada.'); if (ok) App.refresh(); return ok; }
    });
  }

  function nova(clienteId, planoId) {
    const st = { cliente: clienteId ? { id: clienteId } : null };
    const planos = DB.S.planos.filter(p => p.ativo !== false);
    const m = UI.modal({
      title: 'Nova assinatura', sub: 'A primeira mensalidade vence hoje', size: '',
      body: `<div class="section-label">Cliente</div><div id="na-cli"></div>
        <div class="form-grid mt">
          <div class="field span2"><label for="na-pl">Plano</label><select class="select" id="na-pl">${planos.map(p => `<option value="${p.id}" ${p.id === planoId ? 'selected' : ''}>${e(p.nome)} · ${F.moeda(p.preco)}/mês</option>`).join('')}</select></div>
          <div class="field"><label for="na-dia">Dia de vencimento</label><input class="input num" id="na-dia" value="${Math.min(28, +DB.hoje().slice(8))}" inputmode="numeric"></div>
          <div class="field"><label for="na-f">Primeira mensalidade</label><select class="select" id="na-f"><option value="pix">Paga agora no Pix</option><option value="dinheiro">Paga agora em dinheiro</option><option value="cartao_credito">Paga agora no crédito</option><option value="">Ainda não pagou</option></select></div>
        </div>`,
      footer: `<button class="btn" data-close>Cancelar</button><button class="btn primary" id="na-ok">${icon('crown', 16)} Ativar assinatura</button>`
    });
    UI.clientePicker($('#na-cli', m.el), { id: clienteId, onChange: v => { st.cliente = v; } });
    $('#na-ok', m.el).onclick = () => {
      const ok = UI.run(() => {
        if (!st.cliente || !st.cliente.id) throw new DB.ErroNegocio('Escolha um cliente cadastrado (busque pelo nome ou WhatsApp).');
        return DB.novaAssinatura({ cliente_id: st.cliente.id, plano_id: $('#na-pl', m.el).value, dia_venc: F.parseNum($('#na-dia', m.el).value), forma: $('#na-f', m.el).value });
      }, 'Assinatura ativada.');
      if (ok) { m.close(); aba = 'assinantes'; App.go('clube'); }
    };
  }

  function editarPlano(id) {
    const p = id ? DB.plano(id) : { categorias: ['unhas'], usos_mes: 4 };
    const fields = [
      { name: 'nome', label: 'Nome do plano', value: p.nome || '', span: true },
      { name: 'preco', label: 'Preço mensal (R$)', type: 'money', value: p.preco },
      { name: 'usos_mes', label: 'Usos por mês', type: 'number', value: p.usos_mes },
      { name: 'descricao', label: 'Descrição', value: p.descricao || '', span: true }
    ].concat(Object.entries(CATS).map(([k, l]) => ({ name: 'cat_' + k, label: 'Cobre ' + l.toLowerCase(), type: 'checkbox', value: p.categorias.includes(k) })))
      .concat([{ name: 'ativo', label: 'Plano ativo (aceita novas assinaturas)', type: 'checkbox', value: p.ativo !== false, span: true }]);
    UI.form({
      title: id ? 'Editar plano' : 'Novo plano', fields,
      onSubmit: d => {
        const cats = Object.keys(CATS).filter(k => d['cat_' + k]);
        const ok = UI.run(() => DB.salvarPlano({ id, nome: d.nome, preco: d.preco, usos_mes: d.usos_mes, descricao: d.descricao, categorias: cats, ativo: d.ativo }), 'Plano salvo.');
        if (ok) App.refresh();
        return ok;
      }
    });
  }

  return { title: 'Clube de assinatura', render };
})();
