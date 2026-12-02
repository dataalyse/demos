window.Pages = window.Pages || {};
// Produção do dia (com sugestão pelo histórico), sobras no fechamento e análise de perdas
Pages.producao = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let aba = 'producao', dia = null;

  function render(root, params) {
    const H = DB.hoje();
    if (params.aba) aba = params.aba;
    if (params.data) dia = params.data;
    if (!dia || dia > H) dia = H;
    if (params.aba || params.data) history.replaceState(null, '', '#/producao');
    root.innerHTML = `
      <div class="toolbar">
        <div class="tabs">${[['producao', 'Produção do dia'], ['sobras', 'Sobras do dia'], ['perdas', 'Perdas e sobras']].map(([k, l]) => `<button class="tab ${aba === k ? 'on' : ''}" data-a="${k}">${l}</button>`).join('')}</div>
        <div class="topbar-spacer"></div>
        ${aba !== 'perdas' ? `<div class="row" style="gap:6px"><input type="date" class="input" id="pd-dia" value="${dia}" max="${H}" style="width:170px" aria-label="Dia">${dia !== H ? '<button class="btn sm" id="pd-hoje">Hoje</button>' : ''}</div>` : ''}
      </div>
      <div id="pd-corpo"></div>`;
    $$('[data-a]', root).forEach(b => b.onclick = () => { aba = b.dataset.a; App.refresh(); });
    const di = $('#pd-dia', root); if (di) di.onchange = () => { if (di.value) { dia = di.value; App.refresh(); } };
    const hj = $('#pd-hoje', root); if (hj) hj.onclick = () => { dia = H; App.refresh(); };
    const corpo = $('#pd-corpo', root);
    if (!DB.horarioDia(dia) && aba !== 'perdas') { corpo.innerHTML = `<div class="card">${UI.empty('A padaria não abre neste dia.', 'calendar')}</div>`; return; }
    if (aba === 'producao') producao(corpo);
    else if (aba === 'sobras') sobras(corpo);
    else perdas(corpo);
  }

  function grupos(lista) {
    const out = [];
    DB.CATEGORIAS.forEach(([k, l]) => { const xs = lista.filter(p => p.categoria === k); if (xs.length) out.push([l, xs]); });
    return out;
  }

  // ------------------------------------------------------------ produção
  function producao(root) {
    const H = DB.hoje();
    const pode = DB.pode('admin', 'producao');
    const ps = DB.produzidos();
    const regs = ps.map(p => DB.registroProducao(dia, p.id)).filter(Boolean);
    const custoDia = ps.reduce((s, p) => { const r = DB.registroProducao(dia, p.id); return s + (r ? r.produzido * DB.custoProduto(p) : 0); }, 0);
    root.innerHTML = `
      <div class="alert info mb">${icon('sparkles', 16)}<div><b>Sugestão</b> = média vendida ${F.DIAS_LONGOS[F.parseData(dia).getDay()].toLowerCase()} nas últimas 4 semanas, com uma folga pequena, <b>mais as encomendas</b> do dia. Quem decide é o padeiro: a sugestão é um ponto de partida.</div></div>
      <div class="card">
        <div class="card-h"><span class="kpi-icon tone-lime">${icon('oven', 16)}</span><div style="flex:1"><h3>${dia === H ? 'Produção de hoje' : 'Produção de ' + F.data(dia)}</h3><div class="sub">${regs.length} de ${ps.length} produtos registrados · ingredientes usados ${F.moeda(custoDia)}</div></div>
          ${pode ? `<button class="btn sm" id="pd-sug">${icon('sparkles', 14)} Preencher vazios com a sugestão</button>` : ''}</div>
        <div class="prod-row head"><div>Produto</div><div class="hide-m">Sugestão</div><div>Produzido</div><div>Vendido</div><div class="hide-m">Sobra costuma</div><div class="hide-m"></div></div>
        ${grupos(ps).map(([l, xs]) => `<div class="prod-cat">${e(l)}</div>` + xs.map(p => {
          const s = DB.sugestaoProducao(p, dia), r = DB.registroProducao(dia, p.id), v = DB.vendidoNoDia(p.id, dia);
          const kg = DB.porKg(p);
          return `<div class="prod-row">
            <div class="nm"><b>${e(p.nome)}</b><span>${kg ? 'em kg' : 'em unidades'}${s.encomendas ? ` · <b class="trend-up">${DB.qtdTxt(p, s.encomendas)} encomendado</b>` : ''}</span></div>
            <div class="sug hide-m">${DB.qtdTxt(p, s.sugestao)}<small>média ${F.qtd(s.media, kg ? 'KG' : 'UN')}${s.encomendas ? ' + enc.' : ''}</small></div>
            <div><input class="input num" data-p="${p.id}" inputmode="decimal" value="${r ? F.num(r.produzido, kg ? 1 : 0) : ''}" placeholder="${F.num(s.sugestao, kg ? 1 : 0)}" ${pode ? '' : 'disabled'} aria-label="Produzido de ${e(p.nome)}"></div>
            <div><b>${F.qtd(v, kg ? 'KG' : 'UN')}</b>${r && r.produzido ? `<div class="xs muted">${F.num(Math.min(100, v / r.produzido * 100), 0)}% do produzido</div>` : ''}</div>
            <div class="hide-m">${s.prod_media ? `<span class="sobra-pill ${s.sobra_pct > 15 ? 'tone-red' : s.sobra_pct > 8 ? 'tone-warn' : 'tone-green'}">${F.num(s.sobra_pct, 0)}%</span> <span class="xs muted">${F.qtd(s.sobra_media, kg ? 'KG' : 'UN')}${kg ? ' kg' : ' un'}</span>` : '<span class="xs muted">sem histórico</span>'}</div>
            <div class="hide-m r">${pode && !r ? `<button class="btn sm ghost" data-usar="${p.id}" data-v="${s.sugestao}">Usar</button>` : r ? '<span class="badge tone-green plain">ok</span>' : ''}</div></div>`;
        }).join('')).join('')}
        ${pode ? `<div class="card-b row between"><span class="xs muted">Ao salvar, os ingredientes da ficha técnica saem do estoque automaticamente.</span><button class="btn primary" id="pd-salvar">${icon('check', 16)} Salvar produção</button></div>` : `<div class="card-b xs muted">Seu perfil vê a produção; quem registra é a produção ou o administrador.</div>`}
      </div>`;
    $$('[data-usar]', root).forEach(b => b.onclick = () => { const i = $(`[data-p="${b.dataset.usar}"]`, root); i.value = F.num(+b.dataset.v, DB.porKg(DB.produto(b.dataset.usar)) ? 1 : 0); i.focus(); });
    const sg = $('#pd-sug', root);
    if (sg) sg.onclick = () => $$('[data-p]', root).forEach(i => { if (!i.value.trim()) i.value = i.placeholder; });
    const sv = $('#pd-salvar', root);
    if (sv) sv.onclick = () => {
      let n = 0, falhou = false; const avisos = [];
      $$('[data-p]', root).forEach(i => {
        if (falhou || !i.value.trim()) return;
        const v = F.parseNum(i.value), r = DB.registroProducao(dia, i.dataset.p);
        if (r && Math.abs(r.produzido - v) < 1e-9) return;
        const res = UI.run(() => DB.registrarProducao(dia, i.dataset.p, v));
        if (!res) { falhou = true; i.focus(); return; }
        n++; if (res.aviso) avisos.push(res.aviso);
      });
      if (falhou) return;
      if (!n) { UI.toast('Nada mudou na produção.', 'info'); return; }
      UI.toast(`Produção salva (${n} produto(s)). Estoque de insumos atualizado.`);
      avisos.slice(0, 2).forEach(a => UI.toast(a, 'info', 6000));
      App.refresh();
    };
  }

  // ------------------------------------------------------------ sobras
  function sobras(root) {
    const ps = DB.produzidos().filter(p => DB.registroProducao(dia, p.id));
    const faltam = ps.filter(p => DB.registroProducao(dia, p.id).sobra == null).length;
    root.innerHTML = `
      <div class="alert info mb">${icon('info', 16)}<div>No fechamento, conte o que sobrou na vitrine. O sistema já mostra a <b>estimativa</b> (produzido − vendido no balcão); corrija se o número contado for diferente. Sobra reaproveitada (torrada, farinha de rosca, pudim) não entra como perda.</div></div>
      <div class="card">
        <div class="card-h"><span class="kpi-icon tone-warn">${icon('trash', 16)}</span><div style="flex:1"><h3>Sobras de ${dia === DB.hoje() ? 'hoje' : F.data(dia)}</h3><div class="sub">${faltam ? faltam + ' produto(s) sem sobra registrada' : 'Tudo registrado'}</div></div>
          <button class="btn sm" id="sb-est">${icon('sparkles', 14)} Preencher com a estimativa</button></div>
        ${ps.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Produto</th><th class="r">Produzido</th><th class="r">Vendido</th><th class="r">Estimativa</th><th style="width:120px">Sobra contada</th><th style="width:210px">O que foi feito</th></tr></thead><tbody>
          ${ps.map(p => { const r = DB.registroProducao(dia, p.id), v = DB.vendidoNoDia(p.id, dia), kg = DB.porKg(p); const est = Math.max(0, F.r3(r.produzido - v));
            return `<tr><td><b>${e(p.nome)}</b></td><td class="r">${DB.qtdTxt(p, r.produzido)}</td><td class="r">${DB.qtdTxt(p, v)}</td><td class="r muted">${DB.qtdTxt(p, est)}</td>
              <td><input class="input num" data-s="${p.id}" data-est="${est}" inputmode="decimal" value="${r.sobra != null ? F.num(r.sobra, kg ? 3 : 0) : ''}" placeholder="${F.num(est, kg ? 3 : 0)}" style="padding:6px 9px"></td>
              <td><select class="select" data-d="${p.id}" style="padding:6px 9px">${DB.DESTINOS.map(([k, l]) => `<option value="${k}" ${(r.destino || (p.categoria === 'paes' && !['p4', 'p5'].includes(p.id) ? 'reaproveitado' : 'doacao')) === k ? 'selected' : ''}>${l.split(' (')[0]}</option>`).join('')}</select></td></tr>`; }).join('')}
        </tbody></table></div>
        <div class="card-b row" style="justify-content:flex-end"><button class="btn primary" id="sb-salvar">${icon('check', 16)} Salvar sobras</button></div>`
        : UI.empty('Nenhuma produção registrada neste dia. Registre primeiro na aba "Produção do dia".', 'oven')}
      </div>`;
    const est = $('#sb-est', root);
    if (est) est.onclick = () => $$('[data-s]', root).forEach(i => { if (!i.value.trim()) i.value = i.placeholder; });
    const sv = $('#sb-salvar', root);
    if (sv) sv.onclick = () => {
      let n = 0, falhou = false;
      $$('[data-s]', root).forEach(i => {
        if (falhou || !i.value.trim()) return;
        const r = UI.run(() => DB.registrarSobra(dia, i.dataset.s, F.parseNum(i.value), $(`[data-d="${i.dataset.s}"]`, root).value));
        if (!r) { falhou = true; i.focus(); return; }
        n++;
      });
      if (falhou) return;
      if (!n) { UI.toast('Preencha as sobras (zero se vendeu tudo).', 'info'); return; }
      UI.toast(`Sobras salvas (${n} produto(s)). A sugestão de produção já usa esses números.`);
      App.refresh();
    };
  }

  // ------------------------------------------------------------ perdas (análise)
  function perdas(root) {
    const H = DB.hoje(), de = F.addDias(H, -30), ate = F.addDias(H, -1);
    const r = DB.perdas(de, ate);
    const linhas = r.lista.filter(x => x.produzido > 0);
    root.innerHTML = `
      <div class="grid g-kpi" style="margin-bottom:16px">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-red">${icon('trash', 17)}</span><div><div>Perda em ingredientes</div><div class="term">sobra doada ou jogada fora (30 dias)</div></div></div><div class="kpi-value">${F.moeda(r.perda)}</div><div class="kpi-foot">${F.num(r.pct, 1)}% do custo produzido</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-warn">${icon('banknote', 17)}</span><div><div>Venda que não aconteceu</div><div class="term">a mesma sobra a preço de balcão</div></div></div><div class="kpi-value">${F.moeda(linhas.reduce((s, x) => s + x.venda_perdida, 0))}</div><div class="kpi-foot">produzir na medida libera esse dinheiro</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('repeat', 17)}</span><div><div>Reaproveitado</div><div class="term">torrada, farinha de rosca, pudim</div></div></div><div class="kpi-value">${F.moeda(r.reaproveitado || 0)}</div><div class="kpi-foot">não conta como perda</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('gift', 17)}</span><div><div>Doado</div><div class="term">custo dos ingredientes doados</div></div></div><div class="kpi-value">${F.moeda(r.doacao || 0)}</div><div class="kpi-foot">descarte: ${F.moeda(r.descarte || 0)}</div></div>
      </div>
      <div class="card"><div class="card-h"><span class="kpi-icon tone-red">${icon('chart', 16)}</span><div style="flex:1"><h3>Sobras por produto</h3><div class="sub">Últimos 30 dias, da maior perda para a menor · pior dia = dia da semana em que mais sobra</div></div>
        <button class="btn sm" id="pe-csv">${icon('download', 14)} Planilha</button></div>
        <div class="table-wrap"><table class="t"><thead><tr><th>Produto</th><th class="r">Produzido</th><th class="r">Sobrou</th><th class="r">% sobra</th><th>Pior dia</th><th class="r">Perda (custo)</th><th class="r">Venda perdida</th></tr></thead><tbody>
          ${linhas.map(x => { const pd = DB.sobraPorDiaSemana(x.p.id).sort((a, b) => b.pct - a.pct)[0]; return `<tr>
            <td><b>${e(x.p.nome)}</b></td><td class="r">${DB.qtdTxt(x.p, F.r3(x.produzido))}</td><td class="r">${DB.qtdTxt(x.p, F.r3(x.sobra))}</td>
            <td class="r"><span class="sobra-pill ${x.pct > 15 ? 'tone-red' : x.pct > 8 ? 'tone-warn' : 'tone-green'}">${F.num(x.pct, 1)}%</span></td>
            <td>${pd ? `${F.DIAS_LONGOS[pd.dow]} <span class="muted small">(${F.num(pd.pct, 0)}%)</span>` : '—'}</td>
            <td class="r strong">${F.moeda(x.perda)}</td><td class="r muted">${F.moeda(x.venda_perdida)}</td></tr>`; }).join('')}
        </tbody></table></div></div>
      ${r.dias_sem_registro ? `<div class="alert warn mt">${icon('alert', 16)}<div>${r.dias_sem_registro} registro(s) de produção sem sobra anotada no período. Sem a sobra, esses dias ficam fora da conta.</div></div>` : ''}`;
    $('#pe-csv', root).onclick = () => UI.exportCSV('sobras-30-dias', [
      { label: 'Produto', get: x => x.p.nome }, { label: 'Unidade', get: x => x.p.unidade }, { label: 'Produzido', get: x => F.r3(x.produzido) }, { label: 'Sobrou', get: x => F.r3(x.sobra) },
      { label: '% sobra', get: x => F.r2(x.pct) }, { label: 'Perda (custo R$)', get: x => F.r2(x.perda) }, { label: 'Venda perdida (R$)', get: x => F.r2(x.venda_perdida) }
    ], linhas);
  }

  return { title: 'Produção e sobras', render };
})();
