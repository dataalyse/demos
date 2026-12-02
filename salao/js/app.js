// Casca do sistema: rotas, menu por perfil, topo, busca rápida (Ctrl+K), tema
window.App = (function () {
  const { icon, $, $$, e } = Object.assign({ e: F.esc }, UI);
  const TODOS = ['admin', 'recepcao', 'barbeiro'];
  const ROTAS = [
    { id: 'painel', label: 'Painel', icon: 'painel', perfis: TODOS, grupo: 'Início' },
    { id: 'agenda', label: 'Agenda', icon: 'calendar', perfis: TODOS, grupo: 'Início', kbd: 'F2' },
    { id: 'caixa', label: 'Atendimentos e caixa', icon: 'receipt', perfis: TODOS, grupo: 'Balcão' },
    { id: 'clientes', label: 'Clientes', icon: 'users', perfis: TODOS, grupo: 'Balcão' },
    { id: 'clube', label: 'Clube de assinatura', icon: 'crown', perfis: ['admin', 'recepcao'], grupo: 'Balcão' },
    { id: 'equipe', label: 'Equipe e comissões', labelBarbeiro: 'Minha produção', icon: 'scissors', perfis: ['admin', 'barbeiro'], grupo: 'Gestão' },
    { id: 'financeiro', label: 'Financeiro', icon: 'banknote', perfis: ['admin'], grupo: 'Gestão' },
    { id: 'catalogo', label: 'Serviços e produtos', icon: 'tag', perfis: ['admin', 'recepcao'], grupo: 'Gestão' },
    { id: 'config', label: 'Configurações', icon: 'settings', perfis: ['admin'], grupo: 'Gestão' },
    { id: 'reservar', label: 'Link de agendamento', icon: 'link', perfis: TODOS, grupo: 'Divulgação', publico: true }
  ];
  let atual = null;

  function permitidas() { const p = DB.usuario().perfil; return ROTAS.filter(r => r.perfis.includes(p)); }
  function rotulo(r) { return DB.usuario().perfil === 'barbeiro' && r.labelBarbeiro ? r.labelBarbeiro : r.label; }
  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '');
    const [rota, qs] = h.split('?');
    const params = {};
    new URLSearchParams(qs || '').forEach((v, k) => { params[k] = v; });
    return { rota: rota || 'painel', params };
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
    if (!r) { r = ok[0]; if (rota !== r.id) history.replaceState(null, '', '#/' + r.id); params = {}; }
    atual = r;
    $('#app').classList.remove('nav-open');
    $('#app').classList.toggle('public', !!r.publico);
    renderNav();
    renderTop();
    const page = Pages[r.id];
    $('#page-title').textContent = page.title || rotulo(r);
    $('#crumb').textContent = DB.S.loja.nome + ' · ' + r.grupo;
    document.title = (page.title || rotulo(r)) + ' · ' + DB.S.loja.nome;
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
    const sc = $('.agenda-scroll', root);
    const scroll = sc ? [sc.scrollTop, sc.scrollLeft] : null;
    root.className = 'content';
    root.innerHTML = '';
    Pages[atual.id].render(root, params, { refresh: true });
    window.scrollTo(0, y);
    const sc2 = $('.agenda-scroll', root);
    if (scroll && sc2) { sc2.scrollTop = scroll[0]; sc2.scrollLeft = scroll[1]; }
  }

  function contadores() {
    const amanha = F.addDias(DB.hoje(), 1);
    const meu = DB.meuBarbeiroId();
    return {
      agenda: DB.lembretesPendentes(amanha).filter(a => !meu || a.barbeiro_id === meu).length,
      clube: DB.vwClube().filter(x => x.sit.status === 'atrasada').length,
      catalogo: DB.S.produtos.filter(p => p.ativo !== false && p.estoque <= p.estoque_minimo).length,
      caixa: DB.S.comandas.filter(c => c.status === 'aberta' && (!meu || c.barbeiro_id === meu)).length
    };
  }
  function renderNav() {
    const ok = permitidas();
    const cont = contadores();
    let html = '', grupo = '';
    ok.forEach(r => {
      if (r.grupo !== grupo) { grupo = r.grupo; html += `<div class="nav-group">${e(grupo)}</div>`; }
      const n = cont[r.id];
      html += `<a href="#/${r.id}" class="${atual && atual.id === r.id ? 'active' : ''}">${icon(r.icon, 18)}<span>${e(rotulo(r))}</span>
        ${n ? `<span class="badge-nav" title="Itens que pedem atenção">${n}</span>` : r.kbd ? `<span class="kbd-nav">${r.kbd}</span>` : ''}</a>`;
    });
    $('#nav').innerHTML = html;
    $('#brand-name').innerHTML = UI.nomeMarca(DB.S.loja.nome);

    // cartão "agora na barbearia"
    const H = DB.hoje(), meu = DB.meuBarbeiroId();
    const ags = DB.agsDoDia(H).filter(a => a.status !== 'cancelado' && (!meu || a.barbeiro_id === meu));
    const atendendo = ags.filter(a => a.status === 'em_atendimento');
    const prox = ags.filter(a => ['agendado', 'confirmado'].includes(a.status) && !DB.jaPassou(a)).sort((x, y) => x.inicio.localeCompare(y.inicio))[0];
    const card = $('#side-card');
    if (!DB.horarioDia(H)) card.innerHTML = `<div><b>Hoje o salão não abre</b></div><div style="margin-top:4px">Bom descanso!</div>`;
    else card.innerHTML = `<div><span class="dot"></span><b>${atendendo.length ? atendendo.length + ' em atendimento' : 'Equipe disponível'}</b></div>
      <div style="margin-top:4px">${ags.filter(a => a.status === 'concluido').length} de ${ags.length} atendimentos de hoje concluídos</div>
      ${prox ? `<div style="margin-top:6px">Próximo: <b>${prox.inicio}</b> · ${e(DB.cliente(prox.cliente_id).nome.split(' ')[0])} com ${e(DB.barbeiro(prox.barbeiro_id).nome.split(' ')[0])}</div>` : ''}`;

    // navegação inferior (celular)
    const bn = [['painel', 'Painel', 'painel'], ['agenda', 'Agenda', 'calendar'], ['caixa', 'Caixa', 'receipt'], ['clientes', 'Clientes', 'users']]
      .filter(([id]) => ok.some(r => r.id === id));
    $('#bottom-nav').innerHTML = bn.map(([id, l, ic]) => `<a href="#/${id}" class="${id === 'agenda' ? 'pdv-fab' : ''} ${atual && atual.id === id ? 'active' : ''}">${icon(ic, 20)}<span>${l}</span></a>`).join('')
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
      render();
    });
    setTimeout(() => document.addEventListener('click', function fora(ev) {
      if (!wrap.contains(ev.target)) { m.remove(); document.removeEventListener('click', fora); }
    }), 0);
  }

  function alternarTema() {
    const t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    try { localStorage.setItem('salao-tema', t); } catch (err) { /* sem armazenamento */ }
    const mt = document.querySelector('meta[name=theme-color]'); if (mt) mt.content = t === 'dark' ? '#151013' : '#f8dde3';
    renderTop();
    if (atual && ['painel', 'caixa', 'financeiro', 'equipe'].includes(atual.id)) refresh();
  }

  // ------------------------------------------------------------ busca rápida
  function paleta() {
    if (document.querySelector('.palette')) return;
    const pode = id => permitidas().some(r => r.id === id);
    const acoes = [
      { g: 'Ações', t: 'Novo agendamento', s: 'Agenda', ic: 'calendar', run: () => { go('agenda'); setTimeout(() => Pages.agenda.novo({}), 60); } },
      { g: 'Ações', t: 'Encaixe: atender agora', s: 'Sem agendamento', ic: 'bolt', run: () => { go('agenda'); setTimeout(() => Pages.agenda.encaixe(), 60); } },
      { g: 'Ações', t: 'Novo cliente', s: 'Cadastro', ic: 'users', run: () => { go('clientes'); setTimeout(() => Pages.clientes.editar(), 60); } },
      { g: 'Ações', t: 'Lembretes de amanhã', s: 'WhatsApp', ic: 'message', run: () => go('agenda', { data: F.addDias(DB.hoje(), 1), lembretes: 1 }) },
      { g: 'Ações', t: 'Ver o link como o cliente vê', s: 'Agendamento online', ic: 'link', run: () => go('reservar') }
    ];
    const paginas = permitidas().map(r => ({ g: 'Ir para', t: rotulo(r), s: r.grupo, ic: r.icon, run: () => go(r.id) }));
    const m = UI.modal({ cls: 'palette', body: '' });
    m.el.innerHTML = `<div style="position:relative">${icon('search', 20)}<input class="palette-input" placeholder="Buscar cliente, tela ou ação..." aria-label="Busca rápida"></div><div class="modal-b"></div>
      <div class="modal-f" style="justify-content:flex-start;font-size:12px;color:var(--muted);gap:14px"><span><kbd>↑</kbd> <kbd>↓</kbd> navegar</span><span><kbd>Enter</kbd> abrir</span><span><kbd>Esc</kbd> fechar</span></div>`;
    $('svg', m.el).style.cssText = 'position:absolute;left:18px;top:19px;color:var(--primary)';
    const inp = $('input', m.el), lista = $('.modal-b', m.el);
    let itens = [], sel = 0;
    const desenhar = () => {
      const q = F.semAcento(inp.value.trim());
      const match = s => !q || F.semAcento(s).includes(q);
      itens = acoes.filter(a => match(a.t)).concat(paginas.filter(p => match(p.t)));
      if (q && pode('clientes')) DB.buscarClientes(inp.value, 6).forEach(c => {
        const r = DB.recorrencia(c.id);
        itens.push({ g: 'Clientes', t: c.nome, s: F.whats(c.whatsapp) + (r.ultima ? ' · última visita ' + F.data(r.ultima) : ''), ic: 'user', run: () => go('clientes', { id: c.id }) });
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
    $('#brand-logo').innerHTML = UI.logoMarca(52);
    $('#menu-btn').innerHTML = icon('menu', 20);
    const desktop = () => window.matchMedia('(min-width: 921px)').matches;
    try { if (localStorage.getItem('salao-menu') === 'escondido') $('#app').classList.add('side-hidden'); } catch (err) { /* */ }
    $('#menu-btn').onclick = () => {
      if (desktop()) { const esc = $('#app').classList.toggle('side-hidden'); try { localStorage.setItem('salao-menu', esc ? 'escondido' : 'visivel'); } catch (err) { /* */ } }
      else $('#app').classList.toggle('nav-open');
    };
    $('#app').addEventListener('click', ev => { if (ev.target === $('#app')) $('#app').classList.remove('nav-open'); });
    $('#search-trigger').innerHTML = `${icon('search', 16)}<span>Buscar cliente, tela, ação...</span><kbd>Ctrl K</kbd>`;
    $('#search-trigger').onclick = paleta;
    $('#theme-btn').onclick = alternarTema;
    $('#user-chip').onclick = ev => { ev.stopPropagation(); menuUsuario(); };
    document.addEventListener('keydown', ev => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); paleta(); }
      if (ev.key === 'F2' && atual && atual.id !== 'agenda' && !document.querySelector('.overlay')) { ev.preventDefault(); go('agenda'); }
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
