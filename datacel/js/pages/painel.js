// Painel: ADM (gestão completa, com o kit painel Datalyse), Atendente (balcão) e Técnico (bancada)
window.Pages = window.Pages || {};
Pages.painel = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  // Cores das áreas: paleta do kit Datalyse (muda com o tema claro/escuro)
  let AREA_COR = {};
  const coresAreas = () => { const c = DLKit.cores(); AREA_COR = { aparelhos: c[0], assistencia: c[1], acessorios: c[2] }; };
  const FORMAS_ORD = ['pix', 'dinheiro', 'debito', 'credito', 'parcelado'];
  let per = 'mes', custom = null, func = '';
  const PR = { hoje: 'Hoje', '7d': '7 dias', mes: 'Mês', mes_ant: 'Mês anterior', custom: 'Personalizado' };
  const PERFIL_CURTO = { adm: 'Dono', atendente: 'Atendente', tecnico: 'Técnico' };
  const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
  // meta mensal de OS (conta as OS abertas no balcão no mês da data final do período)
  function metaDoMes(uid, ate) {
    const u = DB.usuario(uid); if (!u || !u.metaOS) return null;
    const dm = DB.desempenhoFuncionario(uid, ate.slice(0, 8) + '01', ate);
    const H = DB.hoje(), fim = F.addDias(F.addMeses(ate.slice(0, 8) + '01', 1), -1);
    return { feitas: dm.osMeta, meta: u.metaOS, falta: Math.max(0, u.metaOS - dm.osMeta), pct: Math.min(100, dm.osMeta / u.metaOS * 100), mesAtual: ate.slice(0, 7) === H.slice(0, 7), diasRestantes: Math.max(0, F.diasEntre(H, fim)), dm };
  }
  const barraMeta = (mt, quem) => `<div class="meta-os"><div class="meta-top"><div><small>${quem}</small><div class="meta-num"><b>${mt.feitas}</b> de ${mt.meta} OS</div></div><span class="meta-st ${mt.falta ? '' : 'ok'}">${mt.falta ? `faltam ${mt.falta}${mt.mesAtual ? ` · ${pl(mt.diasRestantes, 'dia', 'dias')} no mês` : ''}` : `${icon('check', 13)} meta batida`}</span></div>
      <div class="meta-bar"><i style="width:${mt.pct.toFixed(1)}%"></i></div></div>`;

  function saudacao() { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }

  function render(root) {
    const p = DB.U.perfil;
    if (p === 'adm') return adm(root);
    if (p === 'tecnico') return tecnico(root);
    return atendente(root);
  }

  // ======================================================================== ADM
  const periodoAtual = () => per === 'custom' && custom ? DB.periodo('custom', custom) : DB.periodo(per === 'custom' ? 'mes' : per);
  const rotuloDe = P => per === 'hoje' ? 'hoje' : per === '7d' ? 'nos últimos 7 dias' : per === 'mes' ? 'neste mês' : per === 'mes_ant' ? 'no mês anterior' : `de ${F.dataCurta(P.de)} a ${F.dataCurta(P.ate)}`;
  function filtros(P, H) {
    const equipe = DB.S.usuarios.filter(u => u.ativo !== false);
    return `<div class="dl-filtros" role="group" aria-label="Período">${Object.entries(PR).map(([k, l]) => `<button class="${per === k ? 'on' : ''}" data-per="${k}">${l}</button>`).join('')}
          ${per === 'custom' ? `<input type="date" id="pc-de" value="${P.de}" max="${H}" aria-label="De"><span>até</span><input type="date" id="pc-ate" value="${P.ate}" max="${H}" aria-label="Até">` : ''}</div>
        <div class="dl-filtros dl-func"><label class="dl-sel" for="pn-func">${icon('users', 15)}<span>Funcionário</span><select id="pn-func" aria-label="Funcionário"><option value="">Toda a loja</option>${equipe.map(u => `<option value="${u.id}"${func === u.id ? ' selected' : ''}>${e(u.nome)} · ${PERFIL_CURTO[u.perfil]}</option>`).join('')}</select>${icon('chevronDown', 15)}</label></div>`;
  }
  function ligarFiltros(root, H) {
    $$('[data-per]', root).forEach(b => b.onclick = () => { per = b.dataset.per; if (per === 'custom' && !custom) custom = { de: F.addDias(H, -29), ate: H }; App.refresh(); });
    if (per === 'custom') ['#pc-de', '#pc-ate'].forEach(s => $(s).onchange = () => { const de = $('#pc-de').value, ate = $('#pc-ate').value; if (de && ate && de <= ate) { custom = { de, ate }; App.refresh(); } else UI.toast('Período inválido.', 'err'); });
    const verFunc = id => { func = id; App.refresh(); window.scrollTo(0, 0); };
    $('#pn-func', root).onchange = ev => verFunc(ev.target.value);
    $$('[data-fn]', root).forEach(tr => { tr.onclick = () => verFunc(tr.dataset.fn); tr.onkeydown = ev => { if (ev.key === 'Enter') verFunc(tr.dataset.fn); }; });
  }

  function adm(root) {
    const H = DB.hoje();
    const P = periodoAtual();
    coresAreas();
    const fn = func && DB.usuario(func);
    if (fn) return funcionario(root, fn, P, H);
    func = '';
    const m = DB.metricas(P.de, P.ate), a = DB.metricas(P.pde, P.pate);
    const al = DB.alertas();
    const novos = al.filter(x => x.novo).length;
    const COLS = Pages.assistencia.COLS;
    const abertas = DB.osAbertas().filter(o => !o.interna).sort((x, y) => (y.prioridade === 'urgente') - (x.prioridade === 'urgente') || x.dt.localeCompare(y.dt));
    const de14 = F.addDias(H, -13);
    const dias = DB.porDia(de14, H);
    const ruptura = DB.abaixoMinimo().slice(0, 5);
    const rank = DB.rankingModelos(8);
    const eq = DB.equipe(P.de, P.ate);
    const sn = DB.resumoSeminovos();
    const ultimas = DB.S.vendas.slice().sort((x, y) => y.dt.localeCompare(x.dt)).slice(0, 6);
    const contas = DB.S.contasPagar.filter(c => !c.pagoEm && c.vencimento <= F.addDias(H, 7)).sort((x, y) => x.vencimento.localeCompare(y.vencimento));
    const rotuloPer = rotuloDe(P);
    const atrasadas = abertas.filter(o => o.status !== 'pronto' && o.previsao < H).length;
    const stats = [
      { rot: 'OS em aberto', val: abertas.length, nota: atrasadas ? pl(atrasadas, 'atrasada', 'atrasadas') : 'nenhuma atrasada', tom: atrasadas ? 'down' : 'up', href: '#/assistencia' },
      { rot: 'Seminovos na vitrine', val: sn.aVenda, nota: `${F.moeda(sn.lucroPrevisto)} de lucro previsto`, tom: 'o', href: '#/seminovos' },
      { rot: 'Alertas', val: al.length, nota: novos ? pl(novos, 'novidade', 'novidades') : al.length ? 'clique para ver' : 'tudo em ordem', tom: novos ? 'o' : al.length ? 'o' : 'up', id: 'pn-ir-alertas' }
    ];

    root.innerHTML = `
      ${DLKit.faixa({ tag: 'Painel de gestão', titulo: `${saudacao()}, ${e(F.primeiro(DB.U.nome))}. A ${e(DB.S.cfg.loja.nome)} faturou ${F.moeda(m.fat)} ${rotuloPer}.`, stats, extra: filtros(P, H) })}

      <div class="kpis pn-kpis">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('wallet', 16)}</span>Faturamento</div><div class="kpi-value">${F.moeda(m.fat)}</div><div class="kpi-foot">${UI.delta(m.fat, a.fat)} <span class="muted">vs. ${P.rotulo}</span></div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('trendUp', 16)}</span>Lucro estimado</div><div class="kpi-value">${F.moeda(m.lucro)}</div><div class="kpi-foot">${UI.delta(m.lucro, a.lucro)} <span class="muted">margem ${F.pct(m.fat ? m.lucro / m.fat * 100 : 0)}</span></div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-cyan">${icon('tool', 16)}</span>Ticket médio por OS</div><div class="kpi-value">${F.moeda(m.ticketOS)}</div><div class="kpi-foot">${UI.delta(m.ticketOS, a.ticketOS)} <span class="muted">${F.pct(m.pctAcessorio)} levaram acessório</span></div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-violet">${icon('check', 16)}</span>Aprovação · Retorno</div>
          <div class="kpi-pair"><span class="kpi-value">${m.aprovacao == null ? '—' : F.pct(m.aprovacao)}</span><small>aprovados</small><span class="kpi-value" style="font-size:18px">${m.retorno == null ? '—' : F.pct(m.retorno)}</span><small>retorno em garantia</small></div>
          <div class="kpi-foot">${UI.delta(m.aprovacao, a.aprovacao, { pontos: true })} · ${UI.delta(m.retorno, a.retorno, { pontos: true, inverso: true })}</div></div>
      </div>

      <div class="card mt"><div class="card-h"><h3>Assistência agora</h3><span class="sub">${pl(abertas.length, 'OS aberta', 'OS abertas')} · vermelho = análise há mais de ${DB.S.cfg.alertas.analiseHoras}h</span><a class="btn sm ghost" style="margin-left:auto" href="#/assistencia">Abrir kanban ${icon('arrowRight', 14)}</a></div>
          <div class="funil kb">${COLS.map(c => { const l = abertas.filter(o => c.st.includes(o.status)); return `<div class="kb-col"><div class="kb-h" style="--c:${c.c}"><i></i>${c.label}<span class="n">${l.length}</span></div><div class="kb-list">${l.slice(0, 3).map(o => Pages.assistencia.cardOS(o, { compacto: true, colId: c.id })).join('') || '<div class="kb-empty">—</div>'}${l.length > 3 ? `<a class="kb-more" href="#/assistencia?st=${c.id}">+${l.length - 3} OS</a>` : ''}</div></div>`; }).join('')}</div>
        </div>
      <div class="pn-row">
        <div class="card"><div class="card-h"><h3>Faturamento por área</h3><span class="sub">últimos 14 dias</span><div style="margin-left:auto">${UI.legenda(Object.keys(AREA_COR).map(k => ({ label: DB.AREAS[k], color: AREA_COR[k] })))}</div></div>
          <div class="card-b"><div id="pn-areas"></div>
            <div class="area-res">${Object.keys(AREA_COR).map(k => { const x = m.area[k]; return `<div style="--c:${AREA_COR[k]}"><small>${DB.AREAS[k]}</small><b>${F.moeda(x.fat)}</b><span>lucro ${F.moeda(x.lucro)} · ${F.pct(x.margem)}</span></div>`; }).join('')}</div>
          </div></div>
        <div class="card" id="pn-alertas"><div class="card-h"><h3>Alertas</h3>${novos ? `<span class="badge tone-red">${pl(novos, 'novo', 'novos')}</span>` : ''}<span class="sub" style="margin-left:auto">clique para resolver</span></div>
          <div class="alerts mt-s">${al.length ? al.map((x, i) => `<div class="al" data-al="${i}" tabindex="0" role="button"><span class="li-ico tone-${x.tone === 'red' ? 'red' : x.tone === 'warn' ? 'warn' : x.tone}">${icon(x.ico, 15)}</span><div class="txt">${e(x.txt)}${x.novo ? '<span class="novo">NOVO</span>' : ''}</div>${icon('chevronRight', 15)}</div>`).join('') : UI.empty('Tudo em ordem por aqui.', 'check')}</div>
        </div>
      </div>

      <div class="pn-row r2">
        <div class="card"><div class="card-h"><h3>Formas de pagamento</h3><span class="sub">${rotuloPer}</span></div>
          <div class="table-wrap"><table class="t"><thead><tr><th>Forma</th><th class="r">Bruto</th><th class="r">Taxa</th><th class="r">Líquido</th></tr></thead><tbody>
          ${FORMAS_ORD.filter(k => m.formas[k]).map(k => { const f = m.formas[k]; return `<tr><td>${icon(UI.FORMA_ICON[k], 14)} ${UI.FORMA_NOME[k]}<div class="sub">${pl(f.n, 'pagamento', 'pagamentos')}</div></td><td class="r">${F.moeda(f.bruto)}</td><td class="r txt-danger">${f.taxa ? '−' + F.moeda(f.taxa) : '—'}</td><td class="r strong">${F.moeda(f.liquido)}</td></tr>`; }).join('') || `<tr><td colspan="4">${UI.empty('Sem vendas no período.')}</td></tr>`}
          </tbody>${m.n ? `<tfoot><tr><td>Total</td><td class="r">${F.moeda(m.fat)}</td><td class="r">−${F.moeda(m.taxas)}</td><td class="r">${F.moeda(m.fat - m.taxas)}</td></tr></tfoot>` : ''}</table></div></div>
        <div class="card"><div class="card-h"><h3>Resumo do resultado</h3><span class="sub">${rotuloPer}</span></div>
          <div class="card-b"><div class="cx-lines">
            <span>Faturamento</span><b>${F.moeda(m.fat)}</b>
            <span class="muted">Custo de aparelhos</span><span>−${F.moeda(m.custoAparelhos)}</span>
            <span class="muted">Custo de peças</span><span>−${F.moeda(m.custoPecas)}</span>
            <span class="muted">Custo de acessórios</span><span>−${F.moeda(m.custoAcessorios)}</span>
            <span class="muted">Taxas da maquininha</span><span>−${F.moeda(m.taxas)}</span>
            <span class="muted">Comissões</span><span>−${F.moeda(m.comissoes)}</span>
            <span class="tot">Lucro estimado</span><span class="tot ${m.lucro >= 0 ? 'txt-ok' : 'txt-danger'}">${F.moeda(m.lucro)}</span>
          </div><div class="xs muted mt">Não inclui despesas fixas (aluguel, energia…). Veja o resultado completo em Financeiro.</div></div></div>
      </div>

      <div class="pn-row">
        <div class="card"><div class="card-h"><h3>Ranking de modelos</h3><span class="sub">OS dos últimos 90 dias</span></div>
          <div class="table-wrap"><table class="t rank-t"><thead><tr><th>Modelo</th><th class="r">OS</th><th class="hide-sm">Defeito + comum</th><th class="r">Faturou</th><th class="r">Margem</th><th class="r">Retorno</th></tr></thead><tbody>
          ${rank.map(r => { const bom = r.margem != null && r.margem >= 55 && r.taxaRetorno < 10, ruim = (r.margem != null && r.margem < 40) || r.taxaRetorno >= 20; return `<tr class="${bom ? 'good' : ruim ? 'bad' : ''}"><td><b>${e(r.modelo)}</b></td><td class="r">${r.n}</td><td class="hide-sm">${e(r.defeito)}</td><td class="r">${F.moeda(r.fat)}</td><td class="r ${r.margem == null ? '' : r.margem >= 55 ? 'good' : r.margem < 40 ? 'bad' : ''}">${r.margem == null ? '—' : F.pct(r.margem)}</td><td class="r ${r.taxaRetorno >= 20 ? 'bad' : ''}">${F.pct(r.taxaRetorno)}</td></tr>`; }).join('')}
          </tbody></table></div></div>
        <div class="card"><div class="card-h"><h3>Radar de ruptura</h3><span class="sub">abaixo do mínimo, por giro</span><button class="btn sm primary" style="margin-left:auto" id="pn-cot">${icon('doc', 14)} Gerar lista de cotação</button></div>
          <div class="table-wrap"><table class="t"><thead><tr><th>Item</th><th class="r">Atual</th><th class="r">Mín.</th><th class="r">Saídas 30d</th></tr></thead><tbody>
          ${ruptura.map(x => `<tr class="click" data-rup="${x.item.id}" data-tp="${x.itemTipo}"><td>${e(x.item.nome)}<div class="sub">${x.itemTipo === 'peca' ? 'Peça · ' + e(x.item.qualidade) : 'Acessório'} · ${e((DB.fornecedor(x.item.fornecedorId) || {}).nome || 'sem fornecedor')}</div></td><td class="r ${x.atual <= 0 ? 'txt-danger strong' : 'txt-warn strong'}">${x.atual}</td><td class="r">${x.item.minimo}</td><td class="r">${x.giro}</td></tr>`).join('') || `<tr><td colspan="4">${UI.empty('Nada abaixo do mínimo.', 'check')}</td></tr>`}
          </tbody></table></div></div>
      </div>

      <div class="pn-row r2">
        <div class="card"><div class="card-h"><h3>Desempenho da equipe</h3><span class="sub">${rotuloPer} · clique para ver cada um</span></div>
          ${tabelaEquipe(eq)}</div>
        <div class="card"><div class="card-h"><h3>Seminovos</h3><a class="btn sm ghost" style="margin-left:auto" href="#/seminovos">Ver todos ${icon('arrowRight', 14)}</a></div>
          <div class="semi-grid mt-s">
            <div class="mini"><small>Na vitrine</small><b>${sn.aVenda}</b><span class="xs muted"> · ${sn.emRevisao} em revisão</span></div>
            <div class="mini"><small>Capital investido</small><b>${F.moeda(sn.investido)}</b></div>
            <div class="mini"><small>Lucro previsto</small><b class="txt-ok">${F.moeda(sn.lucroPrevisto)}</b></div>
            <div class="mini"><small>Compras · trocas no mês</small><b>${sn.comprasMes} · ${sn.trocasMes}</b></div>
            ${sn.parados.slice(0, 2).map(x => `<div class="mini click" data-ap="${x.id}" style="grid-column:1/-1;border-color:var(--warn)"><small class="txt-warn">Parado há ${DB.diasAVenda(x)} dias</small><span class="small"><b style="font-size:13.5px">${e(DB.descAparelho(x))}</b> · ${F.moeda(x.preco)}</span></div>`).join('')}
          </div></div>
      </div>

      <div class="pn-row r2">
        <div class="card"><div class="card-h"><h3>Últimas vendas</h3><a class="btn sm ghost" style="margin-left:auto" href="#/caixa">Caixa ${icon('arrowRight', 14)}</a></div>
          <div class="list mt-s">${ultimas.map(v => `<div class="li click" data-vd="${v.id}"><span class="li-ico tone-green">${icon('receipt', 15)}</span><div class="li-main"><b>#${v.num} · ${e(v.clienteId ? DB.nomeCliente(v.clienteId) : 'Consumidor')}</b><span>${F.dataHora(v.dt)} · ${e(v.itens.map(l => l.desc).join(', ')).slice(0, 70)} · ${e(DB.nomeUsuario(v.vendedorId))}</span></div>${v.status === 'cancelada' ? UI.badge('cancelada') : `<b>${F.moeda(v.total)}</b>`}</div>`).join('')}</div></div>
        <div class="card"><div class="card-h"><h3>Contas a vencer</h3><span class="sub">próximos 7 dias</span><a class="btn sm ghost" style="margin-left:auto" href="#/financeiro?aba=contas">Contas ${icon('arrowRight', 14)}</a></div>
          <div class="list mt-s">${contas.length ? contas.map(c => { const s = DB.situacaoConta(c); return `<a class="li click" href="#/financeiro?aba=contas${s === 'vencida' ? '&f=vencidas' : ''}"><span class="li-ico ${s === 'vencida' ? 'tone-red' : s === 'vence_hoje' ? 'tone-warn' : 'tone-blue'}">${icon('calendar', 15)}</span><div class="li-main"><b>${e(c.desc)}</b><span>${s === 'vencida' ? 'venceu' : 'vence'} ${F.data(c.vencimento)}</span></div><b>${F.moeda(c.valor)}</b></a>`; }).join('') : UI.empty('Nada vencendo nos próximos dias.', 'check')}</div></div>
      </div>
      ${DLKit.assinatura()}`;


    graficoDias($('#pn-areas'), dias);
    ligarFiltros(root, H);
    const irAlertas = $('#pn-ir-alertas', root);
    const rolarAlertas = () => { const c = $('#pn-alertas', root); c.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
    irAlertas.onclick = rolarAlertas; irAlertas.onkeydown = ev => { if (ev.key === 'Enter') rolarAlertas(); };
    $$('[data-al]', root).forEach(x => { const go = () => { const it = al[+x.dataset.al]; if (it.novo) DB.marcarEventosLidos(); App.go(it.go[0], it.go[1]); }; x.onclick = go; x.onkeydown = ev => { if (ev.key === 'Enter') go(); }; });
    Pages.assistencia.ligarCards(root);
    $('#pn-cot').onclick = () => Pages.estoque.cotacao();
    $$('[data-rup]', root).forEach(tr => tr.onclick = () => App.go('estoque', { aba: tr.dataset.tp === 'peca' ? 'pecas' : 'acessorios', q: (DB.itemEstoque(tr.dataset.tp, tr.dataset.rup) || {}).nome }));
    $$('[data-ap]', root).forEach(x => x.onclick = () => Pages.seminovos.ficha(x.dataset.ap));
    $$('[data-vd]', root).forEach(x => x.onclick = () => Pages.vender.verVenda(x.dataset.vd));
  }

  const graficoDias = (el, dias) => UI.multiBar(el, dias.map(d => ({ label: F.dataCurta(d.dia).slice(0, 5), sub: F.diaSemanaCurto(d.dia) + ' ' + F.data(d.dia), valores: d })),
    Object.keys(AREA_COR).map(k => ({ key: k, label: DB.AREAS[k], color: AREA_COR[k] })), { height: 220 });

  // Tabela da equipe (visão da loja e comparação na visão individual)
  function tabelaEquipe(eq, sel, completa) {
    const ruimPrazo = x => x.bancada.pctPrazo != null && x.bancada.pctPrazo < 80;
    return `<div class="table-wrap"><table class="t eq-t"><thead><tr><th>Funcionário</th><th class="r">Vendas</th>${completa ? '<th class="r hide-sm">Ticket médio</th>' : ''}<th class="r">OS concl.</th><th class="r">No prazo</th>${completa ? '<th class="r hide-sm">Retornos</th>' : ''}<th class="r">Comissão</th></tr></thead><tbody>
      ${eq.map(x => { const V = x.vendas, B = Object.assign({}, x.bancada), mt = metaDoMes(x.u.id, periodoAtual().ate); B.faz = B.faz && (x.u.perfil === 'tecnico' || B.concluidas > 0 || B.fila.length > 0); const fila = B.faz ? B.fila.length : 0;
        return `<tr class="click${x.u.id === sel ? ' sel' : ''}" data-fn="${x.u.id}" tabindex="0" title="Ver o desempenho de ${e(x.u.nome)}"><td><div class="eq-nome">${UI.avatar(x.u.nome, 'sm p-' + x.u.perfil)}<div><b>${e(x.u.nome)}</b><div class="sub">${[PERFIL_CURTO[x.u.perfil], V.n ? pl(V.n, 'venda', 'vendas') : '', fila ? fila + ' na fila' : '', mt ? `<span class="${mt.falta ? '' : 'txt-ok strong'}">${mt.feitas}/${mt.meta} OS na meta</span>` : '', !completa && B.retornos ? `<span class="${B.retornos > 1 ? 'txt-danger strong' : ''}">${pl(B.retornos, 'retorno', 'retornos')}</span>` : ''].filter(Boolean).join(' · ')}</div></div></div></td>
          <td class="r">${V.n ? F.moeda(V.fat) : '—'}</td>${completa ? `<td class="r hide-sm">${V.n ? F.moeda(V.ticket) : '—'}</td>` : ''}<td class="r">${B.faz ? B.concluidas : '—'}</td>
          <td class="r ${ruimPrazo(x) ? 'txt-danger' : ''}">${B.pctPrazo == null ? '—' : F.pct(B.pctPrazo)}</td>${completa ? `<td class="r hide-sm ${B.retornos > 1 ? 'txt-danger strong' : ''}">${B.faz ? B.retornos : '—'}</td>` : ''}<td class="r">${x.comissao ? F.moeda(x.comissao) : '—'}</td></tr>`; }).join('')}
      </tbody></table></div>`;
  }

  // ======================================================================== ADM · desempenho de um funcionário
  function funcionario(root, fn, P, H) {
    const d = DB.desempenhoFuncionario(fn.id, P.de, P.ate), a = DB.desempenhoFuncionario(fn.id, P.pde, P.pate);
    const V = d.vendas, B = d.bancada, AV = a.vendas, AB = a.bancada;
    const rot = rotuloDe(P), eq = DB.equipe(P.de, P.ate);
    const vende = fn.perfil !== 'tecnico' || V.n > 0, conserta = B.faz && (fn.perfil === 'tecnico' || B.concluidas > 0 || B.fila.length > 0);
    const notaOS = d.pctOS ? `<div class="kpi-nota">OS contam na entrega${d.comissaoOSAReceber ? `<b class="txt-ok">+ ${F.moeda(d.comissaoOSAReceber)} a receber ${d.nOSAReceber === 1 ? 'da OS pronta' : 'das OS prontas'}</b>` : ''}</div>` : '';
    const mt = metaDoMes(fn.id, P.ate);
    const notaServ = d.pctServico ? `<div class="kpi-nota">conta na entrega da OS${d.comissaoAReceber ? `<b class="txt-ok">+ ${F.moeda(d.comissaoAReceber)} a receber quando ${d.nAReceber === 1 ? 'entregue' : 'entregues'}</b>` : ''}</div>` : '';
    const kpi = (ic, tone, rot, val, foot) => `<div class="card kpi"><div class="kpi-top"><span class="kpi-icon ${tone}">${icon(ic, 16)}</span>${rot}</div><div class="kpi-value">${val}</div><div class="kpi-foot">${foot}</div></div>`;
    const K = {
      vendas: kpi('wallet', 'tone-blue', 'Vendas', F.moeda(V.fat), `${UI.delta(V.fat, AV.fat)} <span class="muted">${pl(V.n, 'venda', 'vendas')}</span>`),
      ticket: kpi('receipt', 'tone-cyan', 'Ticket médio', F.moeda(V.ticket), `${UI.delta(V.ticket, AV.ticket)} <span class="muted">${V.pctAcessorio == null ? '' : F.pct(V.pctAcessorio) + ' com acessório'}</span>`),
      lucro: kpi('trendUp', 'tone-green', 'Lucro das vendas', F.moeda(V.lucro), `${UI.delta(V.lucro, AV.lucro)} <span class="muted">margem ${V.margem == null ? '—' : F.pct(V.margem)}</span>`),
      desc: kpi('percent', 'tone-warn', 'Descontos concedidos', F.moeda(V.descontos), `<span class="muted">${F.pct(V.pctDesconto)} do valor de tabela · ${V.nAutorizadas} com PIN do dono</span>`),
      concl: kpi('tool', 'tone-cyan', 'OS concluídas', B.concluidas, `${UI.delta(B.concluidas, AB.concluidas)} <span class="muted">${B.tempoMedioH == null ? '' : F.num(B.tempoMedioH, 1) + 'h por reparo'}</span>`),
      prazo: kpi('clock', 'tone-violet', 'Prontas no prazo', B.pctPrazo == null ? '—' : F.pct(B.pctPrazo), `${UI.delta(B.pctPrazo, AB.pctPrazo, { pontos: true })}`),
      ret: kpi('shield', B.retornos > 1 ? 'tone-red' : 'tone-green', 'Retorno em garantia', B.retornos, `<span class="${B.retornos > 1 ? 'txt-danger' : 'muted'}">${B.taxaRetorno == null ? 'sem OS concluídas' : F.pct(B.taxaRetorno) + ' das OS concluídas'}</span>`),
      acess: kpi('tag', 'tone-violet', 'Levaram acessório', V.pctAcessorio == null ? '—' : F.pct(V.pctAcessorio), `${UI.delta(V.pctAcessorio, AV.pctAcessorio, { pontos: true })} <span class="muted">das vendas</span>`),
      com: kpi('banknote', 'tone-green', 'Comissão', F.moeda(d.comissao), `${UI.delta(d.comissao, a.comissao)} <span class="muted">${d.baseServico ? 'sobre ' + F.moeda(d.baseServico) + ' de mão de obra' : [d.baseVendas ? F.moeda(d.comissaoVendas) + ' de vendas' : '', d.baseOS ? F.moeda(d.comissaoOS) + ' de OS' : ''].filter(Boolean).join(' + ') || (d.pctServico || d.pctOS ? '' : 'sem comissão')}</span>${notaServ}${notaOS}`)
    };
    const ordem = fn.perfil === 'tecnico' ? (V.n ? ['concl', 'prazo', 'ret', 'vendas'] : ['concl', 'prazo', 'ret', 'com'])
      : fn.perfil === 'atendente' ? ['vendas', 'ticket', 'desc', 'com'] : conserta ? ['vendas', 'lucro', 'concl', 'prazo'] : ['vendas', 'ticket', 'lucro', 'acess'];
    const resumo = [PERFIL_CURTO[fn.perfil], vende ? `${pl(V.n, 'venda', 'vendas')}, ${F.moeda(V.fat)}` : '', d.balcao.osAbertas ? pl(d.balcao.osAbertas, 'OS aberta no balcão', 'OS abertas no balcão') : '', conserta ? pl(B.concluidas, 'OS concluída', 'OS concluídas') : '', d.comissao ? `comissão ${F.moeda(d.comissao)}` : ''].filter(Boolean).join(' · ');
    const destaque = fn.perfil === 'tecnico' && !V.n ? `concluiu ${B.concluidas} OS` : `vendeu ${F.moeda(V.fat)}`;
    const de14 = F.addDias(H, -13);
    // destaques: posição na equipe, participação na loja e o que está nas mãos agora
    const porVenda = !(fn.perfil === 'tecnico' && !V.n);
    const valorDe = x => porVenda ? x.vendas.fat : x.bancada.concluidas;
    const comp = eq.filter(x => porVenda ? x.vendas.n > 0 || x.u.id === fn.id : x.bancada.faz && (x.u.perfil === 'tecnico' || x.bancada.concluidas > 0) || x.u.id === fn.id);
    const posicao = 1 + comp.filter(x => x.u.id !== fn.id && valorDe(x) > valorDe(d)).length;
    const totalLoja = comp.reduce((s, x) => s + valorDe(x), 0);
    const part = totalLoja ? valorDe(d) / totalLoja * 100 : null;
    const urgFila = B.fila.filter(o => o.prioridade === 'urgente' || o.previsao <= H).length;
    const stats = [
      { rot: 'Posição na equipe', val: `${posicao}º`, nota: `de ${comp.length} em ${porVenda ? 'vendas' : 'OS concluídas'}`, tom: posicao === 1 ? 'up' : 'o' },
      { rot: 'Participação na loja', val: part == null ? '—' : F.pct(part), nota: porVenda ? 'das vendas da equipe' : 'das OS concluídas', tom: 'o' },
      conserta ? { rot: 'Na fila agora', val: B.fila.length, nota: urgFila ? pl(urgFila, 'urgente ou vencendo', 'urgentes ou vencendo') : 'nada urgente', tom: urgFila ? 'down' : 'up' }
        : mt ? { rot: 'Meta de OS do mês', val: `${mt.feitas}/${mt.meta}`, nota: mt.falta ? `faltam ${mt.falta}` : 'meta batida', tom: mt.falta ? 'o' : 'up' }
        : { rot: 'OS abertas no balcão', val: d.balcao.osAbertas, nota: rot, tom: 'o' }
    ];
    const mini = (rot, val, extra = '', cls = '', nota = '') => `<div class="mini"><small>${rot}</small><b class="${cls}">${val}</b>${extra ? `<span class="xs muted"> · ${extra}</span>` : ''}${nota}</div>`;

    const secVendas = vende ? `<div class="pn-row">
        <div class="card"><div class="card-h"><h3>Vendas de ${e(F.primeiro(fn.nome))} por dia</h3><span class="sub">últimos 14 dias</span><div style="margin-left:auto">${UI.legenda(Object.keys(AREA_COR).map(k => ({ label: DB.AREAS[k], color: AREA_COR[k] })))}</div></div>
          <div class="card-b"><div id="pf-dias"></div>
            <div class="area-res">${Object.keys(AREA_COR).map(k => `<div style="--c:${AREA_COR[k]}"><small>${DB.AREAS[k]}</small><b>${F.moeda(V.area[k])}</b><span>${V.fat ? F.pct(V.area[k] / V.fat * 100) + ' das vendas' : '—'} · ${rot}</span></div>`).join('')}</div></div></div>
        <div class="card"><div class="card-h"><h3>Como vende</h3><span class="sub">${rot}</span></div>
          <div class="semi-grid mt-s">
            ${mini('Vendas', V.n, V.canceladas ? pl(V.canceladas, 'cancelada', 'canceladas') : '')}
            ${mini('Ticket médio', F.moeda(V.ticket))}
            ${mini('Levaram acessório', V.pctAcessorio == null ? '—' : F.pct(V.pctAcessorio))}
            ${mini('Margem das vendas', V.margem == null ? '—' : F.pct(V.margem), '', V.margem != null && V.margem < 20 ? 'txt-danger' : 'txt-ok')}
            ${mini('Vendas com desconto', V.nComDesconto, F.moeda(V.descontos))}
            ${fn.perfil === 'adm' ? mini('Lucro das vendas', F.moeda(V.lucro), '', V.lucro < 0 ? 'txt-danger' : '') : mini('Desconto com PIN do dono', V.nAutorizadas)}
            ${fn.perfil !== 'tecnico' ? mini('OS abertas no balcão', d.balcao.osAbertas, mt && P.de.slice(0, 7) === P.ate.slice(0, 7) && P.de.endsWith('-01') && d.osMeta !== d.balcao.osAbertas ? `${d.osMeta} contam na meta (sem interna e garantia)` : '') : ''}
            ${mini('Comissão sobre vendas', F.moeda(d.comissaoVendas), d.baseVendas ? 'base ' + F.moeda(d.baseVendas) : '')}
            ${d.pctOS ? mini('Comissão sobre OS', F.moeda(d.comissaoOS), `${d.pctOS}% · base ${F.moeda(d.baseOS)}`, '', d.comissaoOSAReceber ? `<div class="xs txt-ok strong" style="margin-top:4px">+ ${F.moeda(d.comissaoOSAReceber)} a receber quando ${d.nOSAReceber === 1 ? 'a OS pronta for entregue' : `as ${d.nOSAReceber} OS prontas forem entregues`}</div>` : '') : ''}
            ${mt ? `<div style="grid-column:1/-1">${barraMeta(mt, `Meta de OS · ${F.mesAno(P.ate.slice(0, 7))}`)}</div>` : ''}
          </div></div>
      </div>` : '';

    const secBancada = conserta ? `<div class="pn-row r2">
        <div class="card"><div class="card-h"><h3>Bancada</h3><span class="sub">${rot}</span></div>
          <div class="semi-grid mt-s">
            ${mini('OS concluídas', B.concluidas)}
            ${mini('Prontas no prazo', B.pctPrazo == null ? '—' : F.pct(B.pctPrazo), '', B.pctPrazo != null && B.pctPrazo < 80 ? 'txt-danger' : '')}
            ${mini('Tempo médio de reparo', B.tempoMedioH == null ? '—' : F.num(B.tempoMedioH, 1) + 'h')}
            ${mini('Retornos em garantia', B.retornos, B.taxaRetorno == null ? '' : F.pct(B.taxaRetorno), B.retornos > 1 ? 'txt-danger' : '')}
            ${mini('Mão de obra gerada', F.moeda(B.maoDeObra))}
            ${mini('Orçamentos aprovados', B.aprovacao == null ? '—' : F.pct(B.aprovacao), B.nRespostas ? pl(B.nRespostas, 'resposta', 'respostas') : '')}
            ${mini('Na fila agora', B.fila.length)}
            ${mini('Comissão de serviço', F.moeda(d.comissaoServico), d.baseServico ? 'base ' + F.moeda(d.baseServico) : '', '', notaServ)}
          </div></div>
        <div class="card"><div class="card-h"><h3>Fila de ${e(F.primeiro(fn.nome))} agora</h3><span class="sub">${B.fila.length} OS em aberto</span></div>
          <div class="pf-fila">${B.fila.length ? B.fila.slice().sort((x, y) => (y.prioridade === 'urgente') - (x.prioridade === 'urgente') || x.previsao.localeCompare(y.previsao)).slice(0, 6).map(o => Pages.assistencia.cardOS(o, { compacto: true })).join('') + (B.fila.length > 6 ? `<a class="kb-more" href="#/assistencia">+${B.fila.length - 6} OS</a>` : '') : UI.empty('Nenhuma OS na fila.', 'check')}</div></div>
      </div>` : '';

    const listaVendas = vende ? `<div class="card"><div class="card-h"><h3>Últimas vendas</h3><span class="sub">${rot}</span></div>
        <div class="list mt-s">${V.lista.length ? V.lista.slice(0, 6).map(v => `<div class="li click" data-vd="${v.id}"><span class="li-ico tone-green">${icon('receipt', 15)}</span><div class="li-main"><b>#${v.num} · ${e(v.clienteId ? DB.nomeCliente(v.clienteId) : 'Consumidor')}</b><span>${F.dataHora(v.dt)} · ${e(v.itens.map(l => l.desc).join(', ')).slice(0, 70)}${v.desconto ? ' · desconto ' + F.moeda(v.desconto) : ''}</span></div><b>${F.moeda(v.total)}</b></div>`).join('') : UI.empty('Sem vendas no período.')}</div></div>` : '';
    const listaOS = conserta ? `<div class="card"><div class="card-h"><h3>OS concluídas</h3><span class="sub">${rot}</span></div>
        <div class="list mt-s">${B.lista.length ? B.lista.slice(0, 6).map(o => { const pr = DB.ultimaEntrada(o, 'pronto'), atrasou = F.diaLocal(pr) > o.previsao; return `<div class="li click" data-os="${o.id}"><span class="li-ico ${atrasou ? 'tone-warn' : 'tone-cyan'}">${icon('tool', 15)}</span><div class="li-main"><b>OS #${o.num} · ${e(DB.descOS(o))}</b><span>pronta ${F.dataHora(pr)} · ${atrasou ? `<span class="txt-warn">depois da previsão (${F.data(o.previsao)})</span>` : 'no prazo'}</span></div><b>${F.moeda(DB.valorOS(o))}</b></div>`; }).join('') : UI.empty('Nenhuma OS concluída no período.')}</div></div>` : '';

    root.innerHTML = `
      ${DLKit.faixa({ tag: 'Desempenho individual', titulo: `${UI.avatar(fn.nome, 'p-' + fn.perfil + ' dl-av')} ${e(fn.nome)} ${destaque} ${rot}.`, sub: e(resumo), stats, extra: filtros(P, H) })}
      <div class="kpis pn-kpis">${ordem.map(k => K[k]).join('')}</div>
      ${secVendas}${secBancada}
      <div class="card mt"><div class="card-h"><h3>Comparação com a equipe</h3><span class="sub">${rot} · clique para trocar de funcionário</span></div>${tabelaEquipe(eq, fn.id, true)}</div>
      ${listaVendas || listaOS ? `<div class="pn-row ${listaVendas && listaOS ? 'r2' : 'r1'}">${listaVendas}${listaOS}</div>` : ''}
      ${DLKit.assinatura()}`;

    if (vende) graficoDias($('#pf-dias'), DB.porDia(de14, H, fn.id));
    ligarFiltros(root, H);
    Pages.assistencia.ligarCards(root);
    $$('[data-vd]', root).forEach(x => x.onclick = () => Pages.vender.verVenda(x.dataset.vd));
    $$('[data-os]', root).forEach(x => x.onclick = () => Pages.assistencia.ficha(x.dataset.os));
  }

  // ======================================================================== Atendente
  function atendente(root) {
    const H = DB.hoje(), U = DB.U;
    const prontos = DB.S.os.filter(o => o.status === 'pronto' && !o.interna).sort((a, b) => (DB.ultimaEntrada(a, 'pronto') || a.dt).localeCompare(DB.ultimaEntrada(b, 'pronto') || b.dt));
    const aguard = DB.S.os.filter(o => o.status === 'orcamento');
    const vencem = DB.osAbertas().filter(o => !o.interna && o.status !== 'pronto' && o.previsao <= H).sort((a, b) => a.previsao.localeCompare(b.previsao));
    const vitrine = DB.S.aparelhos.filter(a => a.status === 'a_venda').sort((a, b) => a.preco - b.preco);
    const falta = DB.abaixoMinimo().filter(x => x.itemTipo === 'acessorio');
    const minhas = DB.vendasOk(H, H).filter(v => v.vendedorId === U.id);
    const com = (DB.comissoes(H.slice(0, 8) + '01', H)[U.id] || { valor: 0 }).valor;
    const mt = metaDoMes(U.id, H);
    const dMes = DB.desempenhoFuncionario(U.id, H.slice(0, 8) + '01', H);
    const md = H.slice(5);
    const aniv = DB.S.clientes.filter(c => c.nascimento && c.nascimento.slice(5) === md);
    const cx = DB.caixaAberto();
    root.innerHTML = `
      <div class="page-h"><div><h2 style="margin:0">${saudacao()}, ${e(F.primeiro(U.nome))}!</h2><div class="muted small">${F.dataLonga(H)} · ${cx ? 'caixa aberto' : '<a href="#/caixa">o caixa está fechado: abrir agora</a>'}</div></div></div>
      <div class="kpis">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('check', 16)}</span>Prontos p/ retirada</div><div class="kpi-value">${prontos.length}</div><div class="kpi-foot">avise os clientes</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('message', 16)}</span>Orçamentos aguardando</div><div class="kpi-value">${aguard.length}</div><div class="kpi-foot">reenvie se demorar</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-cyan">${icon('receipt', 16)}</span>Minhas vendas hoje</div><div class="kpi-value">${minhas.length}</div><div class="kpi-foot">${F.moeda(minhas.reduce((s, v) => s + v.total, 0))} vendidos</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-violet">${icon('percent', 16)}</span>Minha comissão no mês</div><div class="kpi-value">${F.moeda(com)}</div><div class="kpi-foot">${[U.comissaoVendaPct ? `${U.comissaoVendaPct}% nas vendas` : '', U.comissaoOSPct ? `${U.comissaoOSPct}% nas OS que você abre` : ''].filter(Boolean).join(' · ') || 'sem comissão'}</div></div>
      </div>
      ${mt ? `<div class="card pad mt meta-card">${barraMeta(mt, `Minha meta de OS · ${F.mesAno(H.slice(0, 7))}`)}<div class="xs muted mt-s">Comissão de OS no mês: <b>${F.moeda(dMes.comissaoOS)}</b>${dMes.comissaoOSAReceber ? ` · <span class="txt-ok strong">+ ${F.moeda(dMes.comissaoOSAReceber)} a receber</span> quando ${dMes.nOSAReceber === 1 ? 'a OS pronta for entregue' : `as ${dMes.nOSAReceber} OS prontas forem entregues`}` : ''}. Conta quando a OS é entregue e paga.</div></div>` : ''}
      <div class="pn-row r2">
        <div class="card"><div class="card-h"><h3>Prontos para retirada</h3><span class="sub">mais antigos primeiro</span></div>
          <div class="list mt-s">${prontos.map(o => { const d = F.diasEntre(F.diaLocal(DB.ultimaEntrada(o, 'pronto') || o.dt), H); return `<div class="li click" data-os="${o.id}"><span class="li-ico ${d > DB.S.cfg.alertas.prontoDias ? 'tone-red' : 'tone-green'}">${icon('phone2', 15)}</span><div class="li-main"><b>#${o.num} · ${e(DB.nomeCliente(o.clienteId))}</b><span>${e(DB.descOS(o))} · pronto há ${pl(d, 'dia', 'dias')}${o.semReparo ? ' · devolução' : ''} · ${F.moeda(DB.valorOS(o))}</span></div><button class="btn sm wa" data-wa="${o.id}">${icon('message', 13)}<span class="hide-sm"> Avisar</span></button></div>`; }).join('') || UI.empty('Nenhum aparelho esperando retirada.', 'check')}</div></div>
        <div class="card"><div class="card-h"><h3>Orçamentos aguardando resposta</h3></div>
          <div class="list mt-s">${aguard.map(o => `<div class="li click" data-os="${o.id}"><span class="li-ico tone-blue">${icon('message', 15)}</span><div class="li-main"><b>#${o.num} · ${e(DB.nomeCliente(o.clienteId))}</b><span>${e(DB.descOS(o))} · ${F.moeda(DB.valorOS(o))} · enviado ${o.orcamento.enviadoEm ? F.haQuanto(o.orcamento.enviadoEm) : '—'}</span></div><button class="btn sm wa" data-reenviar="${o.id}">${icon('message', 13)}<span class="hide-sm"> Reenviar</span></button></div>`).join('') || UI.empty('Nenhum orçamento pendente.', 'check')}</div></div>
      </div>
      <div class="pn-row r3">
        <div class="card"><div class="card-h"><h3>OS que vencem hoje</h3></div>
          <div class="list mt-s">${vencem.map(o => `<div class="li click" data-os="${o.id}"><span class="li-ico ${o.previsao < H ? 'tone-red' : 'tone-warn'}">${icon('clock', 15)}</span><div class="li-main"><b>#${o.num} · ${e(DB.descOS(o))}</b><span>${DB.OS_ST[o.status]} · ${o.previsao < H ? 'atrasada desde ' + F.dataCurta(o.previsao) : 'previsão hoje'}</span></div></div>`).join('') || UI.empty('Nenhuma OS vencendo hoje.', 'check')}</div></div>
        <div class="card"><div class="card-h"><h3>Aparelhos à venda</h3><a class="btn sm ghost" style="margin-left:auto" href="#/seminovos">Vitrine ${icon('arrowRight', 14)}</a></div>
          <div class="list mt-s">${vitrine.slice(0, 7).map(a => `<div class="li click" data-ap="${a.id}"><span class="li-ico tone-cyan">${icon('phone2', 15)}</span><div class="li-main"><b>${e(DB.descAparelho(a))}</b><span>${e(a.cor)} · bateria ${a.bateriaSaude || '—'}% · ${e(a.condicao)}</span></div><b>${F.moeda(a.preco)}</b></div>`).join('') || UI.empty('Vitrine vazia.')}</div></div>
        <div class="card"><div class="card-h"><h3>Acessórios em falta</h3></div>
          <div class="list mt-s">${falta.map(x => `<div class="li"><span class="li-ico ${x.atual <= 0 ? 'tone-red' : 'tone-warn'}">${icon('package', 15)}</span><div class="li-main"><b>${e(x.item.nome)}</b><span>${x.atual} em estoque · mínimo ${x.item.minimo}</span></div></div>`).join('') || UI.empty('Tudo abastecido.', 'check')}
          ${aniv.length ? `<div class="sec-t" style="padding:10px 18px 0">${icon('gift', 14)} Aniversariantes de hoje</div>${aniv.map(c => `<div class="li"><span class="li-ico tone-violet">${icon('gift', 15)}</span><div class="li-main"><b>${e(c.nome)}</b><span>${F.fone(c.telefone)}</span></div><button class="btn sm wa" data-aniv="${c.id}">${icon('message', 13)}</button></div>`).join('')}` : ''}</div></div>
      </div>`;
    $$('[data-os]', root).forEach(x => x.onclick = ev => { if (ev.target.closest('button')) return; Pages.assistencia.ficha(x.dataset.os); });
    $$('[data-wa]', root).forEach(b => b.onclick = ev => { ev.stopPropagation(); const o = DB.os(b.dataset.wa); const d = F.diasEntre(F.diaLocal(DB.ultimaEntrada(o, 'pronto') || o.dt), H); UI.abrirWhats(DB.whatsOS(d > DB.S.cfg.alertas.prontoDias ? 'lembrete' : 'pronto', o)); });
    $$('[data-reenviar]', root).forEach(b => b.onclick = ev => { ev.stopPropagation(); UI.abrirWhats(DB.whatsOS('orcamento', DB.os(b.dataset.reenviar))); });
    $$('[data-ap]', root).forEach(x => x.onclick = () => Pages.seminovos.ficha(x.dataset.ap));
    $$('[data-aniv]', root).forEach(b => b.onclick = () => { const c = DB.cliente(b.dataset.aniv); UI.abrirWhats(UI.whatsLink(c.telefone, `Feliz aniversário, ${F.primeiro(c.nome)}! 🎉 A equipe da ${DB.S.cfg.loja.nome} deseja um ótimo dia.`)); });
  }

  // ======================================================================== Técnico
  function tecnico(root) {
    const U = DB.U, H = DB.hoje();
    const minhas = DB.S.os.filter(o => o.tecnicoId === U.id && DB.OS_ABERTAS.includes(o.status));
    const ord = l => l.sort((a, b) => (b.prioridade === 'urgente') - (a.prioridade === 'urgente') || a.previsao.localeCompare(b.previsao));
    const fila = ord(minhas.filter(o => ['analise', 'aprovado', 'em_reparo'].includes(o.status)));
    const urg = fila.filter(o => o.prioridade === 'urgente' || o.previsao <= H);
    const reserv = [];
    minhas.filter(o => o.status === 'em_reparo' && o.orcamento).forEach(o => o.orcamento.itens.filter(i => i.tipo === 'peca').forEach(i => reserv.push({ o, i })));
    const com = (DB.comissoes(H.slice(0, 8) + '01', H)[U.id] || { valor: 0, baseServico: 0 });
    const concl = DB.desempenhoTecnicos(H.slice(0, 8) + '01', H).find(t => t.t.id === U.id) || {};
    const COLS = Pages.assistencia.COLS;
    root.innerHTML = `
      <div class="page-h"><div><h2 style="margin:0">${saudacao()}, ${e(F.primeiro(U.nome))}!</h2><div class="muted small">${fila.length} OS na sua bancada · ${urg.length} ${urg.length === 1 ? 'urgente' : 'urgentes'} ou vencendo</div></div>
        <button class="btn primary" id="tc-nova" style="margin-left:auto">${icon('plus', 16)} Nova OS <span class="kbd-in">F2</span></button></div>
      <div class="kpis">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-warn">${icon('bolt', 16)}</span>Urgentes / vencendo</div><div class="kpi-value">${urg.length}</div><div class="kpi-foot">no topo da fila</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-cyan">${icon('tool', 16)}</span>Na bancada</div><div class="kpi-value">${fila.length}</div><div class="kpi-foot">${minhas.filter(o => o.status === 'aguardando_peca').length} aguardando peça</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('check', 16)}</span>Concluídas no mês</div><div class="kpi-value">${concl.concluidas || 0}</div><div class="kpi-foot">${concl.pctPrazo == null ? '' : F.pct(concl.pctPrazo) + ' no prazo'}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-violet">${icon('percent', 16)}</span>Minha comissão no mês</div><div class="kpi-value">${F.moeda(com.valor)}</div><div class="kpi-foot">${U.comissaoServicoPct}% da mão de obra</div></div>
      </div>
      ${urg.length ? `<div class="card mb"><div class="card-h"><h3>${icon('bolt', 16)} Urgentes no topo</h3></div><div class="kb-list" style="padding:12px 16px 16px;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px">${urg.map(o => Pages.assistencia.cardOS(o, { compacto: false })).join('')}</div></div>` : ''}
      <div class="kb mb">${COLS.map(c => { const l = ord(minhas.filter(o => c.st.includes(o.status))); return `<div class="kb-col"><div class="kb-h" style="--c:${c.c}"><i></i>${c.label}<span class="n">${l.length}</span></div><div class="kb-list">${l.map(o => Pages.assistencia.cardOS(o, { colId: c.id, compacto: true })).join('') || '<div class="kb-empty">—</div>'}</div></div>`; }).join('')}</div>
      <div class="card"><div class="card-h"><h3>Peças reservadas para você</h3><span class="sub">saem do estoque quando concluir o reparo</span></div>
        <div class="list mt-s">${reserv.map(({ o, i }) => `<div class="li click" data-os="${o.id}"><span class="li-ico tone-violet">${icon('package', 15)}</span><div class="li-main"><b>${e(i.desc)} × ${i.qtd}</b><span>OS #${o.num} · ${e(DB.descOS(o))} · ${e((DB.peca(i.pecaId) || {}).localizacao || '')}</span></div></div>`).join('') || UI.empty('Nenhuma peça reservada agora.', 'package')}</div></div>`;
    Pages.assistencia.ligarCards(root);
    $$('.li[data-os]', root).forEach(x => x.onclick = () => Pages.assistencia.ficha(x.dataset.os));
    $('#tc-nova').onclick = () => Pages.assistencia.nova();
  }

  return { title: 'Painel', render };
})();
