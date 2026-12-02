window.Pages = window.Pages || {};
Pages.financeiro = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let mes = null;
  const CATS = ['Aluguel', 'Contas', 'Produtos', 'Insumos', 'Serviços', 'Marketing', 'Manutenção', 'Impostos', 'Outros'];

  function resumo(de, ate) {
    const fat = DB.faturamento(de, ate);
    let cmv = 0, comissoes = 0;
    DB.S.comandas.forEach(c => {
      if (c.status !== 'finalizada' || c.data < de || c.data > ate) return;
      c.itens.forEach(i => { comissoes += i.comissao_valor || 0; if (i.tipo === 'produto') cmv += (i.custo || 0) * i.qtd; });
    });
    const despesas = DB.S.despesas.filter(d => d.data >= de && d.data <= ate);
    const totDesp = despesas.reduce((s, d) => s + d.valor, 0);
    const porForma = Object.assign({}, fat.por_forma);
    DB.S.mensalidades.forEach(m => { if (m.pago_em && m.pago_em >= de && m.pago_em <= ate) porForma[m.forma] = (porForma[m.forma] || 0) + m.valor; });
    const receita = fat.total + fat.clube;
    const lucro = receita - comissoes - cmv - totDesp;
    return { fat, cmv, comissoes, despesas, totDesp, porForma, receita, lucro, margem: receita ? lucro / receita * 100 : 0 };
  }

  function render(root, params, opts) {
    const H = DB.hoje();
    if (!(opts && opts.refresh) || !mes) mes = H.slice(0, 7);
    const de = mes + '-01', fimMes = F.addDias(F.addMeses(de, 1), -1), ate = fimMes > H ? H : fimMes;
    const r = resumo(de, ate);
    const ant = (() => { const d0 = F.addMeses(de, -1); const dias = F.diasEntre(de, ate); return resumo(d0, F.addDias(d0, dias)); })();
    const formas = Object.keys(F.FORMAS).filter(f => r.porForma[f]);
    const varRec = ant.receita ? (r.receita - ant.receita) / ant.receita * 100 : null;
    const linha = (l, v, sub, neg, bold) => `<tr><td>${bold ? `<b>${l}</b>` : l}${sub ? `<div class="sub">${sub}</div>` : ''}</td><td class="r ${bold ? 'strong' : ''} ${neg ? 'trend-down' : ''}">${neg ? '− ' : ''}${F.moeda(v)}</td></tr>`;

    root.innerHTML = `
      <div class="toolbar">
        <div class="ag-date">
          <button class="icon-btn" data-m="-1" aria-label="Mês anterior">${icon('chevronDown', 18).replace('<svg', '<svg style="transform:rotate(90deg)"')}</button>
          <div class="lbl">${F.mesAno(de)}</div>
          <button class="icon-btn" data-m="1" aria-label="Próximo mês" ${mes >= H.slice(0, 7) ? 'disabled' : ''}>${icon('chevronDown', 18).replace('<svg', '<svg style="transform:rotate(-90deg)"')}</button>
        </div>
        <div class="grow"></div>
        <button class="btn" id="fn-csv">${icon('download', 16)} Exportar resumo</button>
        <button class="btn primary" id="fn-desp">${icon('plus', 16)} Lançar despesa</button>
      </div>
      <div class="grid g-kpi fixed" style="--cols:4">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('trendUp', 17)}</span><div><div>Receita</div><div class="term">tudo o que entrou no mês</div></div></div><div class="kpi-value">${F.moeda(r.receita)}</div>
          <div class="kpi-foot">${varRec == null ? '' : `<span class="${varRec >= 0 ? 'trend-up' : 'trend-down'}">${varRec >= 0 ? '▲' : '▼'} ${F.num(Math.abs(varRec), 0)}%</span> vs. mesmo período do mês anterior`}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-red">${icon('trendDown', 17)}</span><div><div>Saídas</div><div class="term">comissões + despesas + custo dos produtos</div></div></div><div class="kpi-value">${F.moeda(r.comissoes + r.totDesp + r.cmv)}</div><div class="kpi-foot">${r.despesas.length} despesa(s) lançada(s)</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-lime">${icon('wallet', 17)}</span><div><div>Lucro estimado</div><div class="term">o que sobra para o dono</div></div></div><div class="kpi-value ${r.lucro < 0 ? 'trend-down' : ''}">${F.moeda(r.lucro)}</div><div class="kpi-foot">antes de impostos e pró-labore</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('percent', 17)}</span><div><div>Margem</div><div class="term">de cada R$ 100 que entram, quanto sobra</div></div></div><div class="kpi-value">${F.num(r.margem, 0)}%</div><div class="kpi-foot">ticket médio ${F.moeda(r.fat.ticket)}</div></div>
      </div>

      <div class="grid g-main mt">
        <div class="card">
          <div class="card-h"><div style="flex:1"><h3>Resultado do mês (DRE simplificada)</h3><div class="sub">DRE: o resumo de quanto entrou, quanto saiu e quanto sobrou</div></div></div>
          <div class="table-wrap" style="margin-top:12px"><table class="t"><tbody>
            ${linha('Serviços', r.fat.servicos, `${r.fat.atendimentos} atendimentos`)}
            ${linha('Produtos', r.fat.produtos, `${r.fat.com_produto} atendimento(s) com produto`)}
            ${linha('Clube de assinatura', r.fat.clube, 'mensalidades recebidas')}
            ${linha('Receita total', r.receita, '', false, true)}
            ${linha('Comissões da equipe', r.comissoes, '', true)}
            ${linha('Custo dos produtos vendidos', r.cmv, 'CMV: quanto custaram os produtos que saíram', true)}
            ${linha('Despesas', r.totDesp, '', true)}
            <tr><td><b>Lucro estimado</b></td><td class="r" style="font-size:17px"><b class="${r.lucro < 0 ? 'trend-down' : 'trend-up'}">${F.moeda(r.lucro)}</b></td></tr>
          </tbody></table></div>
        </div>
        <div class="card">
          <div class="card-h"><div style="flex:1"><h3>Como os clientes pagaram</h3><div class="sub">Atendimentos + mensalidades</div></div></div>
          <div class="card-b">${formas.length ? `<div class="row" style="gap:18px;align-items:center">${UI.donut(formas.map(f => ({ label: F.forma(f), value: r.porForma[f], color: UI.FORMA_COR[f] })), { size: 140, thick: 20, center: F.moedaCurta(r.receita) })}
            <div class="col" style="gap:8px;flex:1">${formas.map(f => `<div class="row between small"><span><span class="dot-c" style="background:${UI.FORMA_COR[f]};margin-right:6px"></span>${F.forma(f)}</span><b>${F.moeda(r.porForma[f])} <span class="muted">${F.num(r.porForma[f] / r.receita * 100, 0)}%</span></b></div>`).join('')}</div></div>` : UI.empty('Sem recebimentos no mês.', 'wallet')}</div>
        </div>
      </div>

      <div class="card mt">
        <div class="card-h"><div style="flex:1"><h3>Despesas do mês</h3><div class="sub">Aluguel, contas, reposição de produtos...</div></div></div>
        <div class="table-wrap" style="margin-top:12px"><table class="t"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th class="r">Valor</th><th></th></tr></thead><tbody>
          ${r.despesas.sort((a, b) => b.data.localeCompare(a.data)).map(d => `<tr><td>${F.data(d.data)}</td><td>${e(d.descricao)}</td><td>${e(d.categoria)}</td><td class="r strong">${F.moeda(d.valor)}</td>
            <td class="r"><button class="icon-btn" style="width:30px;height:30px;box-shadow:none" data-del="${d.id}" aria-label="Excluir despesa">${icon('trash', 15)}</button></td></tr>`).join('') || `<tr><td colspan="5">${UI.empty('Nenhuma despesa lançada.')}</td></tr>`}
        </tbody>${r.despesas.length ? `<tfoot><tr><td colspan="3">Total</td><td class="r">${F.moeda(r.totDesp)}</td><td></td></tr></tfoot>` : ''}</table></div>
      </div>`;

    $$('[data-m]', root).forEach(b => b.onclick = () => { mes = F.addMeses(de, +b.dataset.m).slice(0, 7); App.refresh(); });
    $('#fn-desp', root).onclick = () => UI.form({
      title: 'Lançar despesa', fields: [
        { name: 'descricao', label: 'Descrição', span: true, placeholder: 'Ex.: Conta de luz' },
        { name: 'categoria', label: 'Categoria', type: 'select', options: CATS },
        { name: 'valor', label: 'Valor (R$)', type: 'money' },
        { name: 'data', label: 'Data', type: 'date', value: ate }
      ],
      onSubmit: d => { const ok = UI.run(() => DB.lancarDespesa(d), 'Despesa lançada.'); if (ok) App.refresh(); return ok; }
    });
    $$('[data-del]', root).forEach(b => b.onclick = async () => {
      if (await UI.confirmar('Excluir esta despesa?', { title: 'Excluir despesa', ok: 'Excluir', danger: true }) && UI.run(() => DB.excluirDespesa(b.dataset.del), 'Despesa excluída.')) App.refresh();
    });
    $('#fn-csv', root).onclick = () => UI.exportCSV('resultado-' + mes, [{ label: 'Linha', get: x => x[0] }, { label: 'Valor', get: x => F.r2(x[1]) }], [
      ['Serviços', r.fat.servicos], ['Produtos', r.fat.produtos], ['Clube', r.fat.clube], ['Receita total', r.receita],
      ['Comissões', -r.comissoes], ['Custo dos produtos', -r.cmv], ['Despesas', -r.totDesp], ['Lucro estimado', r.lucro]
    ].concat(r.despesas.map(d => ['Despesa: ' + d.descricao + ' (' + F.data(d.data) + ')', -d.valor])));
  }

  return { title: 'Financeiro', render };
})();
