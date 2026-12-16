// Seminovos: avaliação de compra/troca (F6), revisão (OS interna), vitrine, vendidos e histórico por IMEI
window.Pages = window.Pages || {};
Pages.seminovos = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let aba = 'vitrine', q = '';
  const GB = ['32 GB', '64 GB', '128 GB', '256 GB', '512 GB'];

  function render(root, params) {
    if (params.f) aba = params.f === 'em_revisao' ? 'revisao' : params.f;
    const adm = DB.pode('custo'), tec = DB.U.perfil === 'tecnico';
    const sn = DB.resumoSeminovos();
    const vendidosMes = DB.S.aparelhos.filter(a => a.status === 'vendido' && a.vendaId && (DB.venda(a.vendaId) || { dt: '' }).dt.slice(0, 7) === DB.hoje().slice(0, 7));
    root.innerHTML = `
      <div class="kpis ${adm ? '' : 'k3'}">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('phone2', 16)}</span>À venda</div><div class="kpi-value">${sn.aVenda}</div><div class="kpi-foot">${sn.parados.length} parado(s) há +${DB.S.cfg.alertas.aparelhoParadoDias} dias</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-warn">${icon('tool', 16)}</span>Em revisão</div><div class="kpi-value">${sn.emRevisao}</div><div class="kpi-foot">aguardando liberação</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('swap', 16)}</span>Compras · trocas no mês</div><div class="kpi-value">${sn.comprasMes} · ${sn.trocasMes}</div><div class="kpi-foot">${vendidosMes.length} vendido(s) no mês</div></div>
        ${adm ? `<div class="card kpi adm-only"><div class="kpi-top"><span class="kpi-icon tone-violet">${icon('wallet', 16)}</span>Capital investido</div><div class="kpi-value">${F.moeda(sn.investido)}</div><div class="kpi-foot">lucro previsto <b class="txt-ok">${F.moeda(sn.lucroPrevisto)}</b></div></div>` : ''}
      </div>
      <div class="page-h">
        <div class="tabs" role="tablist">${[['vitrine', 'Vitrine'], ['revisao', 'Em revisão'], ['vendidos', 'Vendidos'], ['avaliacoes', 'Avaliações']].map(([k, l]) => `<button class="tab ${aba === k ? 'on' : ''}" data-aba="${k}">${l}</button>`).join('')}</div>
        <div class="input-icon grow">${icon('search', 16)}<input class="input" id="sn-q" placeholder="Modelo, cor ou IMEI" value="${e(q)}"></div>
        ${DB.pode('avaliar') ? `<button class="btn primary" id="sn-aval">${icon('swap', 16)} Avaliar aparelho <span class="kbd-in">F6</span></button>` : ''}
        ${adm ? `<button class="btn" id="sn-forn">${icon('plus', 16)} Aparelho de fornecedor</button>` : ''}
      </div>
      <div id="sn-lista"></div>`;
    const desenhar = () => lista($('#sn-lista'), tec, adm);
    desenhar();
    $$('[data-aba]', root).forEach(b => b.onclick = () => { aba = b.dataset.aba; $$('[data-aba]', root).forEach(x => x.classList.toggle('on', x === b)); desenhar(); });
    $('#sn-q').oninput = UI.debounce(ev => { q = ev.target.value; desenhar(); }, 120);
    if ($('#sn-aval')) $('#sn-aval').onclick = () => avaliar();
    if ($('#sn-forn')) $('#sn-forn').onclick = doFornecedor;
    if (params.id) { history.replaceState(null, '', '#/seminovos'); setTimeout(() => ficha(params.id), 30); }
  }

  function lista(box, tec, adm) {
    const t = F.semAcento(q.trim()), dg = q.replace(/\D/g, '');
    const bate = a => !t || F.semAcento(DB.descAparelho(a) + ' ' + a.cor).includes(t) || (dg.length >= 4 && a.imei.includes(dg));
    if (aba === 'avaliacoes') {
      const l = DB.S.avaliacoes.filter(a => !t || F.semAcento(a.aparelho.modelo + ' ' + DB.nomeCliente(a.clienteId)).includes(t) || (dg.length >= 4 && a.aparelho.imei.includes(dg))).sort((a, b) => b.dt.localeCompare(a.dt));
      box.innerHTML = `<div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Nº</th><th>Data</th><th>Vendedor</th><th>Aparelho</th><th>Tipo</th>${tec ? '' : '<th class="r">Valor</th>'}<th>Situação</th></tr></thead><tbody>
        ${l.map(a => `<tr class="click" data-av="${a.id}"><td>${a.num}</td><td>${F.data(a.dt)}</td><td>${e(a.clienteId ? DB.nomeCliente(a.clienteId) : '—')}</td><td>${e(a.aparelho.modelo)} ${e(a.aparelho.armazenamento)}<div class="sub">IMEI ${a.aparelho.imei || '—'}</div></td><td>${UI.badge(a.tipo)}</td>${tec ? '' : `<td class="r">${F.moeda(a.valorFinal)}</td>`}<td>${UI.badge(a.status)}${a.motivoRecusa ? `<div class="sub">${e(a.motivoRecusa)}</div>` : ''}${a.tipo === 'troca' && a.status === 'aceita' ? `<div class="sub">${a.vendaId ? 'crédito usado na venda #' + (DB.venda(a.vendaId) || {}).num : '<b class="txt-warn">crédito não usado</b>'}</div>` : ''}</td></tr>`).join('') || `<tr><td colspan="7">${UI.empty('Nenhuma avaliação.')}</td></tr>`}
        </tbody></table></div></div>`;
      $$('[data-av]', box).forEach(tr => tr.onclick = () => { const a = DB.avaliacao(tr.dataset.av); if (a.aparelhoId) ficha(a.aparelhoId); else if (a.status === 'aceita' || a.status === 'recusada') UI.modal({ title: `Avaliação nº ${a.num} · ${a.aparelho.modelo}`, sub: UI.badge(a.status), body: `<p>${e(a.motivoRecusa || '')}</p><dl class="kv"><dt>Cliente</dt><dd>${e(DB.nomeCliente(a.clienteId))}</dd><dt>IMEI</dt><dd>${a.aparelho.imei || '—'}</dd><dt>Data</dt><dd>${F.dataHora(a.dt)}</dd><dt>Avaliado por</dt><dd>${e(DB.nomeUsuario(a.usuarioId))}</dd></dl>` }); });
      return;
    }
    const st = { vitrine: ['a_venda', 'reservado'], revisao: ['em_revisao'], vendidos: ['vendido'] }[aba];
    const l = DB.S.aparelhos.filter(a => st.includes(a.status) && bate(a)).sort((a, b) => aba === 'vendidos' ? ((DB.venda(b.vendaId) || {}).dt || '').localeCompare((DB.venda(a.vendaId) || {}).dt || '') : DB.diasNaLoja(b) - DB.diasNaLoja(a));
    box.innerHTML = `<div class="card"><div class="table-wrap"><table class="t"><thead><tr><th>Aparelho</th><th class="hide-sm">IMEI</th><th class="hide-sm">Bateria · condição</th><th class="r">${aba === 'vendidos' ? 'Vendido em' : 'Dias'}</th>${tec ? '' : '<th class="r">Preço</th>'}${adm ? '<th class="r">Custo total</th><th class="r">Margem</th>' : ''}<th>Situação</th></tr></thead><tbody>
      ${l.map(a => { const ct = DB.custoTotalAparelho(a), v = a.vendaId && DB.venda(a.vendaId), pr = v ? (v.itens.find(x => x.ref === a.id) || {}) : null, pv = pr ? pr.preco - pr.desconto : a.preco, parado = a.status === 'a_venda' && DB.diasAVenda(a) > DB.S.cfg.alertas.aparelhoParadoDias;
        return `<tr class="click" data-ap="${a.id}"><td><b>${e(DB.descAparelho(a))}</b><div class="sub">${e(a.cor)} · ${a.origem === 'fornecedor' ? 'fornecedor' : a.origem === 'troca' ? 'troca' : 'compra'}</div></td><td class="hide-sm mono small">${a.imei}</td><td class="hide-sm">${a.bateriaSaude || '—'}% · ${e(a.condicao)}</td>
        <td class="r ${parado ? 'txt-danger strong' : ''}">${aba === 'vendidos' ? (v ? F.data(v.dt) : '—') : (a.status === 'a_venda' ? DB.diasAVenda(a) : DB.diasNaLoja(a)) + (parado ? ' ⚠' : '')}</td>
        ${tec ? '' : `<td class="r strong">${pv ? F.moeda(pv) : '<span class="muted">definir</span>'}</td>`}${adm ? `<td class="r muted">${F.moeda(ct)}</td><td class="r ${pv && (pv - ct) / pv < .15 ? 'txt-danger' : 'txt-ok'}">${pv ? F.pct((pv - ct) / pv * 100) : '—'}</td>` : ''}<td>${UI.badge(a.status)}</td></tr>`; }).join('') || `<tr><td colspan="8">${UI.empty('Nenhum aparelho aqui.', 'phone2')}</td></tr>`}
      </tbody></table></div></div>`;
    $$('[data-ap]', box).forEach(tr => tr.onclick = () => ficha(tr.dataset.ap));
  }

  // ------------------------------------------------------------ ficha do aparelho (histórico completo pelo IMEI)
  function ficha(id) {
    const a = DB.aparelho(id); if (!a) return;
    UI.fecharTodos();
    const adm = DB.pode('custo'), tec = DB.U.perfil === 'tecnico';
    const v = a.vendaId && DB.venda(a.vendaId);
    const av = a.origemRef && DB.avaliacao(a.origemRef);
    const osHist = DB.historicoIMEI(a.imei);
    const internaAberta = osHist.find(o => o.interna && DB.OS_ABERTAS.includes(o.status));
    const ct = DB.custoTotalAparelho(a);
    const tl = a.historico.slice().reverse().map(h => `<div class="tl-i"><b>${e(tec ? h.txt.replace(/R\$\s?[\d.,]+/g, '•••') : h.txt)}</b><span>${F.dataHora(h.dt)}</span></div>`).join('');
    const m = UI.modal({ title: `${DB.descAparelho(a)} · ${a.cor}`, sub: `${UI.badge(a.status)} IMEI <span class="mono">${F.imei(a.imei)}</span> · ${DB.diasNaLoja(a)} dia(s) na loja`, size: 'xwide',
      body: `<div class="os-acts mb">
          ${a.status === 'em_revisao' && !internaAberta ? `<button class="btn" data-a="interna">${icon('tool', 15)} Abrir OS interna</button>` : ''}
          ${internaAberta ? `<button class="btn" data-os="${internaAberta.id}">${icon('tool', 15)} OS interna #${internaAberta.num} · ${DB.OS_ST[internaAberta.status]}</button>` : ''}
          ${a.status === 'em_revisao' && !tec ? `<button class="btn primary" data-a="venda">${icon('tag', 15)} Colocar à venda</button>` : ''}
          ${a.status === 'a_venda' && !tec ? `<button class="btn" data-a="preco">${icon('edit', 15)} Alterar preço</button>${DB.pode('vender') ? `<button class="btn primary" data-a="vender">${icon('cart', 15)} Vender</button>` : ''}` : ''}
          ${v ? `<button class="btn" data-a="verVenda">${icon('receipt', 15)} Venda nº ${v.num}</button>` : ''}
          ${av && av.status === 'aceita' && !tec ? `<button class="btn ghost" data-a="termo">${icon('printer', 15)} Termo de ${av.tipo}</button>` : ''}
          ${a.status === 'vendido' && a.garantiaAte >= DB.hoje() ? `<button class="btn ghost" data-a="garantia">${icon('shield', 15)} OS em garantia</button>` : ''}
        </div>
        <div class="grid g-main">
          <div class="col" style="gap:14px">
            <div class="card pad"><dl class="kv">
              <dt>Aparelho</dt><dd>${e(DB.descAparelho(a))} · ${e(a.cor)}</dd>
              <dt>IMEI</dt><dd class="mono">${F.imei(a.imei)}${a.imei2 ? ' · ' + F.imei(a.imei2) : ''}</dd>
              <dt>Bateria · condição</dt><dd>${a.bateriaSaude || '—'}% · ${e(a.condicao)}</dd>
              <dt>Origem</dt><dd>${a.origem === 'fornecedor' ? 'Fornecedor ' + e((DB.fornecedor(a.fornecedorId) || {}).nome || '') : `${a.origem === 'troca' ? 'Troca' : 'Compra'} de ${e(DB.nomeCliente(a.clienteOrigemId))}`} · entrada ${F.data(a.entrada)}</dd>
              ${!tec && a.preco ? `<dt>Preço de venda</dt><dd><b>${F.moeda(a.preco)}</b>${a.aVendaEm ? ` · à venda há ${DB.diasAVenda(a)} dia(s)` : ''}</dd>` : ''}
              ${adm ? `<dt>Custo total</dt><dd class="adm-only">${F.moeda(ct)} <span class="muted">(${F.moeda(a.custo)} aquisição + ${F.moeda(a.custoRevisao || 0)} revisão)</span></dd>
                <dt>Margem</dt><dd class="adm-only">${a.preco ? `<b class="${(a.preco - ct) / a.preco < .15 ? 'txt-danger' : 'txt-ok'}">${F.moeda(a.preco - ct)} · ${F.pct((a.preco - ct) / a.preco * 100)}</b> · preço mínimo ${F.moeda(a.precoMinimo)}` : '—'}</dd>` : ''}
              ${v ? `<dt>Vendido</dt><dd>${F.data(v.dt)} para ${e(DB.nomeCliente(v.clienteId))} · garantia até <b>${F.data(a.garantiaAte)}</b></dd>` : ''}
              ${a.obs ? `<dt>Observações</dt><dd>${e(a.obs)}</dd>` : ''}
            </dl></div>
            ${Object.keys(a.checklist.itens || {}).length ? `<div class="card pad"><div class="sec-t" style="margin-top:0">Checklist da avaliação</div><div class="ck-grid">${Object.entries(a.checklist.itens).map(([k, s]) => `<span class="small">${s === 'ok' ? `<span class="txt-ok">${icon('check', 12)}</span>` : s === 'defeito' ? `<span class="txt-danger">${icon('x', 12)}</span>` : '<span class="muted">–</span>'} ${e(k)}</span>`).join('')}</div></div>` : ''}
            <div class="card"><div class="card-h"><h3>Ordens de serviço deste IMEI</h3></div><div class="list mt-s">${osHist.map(o => `<div class="li click" data-os="${o.id}"><span class="li-ico ${o.interna ? 'tone-gray' : 'tone-blue'}">${icon('tool', 15)}</span><div class="li-main"><b>OS #${o.num} · ${o.interna ? 'revisão interna' : e(DB.nomeCliente(o.clienteId))}</b><span>${F.data(o.dt)} · ${e(o.defeitos.join(', ') || o.defeitoRelatado)}</span></div>${UI.badge(o.status)}</div>`).join('') || UI.empty('Nenhuma OS com esse IMEI.', 'tool')}</div></div>
          </div>
          <div class="card pad"><div class="sec-t" style="margin-top:0">Linha do tempo</div><div class="timeline">${tl}</div></div>
        </div>` });
    $$('[data-os]', m.el).forEach(x => x.onclick = () => Pages.assistencia.ficha(x.dataset.os));
    $$('[data-a]', m.el).forEach(b => b.onclick = () => {
      const k = b.dataset.a;
      if (k === 'interna') { m.close(); Pages.assistencia.nova({ aparelhoId: a.id }); }
      else if (k === 'venda' || k === 'preco') precificar(a);
      else if (k === 'vender') { m.close(); App.go('vender', { ap: a.id }); }
      else if (k === 'verVenda') Pages.vender.verVenda(v.id);
      else if (k === 'termo') Print.abrir(`Termo de ${av.tipo} nº ${av.num}`, Print.termoAvaliacao(av));
      else if (k === 'garantia') { m.close(); Pages.assistencia.nova({ imei: a.imei }); }
    });
  }
  function precificar(a) {
    const adm = DB.pode('custo'), ct = DB.custoTotalAparelho(a);
    const sug = DB.sugerirValor(a, {});
    const fields = [{ name: 'preco', label: 'Preço de venda', type: 'money', value: a.preco || (sug ? Math.round(sug.base / 10) * 10 : ''), autofocus: true, hint: adm ? `Custo total ${F.moeda(ct)}${sug ? ` · referência de mercado ${F.moeda(sug.base)}` : ''}` : (sug ? `Referência: ${F.moeda(sug.base)}` : '') }];
    if (adm) fields.push({ name: 'precoMinimo', label: 'Preço mínimo (só o ADM vê)', type: 'money', value: a.precoMinimo || '' });
    fields.push({ name: 'condicao', label: 'Condição', type: 'select', options: DB.CONDICOES, value: a.condicao }, { name: 'bateriaSaude', label: 'Saúde da bateria (%)', type: 'number', value: a.bateriaSaude || '' }, { name: 'obs', label: 'Observações para o cliente', type: 'textarea', value: a.obs, span: true });
    UI.form({ title: a.status === 'em_revisao' ? 'Colocar à venda' : 'Alterar preço', sub: DB.descAparelho(a) + ' · ' + a.cor, fields,
      onSubmit: d => { const r = UI.run(() => DB.colocarAVenda(a.id, { preco: d.preco, precoMinimo: d.precoMinimo, condicao: d.condicao, bateriaSaude: d.bateriaSaude, obs: d.obs }), a.status === 'em_revisao' ? 'Aparelho na vitrine!' : 'Preço atualizado.'); if (r) { App.refresh(); setTimeout(() => ficha(a.id), 20); } return r; } });
  }
  function doFornecedor() {
    const dl = UI.datalistModelos();
    UI.form({ title: 'Aparelho de fornecedor', sub: 'Lacrado ou seminovo comprado de distribuidor', cols: 3,
      fields: [{ name: 'modelo', label: 'Modelo', list: dl, autofocus: true }, { name: 'armazenamento', label: 'Armazenamento', type: 'select', options: GB, value: '128 GB' }, { name: 'cor', label: 'Cor' },
        { name: 'imei', label: 'IMEI (15 dígitos)' }, { name: 'fornecedorId', label: 'Fornecedor', type: 'select', options: DB.S.fornecedores.map(f => [f.id, f.nome]) }, { name: 'condicao', label: 'Condição', type: 'select', options: ['Lacrado'].concat(DB.CONDICOES), value: 'Lacrado' },
        { name: 'custo', label: 'Custo', type: 'money' }, { name: 'preco', label: 'Preço de venda', type: 'money', hint: 'Vazio = fica em revisão' }, { name: 'bateriaSaude', label: 'Bateria (%)', type: 'number', value: 100 }],
      onSubmit: d => { const r = UI.run(() => DB.salvarAparelho(Object.assign(d, { preco: isNaN(d.preco) ? 0 : d.preco })), 'Aparelho cadastrado.'); if (r) App.refresh(); return r; } });
  }

  // ------------------------------------------------------------ avaliação (F6): compra ou troca
  function avaliar(opts = {}) {
    if (!DB.pode('avaliar')) { UI.toast('A avaliação de compra é feita no balcão. Veja os aparelhos em revisão.', 'info'); App.go('seminovos', { f: 'em_revisao' }); return; }
    const dl = UI.datalistModelos();
    let tipo = opts.troca ? 'troca' : 'compra', cli = opts.clienteId ? { id: opts.clienteId } : null, doc = [];
    const m = UI.modal({ title: opts.troca ? 'Receber aparelho na troca' : 'Avaliar aparelho (compra ou troca)', sub: 'Checklist completo antes de aceitar. <span class="hide-touch">Ctrl+Enter aceita.</span>', size: 'xwide',
      body: `
        ${opts.troca ? '' : `<div class="seg mb" role="tablist"><button class="${tipo === 'compra' ? 'on' : ''}" data-tipo="compra">${icon('banknote', 15)} Compra (loja paga)</button><button class="${tipo === 'troca' ? 'on' : ''}" data-tipo="troca">${icon('swap', 15)} Troca (vira crédito)</button></div>`}
        <div class="form-sec"><h4>${icon('user', 16)} Quem está vendendo <span class="muted xs">(CPF obrigatório)</span></h4><div id="av-cli"></div></div>
        <div class="form-sec"><h4>${icon('phone2', 16)} Aparelho</h4>
          <div class="form-grid" style="grid-template-columns:1.4fr 1fr 1fr 1.3fr 1.3fr">
            <div class="field"><label>Modelo</label><input class="input" name="modelo" list="${dl}" placeholder="Ex.: iPhone 12"></div>
            <div class="field"><label>Armazenamento</label><select class="select" name="armazenamento">${GB.map(g => `<option ${g === '128 GB' ? 'selected' : ''}>${g}</option>`).join('')}</select></div>
            <div class="field"><label>Cor</label><input class="input" name="cor"></div>
            <div class="field"><label>IMEI 1</label><input class="input mono" name="imei" inputmode="numeric" maxlength="17" placeholder="*#06#"></div>
            <div class="field"><label>IMEI 2 (opcional)</label><input class="input mono" name="imei2" inputmode="numeric" maxlength="17"></div>
          </div><div id="av-imei" class="imei-hist"></div></div>
        <div class="form-sec"><h4>${icon('shield', 16)} Segurança (obrigatório)</h4>
          <div class="col" style="gap:8px">
            <label class="check"><input type="checkbox" name="imeiConferido"> IMEI conferido no *#06# e igual ao da caixa / nota</label>
            <label class="check"><input type="checkbox" name="semRestricao"> Consultei o IMEI: sem restrição, bloqueio ou queixa de roubo</label>
            <label class="check"><input type="checkbox" name="contaDesvinculada"> iCloud / conta Google desvinculada na frente do cliente</label>
          </div><div id="av-bloq" class="mt-s"></div></div>
        <div class="grid g-main" style="gap:12px">
          <div class="form-sec" style="margin:0"><h4>${icon('check', 16)} Checklist de funcionamento</h4>${UI.checklist3(DB.CHECK_AVAL, {}, 'av')}
            <div class="form-grid g3 mt"><div class="field"><label>Saúde da bateria (%)</label><input class="input num" name="bateria" inputmode="numeric" placeholder="Ex.: 86"></div>
              <div class="field"><label>Condição</label><select class="select" name="condicao">${DB.CONDICOES.map(c => `<option ${c === 'Bom' ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
              <div class="field"><label>&nbsp;</label><label class="check"><input type="checkbox" name="caixa"> Tem caixa / nota</label></div></div></div>
          <div class="col" style="gap:12px">
            <div class="sug-box" id="av-sug"></div>
            <div class="form-sec" style="margin:0"><h4>${icon('wallet', 16)} Valor</h4>
              <div class="form-grid"><div class="field"><label>Valor ofertado</label><input class="input num" name="valor" inputmode="decimal" placeholder="0,00"></div>
              <div class="field" id="av-pg"><label>Pagamento</label><select class="select" name="pagamento"><option value="pix">Pix</option><option value="dinheiro">Dinheiro (sai do caixa)</option></select></div></div></div>
            <div class="form-sec" style="margin:0"><h4>${icon('camera', 16)} Foto do documento</h4><div id="av-doc"></div></div>
          </div>
        </div>`,
      footer: `<button class="btn danger" data-recusar>${icon('x', 15)} Recusar</button><span class="left"></span><button class="btn" data-close>Cancelar</button><button class="btn primary" data-submit>${icon('check', 16)} Aceitar e gerar termo</button>` });
    const f = n => $(`[name="${n}"]`, m.el);
    UI.clientePicker($('#av-cli', m.el), { id: cli && cli.id, exigeCpf: true, onChange: v => { cli = v; } });
    UI.fotos($('#av-doc', m.el), { max: 1, rotulo: 'Foto do RG/CNH', onChange: v => { doc = v; } });
    UI.ligarChecklist3(m.el);
    const ck = () => ({ itens: UI.lerChecklist3(m.el), bateria: F.parseNum(f('bateria').value) || null, caixa: f('caixa').checked, imeiConferido: f('imeiConferido').checked, semRestricao: f('semRestricao').checked, contaDesvinculada: f('contaDesvinculada').checked });
    const sugerir = () => {
      const s = DB.sugerirValor({ modelo: f('modelo').value, armazenamento: f('armazenamento').value }, ck());
      $('#av-sug', m.el).innerHTML = s ? `<div class="xs muted">Sugestão de ${tipo === 'troca' ? 'crédito' : 'compra'}</div><div class="faixa">${F.moeda(s.min)} – ${F.moeda(s.max)}</div><div class="xs muted">Base: ${e(s.fonte)}${s.defeitos ? ` · ${s.defeitos} defeito(s) descontado(s)` : ''}${(ck().bateria || 100) < 80 ? ' · bateria abaixo de 80%' : ''}</div>
        <button class="btn sm mt-s" data-usar="${s.meio}">Usar ${F.moeda(s.meio)}</button>` : `<div class="xs muted">${icon('info', 13)} Informe o modelo para ver a sugestão de valor.</div>`;
      const u = $('[data-usar]', m.el); if (u) u.onclick = () => { f('valor').value = F.num(+u.dataset.usar, 2); };
    };
    const bloqueio = () => {
      const b = !f('contaDesvinculada').checked;
      $('#av-bloq', m.el).innerHTML = b ? `<div class="bloqueio">${icon('lock', 18)}<div>Bloqueado: o iCloud / conta Google precisa estar desvinculado para aceitar o aparelho. Peça ao cliente para sair da conta e apagar o aparelho.</div></div>` : '';
      $('[data-submit]', m.el).disabled = b;
    };
    const tipoUI = () => { $('#av-pg', m.el).style.display = tipo === 'compra' ? '' : 'none'; sugerir(); };
    $$('[data-tipo]', m.el).forEach(b => b.onclick = () => { tipo = b.dataset.tipo; $$('[data-tipo]', m.el).forEach(x => x.classList.toggle('on', x === b)); tipoUI(); });
    ['modelo', 'armazenamento', 'bateria', 'caixa'].forEach(n => f(n).addEventListener('change', sugerir));
    f('bateria').addEventListener('input', UI.debounce(sugerir, 200));
    m.el.addEventListener('change', ev => { if (ev.target.closest('.seg3')) sugerir(); if (ev.target.name === 'contaDesvinculada') bloqueio(); });
    f('imei').addEventListener('input', UI.debounce(() => {
      const im = f('imei').value.replace(/\D/g, ''), box = $('#av-imei', m.el);
      if (im.length < 15) { box.innerHTML = ''; return; }
      const ap = DB.buscarAparelhoIMEI(im), h = DB.historicoIMEI(im);
      box.innerHTML = ap || h.length ? `<div class="alert ${ap && ap.status !== 'vendido' ? 'err' : 'info'}">${icon('info', 15)}<div>${ap ? `Esse IMEI já passou pela loja: ${e(DB.descAparelho(ap))} · ${DB.AP_ST[ap.status]}${ap.vendaId ? ' (vendido por nós)' : ''}. ` : ''}${h.length ? `${h.length} OS com esse IMEI.` : ''}</div></div>` : `<div class="xs txt-ok">${icon('check', 12)} IMEI com 15 dígitos.</div>`;
      if (ap && !f('modelo').value) { f('modelo').value = ap.modelo; f('cor').value = ap.cor; sugerir(); }
    }, 200));
    tipoUI(); bloqueio();
    const dados = status => ({
      clienteId: cli && cli.id, cpf: cli && cli.cpf, clienteNovo: cli && cli.novo, tipo, status,
      aparelho: { modelo: f('modelo').value, armazenamento: f('armazenamento').value, cor: f('cor').value, imei: f('imei').value, imei2: f('imei2').value },
      checklist: ck(), valorFinal: F.parseNum(f('valor').value) || 0, pagamento: f('pagamento').value, condicao: f('condicao').value, docFoto: doc[0] || null
    });
    $('[data-submit]', m.el).onclick = () => {
      const av = UI.run(() => DB.salvarAvaliacao(dados('aceita')));
      if (!av) return;
      m.close();
      if (App.atual && ['seminovos', 'painel'].includes(App.atual.id)) App.refresh();
      if (opts.onAceita) { opts.onAceita(av); UI.toast(`Crédito de troca de ${F.moeda(av.valorFinal)} aplicado na venda.`, 'info'); Print.abrir(`Termo de troca nº ${av.num}`, Print.termoAvaliacao(av)); return; }
      const s = UI.modal({ title: `${av.tipo === 'troca' ? 'Troca' : 'Compra'} aceita · nº ${av.num}`, size: 'sm',
        body: `<div class="sucesso"><div class="success-ring">${icon('check', 34)}</div><h3>${F.moeda(av.valorFinal)}</h3><p class="muted small">${e(av.aparelho.modelo)} ${e(av.aparelho.armazenamento)} entrou como <b>Em revisão</b>.${av.tipo === 'troca' ? '<br>O crédito fica disponível no PDV (Vender → "Usar crédito de troca").' : av.pagamento === 'dinheiro' ? '<br>O valor saiu do caixa como compra de seminovo.' : ''}</p></div>`,
        footer: `<button class="btn" data-t>${icon('printer', 15)} Termo</button><button class="btn" data-os>${icon('tool', 15)} Abrir OS interna</button>${av.tipo === 'troca' && DB.pode('vender') ? `<button class="btn primary" data-pdv>${icon('cart', 15)} Usar no PDV</button>` : `<button class="btn primary" data-ver>Ver aparelho</button>`}` });
      $('[data-t]', s.el).onclick = () => Print.abrir(`Termo nº ${av.num}`, Print.termoAvaliacao(av));
      $('[data-os]', s.el).onclick = () => { s.close(); Pages.assistencia.nova({ aparelhoId: av.aparelhoId }); };
      const pdv = $('[data-pdv]', s.el); if (pdv) pdv.onclick = () => { s.close(); App.go('vender', { troca: av.id }); };
      const ver = $('[data-ver]', s.el); if (ver) ver.onclick = () => ficha(av.aparelhoId);
    };
    $('[data-recusar]', m.el).onclick = () => {
      const bloqueado = !f('contaDesvinculada').checked;
      UI.form({ title: 'Recusar aparelho', cols: 1, danger: true, submit: 'Registrar recusa',
        fields: [{ name: 'motivo', label: 'Motivo', type: 'textarea', value: bloqueado ? 'Conta iCloud / Google vinculada' : !f('semRestricao').checked ? 'IMEI com restrição' : '' }],
        onSubmit: d => { const r = UI.run(() => DB.salvarAvaliacao(Object.assign(dados('recusada'), { motivoRecusa: d.motivo })), 'Avaliação registrada como recusada.'); if (r) { m.close(); if (App.atual && App.atual.id === 'seminovos') App.refresh(); } return r; } });
    };
  }

  return { title: 'Seminovos', render, ficha, avaliar };
})();
