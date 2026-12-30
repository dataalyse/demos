// Financeiro (só ADM): resultado do mês, contas a pagar, comissões, taxas da maquininha e notas emitidas
window.Pages = window.Pages || {};
Pages.financeiro = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let aba = 'geral', mes = null, filtro = 'abertas';

  function render(root, params) {
    if (params.aba) { aba = params.aba; if (params.f) filtro = params.f; history.replaceState(null, '', '#/financeiro'); }
    const H = DB.hoje(), mesAtual = H.slice(0, 7);
    if (!mes) mes = mesAtual;
    const meses = [5, 4, 3, 2, 1, 0].map(k => F.addMeses(mesAtual + '-01', -k).slice(0, 7));
    const vencidas = DB.S.contasPagar.filter(c => DB.situacaoConta(c) === 'vencida').length;
    root.innerHTML = `
      <div class="page-h">
        <div class="tabs lg" role="tablist">${[['geral', 'Visão geral'], ['contas', `Contas a pagar${vencidas ? ' (' + vencidas + ' vencida' + (vencidas > 1 ? 's' : '') + ')' : ''}`], ['comissoes', 'Comissões'], ['taxas', 'Taxas'], ['notas', 'Notas fiscais']].map(([k, l]) => `<button class="tab ${aba === k ? 'on' : ''}" data-aba="${k}">${l}</button>`).join('')}</div>
        ${['geral', 'comissoes', 'taxas'].includes(aba) ? `<div class="chips" style="margin-left:auto">${meses.map(m => `<button class="chip ${m === mes ? 'on' : ''}" data-mes="${m}">${F.mesAno(m).split(' ')[0].slice(0, 3)}${m === mesAtual ? ' · atual' : ''}</button>`).join('')}</div>` : ''}
      </div>
      <div id="fi-area"></div>`;
    $$('[data-aba]', root).forEach(b => b.onclick = () => { aba = b.dataset.aba; App.refresh(); });
    $$('[data-mes]', root).forEach(b => b.onclick = () => { mes = b.dataset.mes; App.refresh(); });
    const de = mes + '-01', ate = mes === mesAtual ? H : F.addDias(F.addMeses(de, 1), -1);
    ({ geral, contas, comissoes, taxas, notas })[aba]($('#fi-area'), de, ate);
  }

  // ------------------------------------------------------------ visão geral
  function geral(box, de, ate) {
    const r = DB.financeiroPeriodo(de, ate), m = r.m;
    const fixas = r.contasPagas.filter(c => c.categoria !== 'Fornecedor').reduce((s, c) => s + c.valor, 0);
    const lucroLiq = F.r2(m.lucro - fixas);
    const prev = DB.financeiroPeriodo(F.addMeses(de, -1), F.addMeses(ate, -1));
    const saidasL = [['Contas pagas', r.saidas.contas, 'calendar'], ['Compras de seminovos', r.saidas.compras, 'phone2'], ['Créditos de troca usados', r.saidas.trocas, 'swap'], ['Comissões pagas', r.saidas.comissoes, 'percent'], ['Taxas da maquininha', r.saidas.taxas, 'card']];
    box.innerHTML = `
      <div class="kpis">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('trendUp', 16)}</span>Entrou</div><div class="kpi-value">${F.moeda(r.entradas)}</div><div class="kpi-foot">${UI.delta(r.entradas, prev.entradas)} · ${m.n} venda(s)</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-red">${icon('trendDown', 16)}</span>Saiu</div><div class="kpi-value">${F.moeda(r.totalSaidas)}</div><div class="kpi-foot">${UI.delta(r.totalSaidas, prev.totalSaidas, { inverso: true })}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('wallet', 16)}</span>Resultado de caixa</div><div class="kpi-value ${r.resultado < 0 ? 'txt-danger' : ''}">${F.moeda(r.resultado)}</div><div class="kpi-foot">entradas − saídas do mês</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-violet">${icon('chart', 16)}</span>Lucro líquido estimado</div><div class="kpi-value ${lucroLiq < 0 ? 'txt-danger' : 'txt-ok'}">${F.moeda(lucroLiq)}</div><div class="kpi-foot">lucro das vendas − despesas fixas</div></div>
      </div>
      <div class="pn-row">
        <div class="card"><div class="card-h"><h3>Entradas × saídas por dia</h3><div style="margin-left:auto">${UI.legenda([{ label: 'Entradas', color: '#16A34A' }, { label: 'Saídas', color: '#EF4444' }])}</div></div><div class="card-b"><div id="fi-chart"></div></div></div>
        <div class="card"><div class="card-h"><h3>Para onde foi o dinheiro</h3></div><div class="card-b"><div class="cx-lines">
          ${saidasL.map(([l, v]) => `<span>${l}</span><span>${F.moeda(v)}</span>`).join('')}<span class="tot">Total de saídas</span><span class="tot">${F.moeda(r.totalSaidas)}</span></div>
          ${r.reembolsos ? `<div class="xs muted mt-s">+ ${F.moeda(r.reembolsos)} de reembolsos de RMA entraram.</div>` : ''}</div></div>
      </div>
      <div class="pn-row r2">
        <div class="card"><div class="card-h"><h3>Resultado das vendas (competência)</h3></div><div class="card-b"><div class="cx-lines">
          <span>Faturamento</span><b>${F.moeda(m.fat)}</b>
          ${Object.keys(DB.AREAS).map(k => `<span class="muted">· ${DB.AREAS[k]}</span><span class="muted">${F.moeda(m.area[k].fat)}</span>`).join('')}
          <span>(−) Custo dos aparelhos</span><span>${F.moeda(m.custoAparelhos)}</span>
          <span>(−) Custo das peças</span><span>${F.moeda(m.custoPecas)}</span>
          <span>(−) Custo dos acessórios</span><span>${F.moeda(m.custoAcessorios)}</span>
          <span>(−) Taxas da maquininha</span><span>${F.moeda(m.taxas)}</span>
          <span>(−) Comissões</span><span>${F.moeda(m.comissoes)}</span>
          <span class="tot">Lucro das vendas</span><span class="tot">${F.moeda(m.lucro)}</span>
          <span>(−) Despesas fixas pagas</span><span>${F.moeda(fixas)}</span>
          <span class="tot">Lucro líquido estimado</span><span class="tot ${lucroLiq < 0 ? 'txt-danger' : 'txt-ok'}">${F.moeda(lucroLiq)}</span></div></div></div>
        <div class="card"><div class="card-h"><h3>Contas pagas no mês</h3><button class="btn sm ghost" style="margin-left:auto" data-ir="contas">Ver contas ${icon('arrowRight', 14)}</button></div>
          <div class="list mt-s">${r.contasPagas.sort((a, b) => b.pagoEm.localeCompare(a.pagoEm)).slice(0, 8).map(c => `<div class="li"><span class="li-ico tone-gray">${icon('calendar', 15)}</span><div class="li-main"><b>${e(c.desc)}</b><span>${e(c.categoria)} · paga ${F.data(c.pagoEm)} · ${F.forma(c.formaPagamento || 'pix')}</span></div><b>${F.moeda(c.valor)}</b></div>`).join('') || UI.empty('Nenhuma conta paga no mês.')}</div></div>
      </div>`;
    UI.multiBar($('#fi-chart'), r.dias.map(d => ({ label: F.dataCurta(d.dia), sub: F.diaSemanaCurto(d.dia) + ' ' + F.data(d.dia), valores: d })), [{ key: 'entradas', label: 'Entradas', color: '#16A34A' }, { key: 'saidas', label: 'Saídas', color: '#EF4444' }], { stacked: false, height: 230 });
    $$('[data-ir]', box).forEach(b => b.onclick = () => { aba = b.dataset.ir; App.refresh(); });
  }

  // ------------------------------------------------------------ contas a pagar
  function contas(box) {
    const H = DB.hoje();
    const todas = DB.S.contasPagar.slice();
    const sit = c => DB.situacaoConta(c);
    const F_ = { abertas: c => !c.pagoEm, vencidas: c => sit(c) === 'vencida', pagas: c => !!c.pagoEm, todas: () => true };
    const l = todas.filter(F_[filtro] || F_.abertas).sort((a, b) => filtro === 'pagas' ? b.pagoEm.localeCompare(a.pagoEm) : a.vencimento.localeCompare(b.vencimento));
    const aberto = todas.filter(c => !c.pagoEm);
    const semana = aberto.filter(c => c.vencimento >= H && c.vencimento <= F.addDias(H, 7));
    box.innerHTML = `
      <div class="kpis k3">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-red">${icon('alert', 16)}</span>Vencidas</div><div class="kpi-value">${F.moeda(aberto.filter(c => sit(c) === 'vencida').reduce((s, c) => s + c.valor, 0))}</div><div class="kpi-foot">${aberto.filter(c => sit(c) === 'vencida').length} conta(s)</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-warn">${icon('calendar', 16)}</span>Próximos 7 dias</div><div class="kpi-value">${F.moeda(semana.reduce((s, c) => s + c.valor, 0))}</div><div class="kpi-foot">${semana.length} conta(s)</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('wallet', 16)}</span>Total em aberto</div><div class="kpi-value">${F.moeda(aberto.reduce((s, c) => s + c.valor, 0))}</div><div class="kpi-foot">${aberto.length} conta(s)</div></div>
      </div>
      <div class="page-h"><div class="seg">${[['abertas', 'A vencer'], ['vencidas', 'Vencidas'], ['pagas', 'Pagas'], ['todas', 'Todas']].map(([k, lb]) => `<button class="${filtro === k ? 'on' : ''}" data-f="${k}">${lb}</button>`).join('')}</div><button class="btn primary" id="ct-nova" style="margin-left:auto">${icon('plus', 16)} Nova conta</button></div>
      <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Conta</th><th class="hide-sm">Categoria</th><th>Vencimento</th><th class="r">Valor</th><th>Situação</th><th></th></tr></thead><tbody>
      ${l.map(c => `<tr><td><b>${e(c.desc)}</b><div class="sub">${c.recorrente === 'mensal' ? 'mensal' : ''}${c.fornecedorId ? ' · ' + e((DB.fornecedor(c.fornecedorId) || {}).nome || '') : ''}${c.obs ? ' · ' + e(c.obs) : ''}</div></td><td class="hide-sm">${e(c.categoria)}</td><td>${F.data(c.vencimento)}${c.pagoEm ? `<div class="sub">paga ${F.data(c.pagoEm)}</div>` : ''}</td><td class="r strong">${F.moeda(c.valor)}</td><td>${UI.badge(sit(c))}</td>
        <td class="r" style="white-space:nowrap">${c.pagoEm ? '' : `<button class="btn sm ok" data-pagar="${c.id}">${icon('check', 13)} Pagar</button> `}<button class="icon-btn" data-ed="${c.id}" aria-label="Editar" style="width:30px;height:30px">${icon('edit', 14)}</button> <button class="icon-btn" data-ex="${c.id}" aria-label="Excluir" style="width:30px;height:30px">${icon('trash', 14)}</button></td></tr>`).join('') || `<tr><td colspan="6">${UI.empty('Nenhuma conta aqui.', 'check')}</td></tr>`}
      </tbody></table></div></div>`;
    $$('[data-f]', box).forEach(b => b.onclick = () => { filtro = b.dataset.f; contas(box); });
    $('#ct-nova').onclick = () => editarConta();
    $$('[data-ed]', box).forEach(b => b.onclick = () => editarConta(DB.conta(b.dataset.ed)));
    $$('[data-ex]', box).forEach(b => b.onclick = async () => { const c = DB.conta(b.dataset.ex); if (await UI.confirmar(`Excluir a conta "${e(c.desc)}" de ${F.moeda(c.valor)}?`, { ok: 'Excluir', danger: true })) { UI.run(() => DB.excluirConta(c.id), 'Conta excluída.'); App.refresh(); } });
    $$('[data-pagar]', box).forEach(b => b.onclick = () => {
      const c = DB.conta(b.dataset.pagar);
      UI.form({ title: 'Marcar como paga', sub: `${e(c.desc)} · ${F.moeda(c.valor)}${c.recorrente === 'mensal' ? ' · a próxima do mês seguinte é criada sozinha' : ''}`, cols: 1, size: 'sm', submit: 'Confirmar pagamento',
        fields: [{ name: 'data', label: 'Data do pagamento', type: 'date', value: DB.hoje() }, { name: 'forma', label: 'Forma', type: 'select', options: [['pix', 'Pix'], ['boleto', 'Boleto'], ['dinheiro', 'Dinheiro'], ['debito', 'Débito automático']], value: 'pix' }],
        onSubmit: d => { const r = UI.run(() => DB.pagarConta(c.id, d), 'Conta paga. Ela já entra no resultado do mês.'); if (r) App.refresh(); return r; } });
    });
  }
  function editarConta(c) {
    UI.form({ title: c ? 'Editar conta' : 'Nova conta a pagar', cols: 3,
      fields: [{ name: 'desc', label: 'Descrição', value: c && c.desc, autofocus: true, span: true }, { name: 'categoria', label: 'Categoria', type: 'select', options: DB.CAT_CONTA, value: c ? c.categoria : 'Outros' },
        { name: 'valor', label: 'Valor', type: 'money', value: c ? c.valor : '' }, { name: 'vencimento', label: 'Vencimento', type: 'date', value: c ? c.vencimento : F.addDias(DB.hoje(), 7) },
        { name: 'recorrente', label: 'Repete', type: 'select', options: [['nao', 'Não'], ['mensal', 'Todo mês']], value: c ? c.recorrente : 'nao' },
        { name: 'fornecedorId', label: 'Fornecedor (opcional)', type: 'select', options: [['', '—']].concat(DB.S.fornecedores.map(f => [f.id, f.nome])), value: c ? c.fornecedorId || '' : '' }, { name: 'obs', label: 'Observação', value: c && c.obs, span: true }],
      onSubmit: d => { const r = UI.run(() => DB.salvarConta(Object.assign({ id: c && c.id }, d)), 'Conta salva.'); if (r) App.refresh(); return r; } });
  }

  // ------------------------------------------------------------ comissões
  function comissoes(box, de, ate) {
    const per = de.slice(0, 7), com = DB.comissoes(de, ate);
    const lista = DB.S.usuarios.filter(u => u.comissaoVendaPct || u.comissaoServicoPct || u.comissaoOSPct || com[u.id]);
    box.innerHTML = `<div class="card"><div class="card-h"><h3>Comissões de ${F.mesAno(per)}</h3><span class="sub">vendas de produtos, OS abertas no balcão e mão de obra (técnicos)</span></div>
      <div class="table-wrap"><table class="t"><thead><tr><th>Pessoa</th><th class="r">Base vendas</th><th class="r">Base OS</th><th class="r">Base serviços</th><th class="r">%</th><th class="r">Comissão</th><th>Situação</th><th></th></tr></thead><tbody>
      ${lista.map(u => { const c = com[u.id] || { baseVendas: 0, baseServico: 0, baseOS: 0, valor: 0, itens: [] }, pg = DB.comissaoPaga(u.id, per); return `<tr><td>${UI.avatar(u.nome, 'sm p-' + u.perfil)} <b>${e(u.nome)}</b><div class="sub">${DB.PERFIS[u.perfil]} · ${c.itens.length} ${c.itens.length === 1 ? 'lançamento' : 'lançamentos'}</div></td><td class="r">${F.moeda(c.baseVendas)}</td><td class="r">${F.moeda(c.baseOS || 0)}</td><td class="r">${F.moeda(c.baseServico)}</td><td class="r">${[u.comissaoVendaPct ? u.comissaoVendaPct + '% venda' : '', u.comissaoOSPct ? u.comissaoOSPct + '% OS' : '', u.comissaoServicoPct ? u.comissaoServicoPct + '% serviço' : ''].filter(Boolean).join(' · ')}</td><td class="r strong">${F.moeda(c.valor)}</td><td>${pg ? UI.badge('paga', 'Paga ' + F.dataCurta(pg.pagoEm)) : c.valor ? UI.badge('a_vencer', 'A pagar') : '—'}</td><td class="r">${!pg && c.valor ? `<button class="btn sm ok" data-pg="${u.id}" data-v="${c.valor}">${icon('check', 13)} Marcar como paga</button>` : ''} <button class="btn sm ghost" data-det="${u.id}">Detalhes</button></td></tr>`; }).join('') || `<tr><td colspan="8">${UI.empty('Sem comissões no período.')}</td></tr>`}
      </tbody></table></div></div>`;
    $$('[data-pg]', box).forEach(b => b.onclick = async () => {
      const u = DB.usuario(b.dataset.pg);
      if (!(await UI.confirmar(`Registrar o pagamento de ${F.moeda(+b.dataset.v)} de comissão para ${e(u.nome)} (${F.mesAno(per)})?`, { ok: 'Marcar como paga' }))) return;
      if (UI.run(() => DB.pagarComissao(u.id, per, +b.dataset.v), 'Comissão marcada como paga.')) App.refresh();
    });
    $$('[data-det]', box).forEach(b => b.onclick = () => {
      const c = com[b.dataset.det], u = DB.usuario(b.dataset.det);
      UI.modal({ title: `Comissão · ${u.nome}`, sub: F.mesAno(per), size: 'wide', body: c ? `<div class="table-wrap"><table class="t"><thead><tr><th>Venda</th><th>Tipo</th><th class="r">Base</th><th class="r">%</th><th class="r">Comissão</th></tr></thead><tbody>${c.itens.map(x => `<tr><td>#${x.venda.num} · ${F.data(x.venda.dt)}<div class="sub">${e(x.venda.itens.map(l => l.desc).join(', ')).slice(0, 80)}</div></td><td>${x.c.tipo === 'servico' ? 'Serviço (mão de obra)' : x.c.tipo === 'os' ? 'OS aberta no balcão' : 'Venda'}</td><td class="r">${F.moeda(x.c.base)}</td><td class="r">${x.c.pct}%</td><td class="r">${F.moeda(x.c.valor)}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('Sem lançamentos.') });
    });
  }

  // ------------------------------------------------------------ taxas
  function taxas(box, de, ate) {
    const m = DB.metricas(de, ate), t = DB.S.cfg.taxas;
    const ord = ['pix', 'dinheiro', 'debito', 'credito', 'parcelado'];
    box.innerHTML = `<div class="pn-row r2" style="margin-top:0">
      <div class="card"><div class="card-h"><h3>Quanto a maquininha levou</h3><span class="sub">${F.mesAno(de.slice(0, 7))}</span></div>
        <div class="table-wrap"><table class="t"><thead><tr><th>Forma</th><th class="r">Bruto</th><th class="r">Taxa</th><th class="r">Líquido</th><th class="r">% efetiva</th></tr></thead><tbody>
        ${ord.filter(k => m.formas[k]).map(k => { const f = m.formas[k]; return `<tr><td>${icon(UI.FORMA_ICON[k], 14)} ${UI.FORMA_NOME[k]}<div class="sub">${f.n} pagamento(s)</div></td><td class="r">${F.moeda(f.bruto)}</td><td class="r txt-danger">${F.moeda(f.taxa)}</td><td class="r strong">${F.moeda(f.liquido)}</td><td class="r">${F.pct(f.bruto ? f.taxa / f.bruto * 100 : 0)}</td></tr>`; }).join('')}
        </tbody><tfoot><tr><td>Total</td><td class="r">${F.moeda(m.fat)}</td><td class="r">${F.moeda(m.taxas)}</td><td class="r">${F.moeda(m.fat - m.taxas)}</td><td class="r">${F.pct(m.fat ? m.taxas / m.fat * 100 : 0)}</td></tr></tfoot></table></div></div>
      <div class="card"><div class="card-h"><h3>Taxas configuradas</h3><a class="btn sm ghost" style="margin-left:auto" href="#/ajustes">Alterar ${icon('arrowRight', 14)}</a></div>
        <div class="card-b"><div class="cx-lines"><span>Débito</span><span>${F.pct(t.debito, 2)}</span><span>Crédito à vista</span><span>${F.pct(t.credito, 2)}</span>${Object.entries(t.parcelado).map(([n, v]) => `<span>Crédito ${n}x</span><span>${F.pct(v, 2)}</span>`).join('')}<span>Pix e dinheiro</span><span>sem taxa</span></div>
        <div class="alert info mt">${icon('info', 15)}<div>Dica: ${m.formas.parcelado ? `o parcelado custou ${F.moeda(m.formas.parcelado.taxa)} no mês. Oferecer desconto no Pix pode sair mais barato.` : 'incentive o Pix: não tem taxa.'}</div></div></div></div>
    </div>`;
  }

  // ------------------------------------------------------------ notas fiscais (simulação)
  function notas(box) {
    const l = DB.S.notas.slice().sort((a, b) => b.emitidaEm.localeCompare(a.emitidaEm));
    const f = DB.S.cfg.fiscal;
    box.innerHTML = `<div class="alert warn mb">${icon('info', 16)}<div><b>Modo ${f.modo === 'simulado' ? 'simulação' : 'produção'}:</b> as notas são geradas com marca d'água "SIMULAÇÃO — SEM VALOR FISCAL". ${e(Fiscal.AVISO)} <a href="#/ajustes">Configurar</a></div></div>
      <div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Nota</th><th>Emissão</th><th class="hide-sm">Venda</th><th class="hide-sm">Destinatário</th><th class="r">Valor</th><th>Situação</th><th></th></tr></thead><tbody>
      ${l.map(n => { const v = DB.venda(n.vendaId); return `<tr><td><b>${n.tipo} nº ${n.numero}</b><div class="sub">série ${n.serie}</div></td><td>${F.dataHora(n.emitidaEm)}</td><td class="hide-sm">${v ? `<a href="#" data-vd="${v.id}">#${v.num}</a>` : '—'}</td><td class="hide-sm">${n.clienteDoc ? F.doc(n.clienteDoc) : 'Consumidor'}</td><td class="r">${F.moeda(n.valor)}</td><td>${UI.badge(n.status)}</td><td class="r" style="white-space:nowrap"><button class="btn sm" data-pr="${n.id}">${icon('printer', 13)}</button> ${n.status === 'emitida' ? `<button class="btn sm danger" data-cn="${n.id}">Cancelar</button>` : ''}</td></tr>`; }).join('') || `<tr><td colspan="7">${UI.empty('Nenhuma nota emitida.', 'doc')}</td></tr>`}
      </tbody></table></div></div>`;
    $$('[data-pr]', box).forEach(b => b.onclick = () => Print.abrir('Nota fiscal (simulação)', Fiscal.htmlNota(DB.nota(b.dataset.pr))));
    $$('[data-vd]', box).forEach(a => a.onclick = ev => { ev.preventDefault(); Pages.vender.verVenda(a.dataset.vd); });
    $$('[data-cn]', box).forEach(b => b.onclick = async () => { const n = DB.nota(b.dataset.cn); if (await UI.confirmar(`Cancelar a ${n.tipo} nº ${n.numero} (simulação)?`, { ok: 'Cancelar nota', danger: true })) { if (UI.run(() => Fiscal.cancelarNota(n.id), 'Nota cancelada.')) App.refresh(); } });
  }

  return { title: 'Financeiro', render };
})();
