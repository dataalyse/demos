window.Pages = window.Pages || {};
Pages.config = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  const MSGS = [['confirmacao', 'Confirmação da encomenda'], ['lembrete', 'Lembrete da retirada'], ['pronta', 'Encomenda pronta'], ['cobranca', 'Cobrança do fiado (gentil)']];
  const CAMPOS = [{ name: 'nome' }, { name: 'endereco' }, { name: 'whatsapp' }, { name: 'pix' }, { name: 'link' },
    { name: 'fundo_troco', type: 'money' }, { name: 'antecedencia_encomenda_h' }, { name: 'sinal_acima', type: 'money' }];

  function render(root) {
    const L = DB.S.loja;
    root.innerHTML = `
      <div class="grid g-2">
        <div class="card"><div class="card-h"><span class="kpi-icon tone-green">${icon('store', 16)}</span><div style="flex:1"><h3>Dados da padaria</h3><div class="sub">Aparecem no comprovante, nas mensagens e no link de encomenda</div></div></div>
          <div class="card-b"><form class="form-grid" id="cf-loja">
            ${UI.campo({ name: 'nome', label: 'Nome', value: L.nome, span: true })}
            ${UI.campo({ name: 'endereco', label: 'Endereço', value: L.endereco, span: true })}
            ${UI.campo({ name: 'whatsapp', label: 'WhatsApp da padaria', value: F.whats(L.whatsapp) })}
            ${UI.campo({ name: 'pix', label: 'Chave Pix (vai na cobrança)', value: L.pix })}
            ${UI.campo({ name: 'link', label: 'Link de encomenda', value: L.link, hint: 'Ilustrativo no protótipo' })}
            ${UI.campo({ name: 'fundo_troco', label: 'Fundo de troco do caixa (R$)', type: 'money', value: L.fundo_troco })}
            ${UI.campo({ name: 'antecedencia_encomenda_h', label: 'Antecedência mínima da encomenda', type: 'select', value: L.antecedencia_encomenda_h, options: [[2, '2 horas'], [6, '6 horas'], [12, '12 horas'], [24, '1 dia'], [48, '2 dias']] })}
            ${UI.campo({ name: 'sinal_acima', label: 'Pedir sinal de 30% a partir de (R$)', type: 'money', value: L.sinal_acima })}
          </form><div class="row mt" style="justify-content:flex-end"><button class="btn primary" id="cf-loja-ok">Salvar dados</button></div></div></div>

        <div class="card"><div class="card-h"><span class="kpi-icon tone-blue">${icon('clock', 16)}</span><div style="flex:1"><h3>Horário de funcionamento</h3><div class="sub">Usado no link de encomenda, na sugestão de produção e no mapa de vendas</div></div></div>
          <div class="card-b"><div class="col" style="gap:8px">${[1, 2, 3, 4, 5, 6, 0].map(d => { const h = L.horarios[d]; return `
            <div class="row" style="gap:10px"><label class="check" style="width:120px"><input type="checkbox" data-aberto="${d}" ${h ? 'checked' : ''}> ${F.DIAS_LONGOS[d]}</label>
              <input type="time" class="input" data-abre="${d}" value="${h ? h.abre : '06:00'}" style="width:120px" ${h ? '' : 'disabled'} aria-label="${F.DIAS_LONGOS[d]}: abre">
              <span class="muted small">às</span>
              <input type="time" class="input" data-fecha="${d}" value="${h ? h.fecha : '20:00'}" style="width:120px" ${h ? '' : 'disabled'} aria-label="${F.DIAS_LONGOS[d]}: fecha"></div>`; }).join('')}</div>
          <div class="row mt" style="justify-content:flex-end"><button class="btn primary" id="cf-hor-ok">Salvar horários</button></div></div></div>
      </div>

      <div class="card mt"><div class="card-h"><span class="kpi-icon tone-lime">${icon('message', 16)}</span><div style="flex:1"><h3>Mensagens do WhatsApp</h3>
        <div class="sub">Variáveis: {nome} {padaria} {numero} {quando} {hora} {itens} {total} {restante} {valor} {pix}. No protótipo a mensagem abre pronta no WhatsApp; o envio automático é fase 2.</div></div></div>
        <div class="card-b"><div class="form-grid">${MSGS.map(([k, l]) => UI.campo({ name: 'msg_' + k, label: l, type: 'textarea', rows: 3, value: L.mensagens[k] })).join('')}</div>
        <div class="row mt" style="justify-content:flex-end"><button class="btn primary" id="cf-msg-ok">Salvar mensagens</button></div></div></div>

      <div class="grid g-2 mt">
        <div class="card"><div class="card-h"><span class="kpi-icon tone-violet">${icon('users', 16)}</span><div style="flex:1"><h3>Usuários e perfis</h3><div class="sub">Administrador vê tudo; balcão/caixa vende, recebe e fecha o caixa (sem financeiro e custos); produção cuida da produção, sobras e estoque</div></div></div>
          <div class="card-b flush list">${DB.S.usuarios.map(u => `
            <div class="li"><span class="avatar">${F.iniciais(u.nome)}</span><div class="li-main"><b>${e(u.nome)}</b><span>${UI.PERFIS[u.perfil]}</span></div>
              <select class="select" data-perfil="${u.id}" style="width:auto">${Object.entries(UI.PERFIS).map(([k, l]) => `<option value="${k}" ${u.perfil === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>`).join('')}</div></div>

        <div class="card"><div class="card-h"><span class="kpi-icon tone-warn">${icon('download', 16)}</span><div style="flex:1"><h3>Backup e demonstração</h3><div class="sub">Os dados do protótipo ficam só neste navegador</div></div></div>
          <div class="card-b col">
            <div class="row wrap"><button class="btn" id="cf-exp">${icon('download', 16)} Baixar backup</button>
              <label class="btn">${icon('upload', 16)} Restaurar backup<input type="file" id="cf-imp" accept=".json,application/json" hidden></label></div>
            <div class="small muted">Para levar a demonstração para outro computador: baixe o backup aqui e restaure lá.</div>
            <hr style="border:0;border-top:1px solid var(--border);width:100%">
            <div><button class="btn danger" id="cf-reset">${icon('refresh', 16)} Recomeçar a demonstração</button></div>
            <div class="small muted">Apaga o que foi feito e gera de novo os dados fictícios (${DB.S.clientes.length} clientes, ${F.num(DB.S.vendas.length, 0)} vendas, ${DB.S.encomendas.length} encomendas) com as datas de hoje. Dados gerados em ${F.data(DB.S.gerado_em)}.</div>
          </div></div>
      </div>`;

    $('#cf-loja-ok', root).onclick = () => {
      const d = UI.lerCampos($('#cf-loja', root), CAMPOS);
      d.whatsapp = d.whatsapp.replace(/\D/g, ''); d.antecedencia_encomenda_h = +d.antecedencia_encomenda_h;
      if (!String(d.nome).trim()) { UI.toast('Informe o nome da padaria.', 'err'); return; }
      if (isNaN(d.fundo_troco) || d.fundo_troco < 0) { UI.toast('Fundo de troco inválido.', 'err'); return; }
      if (isNaN(d.sinal_acima) || d.sinal_acima < 0) d.sinal_acima = 0;
      if (UI.run(() => DB.salvarLoja(d), 'Dados salvos.')) App.refresh();
    };
    $$('[data-aberto]', root).forEach(c => c.onchange = () => {
      const d = c.dataset.aberto;
      $(`[data-abre="${d}"]`, root).disabled = !c.checked; $(`[data-fecha="${d}"]`, root).disabled = !c.checked;
    });
    $('#cf-hor-ok', root).onclick = () => {
      const h = {};
      [0, 1, 2, 3, 4, 5, 6].forEach(d => { h[d] = $(`[data-aberto="${d}"]`, root).checked ? { abre: $(`[data-abre="${d}"]`, root).value, fecha: $(`[data-fecha="${d}"]`, root).value } : null; });
      if (Object.values(h).some(x => x && x.abre >= x.fecha)) { UI.toast('O horário de fechar precisa ser depois do de abrir.', 'err'); return; }
      if (UI.run(() => DB.salvarHorarios(h), 'Horários salvos.')) App.refresh();
    };
    $('#cf-msg-ok', root).onclick = () => {
      const m = {};
      MSGS.forEach(([k]) => { m[k] = $(`[name="msg_${k}"]`, root).value.trim(); });
      if (UI.run(() => DB.salvarLoja({ mensagens: m }), 'Mensagens salvas.')) App.refresh();
    };
    $$('[data-perfil]', root).forEach(s => s.onchange = () => { UI.run(() => DB.salvarUsuario({ id: s.dataset.perfil, perfil: s.value }), 'Perfil atualizado.'); App.refresh(); });
    $('#cf-exp', root).onclick = () => { UI.baixar('backup-padaria-' + DB.hoje() + '.json', DB.exportarBackup(), 'application/json'); UI.toast('Backup baixado.'); };
    $('#cf-imp', root).onchange = ev => {
      const f = ev.target.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => { if (UI.run(() => DB.importarBackup(rd.result), 'Backup restaurado.')) App.render(); };
      rd.readAsText(f);
    };
    $('#cf-reset', root).onclick = async () => {
      if (await UI.confirmar('Apagar tudo o que foi feito e gerar a demonstração de novo, com as datas de hoje?', { title: 'Recomeçar a demonstração', ok: 'Recomeçar', danger: true })) {
        DB.restaurarDemo(); UI.toast('Demonstração recomeçada.'); App.go('painel');
      }
    };
  }

  return { title: 'Configurações', render };
})();
