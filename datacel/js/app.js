// Casca do sistema: login por PIN, rotas por perfil, menu, barra de ação rápida, atalhos de teclado e busca global
window.App = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  const ROTAS = [
    { id: 'painel', label: 'Painel', icon: 'painel' },
    { id: 'vender', label: 'Vender', icon: 'cart', perm: 'vender', kbd: 'F4' },
    { id: 'assistencia', label: 'Assistência', icon: 'tool' },
    { id: 'seminovos', label: 'Seminovos', icon: 'phone2' },
    { id: 'estoque', label: 'Estoque', icon: 'package' },
    { id: 'clientes', label: 'Clientes', icon: 'users' },
    { id: 'caixa', label: 'Caixa', icon: 'wallet', perm: 'caixa' },
    { id: 'financeiro', label: 'Financeiro', icon: 'chart', perm: 'financeiro' },
    { id: 'ajustes', label: 'Ajustes', icon: 'settings', perm: 'ajustes' },
    { id: 'aprovar', label: 'Aprovação do orçamento', publico: true },
    { id: 'acompanhar', label: 'Acompanhe seu conserto', publico: true }
  ];
  let atual = null;
  const permitida = r => r.publico || !r.perm || DB.pode(r.perm);

  function parseHash() {
    let h = location.hash.replace(/^#\/?/, '');
    if (h.startsWith('aprovar/')) return { rota: 'aprovar', params: { token: h.slice(8).split('?')[0] } };
    if (h.startsWith('acompanhar/')) return { rota: 'acompanhar', params: { token: h.slice(11).split('?')[0] } };
    const [rota, qs] = h.split('?');
    const params = {};
    new URLSearchParams(qs || '').forEach((v, k) => { params[k] = v; });
    return { rota: rota || 'painel', params };
  }
  function go(rota, params) {
    const alvo = '#/' + rota + (params && Object.keys(params).length ? '?' + new URLSearchParams(params).toString() : '');
    if (location.hash === alvo) render(); else location.hash = alvo;
  }

  // ------------------------------------------------------------ login
  function telaLogin() {
    const L = $('#login');
    $('#app').classList.add('hide'); L.classList.remove('hide');
    let escolhido = null, pin = '';
    const desenhar = () => {
      const us = DB.usuariosAtivos();
      L.innerHTML = `<div class="login-box">
        <div class="login-brand">${UI.logoDatacel(46, true)}<div class="login-sub">Loja de seminovos, acessórios e assistência técnica</div></div>
        ${!escolhido ? `<h2>Quem está usando?</h2>
          <div class="login-users">${us.map(u => `<button class="login-user" data-u="${u.id}">${UI.avatar(u.nome, 'lg p-' + u.perfil)}<b>${e(u.nome)}</b><span>${DB.PERFIS[u.perfil]}</span></button>`).join('')}</div>`
        : (() => { const u = DB.usuario(escolhido); return `<button class="btn ghost sm login-back" data-back>${icon('arrowLeft', 15)} Trocar usuário</button>
          <div class="login-who">${UI.avatar(u.nome, 'lg p-' + u.perfil)}<div><b>${e(u.nome)}</b><span>${DB.PERFIS[u.perfil]}</span></div></div>
          <h2>Digite seu PIN</h2>
          <div class="pin-dots">${[0, 1, 2, 3].map(i => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('')}</div>
          <div class="pin-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'x', 0, 'ok'].map(k => k === 'x' ? `<button data-k="x" aria-label="Apagar">${icon('undo', 18)}</button>` : k === 'ok' ? `<button data-k="ok" class="ok" aria-label="Entrar">${icon('check', 20)}</button>` : `<button data-k="${k}">${k}</button>`).join('')}</div>`; })()}
        <div class="login-hint">${icon('info', 14)} Demonstração: PIN 0000</div>
        <div class="login-dl">Sistema desenvolvido por <img src="assets/dl-icon.png" alt=""><b>datalyse</b></div>
      </div>`;
      $$('[data-u]', L).forEach(b => b.onclick = () => { escolhido = b.dataset.u; pin = ''; desenhar(); });
      const back = $('[data-back]', L); if (back) back.onclick = () => { escolhido = null; desenhar(); };
      $$('[data-k]', L).forEach(b => b.onclick = () => tecla(b.dataset.k));
    };
    const tecla = k => {
      if (!escolhido) return;
      if (k === 'x') pin = pin.slice(0, -1);
      else if (k === 'ok') return entrar();
      else if (pin.length < 4) pin += k;
      desenhar();
      if (pin.length === 4) setTimeout(entrar, 120);
    };
    const entrar = () => {
      try { DB.entrar(escolhido, pin); }
      catch (err) { pin = ''; desenhar(); $('.pin-dots', L).classList.add('shake'); UI.toast(err.message, 'err'); return; }
      L.classList.add('hide'); L.innerHTML = ''; document.removeEventListener('keydown', tecladoLogin);
      $('#app').classList.remove('hide');
      UI.toast(`Olá, ${DB.U.nome}!`, 'info');
      render();
    };
    const tecladoLogin = ev => {
      if (L.classList.contains('hide')) return;
      if (/^\d$/.test(ev.key)) tecla(ev.key);
      else if (ev.key === 'Backspace') tecla('x');
      else if (ev.key === 'Enter') tecla('ok');
      else if (ev.key === 'Escape' && escolhido) { escolhido = null; desenhar(); }
    };
    document.addEventListener('keydown', tecladoLogin);
    desenhar();
  }
  function trocarUsuario() { UI.fecharTodos(); DB.sair(); telaLogin(); }

  // ------------------------------------------------------------ render
  function render() {
    let { rota, params } = parseHash();
    let r = ROTAS.find(x => x.id === rota);
    if (r && r.publico) {
      atual = r;
      $('#login').classList.add('hide'); $('#app').classList.remove('hide');
      $('#app').classList.add('public');
      const root = $('#content'); root.innerHTML = ''; root.className = 'content';
      Pages[r.id].render(root, params);
      window.scrollTo(0, 0);
      return;
    }
    $('#app').classList.remove('public');
    if (!DB.U) { telaLogin(); return; }
    if (!r || !permitida(r)) {
      if (r) UI.toast('Seu perfil não tem acesso a essa tela.', 'err');
      r = ROTAS[0]; history.replaceState(null, '', '#/painel'); params = {};
    }
    atual = r;
    UI.fecharTodos();
    $('#app').classList.remove('nav-open');
    renderNav(); renderTop();
    const page = Pages[r.id];
    $('#page-title').textContent = page.title || r.label;
    $('#crumb').textContent = DB.S.cfg.loja.nome + ' · ' + F.dataLonga(DB.hoje());
    document.title = (page.title || r.label) + ' · ' + DB.S.cfg.loja.nome;
    const root = $('#content');
    root.innerHTML = '';
    root.className = 'content page-enter';
    document.querySelector('.main').classList.toggle('is-painel', r.id === 'painel');
    document.querySelector('.main').classList.toggle('dl-kit', r.id === 'painel' && DB.U && DB.U.perfil === 'adm'); // painel do dono: kit Datalyse
    void root.offsetWidth;
    page.render(root, params || {});
    window.scrollTo(0, 0);
  }
  function refresh() {
    if (!atual || atual.publico || !DB.U) return render();
    renderNav();
    const { params } = parseHash();
    const root = $('#content'), y = window.scrollY;
    root.className = 'content'; root.innerHTML = '';
    Pages[atual.id].render(root, params, { refresh: true });
    window.scrollTo(0, y);
  }

  function renderNav() {
    const abertas = DB.osAbertas().filter(o => !o.interna).length;
    const cont = { assistencia: abertas };
    $('#nav').innerHTML = ROTAS.filter(r => !r.publico && permitida(r)).map(r => {
      const n = cont[r.id];
      return `<a href="#/${r.id}" class="${atual && atual.id === r.id ? 'active' : ''}">${icon(r.icon, 18)}<span>${e(r.label)}</span>${n ? `<span class="badge-nav" title="OS em aberto">${n}</span>` : r.kbd ? `<span class="kbd-nav hide-touch">${r.kbd}</span>` : ''}</a>`;
    }).join('');
    $('#brand').innerHTML = `${UI.logoDatacel(38, true)}`;
    const cx = DB.caixaAberto();
    const prontos = DB.S.os.filter(o => o.status === 'pronto' && !o.interna).length;
    const minhas = DB.U.perfil === 'tecnico' ? DB.S.os.filter(o => o.tecnicoId === DB.U.id && ['aprovado', 'em_reparo', 'analise'].includes(o.status)).length : 0;
    $('#side-card').innerHTML = DB.U.perfil === 'tecnico'
      ? `<b>Sua bancada</b><div class="mt-s">${minhas} OS na sua fila</div>`
      : `<div class="row between"><b>Caixa</b>${cx ? '<span class="dot-ok">aberto</span>' : '<span class="dot-off">fechado</span>'}</div>
         <div class="mt-s">${prontos} aparelho(s) prontos para retirada</div>
         ${!cx && DB.pode('caixa') ? `<div class="mt-s"><a href="#/caixa" class="side-link">Abrir o caixa ›</a></div>` : ''}`;

    const tec = DB.U.perfil === 'tecnico';
    const bn = [['painel', 'Painel', 'painel'], ['assistencia', 'Assistência', 'tool'], [tec ? 'novaos' : 'vender', tec ? 'Nova OS' : 'Vender', tec ? 'plus' : 'cart'], ['estoque', 'Estoque', 'package']];
    $('#bottom-nav').innerHTML = bn.map(([id, l, ic], i) => i === 2
      ? `<a href="${tec ? '#' : '#/vender'}" class="pdv-fab ${atual && atual.id === id ? 'active' : ''}" id="bn-centro">${icon(ic, 20)}<span>${l}</span></a>`
      : `<a href="#/${id}" class="${atual && atual.id === id ? 'active' : ''}">${icon(ic, 20)}<span>${l}</span>${cont[id] ? `<i class="bn-dot">${cont[id]}</i>` : ''}</a>`).join('')
      + `<a href="#" id="bn-more">${icon('menu', 20)}<span>Mais</span></a>`;
    $('#bn-more').onclick = ev => { ev.preventDefault(); $('#app').classList.add('nav-open'); };
    if (tec) $('#bn-centro').onclick = ev => { ev.preventDefault(); Pages.assistencia.nova(); };
  }

  function renderTop() {
    const tema = document.documentElement.getAttribute('data-theme');
    $('#theme-btn').innerHTML = icon(tema === 'dark' ? 'sun' : 'moon', 18);
    $('#theme-btn').title = tema === 'dark' ? 'Tema claro' : 'Tema escuro';
    const qb = [`<button class="btn primary" id="qb-os" title="Nova OS (F2)">${icon('plus', 16)}<span>Nova OS</span><span class="kbd-in">F2</span></button>`];
    if (DB.pode('vender')) qb.push(`<button class="btn" id="qb-venda" title="Venda rápida (F4)">${icon('cart', 16)}<span>Venda rápida</span><span class="kbd-in">F4</span></button>`);
    if (DB.pode('avaliar')) qb.push(`<button class="btn" id="qb-aval" title="Avaliar aparelho / troca (F6)">${icon('swap', 16)}<span>Avaliar / troca</span><span class="kbd-in">F6</span></button>`);
    $('#quickbar').innerHTML = qb.join('');
    $('#qb-os').onclick = () => Pages.assistencia.nova();
    if ($('#qb-venda')) $('#qb-venda').onclick = () => go('vender');
    if ($('#qb-aval')) $('#qb-aval').onclick = () => Pages.seminovos.avaliar();
    $('#busca-btn').innerHTML = `${icon('search', 16)}<span>IMEI, OS, nome, telefone, CPF…</span><kbd>Ctrl K</kbd>`;
    const u = DB.U;
    $('#user-chip').innerHTML = `${UI.avatar(u.nome, 'p-' + u.perfil)}<div class="who"><b>${e(u.nome)}</b><span>${DB.PERFIS[u.perfil]}</span></div>
      <button class="btn sm" id="trocar-btn" title="Trocar usuário">${icon('logout', 15)}<span>Trocar usuário</span></button>`;
    $('#trocar-btn').onclick = trocarUsuario;
  }
  function alternarTema() {
    const t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('datacel-tema', t); } catch (err) { /* sem armazenamento */ }
    renderTop();
    if (atual && ['painel', 'financeiro'].includes(atual.id)) refresh();
  }

  // ------------------------------------------------------------ busca global (Ctrl+K ou /)
  function busca() {
    if (!DB.U) return;
    if ($('.palette')) return;
    const m = UI.modal({ cls: 'palette', body: `<div class="pal-in">${icon('search', 20)}<input class="palette-input" placeholder="Busque por IMEI, nº da OS, nome, telefone, CPF ou modelo" autocomplete="off" aria-label="Busca global"></div><div class="pal-res"></div>` });
    const inp = $('input', m.el), out = $('.pal-res', m.el);
    let itens = [], sel = 0;
    const desenhar = () => {
      const r = DB.buscaGlobal(inp.value);
      itens = [];
      if (!r) { out.innerHTML = `<div class="pal-tip">${icon('info', 16)} Dica: cole o IMEI (*#06#) para ver todo o histórico do aparelho.</div>`; return; }
      const grupo = (titulo, lista, fn) => lista.length ? `<div class="pal-group">${titulo}</div>` + lista.map(x => { const it = fn(x); itens.push(it); return `<div class="pal-item" data-i="${itens.length - 1}">${it.html}</div>`; }).join('') : '';
      const imei = inp.value.replace(/\D/g, '').length >= 5 && r.aparelhos.length;
      const gAp = () => grupo('Aparelhos', r.aparelhos, a => ({ go: () => Pages.seminovos.ficha(a.id), html: `<span class="li-ico tone-cyan">${icon('phone2', 16)}</span><div class="li-main"><b>${e(DB.descAparelho(a))} · ${e(a.cor)}</b><span>IMEI ${a.imei}${a.preco && DB.U.perfil !== 'tecnico' ? ' · ' + F.moeda(a.preco) : ''}${a.status === 'vendido' ? ' · histórico completo' : ''}</span></div>${UI.badge(a.status)}` }));
      out.innerHTML = (imei ? gAp() : '') + grupo('Clientes', r.clientes, c => ({ go: () => Pages.clientes.ficha(c.id), html: `${UI.avatar(c.nome, 'sm')}<div class="li-main"><b>${e(c.nome)}</b><span>${F.fone(c.telefone)}${c.cpfCnpj ? ' · ' + F.doc(c.cpfCnpj) : ''}</span></div>` }))
        + grupo('Ordens de serviço', r.os, o => ({ go: () => Pages.assistencia.ficha(o.id), html: `<span class="li-ico tone-blue">${icon('tool', 16)}</span><div class="li-main"><b>OS #${o.num} · ${e(DB.descOS(o))}</b><span>${e(o.clienteId ? DB.nomeCliente(o.clienteId) : 'OS interna')}${o.aparelho.imei ? ' · IMEI ' + o.aparelho.imei : ''}</span></div>${UI.badge(o.status)}` }))
        + (imei ? '' : gAp())
        + grupo('Vendas', DB.pode('vender') ? r.vendas : [], v => ({ go: () => Pages.vender.verVenda(v.id), html: `<span class="li-ico tone-green">${icon('receipt', 16)}</span><div class="li-main"><b>Venda #${v.num} · ${F.dataHora(v.dt)}</b><span>${e(v.clienteId ? DB.nomeCliente(v.clienteId) : 'Sem cliente')} · ${e(v.itens.map(l => l.desc).join(', ')).slice(0, 80)}</span></div><b>${F.moeda(v.total)}</b>` }));
      if (!itens.length) out.innerHTML = UI.empty('Nada encontrado para essa busca.', 'search');
      sel = 0; marcar();
      $$('.pal-item', out).forEach(x => { x.onmousedown = ev => { ev.preventDefault(); abrir(+x.dataset.i); }; });
    };
    const marcar = () => $$('.pal-item', out).forEach(x => x.classList.toggle('sel', +x.dataset.i === sel));
    const abrir = i => { const it = itens[i]; if (!it) return; m.close(); it.go(); };
    inp.addEventListener('input', UI.debounce(desenhar, 90));
    inp.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); sel = Math.min(itens.length - 1, sel + 1); marcar(); const s = $('.pal-item.sel', out); if (s) s.scrollIntoView({ block: 'nearest' }); }
      if (ev.key === 'ArrowUp') { ev.preventDefault(); sel = Math.max(0, sel - 1); marcar(); const s = $('.pal-item.sel', out); if (s) s.scrollIntoView({ block: 'nearest' }); }
      if (ev.key === 'Enter') { ev.preventDefault(); abrir(sel); }
    });
    desenhar();
  }

  // ------------------------------------------------------------ atalhos
  function atalhos(ev) {
    if (!DB.U || (atual && atual.publico) || !$('#login').classList.contains('hide')) return;
    const emCampo = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName) || ev.target.isContentEditable;
    if (ev.key === 'F2') { ev.preventDefault(); UI.fecharTodos(); Pages.assistencia.nova(); }
    else if (ev.key === 'F4') { ev.preventDefault(); if (DB.pode('vender')) { UI.fecharTodos(); go('vender'); } else UI.toast('Seu perfil não faz vendas.', 'err'); }
    else if (ev.key === 'F6') { ev.preventDefault(); if (DB.pode('avaliar') || DB.pode('checklistTecnico')) { UI.fecharTodos(); Pages.seminovos.avaliar(); } }
    else if ((ev.key === 'k' || ev.key === 'K') && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); busca(); }
    else if (ev.key === '/' && !emCampo && !UI.topModal()) { ev.preventDefault(); busca(); }
  }

  function init() {
    $('#menu-btn').innerHTML = icon('menu', 20);
    const desktop = () => window.matchMedia('(min-width: 921px)').matches;
    try { if (localStorage.getItem('datacel-menu') === 'escondido') $('#app').classList.add('side-hidden'); } catch (err) { /* */ }
    $('#menu-btn').onclick = () => {
      if (desktop()) { const esc = $('#app').classList.toggle('side-hidden'); try { localStorage.setItem('datacel-menu', esc ? 'escondido' : 'visivel'); } catch (err) { /* */ } }
      else $('#app').classList.toggle('nav-open');
    };
    $('#app').addEventListener('click', ev => { if (ev.target === $('#app')) $('#app').classList.remove('nav-open'); });
    $('#nav').addEventListener('click', ev => { if (ev.target.closest('a')) $('#app').classList.remove('nav-open'); });
    $('#theme-btn').onclick = alternarTema;
    $('#busca-btn').onclick = busca;
    document.addEventListener('keydown', atalhos);
    window.addEventListener('hashchange', render);
    render();
    if (DB.S.gerado_em === DB.hoje() && !DB.S.alterado && DB.U) UI.toast('Dados de demonstração gerados para hoje.', 'info');
  }

  document.addEventListener('DOMContentLoaded', init);
  return { go, render, refresh, busca, trocarUsuario, get atual() { return atual; } };
})();
