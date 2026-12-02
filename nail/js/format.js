// Formatação no padrão do escopo: R$ 1.234,56 · dd/mm/aaaa · HH:MM · quantidade com vírgula
window.F = (function () {
  const moedaFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const UNIDADES_FRACIONADAS = ['KG', 'L', 'G', 'ML', 'M'];

  function moeda(v) { return moedaFmt.format(Number(v) || 0); }
  function moedaCurta(v) {
    v = Number(v) || 0;
    if (Math.abs(v) >= 1000) return 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
    return moeda(v);
  }
  function num(v, casas = 0) {
    return (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  }
  function fracionada(un) { return UNIDADES_FRACIONADAS.includes(un); }
  function qtd(v, un) {
    v = Number(v) || 0;
    if (fracionada(un)) return v.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
    return v.toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  }
  function pct(v) { return v == null ? '—' : num(v, 1) + '%'; }

  // Datas: campos "date" são 'aaaa-mm-dd'; timestamps são ISO
  function pad(n) { return String(n).padStart(2, '0'); }
  function hojeISO() { return isoDate(new Date()); }
  function isoDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDias(iso, n) { const d = parseData(iso); d.setDate(d.getDate() + n); return isoDate(d); }
  function addMeses(iso, n) { const d = parseData(iso); d.setMonth(d.getMonth() + n); return isoDate(d); }
  function parseData(iso) { const [a, m, d] = iso.slice(0, 10).split('-').map(Number); return new Date(a, m - 1, d); }
  function diasEntre(isoA, isoB) { return Math.round((parseData(isoB) - parseData(isoA)) / 86400000); }
  function data(v) {
    if (!v) return '—';
    if (v.length === 10) { const [a, m, d] = v.split('-'); return d + '/' + m + '/' + a; }
    const d = new Date(v); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  }
  function dataHora(v) {
    if (!v) return '—';
    const d = new Date(v);
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function hora(v) { const d = new Date(v); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function diaLocal(ts) { return isoDate(new Date(ts)); }
  function diaSemanaCurto(iso) { return ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][parseData(iso).getDay()]; }

  // Inputs numéricos aceitam vírgula como decimal
  function parseNum(s) {
    if (typeof s === 'number') return s;
    s = String(s || '').trim();
    if (!s) return NaN;
    s = s.replace(/\s|R\$/g, '');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    return Number(s);
  }
  function r2(v) { return Math.round((Number(v) + Number.EPSILON) * 100) / 100; }
  function r3(v) { return Math.round((Number(v) + Number.EPSILON) * 1000) / 1000; }

  const FORMAS = {
    pix: 'Pix', dinheiro: 'Dinheiro', cartao_debito: 'Débito', cartao_credito: 'Crédito', fiado: 'Fiado'
  };
  function forma(f) { return FORMAS[f] || f; }

  // Horários da agenda: 'HH:MM' <-> minutos desde 00:00
  function min(hm) { const [h, m] = String(hm).split(':').map(Number); return h * 60 + (m || 0); }
  function hm(mins) { return pad(Math.floor(mins / 60)) + ':' + pad(mins % 60); }
  function duracao(mins) {
    const h = Math.floor(mins / 60), m = mins % 60;
    return h ? (h + 'h' + (m ? ' ' + pad(m) : '')) : m + ' min';
  }
  const DIAS_LONGOS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  function diaSemana(iso) { return DIAS_LONGOS[parseData(iso).getDay()]; }
  function dataLonga(iso) {
    const s = parseData(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function mesAno(isoMes) {
    const s = parseData(isoMes.slice(0, 7) + '-01').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function whats(v) {
    const d = String(v || '').replace(/\D/g, '');
    if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
    if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return v || '';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function iniciais(nome) {
    const p = String(nome || '').trim().split(/\s+/).filter(x => x.length > 2);
    return ((p[0] || '?')[0] + ((p[1] || '')[0] || '')).toUpperCase();
  }

  return {
    moeda, moedaCurta, num, qtd, pct, fracionada, data, dataHora, hora, hojeISO, isoDate, addDias, addMeses,
    parseData, diasEntre, diaLocal, diaSemanaCurto, parseNum, r2, r3, forma, FORMAS, esc, semAcento, iniciais,
    min, hm, duracao, diaSemana, DIAS_LONGOS, dataLonga, mesAno, whats
  };
})();
