// Financeiro: o que entrou (atendimentos), o que saiu (gastos) e o que sobrou no mês
window.Pages = window.Pages || {};
Pages.financeiro = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let mes = null, aba = 'entradas';

  function render(root) {
    const H = DB.hoje(), mesAtual = DB.mesDe(H);
    if (!mes) mes = mesAtual;
    const meses = [5, 4, 3, 2, 1, 0].map(k => F.addMeses(mesAtual + '-01', -k).slice(0, 7));
    const r = DB.resumoMes(mes);
    const formas = Object.entries(r.formas).sort((a, b) => b[1] - a[1]);
    const cats = Object.entries(r.porCat).sort((a, b) => b[1] - a[1]);
    root.innerHTML = `
      <div class="toolbar"><div class="chips">${meses.map(m => `<button class="chip ${m === mes ? 'on' : ''}" data-m="${m}">${F.mesAno(m).split(' ')[0].slice(0, 3)}${m === mesAtual ? ' · atual' : ''}</button>`).join('')}</div>
        <div style="flex:1"></div><button class="btn primary" id="saida">${icon('plus', 16)} Lançar gasto</button></div>
      <div class="grid fin-kpis">
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-green">${icon('trendUp', 16)}</span>Entrou</div><div class="kpi-value">${F.moeda(r.fat)}</div><div class="kpi-foot">${r.atend} atendimentos</div></div>
        <div class="card kpi"><div class="kpi-top"><span class="kpi-icon tone-red">${icon('trendDown', 16)}</span>Saiu</div><div class="kpi-value">${F.moeda(r.saidas)}</div><div class="kpi-foot">${r.desp.length} gasto(s) lançados</div></div>
        <div class="card kpi fin-sobra"><div class="kpi-top"><span class="kpi-icon tone-warn">${icon('heart', 16)}</span>Sobrou</div><div class="kpi-value">${F.moeda(r.sobra)}</div><div class="kpi-foot">${r.fat ? F.num(r.sobra / r.fat * 100, 0) + '% do que entrou' : '—'}</div></div>
      </div>
      <div class="grid fin-row mt">
        <div class="card"><div class="card-h"><h3>Como as clientes pagaram</h3></div><div class="card-b">${formas.length ? `<div class="pn-donut">${UI.donut(formas.map(([f, v]) => ({ label: F.forma(f), value: v, color: UI.FORMA_COR[f] })), { size: 126, thick: 18, center: F.moedaCurta(r.fat) })}
          <div class="pn-leg">${formas.map(([f, v]) => `<div><i style="background:${UI.FORMA_COR[f]}"></i><span>${F.forma(f)}</span><b>${F.moeda(v)}</b></div>`).join('')}</div></div>` : UI.empty('Sem recebimentos no mês.')}</div></div>
        <div class="card"><div class="card-h"><h3>Para onde foi o dinheiro</h3></div><div class="card-b">${cats.length ? cats.map(([c, v]) => `<div class="fin-cat"><div class="row between"><span>${DB.CAT_DESP[c]}</span><b>${F.moeda(v)}</b></div><div class="pn-prog sm"><i style="width:${v / r.saidas * 100}%"></i></div></div>`).join('') : UI.empty('Nenhum gasto lançado no mês.')}</div></div>
      </div>
      <div class="card mt">
        <div class="card-h"><div class="tabs"><button class="tab ${aba === 'entradas' ? 'on' : ''}" data-a="entradas">Entradas</button><button class="tab ${aba === 'saidas' ? 'on' : ''}" data-a="saidas">Gastos</button></div>
          <div style="flex:1"></div><button class="btn sm" id="csv">${icon('download', 14)} Planilha</button></div>
        <div class="card-b flush"><div class="table-wrap">${aba === 'entradas' ? entradas(r) : saidas(r)}</div></div>
      </div>`;
    $$('[data-m]', root).forEach(b => b.onclick = () => { mes = b.dataset.m; App.refresh(); });
    $$('[data-a]', root).forEach(b => b.onclick = () => { aba = b.dataset.a; App.refresh(); });
    $('#saida').onclick = () => editar();
    $$('[data-dp]', root).forEach(tr => tr.onclick = () => editar(DB.S.despesas.find(x => x.id === tr.dataset.dp)));
    $$('[data-ag]', root).forEach(tr => tr.onclick = () => Pages.agenda.abrir(tr.dataset.ag));
    $('#csv').onclick = () => aba === 'entradas'
      ? UI.exportCSV('entradas-' + mes, [{ label: 'Data', get: a => F.data(a.data) }, { label: 'Cliente', get: a => DB.cliente(a.cliente_id).nome }, { label: 'Serviço', get: a => DB.servico(a.servico_id).nome }, { label: 'Forma', get: a => F.forma(a.forma) }, { label: 'Valor', get: a => a.total }, { label: 'Material', get: a => a.custo }], r.feitos)
      : UI.exportCSV('gastos-' + mes, [{ label: 'Data', get: x => F.data(x.data) }, { label: 'Descrição', get: x => x.descricao }, { label: 'Categoria', get: x => DB.CAT_DESP[x.categoria] }, { label: 'Valor', get: x => x.valor }], r.desp);
  }

  function entradas(r) {
    const l = r.feitos.slice().sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
    return `<table class="t"><thead><tr><th>Data</th><th>Cliente</th><th class="hide-sm">Serviço</th><th class="hide-sm">Forma</th><th class="r">Valor</th></tr></thead><tbody>
      ${l.length ? l.map(a => `<tr class="click" data-ag="${a.id}"><td>${F.data(a.data).slice(0, 5)}</td><td>${e(DB.cliente(a.cliente_id).nome)}<div class="sub show-sm">${e(DB.servico(a.servico_id).nome)}</div></td><td class="hide-sm">${e(DB.servico(a.servico_id).nome)}</td><td class="hide-sm">${F.forma(a.forma)}</td><td class="r strong">${F.moeda(a.total)}</td></tr>`).join('') : `<tr><td colspan="5" class="muted">Nada recebido nesse mês.</td></tr>`}
      </tbody>${l.length ? `<tfoot><tr><td colspan="2">Total</td><td class="hide-sm"></td><td class="hide-sm"></td><td class="r">${F.moeda(r.fat)}</td></tr></tfoot>` : ''}</table>`;
  }
  function saidas(r) {
    const l = r.desp.slice().sort((a, b) => b.data.localeCompare(a.data));
    return `<table class="t"><thead><tr><th>Data</th><th>Descrição</th><th class="hide-sm">Categoria</th><th class="r">Valor</th></tr></thead><tbody>
      ${l.length ? l.map(x => `<tr class="click" data-dp="${x.id}"><td>${F.data(x.data).slice(0, 5)}</td><td>${e(x.descricao)}</td><td class="hide-sm">${DB.CAT_DESP[x.categoria]}</td><td class="r strong">${F.moeda(x.valor)}</td></tr>`).join('') : `<tr><td colspan="4" class="muted">Nenhum gasto nesse mês.</td></tr>`}
      </tbody></table>`;
  }

  function editar(x) {
    const m = UI.form({
      title: x ? 'Editar gasto' : 'Lançar gasto',
      fields: [
        { name: 'descricao', label: 'O que foi', value: x ? x.descricao : '', autofocus: true, span: true, placeholder: 'Ex.: gel construtor e top coat' },
        { name: 'valor', label: 'Valor (R$)', type: 'money', value: x ? x.valor : '' },
        { name: 'data', label: 'Data', type: 'date', value: x ? x.data : DB.hoje() },
        { name: 'categoria', label: 'Categoria', type: 'select', value: x ? x.categoria : 'material', options: Object.entries(DB.CAT_DESP), span: true }
      ],
      onSubmit: d => { const r = UI.run(() => DB.salvarDespesa(Object.assign({ id: x && x.id }, d)), 'Gasto salvo.'); if (r) App.refresh(); return r; }
    });
    if (x) {
      const b = document.createElement('button'); b.className = 'btn ghost danger left'; b.innerHTML = icon('trash', 15) + ' Excluir';
      b.onclick = async () => { if (await UI.confirmar('Excluir este gasto?', { ok: 'Excluir', danger: true })) { DB.excluirDespesa(x.id); UI.toast('Gasto excluído.'); m.close(); App.refresh(); } };
      $('.modal-f', m.el).prepend(b);
    }
  }

  return { title: 'Financeiro', render };
})();
