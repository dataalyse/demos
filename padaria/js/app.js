// Casca do sistema: rotas, menu por perfil, topo, busca rápida (Ctrl+K), tema
window.App = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  const TODOS = ['admin', 'caixa', 'producao'];
  const ROTAS = [
    { id: 'painel', label: 'Painel', icon: 'painel', perfis: ['admin'], grupo: 'Início' },
    { id: 'balcao', label: 'Balcão (vender)', icon: 'cart', perfis: TODOS, grupo: 'Início', kbd: 'F2' },
    { id: 'vendas', label: 'Vendas e caixa', icon: 'receipt', perfis: ['admin', 'caixa'], grupo: 'Balcão' },
    { id: 'encomendas', label: 'Encomendas', icon: 'cake', perfis: TODOS, grupo: 'Balcão' },
    { id: 'clientes', label: 'Clientes e fiado', icon: 'book', perfis: ['admin', 'caixa'], grupo: 'Balcão' },
    { id: 'producao', label: 'Produção e sobras', icon: 'oven', perfis: TODOS, grupo: 'Produção' },
    { id: 'estoque', label: 'Estoque', icon: 'package', perfis: ['admin', 'producao'], grupo: 'Produção' },
    { id: 'produtos', label: 'Produtos e custos', icon: 'tag', perfis: ['admin'], grupo: 'Gestão' },
    { id: 'financeiro', label: 'Financeiro', icon: 'banknote', perfis: ['admin'], grupo: 'Gestão' },
    { id: 'config', label: 'Configurações', icon: 'settings', perfis: ['admin'], grupo: 'Gestão' },
    { id: 'encomendar', label: 'Link de encomenda', icon: 'link', perfis: TODOS, grupo: 'Divulgação', publico: true }
  ];
  const INICIO = { admin: 'painel', caixa: 'balcao', producao: 'producao' };
  let atual = null;

  function permitidas() { const p = DB.usuario().perfil; return ROTAS.filter(r => r.perfis.includes(p)); }
  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '');
    const [rota, qs] = h.split('?');
    const params = {};
    new URLSearchParams(qs || '').forEach((v, k) => { params[k] = v; });
    return { rota: rota || INICIO[DB.usuario().perfil], params };
  }
  function go(rota, params) {
    const qs = params ? '?' + new URLSearchParams(params).toString() : '';
    const alvo = '#/' + rota + qs;
    if (location.hash === alvo) render(); else location.hash = alvo;
  }
  function goStr(s) { const [rt, qs] = s.split('?'); go(rt, qs ? Object.fromEntries(new URLSearchParams(qs)) : null); }

  function render() {
    let { rota, params } = parseHash();
    const ok = permitidas();
    let r = ok.find(x => x.id === rota);
    if (!r) { r = ok.find(x => x.id === INICIO[DB.usuario().perfil]) || ok[0]; if (rota !== r.id) history.replaceState(null, '', '#/' + r.id); params = {}; }
    atual = r;
    $('#app').classList.remove('nav-open');
    $('#app').classList.toggle('public', !!r.publico);
    renderNav();
    renderTop();
    const page = Pages[r.id];
    $('#page-title').textContent = page.title || r.label;
    $('#crumb').textContent = DB.S.loja.nome + ' · ' + r.grupo;
    document.title = (page.title || r.label) + ' · ' + DB.S.loja.nome;
    const root = $('#content');
    root.innerHTML = '';
    root.className = 'content page-enter';
    document.querySelector('.main').classList.toggle('is-painel', r.id === 'painel');
    void root.offsetWidth;
    page.render(root, params || {});
    window.scrollTo(0, 0);
  }
  // Re-renderiza a página atual sem mudar a rota (após salvar algo)
  function refresh() {
    renderNav(); renderTop();
    const { params } = parseHash();
    const root = $('#content');
    const y = window.scrollY;
    root.className = 'content';
    root.innerHTML = '';
    Pages[atual.id].render(root, params, { refresh: true });
    window.scrollTo(0, y);
  }

  function contadores() {
    const H = DB.hoje();
    const ontem = F.addDias(H, -1);
    return {
      encomendas: DB.encomendasDoDia(H).filter(x => ['pendente', 'em_producao', 'pronta'].includes(x.status)).length + DB.S.encomendas.filter(x => DB.encomendaAtrasada(x) && x.retirada_data < H).length,
      estoque: DB.insumosBaixos().length + DB.revendaBaixa().length,
      clientes: DB.vwFiado().filter(x => x.situacao === 'vencido').length,
      producao: DB.produzidos().filter(p => { const r = DB.registroProducao(ontem, p.id); return r && r.sobra == null; }).length
    };
  }
  function renderNav() {
    const ok = permitidas();
    const cont = contadores();
    let html = '', grupo = '';
    ok.forEach(r => {
      if (r.grupo !== grupo) { grupo = r.grupo; html += `<div class="nav-group">${e(grupo)}</div>`; }
      const n = cont[r.id];
      html += `<a href="#/${r.id}" class="${atual && atual.id === r.id ? 'active' : ''}">${icon(r.icon, 18)}<span>${e(r.label)}</span>
        ${n ? `<span class="badge-nav" title="Itens que pedem atenção">${n}</span>` : r.kbd ? `<span class="kbd-nav">${r.kbd}</span>` : ''}</a>`;
    });
    $('#nav').innerHTML = html;
    $('#brand-name').innerHTML = UI.nomeMarca(DB.S.loja.nome);

    // cartão "hoje na padaria"
    const H = DB.hoje();
    const card = $('#side-card');
    const hd = DB.horarioDia(H);
    if (!hd) card.innerHTML = `<div><b>Hoje a padaria não abre</b></div><div style="margin-top:4px">Bom descanso!</div>`;
    else {
      const vs = DB.vendasDoDia(H).filter(v => v.status === 'finalizada' && v.tipo !== 'sinal');
      const encs = DB.encomendasDoDia(H).filter(x => x.status !== 'entregue');
      const prox = encs[0];
      const aberta = DB.agoraMin() >= hd.abre && DB.agoraMin() < hd.fecha && !DB.caixaFechado(H);
      card.innerHTML = `<div><span class="dot"></span><b>${aberta ? 'Padaria aberta' : DB.caixaFechado(H) ? 'Caixa de hoje fechado' : 'Padaria fechada agora'}</b></div>
        <div style="margin-top:4px">${vs.length} venda(s) hoje${DB.pode('admin') ? ` · ${F.moeda(vs.reduce((s, v) => s + v.total, 0))}` : ''}</div>
        ${prox ? `<div style="margin-top:6px">Encomenda: <b>${prox.retirada_hora}</b> · ${e(DB.cliente(prox.cliente_id).nome.split(' ')[0])} (#${prox.numero})</div>` : `<div style="margin-top:6px">Nenhuma encomenda para retirar hoje</div>`}`;
    }

    // navegação inferior (celular)
    const bn = [['painel', 'Painel', 'painel'], ['producao', 'Produção', 'oven'], ['balcao', 'Vender', 'cart'], ['encomendas', 'Encomendas', 'cake']]
      .filter(([id]) => ok.some(r => r.id === id));
    $('#bottom-nav').innerHTML = bn.map(([id, l, ic]) => `<a href="#/${id}" class="${id === 'balcao' ? 'pdv-fab' : ''} ${atual && atual.id === id ? 'active' : ''}">${icon(ic, 20)}<span>${l}</span></a>`).join('')
      + `<a href="#" id="bn-more">${icon('menu', 20)}<span>Mais</span></a>`;
    $('#bn-more').onclick = ev => { ev.preventDefault(); $('#app').classList.add('nav-open'); };
  }

  function renderTop() {
    const u = DB.usuario();
    $('#user-chip').innerHTML = `<span class="avatar">${F.iniciais(u.nome)}</span><span class="who"><b>${e(u.nome)}</b><span>${UI.PERFIS[u.perfil]}</span></span>${icon('chevronDown', 16)}`;
    const tema = document.documentElement.getAttribute('data-theme');
    $('#theme-btn').innerHTML = icon(tema === 'dark' ? 'sun' : 'moon', 18);
    $('#theme-btn').title = tema === 'dark' ? 'Tema claro' : 'Tema escuro';
  }

  function menuUsuario() {
    const wrap = $('#user-chip').parentElement;
    const existente = $('.menu', wrap);
    if (existente) { existente.remove(); return; }
    const u = DB.usuario();
    const m = document.createElement('div');
    m.className = 'menu'; m.setAttribute('role', 'menu');
    m.innerHTML = `<div class="menu-title">Entrar como (demonstração)</div>` +
      DB.S.usuarios.filter(x => x.ativo !== false).map(x => `<button data-u="${x.id}" class="${x.id === u.id ? 'sel' : ''}" role="menuitem">
        <span class="avatar" style="width:28px;height:28px;font-size:11px">${F.iniciais(x.nome)}</span>
        <span style="flex:1"><b style="display:block;font-size:13px">${e(x.nome)}</b><span class="xs muted">${UI.PERFIS[x.perfil]}</span></span>
        ${x.id === u.id ? icon('check', 16) : ''}</button>`).join('') +
      `<div class="xs muted" style="padding:8px 10px 4px;max-width:250px">Cada perfil vê só o que pode usar. Na versão final, cada pessoa entra com e-mail e senha.</div>`;
    wrap.appendChild(m);
    $$('[data-u]', m).forEach(b => b.onclick = () => {
      DB.trocarUsuario(b.dataset.u); m.remove();
      UI.toast('Agora você está como ' + DB.usuario().nome + ' (' + UI.PERFIS[DB.usuario().perfil] + ').', 'info');
      if (!permitidas().some(r => atual && r.id === atual.id)) go(INICIO[DB.usuario().perfil]); else render();
    });
    setTimeout(() => document.addEventListener('click', function fora(ev) {
      if (!wrap.contains(ev.target)) { m.remove(); document.removeEventListener('click', fora); }
    }), 0);
  }

  function alternarTema() {
    const t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('padaria-tema', t); } catch (err) { /* sem armazenamento */ }
    renderTop();
    if (atual && ['painel', 'vendas', 'financeiro'].includes(atual.id)) refresh();
  }

  // ------------------------------------------------------------ busca rápida
  function paleta() {
    if (document.querySelector('.palette')) return;
    const pode = id => permitidas().some(r => r.id === id);
    const acoes = [
      { g: 'Ações', t: 'Nova venda no balcão', s: 'Balcão', ic: 'cart', run: () => go('balcao') },
      { g: 'Ações', t: 'Nova encomenda', s: 'Encomendas', ic: 'cake', run: () => { go('encomendas'); setTimeout(() => Pages.encomendas.nova(), 60); } },
      { g: 'Ações', t: 'Registrar produção de hoje', s: 'Produção', ic: 'oven', run: () => go('producao') },
      { g: 'Ações', t: 'Registrar sobras do dia', s: 'Produção', ic: 'trash', run: () => go('producao', { aba: 'sobras' }) },
      pode('clientes') && { g: 'Ações', t: 'Receber fiado', s: 'Caderneta', ic: 'book', run: () => go('clientes', { f: 'devendo' }) },
      pode('vendas') && { g: 'Ações', t: 'Fechar o caixa de hoje', s: 'Vendas e caixa', ic: 'lock', run: () => go('vendas', { fechar: 1 }) },
      pode('estoque') && { g: 'Ações', t: 'Entrada de insumo (chegou mercadoria)', s: 'Estoque', ic: 'truck', run: () => go('estoque') },
      { g: 'Ações', t: 'Ver o link de encomenda como o cliente vê', s: 'Divulgação', ic: 'link', run: () => go('encomendar') }
    ].filter(Boolean);
    const paginas = permitidas().map(r => ({ g: 'Ir para', t: r.label, s: r.grupo, ic: r.icon, run: () => go(r.id) }));
    const m = UI.modal({ cls: 'palette', body: '' });
    m.el.innerHTML = `<div style="position:relative">${icon('search', 20)}<input class="palette-input" placeholder="Buscar cliente, produto, tela ou ação..." aria-label="Busca rápida"></div><div class="modal-b"></div>
      <div class="modal-f" style="justify-content:flex-start;font-size:12px;color:var(--muted);gap:14px"><span><kbd>↑</kbd> <kbd>↓</kbd> navegar</span><span><kbd>Enter</kbd> abrir</span><span><kbd>Esc</kbd> fechar</span></div>`;
    $('svg', m.el).style.cssText = 'position:absolute;left:18px;top:19px;color:var(--primary)';
    const inp = $('input', m.el), lista = $('.modal-b', m.el);
    let itens = [], sel = 0;
    const desenhar = () => {
      const q = F.semAcento(inp.value.trim());
      const match = s => !q || F.semAcento(s).includes(q);
      itens = acoes.filter(a => match(a.t)).concat(paginas.filter(p => match(p.t)));
      if (q && pode('clientes')) DB.buscarClientes(inp.value, 5).forEach(c => {
        itens.push({ g: 'Clientes', t: c.nome, s: F.whats(c.whatsapp) + ' · ' + UI.infoCliente(c), ic: 'user', run: () => go('clientes', { id: c.id }) });
      });
      if (q && q.length >= 2) DB.produtosAtivos().filter(p => F.semAcento(p.nome).includes(q)).slice(0, 5).forEach(p => {
        itens.push({ g: 'Produtos', t: p.nome, s: F.moeda(p.preco) + (DB.porKg(p) ? '/kg' : '') + (pode('produtos') ? ' · margem ' + F.num(DB.margem(p), 0) + '%' : ''), ic: 'bread',
          run: () => pode('produtos') ? go('produtos', { id: p.id }) : go('balcao', { add: p.id }) });
      });
      sel = Math.min(sel, Math.max(0, itens.length - 1));
      let g = '';
      lista.innerHTML = itens.length ? itens.map((it, i) => {
        const cab = it.g !== g ? `<div class="pal-group">${e(it.g)}</div>` : ''; g = it.g;
        return cab + `<div class="pal-item ${i === sel ? 'sel' : ''}" data-i="${i}"><span class="li-ico tone-green" style="width:30px;height:30px">${icon(it.ic, 16)}</span><div class="li-main"><b>${e(it.t)}</b><span>${e(it.s || '')}</span></div></div>`;
      }).join('') : UI.empty('Nada encontrado para essa busca.', 'search');
      $$('.pal-item', lista).forEach(el => {
        el.onclick = () => { m.close(); itens[+el.dataset.i].run(); };
        el.onmousemove = () => { if (sel !== +el.dataset.i) { sel = +el.dataset.i; marcar(); } };
      });
    };
    const marcar = () => $$('.pal-item', lista).forEach(el => { el.classList.toggle('sel', +el.dataset.i === sel); if (+el.dataset.i === sel) el.scrollIntoView({ block: 'nearest' }); });
    inp.addEventListener('input', () => { sel = 0; desenhar(); });
    inp.addEventListener('keydown', ev => {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); sel = Math.min(itens.length - 1, sel + 1); marcar(); }
      if (ev.key === 'ArrowUp') { ev.preventDefault(); sel = Math.max(0, sel - 1); marcar(); }
      if (ev.key === 'Enter' && itens[sel]) { ev.preventDefault(); const it = itens[sel]; m.close(); it.run(); }
    });
    desenhar();
    setTimeout(() => inp.focus(), 20);
  }

  // ------------------------------------------------------------ início
  function init() {
    $('#brand-logo').innerHTML = UI.logoMarca(30);
    $('#menu-btn').innerHTML = icon('menu', 20);
    // No computador o botão esconde/mostra a barra lateral (e lembra a escolha); no celular abre o menu
    const desktop = () => window.matchMedia('(min-width: 921px)').matches;
    const marcarBotao = () => {
      const esc = $('#app').classList.contains('side-hidden');
      $('#menu-btn').title = desktop() ? (esc ? 'Mostrar menu' : 'Esconder menu') : 'Abrir menu';
      $('#menu-btn').setAttribute('aria-label', $('#menu-btn').title);
      $('#menu-btn').setAttribute('aria-expanded', desktop() ? String(!esc) : String($('#app').classList.contains('nav-open')));
    };
    try { if (localStorage.getItem('padaria-menu') === 'escondido') $('#app').classList.add('side-hidden'); } catch (err) { /* sem armazenamento */ }
    $('#menu-btn').onclick = () => {
      if (desktop()) {
        const esc = $('#app').classList.toggle('side-hidden');
        try { localStorage.setItem('padaria-menu', esc ? 'escondido' : 'visivel'); } catch (err) { /* sem armazenamento */ }
      } else $('#app').classList.toggle('nav-open');
      marcarBotao();
    };
    window.addEventListener('resize', UI.debounce(marcarBotao, 150));
    marcarBotao();
    $('#app').addEventListener('click', ev => { if (ev.target === $('#app')) $('#app').classList.remove('nav-open'); });
    $('#search-trigger').innerHTML = `${icon('search', 16)}<span>Buscar cliente, produto, ação...</span><kbd>Ctrl K</kbd>`;
    $('#search-trigger').onclick = paleta;
    $('#theme-btn').onclick = alternarTema;
    $('#user-chip').onclick = ev => { ev.stopPropagation(); menuUsuario(); };
    document.addEventListener('keydown', ev => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); paleta(); }
      if (ev.key === 'F2' && atual && atual.id !== 'balcao' && !document.querySelector('.overlay')) { ev.preventDefault(); go('balcao'); }
    });
    window.addEventListener('hashchange', render);
    render();
    if (DB.S.gerado_em !== DB.hoje()) {
      UI.toast(`Os dados de demonstração são de ${F.data(DB.S.gerado_em)}. Para trazer as datas para hoje: Configurações → Recomeçar a demonstração.`, 'info', 9000);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
  return { go, goStr, render, refresh, get atual() { return atual; } };
})();
