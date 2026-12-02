window.Pages = window.Pages || {};
// Página pública: o que o cliente vê ao abrir o link de agendamento (sem login)
Pages.reservar = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let st = null;

  // Seções do cardápio de serviços na página da cliente
  const SECOES = [['Cabelo', ['cabelo', 'escova', 'tratamento', 'quimica']], ['Unhas', ['unhas', 'unhas_gel']],
    ['Sobrancelha, depilação e estética', ['sobrancelha', 'depilacao', 'estetica']]];
  function novoEstado() { return { servicos: [], barbeiro_id: '', data: null, inicio: null, nome: '', whatsapp: '', aceita: true, feito: null }; }

  function render(root, params, opts) {
    if (!st || !(opts && opts.refresh)) st = novoEstado();
    const L = DB.S.loja, H = DB.hoje(), hHoje = DB.horarioDia(H);
    if (!st.data) {
      for (let i = 0; i < 14; i++) { const d = F.addDias(H, i); if (DB.horarioDia(d) && (i > 0 || DB.agoraMin() + L.antecedencia_min < hHoje.fecha - 30)) { st.data = d; break; } }
    }
    root.innerHTML = `
      <div class="demo-banner">${icon('info', 16)}<span>Demonstração: é isso que a cliente vê ao abrir <b>${e(L.link)}</b> no celular.</span><a href="#/agenda">Voltar ao sistema</a></div>
      <div class="pub-hero">
        <div class="brand-logo">${UI.logoMarca(46)}</div>
        <h2>${UI.nomeMarca(L.nome)}</h2>
        <div class="tag">Beleza &amp; bem-estar</div>
        <p>${e(L.endereco)}</p>
        <p style="margin-top:6px">${hHoje ? `${DB.agoraMin() < hHoje.fecha ? 'Aberto hoje até ' + F.hm(hHoje.fecha) : 'Já fechou por hoje'}` : 'Fechado hoje'} · WhatsApp ${F.whats(L.whatsapp)}</p>
      </div>
      <div id="pub"></div>`;
    desenhar(root);
  }

  function desenhar(root) {
    const box = $('#pub', root), H = DB.hoje();
    if (st.feito) return sucesso(box, root);
    const servs = DB.servicosAtivos().filter(s => s.no_link !== false);
    const dur = DB.duracaoServicos(st.servicos), preco = DB.precoServicos(st.servicos);
    // só aparecem as profissionais que fazem tudo o que a cliente escolheu
    const aptas = st.servicos.length ? DB.quemFaz(st.servicos) : DB.barbeirosAtivos();
    if (st.barbeiro_id && !aptas.some(b => b.id === st.barbeiro_id)) st.barbeiro_id = '';
    const livres = dur && st.data && aptas.length ? DB.horariosLivres(st.barbeiro_id || null, st.data, dur, { publico: true, servicos: st.servicos }) : [];
    if (st.inicio && !livres.some(x => x.hora === st.inicio)) st.inicio = null;
    const pronto = st.servicos.length && aptas.length && st.data && st.inicio;
    let dias = '';
    for (let i = 0; i < 14; i++) {
      const d = F.addDias(H, i), b = st.barbeiro_id && DB.barbeiro(st.barbeiro_id);
      const fechado = !DB.horarioDia(d) || (b && DB.ausencia(b, d));
      dias += `<button type="button" class="day ${d === st.data ? 'on' : ''}" data-d="${d}" ${fechado ? 'disabled' : ''}><small>${i === 0 ? 'hoje' : i === 1 ? 'amanhã' : F.diaSemanaCurto(d)}</small><b>${d.slice(8)}</b></button>`;
    }
    const grupos = [['Manhã', 0, 720], ['Tarde', 720, 1080], ['Noite', 1080, 1440]];
    box.innerHTML = `
      <div class="pub-sec"><h3><span class="n">1</span> Escolha o serviço</h3>
        ${SECOES.map(([titulo, cats]) => {
          const ss = servs.filter(s => cats.includes(s.categoria));
          return ss.length ? `<div class="slot-group">${titulo}</div><div class="svc-grid">${ss.map(s => `<button type="button" class="svc ${st.servicos.includes(s.id) ? 'on' : ''}" data-s="${s.id}"><b>${e(s.nome)}</b><span>${F.duracao(s.duracao)} · ${F.moeda(s.preco)}</span></button>`).join('')}</div>` : '';
        }).join('')}</div>
      <div class="pub-sec"><h3><span class="n">2</span> Com quem?</h3>
        <div class="pub-barbers">
          <button type="button" class="svc ${!st.barbeiro_id ? 'on' : ''}" data-b=""><b>Sem preferência</b><span>quem estiver livre</span></button>
          ${aptas.map(b => `<button type="button" class="svc ${st.barbeiro_id === b.id ? 'on' : ''}" data-b="${b.id}" style="flex-direction:row;align-items:center;gap:8px">${UI.avatarBarbeiro(b, 30)}<div style="min-width:0"><b style="display:block">${e(b.nome.split(' ')[0])}</b><span class="xs ellipsis" style="display:block">${e(b.obs || '')}</span></div></button>`).join('')}
        </div></div>
      <div class="pub-sec"><h3><span class="n">3</span> Dia e horário</h3>
        <div class="days">${dias}</div>
        <div class="mt-s">${!dur ? '<div class="muted small">Escolha o serviço para ver os horários.</div>'
          : !aptas.length ? `<div class="alert warn">${icon('users', 16)}<div>Esses serviços são feitos por profissionais diferentes. Agende um de cada vez (por exemplo: primeiro o cabelo, depois as unhas).</div></div>`
          : !livres.length ? `<div class="alert warn">${icon('calendar', 16)}<div>Sem horário livre nesse dia${st.barbeiro_id ? ' com ' + e(DB.barbeiro(st.barbeiro_id).nome.split(' ')[0]) : ''}. Tente outro dia${st.barbeiro_id ? ' ou "sem preferência"' : ''}.</div></div>`
          : grupos.map(([n, a, z]) => { const g = livres.filter(x => x.mins >= a && x.mins < z); return g.length ? `<div class="slot-group">${n}</div><div class="slots">${g.map(x => `<button type="button" class="slot ${x.hora === st.inicio ? 'on' : ''}" data-h="${x.hora}">${x.hora}</button>`).join('')}</div>` : ''; }).join('')}</div></div>
      <div class="pub-sec"><h3><span class="n">4</span> Seus dados</h3>
        <div class="form-grid">
          <div class="field"><label for="pb-nome">Seu nome</label><input class="input" id="pb-nome" value="${e(st.nome)}" autocomplete="name"></div>
          <div class="field"><label for="pb-w">WhatsApp</label><input class="input" id="pb-w" value="${e(st.whatsapp)}" inputmode="tel" placeholder="(13) 99999-9999" autocomplete="tel"></div>
        </div>
        <label class="check small mt-s"><input type="checkbox" id="pb-ok" ${st.aceita ? 'checked' : ''}> Aceito receber o lembrete do horário pelo WhatsApp</label>
        <div class="xs muted mt-s">Seus dados são usados só para o agendamento, conforme a LGPD.</div></div>
      <div class="pub-foot">
        <div style="flex:1;min-width:0">${st.servicos.length ? `<b class="ellipsis" style="display:block">${e(DB.nomesServicos(st.servicos))}</b><span class="small muted">${F.duracao(dur)} · ${F.moeda(preco)}${st.inicio ? ' · ' + DB.quando(st.data) + ' às ' + st.inicio : ''}</span>` : '<span class="muted">Escolha o serviço</span>'}</div>
        <button class="btn primary lg" id="pb-conf" ${pronto ? '' : 'disabled'}>Agendar</button>
      </div>`;

    $$('[data-s]', box).forEach(b => b.onclick = () => { const id = b.dataset.s; st.servicos = st.servicos.includes(id) ? st.servicos.filter(x => x !== id) : st.servicos.concat([id]); desenhar(root); });
    $$('[data-b]', box).forEach(b => b.onclick = () => { st.barbeiro_id = b.dataset.b; desenhar(root); });
    $$('[data-d]', box).forEach(b => b.onclick = () => { st.data = b.dataset.d; desenhar(root); });
    $$('[data-h]', box).forEach(b => b.onclick = () => { st.inicio = b.dataset.h; desenhar(root); setTimeout(() => $('#pb-nome').focus(), 30); });
    $('#pb-nome', box).oninput = ev => { st.nome = ev.target.value; };
    $('#pb-w', box).oninput = ev => { st.whatsapp = ev.target.value; };
    $('#pb-ok', box).onchange = ev => { st.aceita = ev.target.checked; };
    $('#pb-conf', box).onclick = () => {
      const a = UI.run(() => DB.criarAgendamento({ cliente: { novo: { nome: st.nome, whatsapp: st.whatsapp } }, barbeiro_id: st.barbeiro_id || null,
        servicos: st.servicos, data: st.data, inicio: st.inicio, origem: 'link' }, { publico: true }));
      if (!a) return;
      if (!st.aceita) { const c = DB.cliente(a.cliente_id); c.aceita_msg = false; DB.salvar(); }
      st.feito = a.id;
      desenhar(root);
      window.scrollTo(0, 0);
    };
  }

  function sucesso(box, root) {
    const a = DB.agendamento(st.feito), b = DB.barbeiro(a.barbeiro_id);
    box.innerHTML = `<div class="pub-sec c" style="padding-top:28px">
      <div class="success-ring">${icon('check', 34)}</div>
      <h3 style="justify-content:center;font-size:20px">Horário marcado!</h3>
      <div style="font-size:16px"><b>${F.dataLonga(a.data)}</b> às <b>${a.inicio}</b></div>
      <div class="muted mt-s">${e(DB.nomesServicos(a.servicos))} com ${e(b.nome.split(' ')[0])} · ${F.moeda(DB.precoServicos(a.servicos))}</div>
      <div class="card pad mt" style="text-align:left">${icon('message', 16)} Na véspera você recebe um lembrete no WhatsApp. Se precisar remarcar, é só responder a mensagem.</div>
      <div class="col mt" style="align-items:stretch">
        <button class="btn primary" id="pb-ver">${icon('calendar', 16)} Ver como ficou na agenda do salão</button>
        <button class="btn" id="pb-outro">Fazer outro agendamento</button>
      </div>
      <div class="xs muted mt">Na demonstração, este agendamento entrou na agenda com o ícone de "veio pelo link".</div></div>`;
    $('#pb-ver', box).onclick = () => App.go('agenda', { data: a.data, ag: a.id });
    $('#pb-outro', box).onclick = () => { st = novoEstado(); App.refresh(); };
  }

  return { title: 'Link de agendamento', render };
})();
