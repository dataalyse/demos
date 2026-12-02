// Link de agendamento: a página que a cliente abre pelo Instagram/WhatsApp
window.Pages = window.Pages || {};
Pages.agendar = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let st = null;
  const novo = () => ({ sid: null, data: null, hora: null, feito: null });

  function render(root) {
    if (!st || st.feito) st = novo();
    const E = DB.S.estudio;
    root.innerHTML = `
      <div class="pub-bar">${icon('eye', 15)}<span>Você está vendo como a cliente vê</span><a href="#/config">Voltar ao sistema</a></div>
      <div class="pub">
        <header class="pub-head">${UI.logoMarca(96)}
          <h1>${e(E.nome)}</h1><p>${e(E.profissional)} · design de sobrancelhas</p>
          <div class="pub-info">${E.instagram ? `<span>${icon('insta', 14)} ${e(E.instagram)}</span>` : ''}${E.endereco ? `<span>${icon('store', 14)} ${e(E.endereco)}</span>` : ''}</div>
        </header>
        <div id="pub-body"></div>
        <div class="pub-foot">Agendamento online por <b>datalyse</b></div>
      </div>`;
    desenhar();
  }

  function passo(n, titulo, done, resumo) {
    return `<div class="pub-step ${done ? 'done' : ''}"><span class="n">${done ? icon('check', 14) : n}</span><b>${titulo}</b>${resumo ? `<span class="res">${resumo}</span><button class="lnk" data-voltar="${n}">trocar</button>` : ''}</div>`;
  }

  function desenhar() {
    const el = $('#pub-body'); if (!el) return;
    if (st.feito) return sucesso(el);
    const s = st.sid && DB.servico(st.sid);
    let html = '';
    // 1. serviço
    if (!s) {
      html += passo(1, 'Escolha o serviço') + `<div class="pub-servs">${DB.servicosAtivos().filter(x => x.no_link !== false).map(x => `
        <button class="pub-serv" data-s="${x.id}" style="--c:${x.cor}"><i></i><div><b>${e(x.nome)}</b><span>${e(x.descricao || '')}</span></div><div class="pr"><b>${F.moeda(x.preco)}</b><span>${F.duracao(x.duracao)}</span></div></button>`).join('')}</div>`;
    } else {
      html += passo(1, 'Serviço', true, `${e(s.nome)} · ${F.moeda(s.preco)}`);
      // 2. dia
      const dias = []; for (let i = 0; i < 21; i++) dias.push(F.addDias(DB.hoje(), i));
      if (!st.data) {
        html += passo(2, 'Escolha o dia') + `<div class="pub-dias">${dias.map(d => { const livres = DB.horariosLivres(d, s.duracao, { publico: true }).length;
          return `<button class="pub-dia" data-d="${d}" ${livres ? '' : 'disabled'}><span>${F.diaSemanaCurto(d)}</span><b>${F.parseData(d).getDate()}</b><small>${livres ? F.mesAno(d.slice(0, 7)).slice(0, 3).toLowerCase() : DB.horarioDia(d) ? 'lotado' : 'fechado'}</small></button>`; }).join('')}</div>`;
      } else {
        html += passo(2, 'Dia', true, F.dataLonga(st.data));
        // 3. horário
        const livres = DB.horariosLivres(st.data, s.duracao, { publico: true });
        if (!st.hora) {
          html += passo(3, 'Escolha o horário') + (livres.length ? `<div class="pub-horas">${livres.map(h => `<button class="pub-hora" data-h="${h}">${h}</button>`).join('')}</div>` : '<div class="muted small" style="padding:8px 0 16px">Esse dia acabou de lotar. Escolha outro, por favor.</div>');
        } else {
          html += passo(3, 'Horário', true, `${st.hora} às ${F.hm(F.min(st.hora) + s.duracao)}`);
          html += passo(4, 'Seus dados') + `<form class="pub-form" id="pf" novalidate>
            <div class="field"><label for="p-nome">Seu nome</label><input class="input" id="p-nome" autocomplete="name" placeholder="Nome e sobrenome"></div>
            <div class="field"><label for="p-fone">WhatsApp</label><input class="input" id="p-fone" inputmode="tel" autocomplete="tel" placeholder="(24) 99999-9999"></div>
            <div class="field"><label for="p-obs">Quer contar algo? (opcional)</label><input class="input" id="p-obs" placeholder="Ex.: formato que você gosta, se quer buço junto..."></div>
            <button class="btn primary lg block" type="submit">${icon('check', 18)} Pedir este horário</button>
            <div class="xs muted c">${DB.S.estudio.confirmar_auto ? 'Seu horário fica confirmado na hora.' : `A ${e(DB.S.estudio.profissional)} confirma pelo WhatsApp.`}</div>
          </form>`;
        }
      }
    }
    el.innerHTML = html;
    $$('[data-s]', el).forEach(b => b.onclick = () => { st.sid = b.dataset.s; desenhar(); });
    $$('[data-d]', el).forEach(b => b.onclick = () => { st.data = b.dataset.d; desenhar(); });
    $$('[data-h]', el).forEach(b => b.onclick = () => { st.hora = b.dataset.h; desenhar(); setTimeout(() => $('#p-nome') && $('#p-nome').focus(), 30); });
    $$('[data-voltar]', el).forEach(b => b.onclick = () => { const n = +b.dataset.voltar; if (n <= 1) st.sid = null; if (n <= 2) st.data = null; st.hora = null; desenhar(); });
    const f = $('#pf');
    if (f) f.onsubmit = ev => {
      ev.preventDefault();
      const r = UI.run(() => DB.pedirPeloLink({ nome: $('#p-nome').value, whatsapp: $('#p-fone').value, servico_id: st.sid, data: st.data, hora: st.hora, obs: $('#p-obs').value.trim() }));
      if (r) { st.feito = r; desenhar(); window.scrollTo(0, 0); }
      else if (!DB.horariosLivres(st.data, s.duracao, { publico: true }).includes(st.hora)) { st.hora = null; desenhar(); }
    };
  }

  function sucesso(el) {
    const a = st.feito, s = DB.servico(a.servico_id), c = DB.cliente(a.cliente_id), E = DB.S.estudio;
    const conf = a.status === 'confirmado';
    const txt = `Oi, ${E.profissional}! Acabei de pedir um horário pelo link ✨\n${s.nome}\n${F.dataLonga(a.data)} às ${a.hora}\nNome: ${c.nome}`;
    el.innerHTML = `<div class="pub-ok"><div class="success-ring">${icon('check', 34)}</div>
      <h2>${conf ? 'Horário confirmado!' : 'Pedido enviado!'}</h2>
      <p class="muted">${conf ? 'Te espero lá.' : `A ${e(E.profissional)} vai confirmar pelo WhatsApp em breve.`}</p>
      <div class="pub-resumo"><div><span>Serviço</span><b>${e(s.nome)}</b></div><div><span>Quando</span><b>${F.dataLonga(a.data)} às ${a.hora}</b></div><div><span>Valor</span><b>${F.moeda(a.preco)}</b></div>${E.endereco ? `<div><span>Onde</span><b>${e(E.endereco)}</b></div>` : ''}</div>
      ${E.whatsapp ? `<a class="btn primary lg block" target="_blank" href="${UI.whatsLink(E.whatsapp, txt)}">${icon('message', 18)} Avisar no WhatsApp</a>` : ''}
      <button class="btn block mt-s" id="outro">Agendar outro horário</button>
      <div class="xs muted mt">(No protótipo, esse pedido já apareceu na Agenda do sistema.)</div></div>`;
    $('#outro').onclick = () => { st = novo(); desenhar(); };
  }

  return { title: 'Link de agendamento', render };
})();
