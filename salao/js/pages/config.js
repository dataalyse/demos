window.Pages = window.Pages || {};
Pages.config = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  const MSGS = [
    ['lembrete', 'Lembrete (véspera)'], ['confirmacao', 'Confirmação do agendamento'], ['retorno', 'Retorno agendado na saída'],
    ['sumido', 'Cliente sumido ("sentimos sua falta")'], ['aniversario', 'Aniversário'], ['cobranca', 'Cobrança do clube']
  ];

  function render(root) {
    const L = DB.S.loja;
    root.innerHTML = `
      <div class="grid g-2">
        <div class="card"><div class="card-h"><span class="kpi-icon tone-green">${icon('store', 16)}</span><div style="flex:1"><h3>Dados do salão</h3><div class="sub">Aparecem no comprovante, nas mensagens e no link</div></div></div>
          <div class="card-b"><form class="form-grid" id="cf-loja">
            ${UI.campo({ name: 'nome', label: 'Nome', value: L.nome, span: true })}
            ${UI.campo({ name: 'endereco', label: 'Endereço', value: L.endereco, span: true })}
            ${UI.campo({ name: 'whatsapp', label: 'WhatsApp do salão', value: F.whats(L.whatsapp) })}
            ${UI.campo({ name: 'link', label: 'Link de agendamento', value: L.link, hint: 'Ilustrativo no protótipo' })}
            ${UI.campo({ name: 'intervalo', label: 'Grade da agenda', type: 'select', value: L.intervalo, options: [[10, 'De 10 em 10 min'], [15, 'De 15 em 15 min'], [20, 'De 20 em 20 min'], [30, 'De 30 em 30 min']] })}
            ${UI.campo({ name: 'antecedencia_min', label: 'Antecedência mínima no link', type: 'select', value: L.antecedencia_min, options: [[0, 'Nenhuma'], [30, '30 minutos'], [60, '1 hora'], [120, '2 horas'], [240, '4 horas']] })}
          </form><div class="row mt" style="justify-content:flex-end"><button class="btn primary" id="cf-loja-ok">Salvar dados</button></div></div></div>

        <div class="card"><div class="card-h"><span class="kpi-icon tone-blue">${icon('clock', 16)}</span><div style="flex:1"><h3>Horário de funcionamento</h3><div class="sub">A agenda e o link só oferecem horários dentro dele</div></div></div>
          <div class="card-b"><div class="col" style="gap:8px">${[1, 2, 3, 4, 5, 6, 0].map(d => { const h = L.horarios[d]; return `
            <div class="row" style="gap:10px"><label class="check" style="width:120px"><input type="checkbox" data-aberto="${d}" ${h ? 'checked' : ''}> ${F.DIAS_LONGOS[d]}</label>
              <input type="time" class="input" data-abre="${d}" value="${h ? h.abre : '09:00'}" style="width:120px" ${h ? '' : 'disabled'} aria-label="${F.DIAS_LONGOS[d]}: abre">
              <span class="muted small">às</span>
              <input type="time" class="input" data-fecha="${d}" value="${h ? h.fecha : '19:00'}" style="width:120px" ${h ? '' : 'disabled'} aria-label="${F.DIAS_LONGOS[d]}: fecha"></div>`; }).join('')}</div>
          <div class="row mt" style="justify-content:flex-end"><button class="btn primary" id="cf-hor-ok">Salvar horários</button></div></div></div>
      </div>

      <div class="card mt"><div class="card-h"><span class="kpi-icon tone-lime">${icon('message', 16)}</span><div style="flex:1"><h3>Mensagens do WhatsApp</h3>
        <div class="sub">Variáveis: {nome} {salao} {quando} {hora} {profissional} {servicos} {dias} {link}. No protótipo a mensagem abre pronta no WhatsApp; o envio automático é fase 2.</div></div></div>
        <div class="card-b"><div class="form-grid">${MSGS.map(([k, l]) => UI.campo({ name: 'msg_' + k, label: l, type: 'textarea', rows: 3, value: L.mensagens[k] })).join('')}</div>
        <div class="row mt" style="justify-content:flex-end"><button class="btn primary" id="cf-msg-ok">Salvar mensagens</button></div></div></div>

      <div class="grid g-2 mt">
        <div class="card"><div class="card-h"><span class="kpi-icon tone-violet">${icon('users', 16)}</span><div style="flex:1"><h3>Usuários e perfis</h3><div class="sub">Administrador vê tudo; recepção não vê o financeiro; profissional vê só a própria agenda</div></div></div>
          <div class="card-b flush list">${DB.S.usuarios.map(u => `
            <div class="li"><span class="avatar">${F.iniciais(u.nome)}</span><div class="li-main"><b>${e(u.nome)}</b><span>${UI.PERFIS[u.perfil]}</span></div>
              <select class="select" data-perfil="${u.id}" style="width:auto">${Object.entries(UI.PERFIS).map(([k, l]) => `<option value="${k}" ${u.perfil === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
              <select class="select" data-bar="${u.id}" style="width:auto"><option value="">Não atende</option>${DB.barbeirosAtivos().map(b => `<option value="${b.id}" ${u.barbeiro_id === b.id ? 'selected' : ''}>${e(b.nome)}</option>`).join('')}</select></div>`).join('')}</div></div>

        <div class="card"><div class="card-h"><span class="kpi-icon tone-warn">${icon('download', 16)}</span><div style="flex:1"><h3>Backup e demonstração</h3><div class="sub">Os dados do protótipo ficam só neste navegador</div></div></div>
          <div class="card-b col">
            <div class="row wrap"><button class="btn" id="cf-exp">${icon('download', 16)} Baixar backup</button>
              <label class="btn">${icon('upload', 16)} Restaurar backup<input type="file" id="cf-imp" accept=".json,application/json" hidden></label></div>
            <div class="small muted">Para levar a demonstração para outro computador: baixe o backup aqui e restaure lá.</div>
            <hr style="border:0;border-top:1px solid var(--border);width:100%">
            <div><button class="btn danger" id="cf-reset">${icon('refresh', 16)} Recomeçar a demonstração</button></div>
            <div class="small muted">Apaga o que foi feito e gera de novo os dados fictícios (${DB.S.clientes.length} clientes, ${DB.S.agendamentos.length} agendamentos) com as datas de hoje. Dados gerados em ${F.data(DB.S.gerado_em)}.</div>
          </div></div>
      </div>`;

    $('#cf-loja-ok', root).onclick = () => {
      const f = $('#cf-loja', root);
      const d = UI.lerCampos(f, [{ name: 'nome' }, { name: 'endereco' }, { name: 'whatsapp' }, { name: 'link' }, { name: 'intervalo' }, { name: 'antecedencia_min' }]);
      d.whatsapp = d.whatsapp.replace(/\D/g, ''); d.intervalo = +d.intervalo; d.antecedencia_min = +d.antecedencia_min;
      if (UI.run(() => DB.salvarLoja(d), 'Dados salvos.')) App.refresh();
    };
    $$('[data-aberto]', root).forEach(c => c.onchange = () => {
      const d = c.dataset.aberto;
      $(`[data-abre="${d}"]`, root).disabled = !c.checked; $(`[data-fecha="${d}"]`, root).disabled = !c.checked;
    });
    $('#cf-hor-ok', root).onclick = () => {
      const h = {};
      [0, 1, 2, 3, 4, 5, 6].forEach(d => { h[d] = $(`[data-aberto="${d}"]`, root).checked ? { abre: $(`[data-abre="${d}"]`, root).value, fecha: $(`[data-fecha="${d}"]`, root).value } : null; });
      if (UI.run(() => DB.salvarHorarios(h), 'Horários salvos. Agendamentos já marcados não mudam.')) App.refresh();
    };
    $('#cf-msg-ok', root).onclick = () => {
      const m = {};
      MSGS.forEach(([k]) => { m[k] = $(`[name="msg_${k}"]`, root).value.trim(); });
      if (UI.run(() => DB.salvarLoja({ mensagens: m }), 'Mensagens salvas.')) App.refresh();
    };
    $$('[data-perfil]', root).forEach(s => s.onchange = () => salvarUsuario(root, s.dataset.perfil));
    $$('[data-bar]', root).forEach(s => s.onchange = () => salvarUsuario(root, s.dataset.bar));
    $('#cf-exp', root).onclick = () => { UI.baixar('backup-salao-' + DB.hoje() + '.json', DB.exportarBackup(), 'application/json'); UI.toast('Backup baixado.'); };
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

  function salvarUsuario(root, id) {
    const d = { id, perfil: $(`[data-perfil="${id}"]`, root).value, barbeiro_id: $(`[data-bar="${id}"]`, root).value };
    if (UI.run(() => DB.salvarUsuario(d), 'Perfil atualizado.')) App.refresh(); else App.refresh();
  }

  return { title: 'Configurações', render };
})();
