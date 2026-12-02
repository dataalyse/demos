window.Pages = window.Pages || {};
// Painel em duas visões: HOJE (ao vivo: meta do dia, ritmo por hora, vitrine) e MÊS (filtro de mês, comparação, meta do mês)
Pages.painel = (function () {
  const { icon, $, $$ } = UI, e = F.esc;
  let vista = 'hoje', mesSel = null, cmp = 'ant';
  const CAT_COR = { paes: '#4f3ef7', salgados: '#d92484', doces: '#a43fd0', bebidas: '#2c4bd8', mercearia: '#8f84f9' };
  const KCOR = { fat: '#4f3ef7', tk: '#2c4bd8', mg: '#8b5cf6', pd: '#d92484', vd: '#a43fd0' };
  const FCOR = { pix: '#4f3ef7', cartao_debito: '#2c4bd8', dinheiro: '#8b5cf6', cartao_credito: '#d92484', fiado: '#f0a6cf' };
  const ROXO = '#4f3ef7', ROSA = '#d92484', OURO = '#2c4bd8';

  function saudacao() { const h = new Date().getHours(); return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'; }
  function kk(v) { return 'R$ ' + (v >= 1000 ? F.num(v / 1000, 1) + 'k' : Math.round(v)); }
  function curta(v) { return v < 1000 ? 'R$ ' + Math.round(v) : F.moedaCurta(v); }
  function pct(a, b) { return b ? (a - b) / b * 100 : 0; }
  function delta(a, b, inv, txt) {
    if (!b) return '<small>sem base de comparação</small>';
    const p = pct(a, b), bom = inv ? p <= 0 : p >= 0;
    return `<span class="${bom ? 'pn-up' : 'pn-down'}">${p >= 0 ? '▲' : '▼'} ${F.num(Math.abs(p), Math.abs(p) < 10 ? 1 : 0)}%</span> <small>${txt}</small>`;
  }
  function mesNome(ym) { return F.mesAno(ym + '-01').split(' ')[0].replace(/^./, c => c.toUpperCase()); }
  function mesCurto(ym) { return mesNome(ym).slice(0, 3); }
  function fimMes(ym) { return F.addDias(F.addMeses(ym + '-01', 1), -1); }
  function mesesDisponiveis() {
    const H = DB.hoje(), out = [];
    const ini = (DB.S.historico && DB.S.historico[0] ? DB.S.historico[0].data : DB.S.detalhe_desde).slice(0, 7);
    for (let ym = H.slice(0, 7); ym >= ini && out.length < 6; ym = F.addMeses(ym + '-01', -1).slice(0, 7)) out.unshift(ym);
    return out;
  }

  // ------------------------------------------------------------ gráfico de linhas (SVG, com dica ao passar o dedo/mouse)
  function linhas(el, labels, series, { fmt = F.moeda, fmtAxis = curta } = {}) {
    const W = el.clientWidth || 600, Hh = el.clientHeight || 240, pl = 56, pr = 10, pt = 10, pb = 24;
    const vals = series.flatMap(s => s.data.filter(v => v != null));
    const max = Math.max(1, ...vals) * 1.1, n = labels.length;
    const x = i => pl + (n <= 1 ? 0 : i / (n - 1) * (W - pl - pr)), y = v => pt + (1 - v / max) * (Hh - pt - pb);
    const ticks = [0, .25, .5, .75, 1].map(t => max * t);
    let svg = `<svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none">`;
    ticks.forEach(t => { svg += `<line x1="${pl}" x2="${W - pr}" y1="${y(t)}" y2="${y(t)}" stroke="var(--border)" stroke-width="1"/><text x="${pl - 6}" y="${y(t) + 4}" text-anchor="end" font-size="10.5" fill="var(--muted)">${fmtAxis(t)}</text>`; });
    const passo = Math.ceil(n / 8);
    labels.forEach((l, i) => { if ((i % passo === 0 && n - 1 - i >= passo / 2) || i === n - 1) svg += `<text x="${x(i)}" y="${Hh - 6}" text-anchor="middle" font-size="10.5" fill="var(--muted)">${l}</text>`; });
    series.forEach(s => {
      const pts = s.data.map((v, i) => v == null ? null : [x(i), y(v)]);
      const seg = []; let cur = [];
      pts.forEach(p => { if (p) cur.push(p); else if (cur.length) { seg.push(cur); cur = []; } }); if (cur.length) seg.push(cur);
      seg.forEach(c => {
        const d = c.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
        if (s.area) svg += `<path d="${d} L${c[c.length - 1][0]} ${y(0)} L${c[0][0]} ${y(0)} Z" fill="${s.cor}" opacity=".12"/>`;
        svg += `<path d="${d}" fill="none" stroke="${s.cor}" stroke-width="${s.dash ? 2 : 2.6}" ${s.dash ? 'stroke-dasharray="6 5"' : ''} stroke-linecap="round" stroke-linejoin="round"/>`;
      });
      const ult = pts.filter(Boolean).pop();
      if (ult && !s.dash) svg += `<circle cx="${ult[0]}" cy="${ult[1]}" r="4.5" fill="${s.cor}" stroke="var(--surface)" stroke-width="2"/>`;
    });
    svg += `<line class="cross" x1="0" x2="0" y1="${pt}" y2="${Hh - pb}" stroke="var(--muted)" stroke-dasharray="3 3" opacity="0"/></svg><div class="pn-tip"></div>`;
    el.innerHTML = svg;
    const tip = $('.pn-tip', el), cross = $('.cross', el), sv = $('svg', el);
    const mover = ev => {
      const r = sv.getBoundingClientRect(), cx = ((ev.touches ? ev.touches[0].clientX : ev.clientX) - r.left) / r.width * W;
      const i = Math.max(0, Math.min(n - 1, Math.round((cx - pl) / (W - pl - pr) * (n - 1))));
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('opacity', 1);
      tip.innerHTML = `<b>${labels[i]}</b>` + series.map(s => `${s.nome}: ${s.data[i] == null ? '—' : fmt(s.data[i])}`).join('<br>');
      tip.style.left = (x(i) / W * 100) + '%'; tip.style.top = '30px'; tip.style.opacity = 1;
    };
    sv.addEventListener('mousemove', mover); sv.addEventListener('touchstart', mover, { passive: true }); sv.addEventListener('touchmove', mover, { passive: true });
    sv.addEventListener('mouseleave', () => { tip.style.opacity = 0; cross.setAttribute('opacity', 0); });
  }

  // barras de hoje x linha da média, por hora
  function horasSvg(el, horas, hoje, media) {
    const W = el.clientWidth || 600, Hh = 200, pl = 54, pr = 8, pt = 10, pb = 22, n = horas.length;
    const max = Math.max(1, ...hoje.filter(v => v != null), ...media) * 1.12;
    const bw = (W - pl - pr) / n, y = v => pt + (1 - v / max) * (Hh - pt - pb);
    let s = `<svg viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none"><defs><linearGradient id="hb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ROSA}"/><stop offset="1" stop-color="${ROXO}"/></linearGradient></defs>`;
    [0, .5, 1].forEach(t => { s += `<line x1="${pl}" x2="${W - pr}" y1="${y(max * t)}" y2="${y(max * t)}" stroke="var(--border)"/><text x="${pl - 6}" y="${y(max * t) + 4}" text-anchor="end" font-size="10.5" fill="var(--muted)">${curta(max * t)}</text>`; });
    horas.forEach((h, i) => {
      const cx = pl + bw * i + bw / 2;
      if (hoje[i] != null) { const top = y(hoje[i]); s += `<rect x="${cx - Math.min(18, bw * .32)}" y="${top}" width="${Math.min(36, bw * .64)}" height="${Math.max(0, y(0) - top)}" rx="5" fill="url(#hb)"><title>${h}h hoje: ${F.moeda(hoje[i])}</title></rect>`; }
      s += `<text x="${cx}" y="${Hh - 6}" text-anchor="middle" font-size="10.5" fill="var(--muted)">${h}h</text>`;
    });
    s += `<path d="${media.map((v, i) => (i ? 'L' : 'M') + (pl + bw * i + bw / 2).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ')}" fill="none" stroke="${OURO}" stroke-width="2.6" stroke-dasharray="6 5" stroke-linecap="round"/>`;
    el.innerHTML = s + '</svg>';
  }

  function gauge(p) {
    const r = 80, cx = 100, cy = 96, a = Math.PI * Math.min(1, Math.max(0, p));
    const x = cx - r * Math.cos(a), y = cy - r * Math.sin(a);
    return `<svg viewBox="0 0 200 108" width="100%"><path d="M20 96 A80 80 0 0 1 180 96" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="16" stroke-linecap="round"/>
      ${p > 0 ? `<path d="M20 96 A80 80 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="url(#gg)" stroke-width="16" stroke-linecap="round"/>` : ''}
      <defs><linearGradient id="gg" x1="0" x2="1"><stop offset="0" stop-color="#4f3ef7"/><stop offset="1" stop-color="#d92484"/></linearGradient></defs></svg>`;
  }

  function hero(tag, titulo, sub, stats) {
    return `<div class="dl-head">
      <div class="dl-top"><img class="ic" src="assets/dl-icon.png" alt=""><img class="wd wd-l" src="assets/dl-word-dark.png" alt="Datalyse"><img class="wd wd-d" src="assets/dl-word.png" alt=""><span class="tag">${tag}</span></div>
      <div class="dl-tit">${titulo}</div>${sub ? `<div class="dl-sub">${sub}</div>` : ''}
      <div class="dl-stats">${stats.map(x => `<div class="dl-st"><small>${x[0]}</small><b>${x[1]}</b>${x[2] ? `<em class="${x[3] || ''}">${x[2]}</em>` : ''}</div>`).join('')}</div></div>`;
  }
  function deltaTxt(a, b, inv) { if (!b) return ['', '']; const p = pct(a, b), bom = inv ? p <= 0 : p >= 0; return [`${p >= 0 ? '▲' : '▼'} ${F.num(Math.abs(p), Math.abs(p) < 10 ? 1 : 0)}%`, bom ? 'up' : 'down']; }
  const assinatura = '<div class="dl-sign">Painel inteligente por <img src="assets/dl-icon.png" alt=""><b>datalyse</b></div>';
  function cabecalho() {
    return `<div class="pn-head">
      <div class="pn-seg" role="tablist" aria-label="Período do painel">
        <button role="tab" class="${vista === 'hoje' ? 'on' : ''}" data-v="hoje">${icon('clock', 16)} Hoje</button>
        <button role="tab" class="${vista === 'mes' ? 'on' : ''}" data-v="mes">${icon('calendar', 16)} Mês</button>
      </div>
      <div class="row wrap">
        ${vista === 'hoje' ? '<span class="pn-live"><i></i>Dados em tempo real</span>' : ''}
        <button class="btn primary" data-go="balcao">${icon('cart', 16)} Vender</button>
        <button class="btn" data-act="enc">${icon('cake', 16)} Encomenda</button>
      </div></div>`;
  }

  // ============================================================ HOJE
  function renderHoje(root) {
    const H = DB.hoje(), u = DB.usuario();
    const fat = DB.faturamento(H, H), meta = DB.metaMes();
    const metaDia = meta.meta ? meta.porDia : 0;
    const agM = DB.agoraMin(), hd = DB.horarioDia(H);
    const sp = DB.vendasDoDia(F.addDias(H, -7)).filter(v => v.status === 'finalizada' && v.tipo !== 'sinal' && F.min(v.hora) <= agM).reduce((s, v) => s + v.total, 0);
    const rt = DB.ritmoHoras(H), hh = DB.vendasPorHoraHoje(H);
    const horas = []; if (hd) for (let h = Math.floor(hd.abre / 60); h < Math.ceil(hd.fecha / 60); h++) horas.push(h);
    const agoraH = Math.floor(agM / 60);
    // quanto do dia já costuma ter saído até agora
    const feitoEsperado = horas.filter(h => h < agoraH).reduce((s, h) => s + (rt.media[h] || 0), 0) + (rt.media[agoraH] || 0) * (agM % 60) / 60;
    const fracDia = rt.total ? Math.min(1, feitoEsperado / rt.total) : 0;
    const encs = DB.encomendasDoDia(H).filter(x => x.status !== 'entregue');
    const recos = DB.recomendacoes().slice(0, 3);
    // vitrine: vendido x produzido, comparado com o ritmo normal do dia
    const vit = DB.produzidos().map(p => {
      const r = DB.registroProducao(H, p.id); if (!r || !r.produzido) return null;
      const v = DB.vendidoNoDia(p.id, H), q = v / r.produzido;
      const proj = fracDia > .08 ? v / fracDia : null;
      let st = 'ok';
      if (proj != null && proj > r.produzido * 1.08 && q > .5) st = 'falta';
      else if (proj != null && proj < r.produzido * .82 && fracDia > .3) st = 'sobra';
      return { p, r, v, q, proj, st };
    }).filter(Boolean).sort((a, b) => ({ falta: 0, sobra: 1, ok: 2 }[a.st] - { falta: 0, sobra: 1, ok: 2 }[b.st]) || b.v * b.p.preco - a.v * a.p.preco).slice(0, 7);
    const TAG = { ok: ['No ritmo', '#eeebfe', '#3c2fc4', '#4f3ef7'], falta: ['Vai faltar', '#fce7f2', '#a3155e', '#d92484'], sobra: ['Vai sobrar', '#f1effd', '#5b5876', '#b7aef9'] };
    const falta = vit.find(x => x.st === 'falta');
    const pDia = metaDia ? fat.total / metaDia : 0;

    root.innerHTML = cabecalho() + `
      <div class="hello" style="margin-bottom:14px"><div><h2>${saudacao()}, ${e(u.nome.split(' ')[0])}</h2><p>${F.dataLonga(H)}${hd ? '' : ' · a padaria não abre hoje'}</p></div></div>
      ${(() => {
        const dw = F.DIAS_LONGOS[F.parseData(H).getDay()], fem = !(dw === 'Sábado' || dw === 'Domingo');
        const tit = sp ? `Hoje está <span class="g">${F.num(Math.abs(pct(fat.total, sp)), 0)}% ${fat.total >= sp ? 'acima' : 'abaixo'}</span> ${fem ? 'da' : 'do'} ${dw.toLowerCase()} passad${fem ? 'a' : 'o'} neste horário.${metaDia ? (fat.total >= metaDia ? ' <span class="o">Meta do dia batida.</span>' : ` Faltam <span class="o">${F.moeda(metaDia - fat.total)}</span> para a meta do dia.`) : ''}` : `${F.moeda(fat.total)} vendidos hoje.`;
        const sub = `${falta ? e(falta.p.nome) + ' deve acabar antes do fechamento. ' : ''}${encs.length ? encs.length + ' encomenda(s) para retirar hoje. ' : ''}${vit.filter(x => x.st === 'sobra').length ? vit.filter(x => x.st === 'sobra').length + ' produto(s) com sobra prevista.' : 'Vitrine no ritmo.'}`;
        const d1 = deltaTxt(fat.total, sp);
        return hero('Painel do dia', tit, sub, [
          ['Faturamento hoje', F.moeda(fat.total), d1[0] ? d1[0] + ' vs. semana passada' : '', d1[1]],
          ['Meta do dia', metaDia ? F.num(Math.min(999, pDia * 100), 0) + '%' : '—', metaDia ? (fat.total >= metaDia ? 'batida' : 'faltam ' + F.moeda(metaDia - fat.total)) : '', 'o'],
          ['Ticket médio', F.moeda(fat.ticket), fat.vendas + ' vendas', '']]);
      })()}
      <div class="pn-kpis k4">
        ${(() => { const pv = vit.reduce((t, x) => t + x.r.produzido * x.p.preco, 0), vv = vit.reduce((t, x) => t + Math.min(x.v, x.r.produzido) * x.p.preco, 0); return kpi('Produção vendida', 'oven', KCOR.fat, pv ? F.num(vv / pv * 100, 0) + '%' : '—', `<small>${F.moeda(vv)} de ${F.moeda(pv)} na vitrine</small>`); })()}
        ${kpi('Vendas', 'receipt', KCOR.vd, F.num(fat.vendas, 0), `<small>${F.moeda(fat.ticket)} por venda</small>`)}
        ${kpi('Encomendas a retirar', 'cake', KCOR.tk, encs.length, `<small>${F.moeda(encs.reduce((s, x) => s + DB.restanteEncomenda(x), 0))} a receber</small>`)}
        ${kpi('Fiado vendido hoje', 'book', KCOR.pd, F.moeda(fat.formas.fiado || 0), `<small>${DB.vwFiado().length} clientes devendo</small>`)}
      </div>
      <div class="pn-grid hj">
        <div class="pn-card pn-meta">
          <div class="hd"><div><h3>Meta de hoje</h3><div class="sub">Quanto precisa vender hoje para bater a meta do mês</div></div></div>
          ${metaDia ? `<div class="pn-gauge">${gauge(pDia)}<div class="c"><b>${F.num(Math.min(999, pDia * 100), 0)}%</b><span>${F.moeda(fat.total)} de ${F.moeda(metaDia)}</span></div></div>
            <div class="nota-d">${fat.total >= metaDia ? '<b>Meta de hoje batida!</b>' : `Faltam <b>${F.moeda(metaDia - fat.total)}</b> hoje${fracDia < 1 ? ` · no ritmo normal ainda entram <b>${F.moeda(rt.total * (1 - fracDia))}</b>` : ''}`}</div>`
            : `<div class="sub">Defina a meta do mês na aba Mês.</div>`}
        </div>
        <div class="pn-card">
          <div class="hd"><div><h3>Vendas por hora</h3><div class="sub">Hoje comparado com a média ${F.DIAS_LONGOS[rt.dow] === 'Sábado' || F.DIAS_LONGOS[rt.dow] === 'Domingo' ? 'dos' : 'das'} ${F.DIAS_LONGOS[rt.dow].toLowerCase()}s</div></div>
            <div class="pn-leg"><span><i style="background:linear-gradient(180deg,#d92484,#4f3ef7)"></i>Hoje</span><span style="color:#2c4bd8"><i class="dash"></i>Média</span></div></div>
          <div id="pn-horas"></div>
        </div>
      </div>
      <div class="pn-grid">
        <div class="pn-card">
          <div class="hd"><div><h3>Vitrine agora</h3><div class="sub">Quanto já saiu do que foi produzido · o traço mostra onde deveria estar a esta hora</div></div><a class="btn sm ghost" href="#/producao">Produção</a></div>
          ${vit.length ? vit.map(x => { const t = TAG[x.st]; return `<div class="pn-vit"><span class="ellipsis"><b>${e(x.p.nome)}</b></span>
            <div class="t"><i style="width:${Math.min(100, x.q * 100).toFixed(0)}%;background:${t[3]}"></i><em style="left:${(fracDia * 100).toFixed(0)}%"></em></div>
            <span class="pn-tag" style="background:${t[1]};color:${t[2]}">${t[0]}</span></div>`; }).join('')
            + (falta ? `<div class="alert warn mt-s">${icon('oven', 16)}<div><b>${e(falta.p.nome)}</b> deve acabar antes do fechamento (vendido ${DB.qtdTxt(falta.p, F.r3(falta.v))} de ${DB.qtdTxt(falta.p, falta.r.produzido)}). Dá tempo de mais uma fornada.</div></div>` : '')
            : UI.empty('Registre a produção de hoje para acompanhar a vitrine.', 'oven')}
        </div>
        <div class="pn-card">
          <div class="hd"><div><h3>Encomendas de hoje</h3><div class="sub">${encs.length ? encs.length + ' para retirar' : 'Nada para retirar hoje'}</div></div><a class="btn sm ghost" href="#/encomendas">Todas</a></div>
          <div class="list">${encs.length ? encs.map(x => `<div class="li click" data-go="encomendas?id=${x.id}" style="padding-left:0;padding-right:0"><b style="width:46px">${x.retirada_hora}</b>
            <div class="li-main"><b>${e(DB.cliente(x.cliente_id).nome)}</b><span>${e(x.itens.map(DB.itemEnc).join(', '))}</span></div>${UI.badge(x.status)}</div>`).join('') : UI.empty('Nada para retirar hoje.', 'check')}</div>
        </div>
      </div>
      ${recos.length ? `<div class="pn-card"><div class="hd"><div><h3>Decisão recomendada</h3><div class="sub">O que os números sugerem fazer agora, do maior impacto para o menor</div></div></div>
        <div class="recos">${recos.map(x => `<div class="reco"><div class="top"><span class="kpi-icon ${x.tone}">${icon(x.icon, 16)}</span><h4>${e(x.titulo)}</h4></div><p>${e(x.texto)}</p><div class="impact trend-up">${e(x.impacto)}</div><button class="btn sm" data-go="${x.acao.go}">${e(x.acao.label)} ${icon('arrowRight', 14)}</button></div>`).join('')}</div></div>` : ''}${assinatura}`;
    const el = $('#pn-horas', root);
    const hojeVals = horas.map(h => h > agoraH ? null : F.r2(hh[h] || 0));
    requestAnimationFrame(() => horasSvg(el, horas, hojeVals, horas.map(h => F.r2(rt.media[h] || 0))));
  }

  function kpi(l, ic, cor, v, d, spark) {
    return `<div class="pn-k" style="--c:${cor}"><div class="l">${icon(ic, 15)} ${l}</div><div class="v">${v}</div><div class="d">${d}</div>${spark ? `<div class="sp">${spark}</div>` : ''}</div>`;
  }

  // ============================================================ MÊS
  function periodo(ym, H) { const de = ym + '-01', f = fimMes(ym); return { de, ate: f > H ? H : f, completo: f <= H }; }
  function renderMes(root) {
    const H = DB.hoje(), meses = mesesDisponiveis();
    if (!mesSel || !meses.includes(mesSel)) mesSel = meses[meses.length - 1];
    const atual = periodo(mesSel, H);
    const nDias = F.diasEntre(atual.de, atual.ate); // mesmo período nos meses de comparação
    const cmpPer = k => { const de = F.addMeses(atual.de, -k), f = fimMes(de.slice(0, 7)); let ate = atual.completo ? f : F.addDias(de, nDias); if (ate > f) ate = f; return { de, ate }; };
    const A = DB.resumoPeriodo(atual.de, atual.ate);
    const refs = (cmp === 'ant' ? [1] : [1, 2, 3]).map(k => { const p = cmpPer(k); return p.de.slice(0, 7) >= meses[0] ? DB.resumoPeriodo(p.de, p.ate) : null; }).filter(Boolean);
    const avg = k => refs.length ? refs.reduce((s, r) => s + (typeof k === 'function' ? k(r) : r[k]), 0) / refs.length : 0;
    const B = { fat: avg('fat'), ticket: avg('ticket'), margem: avg('margem'), perda: avg('perda'), vendas: avg('vendas') };
    const txtCmp = cmp === 'ant' ? 'vs. ' + mesCurto(F.addMeses(atual.de, -1).slice(0, 7)) : 'vs. média 3 meses';
    // séries de 6 meses (por dia aberto, para comparar mês fechado com mês em andamento)
    const serie6 = meses.map(ym => { const p = periodo(ym, H); return DB.resumoPeriodo(p.de, p.ate); });
    const sp = (f, cor) => UI.sparkline(serie6.map(f), { color: cor });
    // categorias
    const cats = DB.CATEGORIAS.map(([k, l]) => ({ k, l, v: A.cat[k] || 0, b: refs.length ? avg(r => r.cat[k] || 0) : 0 })).sort((a, b) => b.v - a.v);
    const maxCat = Math.max(1, ...cats.map(c => c.v));
    const melhor = cats.filter(c => c.b).sort((a, b) => pct(b.v, b.b) - pct(a.v, a.b))[0];
    const pv = pct(A.fat, B.fat);
    const prods = DB.produtosPeriodo(atual.de, atual.ate).slice(0, 7), maxP = Math.max(1, ...prods.map(x => x.valor));
    const formas = Object.keys(F.FORMAS).filter(f => A.formas[f]);
    const meta = DB.metaMes(), ehAtual = mesSel === H.slice(0, 7), metaVal = DB.S.loja.meta_mensal || 0;
    const evol = meses.map((ym, i) => ({ ym, v: serie6[i].fat, parcial: !periodo(ym, H).completo }));
    const maxE = Math.max(metaVal, ...evol.map(x => x.v)) * 1.12;

    root.innerHTML = cabecalho() + `
      <div class="pn-filtros">
        ${meses.map(ym => `<button class="chip ${ym === mesSel ? 'on' : ''}" data-m="${ym}">${mesCurto(ym)}${ym === H.slice(0, 7) ? ' (atual)' : ''}</button>`).join('')}
        <span class="lbl">Comparar com</span>
        <button class="chip ${cmp === 'ant' ? 'on' : ''}" data-c="ant">Mês anterior</button>
        <button class="chip ${cmp === 'media3' ? 'on' : ''}" data-c="media3">Média de 3 meses</button>
      </div>
      ${hero('Painel do mês', `${refs.length ? `${mesNome(mesSel)} ${atual.completo ? 'fechou' : 'está'} <span class="g">${F.num(Math.abs(pv), 0)}% ${pv >= 0 ? 'acima' : 'abaixo'}</span> ${cmp === 'ant' ? 'de ' + mesNome(F.addMeses(atual.de, -1).slice(0, 7)).toLowerCase() : 'da média dos últimos 3 meses'}${melhor && pct(melhor.v, melhor.b) > 0 ? `, puxado por ${melhor.l.toLowerCase()} (+${F.num(pct(melhor.v, melhor.b), 0)}%)` : ''}.` : `${mesNome(mesSel)}: ${F.moeda(A.fat)} em ${A.dias} dias abertos.`}`.replace('<span class="g">', '<span class="g">'), `${atual.completo ? '' : `Comparando os mesmos ${nDias + 1} primeiros dias de cada mês. `}Perdas com sobra ${A.perda <= B.perda ? 'caíram' : 'subiram'} para ${F.moeda(A.perda)}${B.perda ? ` (${pv >= 0 ? '' : ''}${F.num(Math.abs(pct(A.perda, B.perda)), 0)}% ${A.perda <= B.perda ? 'a menos' : 'a mais'})` : ''}.`, [
        ['Meta do mês', metaVal ? F.num((ehAtual ? meta.feito : A.fat) / metaVal * 100, 0) + '%' : '—', metaVal ? (ehAtual ? 'fecha em ' + F.moedaCurta(meta.projecao) : ((A.fat >= metaVal) ? 'batida' : 'não batida')) : '', 'o'],
        ['Média por dia', F.moeda(A.media_dia), deltaTxt(A.media_dia, refs.length ? avg('media_dia') : 0)[0] ? deltaTxt(A.media_dia, avg('media_dia'))[0] + ' ' + txtCmp : '', deltaTxt(A.media_dia, refs.length ? avg('media_dia') : 0)[1]],
        ['Destaque do mês', melhor ? e(melhor.l) : '—', melhor && melhor.b ? `${pct(melhor.v, melhor.b) >= 0 ? '▲' : '▼'} ${F.num(Math.abs(pct(melhor.v, melhor.b)), 0)}% ${txtCmp}` : '', melhor && melhor.v >= melhor.b ? 'up' : 'down']])}
      <div class="pn-kpis">
        ${kpi('Faturamento', 'trendUp', KCOR.fat, F.moeda(A.fat), delta(A.fat, B.fat, false, txtCmp), sp(r => r.media_dia, KCOR.fat))}
        ${kpi('Ticket médio', 'receipt', KCOR.tk, F.moeda(A.ticket), delta(A.ticket, B.ticket, false, txtCmp), sp(r => r.ticket, KCOR.tk))}
        ${kpi('Margem bruta', 'percent', KCOR.mg, F.num(A.margem, 1) + '%', delta(A.margem, B.margem, false, txtCmp), sp(r => r.margem, KCOR.mg))}
        ${kpi('Perdas com sobra', 'trash', KCOR.pd, F.moeda(A.perda), delta(A.perda, B.perda, true, txtCmp), sp(r => r.dias ? r.perda / r.dias : 0, KCOR.pd))}
        ${kpi('Vendas', 'cart', KCOR.vd, F.num(A.vendas, 0), delta(A.vendas, B.vendas, false, txtCmp), sp(r => r.dias ? r.vendas / r.dias : 0, KCOR.vd))}
      </div>
      <div class="pn-grid eq">
        <div class="pn-card pn-meta">
          <div class="hd"><div><h3>Meta de ${mesNome(mesSel).toLowerCase()}</h3><div class="sub">${ehAtual ? `${meta.restantes} dia(s) aberto(s) até o fim do mês` : 'Resultado do mês fechado'}</div></div>
            ${DB.pode('admin') ? `<button class="btn sm" id="pn-meta-ed">${icon('edit', 14)} Definir meta</button>` : ''}</div>
          ${metaVal ? (() => {
            const feito = ehAtual ? meta.feito : A.fat, p = feito / metaVal * 100;
            const bateu = feito >= metaVal;
            return `<div class="big">${F.moeda(feito)} <small>de ${F.moeda(metaVal)}</small></div>
              <div class="pn-prog"><div class="f" style="width:${Math.min(100, p).toFixed(1)}%"></div>${ehAtual ? `<div class="mk" style="left:${meta.decorrido.toFixed(1)}%"><span>hoje</span></div>` : ''}</div>
              <div class="row between xs"><span>${F.num(p, 0)}% da meta</span>${ehAtual ? `<span>${F.num(meta.decorrido, 0)}% do mês já passou</span>` : ''}</div>
              ${ehAtual ? `<div class="pills">
                  <div class="pill"><small>Falta vender</small><b>${F.moeda(meta.falta)}</b></div>
                  <div class="pill"><small>Precisa por dia</small><b>${F.moeda(meta.porDia)}</b></div>
                  <div class="pill"><small>Média atual por dia</small><b>${F.moeda(meta.mediaDia)}</b></div>
                </div>
                <div class="mt" style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span class="st ${meta.no_ritmo ? 'ok' : 'no'}">${icon(meta.no_ritmo ? 'check' : 'alert', 14)} ${meta.no_ritmo ? 'No ritmo para bater' : 'Abaixo do ritmo'}</span>
                  <span class="xs muted">No ritmo atual, o mês fecha em <b style="color:var(--ink)">${F.moeda(meta.projecao)}</b></span></div>`
                : `<div class="mt"><span class="st ${bateu ? 'ok' : 'no'}">${icon(bateu ? 'check' : 'alert', 14)} ${bateu ? 'Meta batida' : `Faltaram ${F.moeda(metaVal - feito)}`}</span></div>`}`;
          })() : '<div class="sub">Nenhuma meta definida.</div>'}
        </div>
        <div class="pn-card">
          <div class="hd"><div><h3>Evolução dos meses</h3><div class="sub">Faturamento de cada mês · linha tracejada = meta atual</div></div></div>
          <div class="pn-cols">
            ${metaVal ? `<div class="meta-line" style="bottom:${(metaVal / maxE * 146 + 24).toFixed(0)}px"><span>meta ${F.moedaCurta(metaVal)}</span></div>` : ''}
            ${evol.map(x => `<div class="cl"><div class="pc-bar ${x.ym === mesSel ? 'sel' : ''}" style="height:${(x.v / maxE * 146).toFixed(0)}px;background:${x.parcial ? 'repeating-linear-gradient(45deg,rgba(255,255,255,.28) 0 6px,transparent 6px 12px),' : ''}${x.ym === mesSel ? 'linear-gradient(180deg,#d92484,#4f3ef7)' : 'linear-gradient(180deg,#e6e2fd,#cfc8fb)'}"><span>${F.moedaCurta(x.v).replace(' mil', 'k').replace('R$ ', '')}</span></div><div class="lb">${mesCurto(x.ym)}</div></div>`).join('')}
          </div>
          <div class="xs muted mt-s">Mês atual listrado: ainda em andamento.</div>
        </div>
      </div>
      <div class="pn-grid">
        <div class="pn-card">
          <div class="hd"><div><h3>Faturamento dia a dia</h3><div class="sub">Passe o dedo ou o mouse no gráfico para ver cada dia</div></div>
            <div class="pn-leg"><span style="color:#4f3ef7"><i style="background:#4f3ef7"></i>${mesNome(mesSel)}</span><span style="color:#8a8a8a"><i class="dash"></i>${cmp === 'ant' ? mesNome(F.addMeses(atual.de, -1).slice(0, 7)) : 'Média 3 meses'}</span></div></div>
          <div class="pn-lc" id="pn-lc"></div>
        </div>
        <div class="pn-card">
          <div class="hd"><div><h3>Como pagaram</h3><div class="sub">Participação no mês</div></div></div>
          ${formas.length ? `<div class="row" style="gap:18px;align-items:center;flex-wrap:wrap;justify-content:center">${UI.donut(formas.map(f => ({ label: F.forma(f), value: A.formas[f], color: FCOR[f] })), { size: 150, thick: 22, center: F.moedaCurta(A.fat) })}
            <div class="col" style="gap:9px;flex:1;min-width:150px">${formas.sort((a, b) => A.formas[b] - A.formas[a]).map(f => `<div class="row between small"><span><span class="dot-c" style="background:${FCOR[f]};margin-right:6px"></span>${F.forma(f)}</span><b>${F.num(A.formas[f] / A.fat * 100, 0)}%</b></div>`).join('')}</div></div>` : UI.empty('Sem vendas.', 'wallet')}
        </div>
      </div>
      <div class="pn-grid eq">
        <div class="pn-card">
          <div class="hd"><div><h3>Vendas por categoria</h3><div class="sub">Faturamento no mês e variação ${txtCmp}</div></div></div>
          ${cats.map(c => `<div class="pn-hb"><span><span class="dot-c" style="background:${CAT_COR[c.k]};margin-right:6px"></span>${e(c.l)}</span><div class="t"><i style="width:${(c.v / maxCat * 100).toFixed(1)}%;background:${CAT_COR[c.k]}"></i></div>
            <span class="r"><b>${kk(c.v)}</b>${c.b ? `<small class="${c.v >= c.b ? 'pn-up' : 'pn-down'}">${c.v >= c.b ? '▲' : '▼'} ${F.num(Math.abs(pct(c.v, c.b)), 0)}%</small>` : ''}</span></div>`).join('')}
        </div>
        <div class="pn-card">
          <div class="hd"><div><h3>Mais vendidos</h3><div class="sub">Faturamento no mês · margem de cada produto</div></div><a class="btn sm ghost" href="#/produtos">Custos</a></div>
          ${prods.map(x => { const m = DB.margem(x.p); return `<div class="pn-hb"><span class="ellipsis">${e(x.p.nome)}</span><div class="t"><i style="width:${(x.valor / maxP * 100).toFixed(1)}%;background:${CAT_COR[x.p.categoria]}"></i></div>
            <span class="r"><b>${kk(x.valor)}</b><small class="${m < 45 ? 'pn-down' : 'muted'}">margem ${F.num(m, 0)}%</small></span></div>`; }).join('')}
        </div>
      </div>
      <div class="pn-card"><div class="hd"><div><h3>Horários de pico</h3><div class="sub">Últimas 4 semanas · média vendida em cada hora · guia para fornadas e escala do balcão</div></div></div>${heatHtml(DB.heatmap(28))}</div>${assinatura}`;

    // série diária: mês escolhido x comparação (alinhado pelo dia do mês)
    const diasMes = F.diasEntre(atual.de, fimMes(mesSel)) + 1;
    const lab = [], sA = [], sB = [];
    for (let i = 0; i < diasMes; i++) {
      const d = F.addDias(atual.de, i); lab.push(String(i + 1));
      const r = d <= H ? DB.resumoDia(d) : null; sA.push(r ? r.fat : null);
      const vs = (cmp === 'ant' ? [1] : [1, 2, 3]).map(k => { const dc = F.addDias(F.addMeses(atual.de, -k), i); return dc.slice(0, 7) === F.addMeses(atual.de, -k).slice(0, 7) ? DB.resumoDia(dc) : null; }).filter(Boolean);
      sB.push(vs.length ? vs.reduce((s, r2) => s + r2.fat, 0) / vs.length : null);
    }
    requestAnimationFrame(() => linhas($('#pn-lc', root), lab.map((l, i) => l + '/' + mesSel.slice(5)), [
      { nome: cmp === 'ant' ? mesCurto(F.addMeses(atual.de, -1).slice(0, 7)) : 'Média', data: sB, cor: '#9a9a9a', dash: true },
      { nome: mesCurto(mesSel), data: sA, cor: ROXO, area: true }
    ]));
    $$('[data-m]', root).forEach(b => b.onclick = () => { mesSel = b.dataset.m; App.refresh(); });
    $$('[data-c]', root).forEach(b => b.onclick = () => { cmp = b.dataset.c; App.refresh(); });
    const me = $('#pn-meta-ed', root);
    if (me) me.onclick = () => UI.form({ title: 'Meta do mês', sub: `Média dos últimos 3 meses: ${F.moeda(serie6.slice(-4, -1).reduce((s, r) => s + r.fat, 0) / 3)}`, cols: 1,
      fields: [{ name: 'v', label: 'Quanto a padaria quer vender por mês (R$)', type: 'money', value: metaVal, autofocus: true }],
      onSubmit: d => { const r = UI.run(() => DB.definirMeta(d.v), 'Meta salva.'); if (r) App.refresh(); return r; } });
  }

  function heatHtml(hm) {
    return `<div class="heat" style="--h:${hm.horas.length}"><div></div>${hm.horas.map(h => `<div class="hh">${h}h</div>`).join('')}
      ${hm.linhas.map(l => `<div class="hl">${l.label}</div>` + l.cells.map(c => c
        ? `<div class="c ${c.pct >= 60 ? 'hi' : ''}" style="background:color-mix(in srgb, #4f3ef7 ${Math.round(6 + c.pct * 0.88)}%, var(--surface-3))" title="${l.label}, ${c.h}h: ${F.moeda(c.media)} em média">${c.media >= 1000 ? F.num(c.media / 1000, 1) + 'k' : F.num(c.media, 0)}</div>`
        : '<div class="c closed" title="Fechado"></div>').join('')).join('')}</div>`;
  }

  function render(root, params) {
    if (params.vista) vista = params.vista;
    if (params.foco === 'heat') vista = 'mes';
    if (vista === 'mes') renderMes(root); else renderHoje(root);
    $$('[data-v]', root).forEach(b => b.onclick = () => { vista = b.dataset.v; App.refresh(); });
    $$('[data-go]', root).forEach(el => el.addEventListener('click', () => App.goStr(el.dataset.go)));
    $$('[data-act="enc"]', root).forEach(b => b.onclick = () => { App.go('encomendas'); setTimeout(() => Pages.encomendas.nova(), 60); });
  }

  return { title: 'Painel', render };
})();
