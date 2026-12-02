// Casca do sistema: rotas, menu, tema, navegação do celular
window.App = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  const ROTAS = [
    { id: 'painel', label: 'Painel', icon: 'painel' },
    { id: 'agenda', label: 'Agenda', icon: 'calendar' },
    { id: 'clientes', label: 'Clientes', icon: 'users' },
    { id: 'servicos', label: 'Serviços e custos', icon: 'nail' },
    { id: 'financeiro', label: 'Financeiro', icon: 'wallet' },
    { id: 'config', label: 'Configurações', icon: 'settings' },
    { id: 'agendar', label: 'Link de agendamento', icon: 'link', publico: true }
  ];
  let atual = null;

  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '');
    const [rota, qs] = h.split('?');
    const params = {};
    new URLSearchParams(qs || '').forEach((v, k) => { params[k] = v; });
    return { rota: rota || 'painel', params };
  }
  function go(rota, params) {
    const alvo = '#/' + rota + (params ? '?' + new URLSearchParams(params).toString() : '');
    if (location.hash === alvo) render(); else location.hash = alvo;
  }

  function render() {
    let { rota, params } = parseHash();
    let r = ROTAS.find(x => x.id === rota);
    if (!r) { r = ROTAS[0]; history.replaceState(null, '', '#/painel'); params = {}; }
    atual = r;
    UI.fecharTodos();
    $('#app').classList.remove('nav-open');
    $('#app').classList.toggle('public', !!r.publico);
    renderNav(); renderTop();
    const page = Pages[r.id];
    $('#page-title').textContent = page.title || r.label;
    $('#crumb').textContent = DB.S.estudio.nome + ' · ' + F.dataLonga(DB.hoje());
    document.title = (page.title || r.label) + ' · ' + DB.S.estudio.nome;
    const root = $('#content');
    root.innerHTML = '';
    root.className = 'content page-enter';
    document.querySelector('.main').classList.toggle('is-painel', r.id === 'painel');
    void root.offsetWidth;
    page.render(root, params || {});
    window.scrollTo(0, 0);
  }
  function refresh() {
    renderNav();
    const { params } = parseHash();
    const root = $('#content'), y = window.scrollY;
    root.className = 'content'; root.innerHTML = '';
    Pages[atual.id].render(root, params, { refresh: true });
    window.scrollTo(0, y);
  }

  function renderNav() {
    const pend = DB.pedidosPendentes().length;
    const hojeN = DB.doDia(DB.hoje()).filter(a => DB.ocupa(a) && a.status !== 'concluido' && a.status !== 'solicitado').length;
    const cont = { agenda: pend };
    $('#nav').innerHTML = ROTAS.map(r => {
      const n = cont[r.id];
      const sep = r.publico ? '<div class="nav-group">Para as clientes</div>' : '';
      return sep + `<a href="#/${r.id}" class="${atual && atual.id === r.id ? 'active' : ''}">${icon(r.icon, 18)}<span>${e(r.label)}</span>${n ? `<span class="badge-nav" title="Pedidos pelo link esperando você">${n}</span>` : ''}</a>`;
    }).join('');
    $('#brand').innerHTML = `${UI.logoMarca(52)}<div><div class="brand-name">${e(DB.S.estudio.nome)}</div><div class="brand-sub">Nail designer</div></div>`;

    const H = DB.hoje(), hd = DB.horarioDia(H);
    const prox = DB.doDia(H).find(a => DB.ocupa(a) && a.status !== 'concluido' && a.status !== 'solicitado' && DB.fim(a) > DB.agoraMin());
    $('#side-card').innerHTML = !hd ? `<b>Hoje é dia de folga</b><div class="mt-s">Descanse, a agenda está fechada.</div>`
      : `<b>Hoje</b> · ${hojeN ? hojeN + ' atendimento(s) pela frente' : 'nada mais pela frente'}
         ${prox ? `<div class="mt-s">Próxima: <b>${prox.hora}</b> · ${e(DB.cliente(prox.cliente_id).nome.split(' ')[0])}</div>` : ''}
         ${pend ? `<div class="mt-s"><a href="#/agenda?pedidos=1" class="side-link">${pend} pedido(s) pelo link ›</a></div>` : ''}`;

    const bn = [['painel', 'Painel', 'painel'], ['agenda', 'Agenda', 'calendar'], ['novo', 'Agendar', 'plus'], ['clientes', 'Clientes', 'users']];
    $('#bottom-nav').innerHTML = bn.map(([id, l, ic]) => id === 'novo'
      ? `<a href="#" class="pdv-fab" id="bn-novo">${icon(ic, 20)}<span>${l}</span></a>`
      : `<a href="#/${id}" class="${atual && atual.id === id ? 'active' : ''}">${icon(ic, 20)}<span>${l}</span>${cont[id] ? `<i class="bn-dot"></i>` : ''}</a>`).join('')
      + `<a href="#" id="bn-more">${icon('menu', 20)}<span>Mais</span></a>`;
    $('#bn-more').onclick = ev => { ev.preventDefault(); $('#app').classList.add('nav-open'); };
    $('#bn-novo').onclick = ev => { ev.preventDefault(); Pages.agenda.novo(); };
  }

  function renderTop() {
    const tema = document.documentElement.getAttribute('data-theme');
    $('#theme-btn').innerHTML = icon(tema === 'dark' ? 'sun' : 'moon', 18);
    $('#theme-btn').title = tema === 'dark' ? 'Modo claro' : 'Modo noturno';
    $('#novo-btn').innerHTML = `${icon('plus', 16)}<span>Agendar</span>`;
  }
  function alternarTema() {
    const t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#0c1014' : '#fef0ff';
    try { localStorage.setItem('thainail-tema', t); } catch (err) { /* sem armazenamento */ }
    renderTop();
    if (atual && ['painel', 'financeiro'].includes(atual.id)) refresh();
  }

  function init() {
    if (document.documentElement.getAttribute('data-theme') === 'dark') document.querySelector('meta[name=theme-color]').content = '#0c1014';
    $('#menu-btn').innerHTML = icon('menu', 20);
    const desktop = () => window.matchMedia('(min-width: 921px)').matches;
    try { if (localStorage.getItem('thainail-menu') === 'escondido') $('#app').classList.add('side-hidden'); } catch (err) { /* */ }
    $('#menu-btn').onclick = () => {
      if (desktop()) { const esc = $('#app').classList.toggle('side-hidden'); try { localStorage.setItem('thainail-menu', esc ? 'escondido' : 'visivel'); } catch (err) { /* */ } }
      else $('#app').classList.toggle('nav-open');
      $('#menu-btn').title = desktop() ? ($('#app').classList.contains('side-hidden') ? 'Mostrar menu' : 'Esconder menu') : 'Abrir menu';
    };
    $('#app').addEventListener('click', ev => { if (ev.target === $('#app')) $('#app').classList.remove('nav-open'); });
    $('#theme-btn').onclick = alternarTema;
    $('#novo-btn').onclick = () => Pages.agenda.novo();
    window.addEventListener('hashchange', render);
    render();
    if (DB.S.gerado_em !== DB.hoje() && !DB.S.alterado) UI.toast('Dados de demonstração gerados para hoje.', 'info');
  }

  document.addEventListener('DOMContentLoaded', init);
  return { go, render, refresh, get atual() { return atual; } };
})();
