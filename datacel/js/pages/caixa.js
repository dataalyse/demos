// Caixa: abertura com troco, sangria/suprimento, fechamento com contagem e diferença, histórico
window.Pages = window.Pages || {};
Pages.caixa = (function () {
  const { icon, $, $$ } = UI, e = F.esc;

  function render(root) {
    const cx = DB.caixaAberto(), adm = DB.pode('custo');
    const hist = DB.S.caixas.filter(c => c.fechadoEm).sort((a, b) => b.abertoEm.localeCompare(a.abertoEm)).slice(0, 30);
    let topo;
    if (cx) {
      const r = DB.resumoCaixa(cx);
      const movs = cx.sangrias.map(s => Object.assign({ t: s.tipo === 'compra_seminovo' ? 'Compra de seminovo' : 'Sangria', neg: true }, s)).concat(cx.suprimentos.map(s => Object.assign({ t: 'Suprimento', neg: false }, s))).sort((a, b) => b.dt.localeCompare(a.dt));
      topo = `<div class="cx-grid">
        <div class="col" style="gap:14px">
          <div class="cash-hero"><div class="lbl">Dinheiro esperado na gaveta</div><div class="val">${F.moeda(r.esperadoDinheiro)}</div>
            <div class="small" style="opacity:.85">Aberto ${F.dataHora(cx.abertoEm)} por ${e(DB.nomeUsuario(cx.abertoPor))} · troco inicial ${F.moeda(cx.valorInicial)}</div></div>
          <div class="row wrap"><button class="btn" id="cx-sang">${icon('minus', 15)} Sangria</button><button class="btn" id="cx-sup">${icon('plus', 15)} Suprimento</button><button class="btn primary" id="cx-fechar" style="margin-left:auto">${icon('lock', 15)} Fechar caixa</button></div>
          <div class="card"><div class="card-h"><h3>Movimentos do caixa</h3></div><div class="list mt-s">${movs.map(m => `<div class="li"><span class="li-ico ${m.neg ? 'tone-red' : 'tone-green'}">${icon(m.neg ? 'minus' : 'plus', 15)}</span><div class="li-main"><b>${m.t}: ${e(m.motivo)}</b><span>${F.hora(m.dt)} · ${e(DB.nomeUsuario(m.usuarioId))}</span></div><b class="${m.neg ? 'txt-danger' : 'txt-ok'}">${m.neg ? '−' : '+'}${F.moeda(m.valor)}</b></div>`).join('') || UI.empty('Nenhuma sangria ou suprimento.', 'wallet')}</div></div>
        </div>
        <div class="card"><div class="card-h"><h3>Resumo do caixa</h3><span class="sub">${r.n} venda(s)</span></div><div class="card-b">
          <div class="cx-lines">${['dinheiro', 'pix', 'debito', 'credito'].map(f => `<span>${icon(UI.FORMA_ICON[f], 14)} ${UI.FORMA_NOME[f].replace(' à vista', '')}</span><span>${F.moeda(r.porForma[f] || 0)}</span>`).join('')}
            <span class="tot">Recebido nas vendas</span><span class="tot">${F.moeda(Object.values(r.porForma).reduce((s, x) => s + x, 0))}</span></div>
          <div class="sec-t">Dinheiro</div>
          <div class="cx-lines"><span class="muted">Troco inicial</span><span>${F.moeda(cx.valorInicial)}</span><span class="muted">+ Vendas em dinheiro</span><span>${F.moeda(r.porForma.dinheiro || 0)}</span><span class="muted">+ Suprimentos</span><span>${F.moeda(r.suprimentos)}</span><span class="muted">− Sangrias</span><span>${F.moeda(r.sangrias)}</span><span class="muted">− Compras de seminovo</span><span>${F.moeda(r.compras)}</span><span class="tot">Esperado na gaveta</span><span class="tot">${F.moeda(r.esperadoDinheiro)}</span></div>
        </div></div>
      </div>`;
    } else {
      topo = `<div class="card pad" style="text-align:center;padding:34px 18px">${icon('wallet', 40)}<h2 style="margin:8px 0 4px">O caixa está fechado</h2><p class="muted">Abra o caixa com o valor do troco para começar a vender.</p><button class="btn primary lg" id="cx-abrir">${icon('wallet', 18)} Abrir caixa</button></div>`;
    }
    root.innerHTML = topo + `
      <div class="card mt"><div class="card-h"><h3>Histórico de caixas</h3><span class="sub">últimos 30 fechamentos</span></div>
        <div class="table-wrap"><table class="t"><thead><tr><th>Dia</th><th class="hide-sm">Abertura · fechamento</th>${adm ? '<th class="r">Vendas</th>' : ''}<th class="r">Esperado (dinheiro)</th><th class="r">Contado</th><th class="r">Diferença</th><th></th></tr></thead><tbody>
        ${hist.map(c => { const r = DB.resumoCaixa(c); return `<tr><td><b>${F.data(c.abertoEm)}</b><div class="sub">${F.diaSemanaCurto(F.diaLocal(c.abertoEm))}</div></td><td class="hide-sm small">${F.hora(c.abertoEm)} ${e(F.primeiro(DB.nomeUsuario(c.abertoPor)))} · ${F.hora(c.fechadoEm)} ${e(F.primeiro(DB.nomeUsuario(c.fechadoPor)))}</td>${adm ? `<td class="r">${F.moeda(Object.values(r.porForma).reduce((s, x) => s + x, 0))}</td>` : ''}<td class="r">${F.moeda(c.esperado ? c.esperado.dinheiroGaveta : 0)}</td><td class="r">${F.moeda(c.contado ? c.contado.dinheiro : 0)}</td><td class="r strong ${Math.abs(c.diferenca) < 0.01 ? 'txt-ok' : 'txt-danger'}">${Math.abs(c.diferenca) < 0.01 ? 'OK' : (c.diferenca > 0 ? '+' : '') + F.moeda(c.diferenca)}</td><td class="r"><button class="btn sm ghost" data-pr="${c.id}" aria-label="Imprimir fechamento">${icon('printer', 14)}</button></td></tr>`; }).join('') || `<tr><td colspan="7">${UI.empty('Nenhum caixa fechado ainda.')}</td></tr>`}
        </tbody></table></div></div>`;
    if ($('#cx-abrir')) $('#cx-abrir').onclick = () => abrir(() => App.refresh());
    if ($('#cx-sang')) $('#cx-sang').onclick = () => mov('sangria');
    if ($('#cx-sup')) $('#cx-sup').onclick = () => mov('suprimento');
    if ($('#cx-fechar')) $('#cx-fechar').onclick = fechar;
    $$('[data-pr]', root).forEach(b => b.onclick = () => Print.abrir('Fechamento de caixa', Print.fechamentoCaixa(DB.S.caixas.find(c => c.id === b.dataset.pr))));
  }

  function abrir(cb) {
    if (!DB.pode('caixa')) return UI.toast('Seu perfil não abre o caixa.', 'err');
    const ult = DB.S.caixas.filter(c => c.fechadoEm).sort((a, b) => b.fechadoEm.localeCompare(a.fechadoEm))[0];
    UI.form({ title: 'Abrir caixa', sub: 'Conte o troco que está na gaveta.', cols: 1, size: 'sm', submit: 'Abrir caixa',
      fields: [{ name: 'valor', label: 'Valor inicial (troco)', type: 'money', value: 200, autofocus: true, hint: ult ? `Último fechamento: ${F.moeda(ult.contado ? ult.contado.dinheiro : 0)} contados em ${F.data(ult.fechadoEm)}.` : '' }],
      onSubmit: d => { const r = UI.run(() => DB.abrirCaixa(d.valor), 'Caixa aberto. Boas vendas!'); if (r && cb) cb(r); return r; } });
  }
  function mov(tipo) {
    UI.form({ title: tipo === 'sangria' ? 'Sangria (retirada)' : 'Suprimento (reforço de troco)', cols: 1, size: 'sm',
      fields: [{ name: 'valor', label: 'Valor', type: 'money', autofocus: true }, { name: 'motivo', label: 'Motivo', placeholder: tipo === 'sangria' ? 'Ex.: depósito no banco, pagamento de motoboy' : 'Ex.: troco extra' }],
      onSubmit: d => { const r = UI.run(() => DB.movCaixa(tipo, d.valor, d.motivo), tipo === 'sangria' ? 'Sangria registrada.' : 'Suprimento registrado.'); if (r) App.refresh(); return r; } });
  }
  function fechar() {
    const cx = DB.caixaAberto(); if (!cx) return;
    const r = DB.resumoCaixa(cx);
    const m = UI.modal({ title: 'Fechar caixa', sub: `Aberto ${F.dataHora(cx.abertoEm)} · ${r.n} venda(s)`, size: 'sm',
      body: `<div class="cx-lines">${['pix', 'debito', 'credito'].map(f => `<span class="muted">${UI.FORMA_NOME[f].replace(' à vista', '')} (esperado)</span><span>${F.moeda(r.porForma[f] || 0)}</span>`).join('')}<span class="tot">Dinheiro esperado na gaveta</span><span class="tot">${F.moeda(r.esperadoDinheiro)}</span></div>
        <div class="field mt"><label>Dinheiro contado na gaveta</label><input class="input num" id="fc-cont" inputmode="decimal" placeholder="0,00" autofocus style="font-size:20px;padding:12px"></div>
        <div class="c mt"><div class="xs muted">Diferença</div><div class="diff-big" id="fc-dif">—</div></div>
        <div class="field mt"><label>Observação (opcional)</label><input class="input" id="fc-obs" placeholder="Ex.: troco dado errado"></div>`,
      footer: `<button class="btn" data-close>Cancelar</button><button class="btn primary" data-submit>${icon('lock', 15)} Fechar caixa</button>` });
    const inp = $('#fc-cont', m.el), dif = $('#fc-dif', m.el);
    inp.oninput = () => { const v = F.parseNum(inp.value); if (isNaN(v) || inp.value.trim() === '') { dif.textContent = '—'; dif.className = 'diff-big'; return; } const d = F.r2(v - r.esperadoDinheiro); dif.textContent = Math.abs(d) < 0.01 ? 'Bateu certinho' : (d > 0 ? 'Sobra de ' : 'Falta de ') + F.moeda(Math.abs(d)); dif.className = 'diff-big ' + (Math.abs(d) < 0.01 ? 'txt-ok' : 'txt-danger'); };
    $('[data-submit]', m.el).onclick = () => {
      const v = inp.value.trim() === '' ? NaN : F.parseNum(inp.value);
      const c = UI.run(() => DB.fecharCaixa(v, $('#fc-obs', m.el).value));
      if (!c) return;
      m.close(); App.refresh();
      UI.toast(Math.abs(c.diferenca) < 0.01 ? 'Caixa fechado sem diferença.' : `Caixa fechado com diferença de ${F.moeda(c.diferenca)}.`, Math.abs(c.diferenca) < 0.01 ? 'ok' : 'info');
      Print.abrir('Fechamento de caixa', Print.fechamentoCaixa(c));
    };
  }

  return { title: 'Caixa', render, abrir };
})();
