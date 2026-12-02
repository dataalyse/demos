window.Pages = window.Pages || {};
Pages.equipe = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let periodo = 'mes';
  const CORES = [['#a8325e', 'Framboesa'], ['#7656d6', 'Lavanda'], ['#2bb3a3', 'Turquesa'], ['#d17a3a', 'Pêssego'], ['#c98a06', 'Dourado'], ['#2b6fd6', 'Azul'], ['#0e8a5c', 'Verde']];

  function intervalo() {
    const H = DB.hoje(), mes1 = H.slice(0, 8) + '01';
    if (periodo === 'passado') { const de = F.addMeses(mes1, -1); return { de, ate: F.addDias(mes1, -1), nome: F.mesAno(de) }; }
    if (periodo === '7d') return { de: F.addDias(H, -6), ate: H, nome: 'Últimos 7 dias' };
    return { de: mes1, ate: H, nome: F.mesAno(mes1) };
  }

  function render(root) {
    const meu = DB.meuBarbeiroId(), admin = DB.pode('admin');
    const { de, ate, nome } = intervalo();
    const prod = DB.producaoBarbeiros(de, ate).filter(p => !meu || p.b.id === meu);
    const totFat = prod.reduce((s, p) => s + p.fat.total, 0);

    root.innerHTML = `
      <div class="row wrap between mb">
        <div class="tabs">${[['mes', 'Este mês'], ['passado', 'Mês passado'], ['7d', 'Últimos 7 dias']].map(([k, l]) => `<button class="tab ${periodo === k ? 'on' : ''}" data-p="${k}">${l}</button>`).join('')}</div>
        <div class="row wrap"><span class="small muted">${nome} · ${F.data(de)} a ${F.data(ate)}</span>${admin ? `<button class="btn" id="eq-novo">${icon('plus', 16)} Nova profissional</button>` : ''}</div>
      </div>
      <div class="grid ${prod.length > 1 ? 'g-3' : ''}">${prod.map(p => {
        const taxaProd = p.fat.atendimentos ? p.fat.com_produto / p.fat.atendimentos * 100 : 0;
        return `<div class="card">
          <div class="card-h" style="padding-bottom:14px;border-bottom:1px solid var(--border)">${UI.avatarBarbeiro(p.b, 44)}<div style="flex:1;min-width:0"><h3>${e(p.b.nome)}</h3>
            <div class="sub">${p.b.obs ? e(p.b.obs) + ' · ' : ''}${p.b.comissao_servico}% serviços · ${p.b.comissao_produto}% produtos${(p.b.folgas || []).length ? ' · folga ' + p.b.folgas.map(d => F.DIAS_LONGOS[d].slice(0, 3).toLowerCase()).join(', ') : ''}</div></div>
            ${admin ? `<button class="icon-btn" data-ed="${p.b.id}" aria-label="Editar ${e(p.b.nome)}">${icon('edit', 16)}</button>` : ''}</div>
          <div class="card-b">
            <div class="stat-row">
              <div class="stat"><div class="l">Faturamento</div><div class="v">${F.moeda(p.fat.total)}</div></div>
              <div class="stat"><div class="l">Atendimentos</div><div class="v">${p.fat.atendimentos}</div></div>
              <div class="stat"><div class="l">Ticket médio</div><div class="v">${F.moeda(p.fat.ticket)}</div></div>
              <div class="stat"><div class="l">Ocupação</div><div class="v">${F.num(p.ocup.pct, 0)}%</div></div>
              <div class="stat"><div class="l">Com produto</div><div class="v ${taxaProd < 20 ? 'trend-down' : 'trend-up'}">${F.num(taxaProd, 0)}%</div></div>
              <div class="stat"><div class="l">Faltas</div><div class="v">${p.faltas}</div></div>
            </div>
            <div class="xs muted mt-s">${p.fieis} cliente(s) fiel(is) vêm sempre com ${e(p.b.nome.split(' ')[0])}${totFat && prod.length > 1 ? ` · ${F.num(p.fat.total / totFat * 100, 0)}% do faturamento da equipe` : ''}</div>
            <div class="cash-hero mt" style="padding:16px">
              <div class="lbl">Comissão no período</div><div class="val" style="font-size:28px">${F.moeda(p.com.total)}</div>
              <div class="small" style="opacity:.85">serviços ${F.moeda(p.com.servicos)} · produtos ${F.moeda(p.com.produtos)}</div>
              <div class="row between mt-s" style="position:relative;z-index:1"><span>A pagar: <b>${F.moeda(p.com.a_pagar)}</b></span>
                ${admin && p.com.a_pagar > 0 ? `<button class="btn sm" data-pagar="${p.b.id}">${icon('check', 14)} Fechar comissão</button>` : p.com.total > 0 && !p.com.a_pagar ? '<span class="badge plain" style="background:rgba(255,255,255,.15);color:#fff">Paga</span>' : ''}</div>
            </div>
          </div></div>`;
      }).join('')}</div>
      ${meu ? minhasComandas(meu, de, ate) : historico()}`;

    $$('[data-p]', root).forEach(t => t.onclick = () => { periodo = t.dataset.p; App.refresh(); });
    $$('[data-ed]', root).forEach(b => b.onclick = () => editar(b.dataset.ed));
    const nv = $('#eq-novo', root);
    if (nv) nv.onclick = () => editar();
    $$('[data-pagar]', root).forEach(b => b.onclick = async () => {
      const bar = DB.barbeiro(b.dataset.pagar), c = DB.comissoes(bar.id, de, ate);
      if (await UI.confirmar(`Registrar o pagamento de <b>${F.moeda(c.a_pagar)}</b> de comissão para <b>${e(bar.nome)}</b> (${F.data(de)} a ${F.data(ate)})?`, { title: 'Fechar comissão', ok: 'Registrar pagamento' })
        && UI.run(() => DB.fecharComissao(bar.id, de, ate), 'Comissão registrada como paga.')) App.refresh();
    });
  }

  function minhasComandas(bId, de, ate) {
    const cmds = DB.S.comandas.filter(c => c.barbeiro_id === bId && c.status === 'finalizada' && c.data >= de && c.data <= ate)
      .sort((a, b) => b.finalizada_em.localeCompare(a.finalizada_em));
    return `<div class="card mt"><div class="card-h"><div style="flex:1"><h3>Meus atendimentos no período</h3><div class="sub">Comissão de cada atendimento</div></div></div>
      <div class="table-wrap" style="margin-top:12px;max-height:480px"><table class="t"><thead><tr><th>Data</th><th>Cliente</th><th>Serviços e produtos</th><th class="r">Valor</th><th class="r">Comissão</th></tr></thead><tbody>
      ${cmds.map(c => `<tr><td class="nowrap">${F.data(c.data)}</td><td>${e(DB.cliente(c.cliente_id).nome)}</td><td class="small">${e(c.itens.map(i => i.nome + (i.coberto_plano ? ' (Clube)' : '')).join(' + '))}</td>
        <td class="r">${F.moeda(c.total)}</td><td class="r strong">${F.moeda(c.itens.reduce((s, i) => s + (i.comissao_valor || 0), 0))}</td></tr>`).join('') || `<tr><td colspan="5">${UI.empty('Nenhum atendimento no período.')}</td></tr>`}
      </tbody></table></div></div>`;
  }

  function historico() {
    const pcs = DB.S.pagamentos_comissao.slice().sort((a, b) => b.pago_em.localeCompare(a.pago_em)).slice(0, 12);
    return `<div class="card mt"><div class="card-h"><div style="flex:1"><h3>Comissões pagas</h3><div class="sub">Histórico de fechamentos</div></div></div>
      <div class="table-wrap" style="margin-top:12px"><table class="t"><thead><tr><th>Pago em</th><th>Profissional</th><th>Período</th><th class="r">Valor</th></tr></thead><tbody>
      ${pcs.map(p => `<tr><td>${F.data(p.pago_em)}</td><td>${e(DB.barbeiro(p.barbeiro_id).nome)}</td><td>${F.data(p.de)} a ${F.data(p.ate)}</td><td class="r strong">${F.moeda(p.valor)}</td></tr>`).join('') || `<tr><td colspan="4">${UI.empty('Nenhuma comissão paga ainda.')}</td></tr>`}
      </tbody></table></div></div>`;
  }

  function editar(id) {
    const b = id ? DB.barbeiro(id) : { comissao_servico: 50, comissao_produto: 10, almoco_inicio: '12:00', almoco_fim: '13:00', folgas: [], cor: '#0e8a5c' };
    const fields = [
      { name: 'nome', label: 'Nome', value: b.nome || '' },
      { name: 'cor', label: 'Cor na agenda', type: 'select', options: CORES, value: b.cor },
      { name: 'comissao_servico', label: 'Comissão em serviços (%)', type: 'number', value: b.comissao_servico },
      { name: 'comissao_produto', label: 'Comissão em produtos (%)', type: 'number', value: b.comissao_produto },
      { name: 'almoco_inicio', label: 'Almoço: das', type: 'time', value: b.almoco_inicio || '' },
      { name: 'almoco_fim', label: 'Almoço: até', type: 'time', value: b.almoco_fim || '' },
      { name: 'obs', label: 'Especialidade', value: b.obs || '', span: true, placeholder: 'Ex.: Cabeleireira e colorista' }
    ].concat(DB.servicosAtivos().map(s => ({ name: 'srv_' + s.id, label: 'Faz ' + s.nome.toLowerCase(), type: 'checkbox', value: !!id && (!b.servicos || b.servicos.includes(s.id)) })))
      .concat([2, 3, 4, 5, 6].map(d => ({ name: 'folga_' + d, label: 'Folga ' + F.DIAS_LONGOS[d].toLowerCase(), type: 'checkbox', value: (b.folgas || []).includes(d) })))
      .concat(id ? [{ name: 'ativo', label: 'Ativo (aparece na agenda)', type: 'checkbox', value: b.ativo !== false, span: true }] : []);
    UI.form({
      title: id ? 'Editar profissional' : 'Nova profissional', sub: 'A comissão vale para os próximos atendimentos; os já fechados mantêm a % da época', fields,
      onSubmit: d => {
        const folgas = [2, 3, 4, 5, 6].filter(x => d['folga_' + x]);
        const servicos = DB.servicosAtivos().filter(s => d['srv_' + s.id]).map(s => s.id);
        const ok = UI.run(() => DB.salvarBarbeiro(Object.assign({ id, folgas, servicos, ativo: id ? d.ativo : true }, d)), 'Cadastro salvo.');
        if (ok) App.refresh();
        return ok;
      }
    });
  }

  return { title: null, render };
})();
