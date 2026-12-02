// Configurações: dados do estúdio, link de agendamento, horários, folgas e backup
window.Pages = window.Pages || {};
Pages.config = (function () {
  const { icon, $, $$ } = UI, e = F.esc;

  function linkPublico() { return location.href.split('#')[0] + '#/agendar'; }

  function render(root) {
    const E = DB.S.estudio;
    const futuras = DB.S.bloqueios.filter(b => b.data >= DB.hoje()).sort((a, b) => a.data.localeCompare(b.data));
    root.innerHTML = `<div class="cfg-grid">
      <div class="card pad">
        <h3 class="cfg-h">${icon('link', 18)} Link de agendamento</h3>
        <p class="muted small">Coloque na bio do Instagram e mande no WhatsApp. A cliente escolhe o serviço, o dia e o horário livre sozinha.</p>
        <div class="cfg-link"><code>${e(linkPublico())}</code></div>
        <div class="xs muted mt-s">No protótipo o link abre aqui mesmo. Na versão final, ele terá um endereço próprio.</div>
        <div class="row wrap mt"><button class="btn" id="ver-link">${icon('eye', 15)} Ver como a cliente vê</button><button class="btn" id="cp-link">${icon('copy', 15)} Copiar convite</button></div>
        <form class="form-grid mt" id="lf" novalidate>
          <div class="field"><label>Antecedência mínima</label><select class="select" name="antecedencia_h">${[[0, 'Sem mínimo'], [1, '1 hora'], [2, '2 horas'], [4, '4 horas'], [12, '12 horas'], [24, '1 dia']].map(([v, l]) => `<option value="${v}" ${E.antecedencia_h == v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          <div class="field"><label class="check" style="margin-top:24px"><input type="checkbox" name="confirmar_auto" ${E.confirmar_auto ? 'checked' : ''}> Confirmar pedidos sozinho</label></div>
        </form>
        <div class="xs muted">Com a opção desligada, cada pedido do link espera você aceitar na Agenda.</div>
      </div>

      <div class="card pad">
        <h3 class="cfg-h">${icon('nail', 18)} Seu estúdio</h3>
        <form class="form-grid" id="ef" novalidate>
          <div class="field"><label>Nome</label><input class="input" name="nome" value="${e(E.nome)}"></div>
          <div class="field"><label>Seu nome</label><input class="input" name="profissional" value="${e(E.profissional)}"></div>
          <div class="field"><label>WhatsApp</label><input class="input" name="whatsapp" value="${e(F.whats(E.whatsapp))}"></div>
          <div class="field"><label>Instagram</label><input class="input" name="instagram" value="${e(E.instagram)}"></div>
          <div class="field span2"><label>Endereço (vai na confirmação)</label><input class="input" name="endereco" value="${e(E.endereco)}"></div>
        </form>
        <div class="row mt" style="justify-content:flex-end"><button class="btn primary" id="salvar-e">Salvar</button></div>
      </div>

      <div class="card pad">
        <h3 class="cfg-h">${icon('clock', 18)} Horários de atendimento</h3>
        <div class="hr-list">${[1, 2, 3, 4, 5, 6, 0].map(d => { const h = DB.S.horarios.find(x => x.dia === d);
          return `<div class="hr-row" data-d="${d}"><label class="check"><input type="checkbox" data-ab ${h.aberto ? 'checked' : ''}> ${F.DIAS_LONGOS[d]}</label>
            <input type="time" class="input" data-abre value="${h.abre}" ${h.aberto ? '' : 'disabled'}><span class="muted">às</span><input type="time" class="input" data-fecha value="${h.fecha}" ${h.aberto ? '' : 'disabled'}></div>`; }).join('')}</div>
        <div class="row mt" style="justify-content:flex-end"><button class="btn primary" id="salvar-h">Salvar horários</button></div>
      </div>

      <div class="card pad">
        <h3 class="cfg-h">${icon('heart', 18)} Folgas e férias</h3>
        <p class="muted small">Dias bloqueados não aparecem no link de agendamento.</p>
        <div class="row wrap"><input type="date" class="input" id="bq-d" style="max-width:180px" min="${DB.hoje()}"><input class="input" id="bq-m" placeholder="Motivo (ex.: curso)" style="max-width:220px"><button class="btn" id="bq-ok">Bloquear dia</button></div>
        <div class="list mt">${futuras.length ? futuras.map(b => `<div class="li" style="padding:8px 0"><div class="li-main"><b>${F.dataLonga(b.data)}</b><span>${e(b.motivo)}</span></div><button class="btn sm ghost" data-lib="${b.data}">Liberar</button></div>`).join('') : '<div class="muted small">Nenhum dia bloqueado.</div>'}</div>
      </div>

      <div class="card pad">
        <h3 class="cfg-h">${icon('download', 18)} Cópia de segurança</h3>
        <p class="muted small">No protótipo, os dados ficam salvos neste aparelho. Baixe uma cópia de vez em quando.</p>
        <div class="row wrap"><button class="btn" id="bk">${icon('download', 15)} Baixar cópia</button><label class="btn">${icon('upload', 15)} Restaurar<input type="file" id="rs" accept=".json" hidden></label></div>
        <div class="row wrap mt"><button class="btn ghost danger" id="reset">${icon('refresh', 15)} Recomeçar a demonstração</button></div>
      </div>
    </div>`;

    $('#ver-link').onclick = () => App.go('agendar');
    $('#cp-link').onclick = () => UI.copiar(`Agende seu horário comigo pelo link 💅\n${linkPublico()}\n\nEscolha o serviço, o dia e o horário que preferir. Eu confirmo pelo WhatsApp!`, 'Convite copiado!');
    const lf = $('#lf');
    lf.onchange = () => { UI.run(() => DB.salvarEstudio(Object.assign({}, E, { whatsapp: E.whatsapp, antecedencia_h: +lf.antecedencia_h.value, confirmar_auto: lf.confirmar_auto.checked })), 'Link atualizado.'); };
    $('#salvar-e').onclick = () => { const f = $('#ef'); if (UI.run(() => DB.salvarEstudio(Object.assign({}, E, { nome: f.nome.value, profissional: f.profissional.value, whatsapp: f.whatsapp.value, instagram: f.instagram.value, endereco: f.endereco.value })), 'Dados salvos.')) App.refresh(); };
    $$('.hr-row [data-ab]').forEach(c => c.onchange = () => { const row = c.closest('.hr-row'); $$('input[type=time]', row).forEach(i => { i.disabled = !c.checked; }); });
    $('#salvar-h').onclick = () => {
      const lista = $$('.hr-row').map(r => ({ dia: +r.dataset.d, aberto: $('[data-ab]', r).checked, abre: $('[data-abre]', r).value || '09:00', fecha: $('[data-fecha]', r).value || '18:00' }));
      if (UI.run(() => DB.salvarHorarios(lista), 'Horários salvos.')) App.refresh();
    };
    $('#bq-ok').onclick = () => { if (UI.run(() => DB.bloquearDia($('#bq-d').value, $('#bq-m').value.trim()), 'Dia bloqueado.')) App.refresh(); };
    $$('[data-lib]').forEach(b => b.onclick = () => { DB.desbloquearDia(b.dataset.lib); UI.toast('Dia liberado.'); App.refresh(); });
    $('#bk').onclick = () => UI.baixar(`thainail-backup-${DB.hoje()}.json`, DB.exportar(), 'application/json');
    $('#rs').onchange = ev => { const f = ev.target.files[0]; if (!f) return; f.text().then(t => { if (UI.run(() => DB.importar(t), 'Cópia restaurada.')) App.go('painel'); }); };
    $('#reset').onclick = async () => { if (await UI.confirmar('Apagar tudo e gerar os dados de demonstração de novo?', { ok: 'Recomeçar', danger: true })) { DB.recomecar(); UI.toast('Demonstração recomeçada.'); App.go('painel'); } };
  }

  return { title: 'Configurações', render, linkPublico };
})();
