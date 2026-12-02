window.Pages = window.Pages || {};
// Resultado do mês (DRE simplificada), formas de pagamento e despesas
Pages.financeiro = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let mes = null;
  const CATS = ['Aluguel', 'Pessoal', 'Contas', 'Insumos', 'Serviços', 'Manutenção', 'Marketing', 'Impostos', 'Outros'];

  function resumo(de, ate) {
    const fat = DB.faturamento(de, ate);
    const perdas = DB.perdas(de, ate);
    const despesas = DB.S.despesas.filter(d => d.data >= de && d.data <= ate);
    // compra de insumos vira estoque; no resultado entra o custo do que foi usado (CMV) e as perdas
    const operacionais = despesas.filter(d => d.categoria !== 'Insumos');
    const compras = despesas.filter(d => d.categoria === 'Insumos').reduce((s, d) => s + d.valor, 0);
    const totOp = operacionais.reduce((s, d) => s + d.valor, 0);
    const lucro = fat.total - fat.cmv - perdas.perda - totOp;
    return { fat, perdas, despesas, operacionais, compras, totOp, lucro, margem: fat.total ? lucro / fat.total * 100 : 0 };
  }

  function render(root, params, opts) {
    const H = DB.hoje();
    if (!(opts && opts.refresh) || !mes) mes = H.slice(0, 7);
    const de = mes + '-01', fimMes = F.addDias(F.addMeses(de, 1), -1), ate = fimMes > H ? H : fimMes;
    const r = resumo(de, ate);
    const ant = (() => { const d0 = F.addMeses(de, -1); const dias = F.diasEntre(de, ate); return resumo(d0, F.addDias(d0, dias)); })();
    const formas = Object.keys(F.FORMAS).filter(f => r.fat.formas[f]);
    const varRec = ant.fat.total && DB.temHistorico(F.addMeses(de, -1)) ? (r.fat.total - ant.fat.total) / ant.fat.total * 100 : null;
    const linha = (l, v, sub, neg, bold) => `<tr><td>${bold ? `<b>${l}</b>` : l}${sub ? `<div class="sub">${sub}</div>` : ''}</td><td class="r ${bold ? 'strong' : ''} ${neg ? 'trend-down' : ''}">${neg ? '− ' : ''}${F.moeda(v)}</td></tr>`;
    const cats = DB.CATEGORIAS.filter(([k]) => r.fat.por_cat[k]);
    const sinais = r.fat.total - Object.values(r.fat.por_cat).reduce((s, v) => s + v, 0);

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
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('trendUp', 17)}</span><div><div>Faturamento</div><div class="term">todas as vendas do mês (inclui fiado)</div></div></div><div class="kpi-value">${F.moeda(r.fat.total)}</div>
          <div class="kpi-foot">${varRec == null ? '' : `<span class="${varRec >= 0 ? 'trend-up' : 'trend-down'}">${varRec >= 0 ? '▲' : '▼'} ${F.num(Math.abs(varRec), 0)}%</span> vs. mesmo período do mês anterior`}</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-violet">${icon('package', 17)}</span><div><div>CMV + perdas</div><div class="term">ingredientes e mercadorias que saíram</div></div></div><div class="kpi-value">${F.moeda(r.fat.cmv + r.perdas.perda)}</div><div class="kpi-foot">${F.num((r.fat.cmv + r.perdas.perda) / (r.fat.total || 1) * 100, 0)}% do faturamento</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-lime">${icon('wallet', 17)}</span><div><div>Lucro estimado</div><div class="term">o que sobra para o dono</div></div></div><div class="kpi-value ${r.lucro < 0 ? 'trend-down' : ''}">${F.moeda(r.lucro)}</div><div class="kpi-foot">antes de impostos e pró-labore</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-blue">${icon('percent', 17)}</span><div><div>Margem líquida</div><div class="term">de cada R$ 100 vendidos, quanto sobra</div></div></div><div class="kpi-value">${F.num(r.margem, 0)}%</div><div class="kpi-foot">ticket médio ${F.moeda(r.fat.ticket)}</div></div>
      </div>

      <div class="grid g-main mt">
        <div class="card">
          <div class="card-h"><div style="flex:1"><h3>Resultado do mês (DRE simplificada)</h3><div class="sub">DRE: o resumo de quanto entrou, quanto saiu e quanto sobrou</div></div></div>
          <div class="table-wrap" style="margin-top:12px"><table class="t"><tbody>
            ${cats.map(([k, l]) => linha(l, r.fat.por_cat[k])).join('')}
            ${sinais > 0.5 ? linha('Sinais de encomendas', sinais, 'o restante entra na entrega') : ''}
            ${linha('Faturamento', r.fat.total, `${F.num(r.fat.vendas, 0)} vendas${r.fat.formas.fiado ? ` · ${F.moeda(r.fat.formas.fiado)} vendidos fiado` : ''}`, false, true)}
            ${linha('Ingredientes e mercadorias vendidas', r.fat.cmv, 'CMV: custo do que foi vendido, pela ficha técnica', true)}
            ${linha('Perdas com sobras', r.perdas.perda, 'ingredientes do que foi doado ou jogado fora', true)}
            ${linha('Despesas', r.totOp, 'aluguel, folha, contas, serviços', true)}
            <tr><td><b>Lucro estimado</b></td><td class="r" style="font-size:17px"><b class="${r.lucro < 0 ? 'trend-down' : 'trend-up'}">${F.moeda(r.lucro)}</b></td></tr>
          </tbody></table></div>
          <div class="card-b xs muted">Compras de insumos no mês: ${F.moeda(r.compras)} (saída de caixa). Elas viram estoque e entram no resultado como CMV conforme são usadas.</div>
        </div>
        <div class="card">
          <div class="card-h"><div style="flex:1"><h3>Como os clientes pagaram</h3><div class="sub">Fiado fica a receber na caderneta</div></div></div>
          <div class="card-b">${formas.length ? `<div class="row" style="gap:18px;align-items:center;flex-wrap:wrap">${UI.donut(formas.map(f => ({ label: F.forma(f), value: r.fat.formas[f], color: UI.FORMA_COR[f] })), { size: 140, thick: 20, center: F.moedaCurta(r.fat.total) })}
            <div class="col" style="gap:8px;flex:1;min-width:160px">${formas.map(f => `<div class="row between small"><span><span class="dot-c" style="background:${UI.FORMA_COR[f]};margin-right:6px"></span>${F.forma(f)}</span><b>${F.moeda(r.fat.formas[f])} <span class="muted">${F.num(r.fat.formas[f] / r.fat.total * 100, 0)}%</span></b></div>`).join('')}</div></div>` : UI.empty('Sem vendas no mês.', 'wallet')}</div>
        </div>
      </div>

      <div class="card mt">
        <div class="card-h"><div style="flex:1"><h3>Despesas e compras do mês</h3><div class="sub">Aluguel, folha, energia do forno, gás, compras no atacadista...</div></div></div>
        <div class="table-wrap" style="margin-top:12px"><table class="t"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th class="r">Valor</th><th></th></tr></thead><tbody>
          ${r.despesas.sort((a, b) => b.data.localeCompare(a.data)).map(d => `<tr><td>${F.data(d.data)}</td><td>${e(d.descricao)}</td><td>${e(d.categoria)}${d.categoria === 'Insumos' ? ' <span class="xs muted">(estoque)</span>' : ''}</td><td class="r strong">${F.moeda(d.valor)}</td>
            <td class="r"><button class="icon-btn" style="width:30px;height:30px;box-shadow:none" data-del="${d.id}" aria-label="Excluir despesa">${icon('trash', 15)}</button></td></tr>`).join('') || `<tr><td colspan="5">${UI.empty('Nenhuma despesa lançada.')}</td></tr>`}
        </tbody>${r.despesas.length ? `<tfoot><tr><td colspan="3">Total</td><td class="r">${F.moeda(r.despesas.reduce((s, d) => s + d.valor, 0))}</td><td></td></tr></tfoot>` : ''}</table></div>
      </div>`;

    $$('[data-m]', root).forEach(b => b.onclick = () => { mes = F.addMeses(de, +b.dataset.m).slice(0, 7); App.refresh(); });
    $('#fn-desp', root).onclick = () => UI.form({
      title: 'Lançar despesa', fields: [
        { name: 'descricao', label: 'Descrição', span: true, placeholder: 'Ex.: Conta de gás' },
        { name: 'categoria', label: 'Categoria', type: 'select', options: CATS },
        { name: 'valor', label: 'Valor (R$)', type: 'money' },
        { name: 'data', label: 'Data', type: 'date', value: ate }
      ],
      onSubmit: d => { const ok = UI.run(() => DB.lancarDespesa(d), 'Despesa lançada.'); if (ok) App.refresh(); return ok; }
    });
    $$('[data-del]', root).forEach(b => b.onclick = async () => {
      if (await UI.confirmar('Excluir esta despesa?', { title: 'Excluir despesa', ok: 'Excluir', danger: true }) && UI.run(() => DB.excluirDespesa(b.dataset.del), 'Despesa excluída.')) App.refresh();
    });
    $('#fn-csv', root).onclick = () => UI.exportCSV('resultado-' + mes, [{ label: 'Linha', get: x => x[0] }, { label: 'Valor', get: x => F.r2(x[1]) }],
      cats.map(([k, l]) => [l, r.fat.por_cat[k]]).concat([['Faturamento', r.fat.total], ['CMV', -r.fat.cmv], ['Perdas com sobras', -r.perdas.perda], ['Despesas', -r.totOp], ['Lucro estimado', r.lucro]])
        .concat(r.despesas.map(d => ['Despesa: ' + d.descricao + ' (' + F.data(d.data) + ')', -d.valor])));
  }

  return { title: 'Financeiro', render };
})();
