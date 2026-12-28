// Formatação no padrão brasileiro: R$ 1.234,56 · dd/mm/aaaa · HH:MM · IMEI · CPF/CNPJ · telefone
window.F = (function () {
  const moedaFmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

  function moeda(v) { return moedaFmt.format(Number(v) || 0).replace(/\s/g, '\u00a0'); }
  function moedaCurta(v) {
    v = Number(v) || 0;
    if (Math.abs(v) >= 1000) return 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil';
    return 'R$ ' + Math.round(v).toLocaleString('pt-BR');
  }
  function num(v, casas = 0) {
    return (Number(v) || 0).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
  }
  function pct(v, casas = 1) { return v == null || isNaN(v) ? '—' : num(v, casas) + '%'; }

  // Datas: campos "date" são 'aaaa-mm-dd'; timestamps são ISO
  function pad(n) { return String(n).padStart(2, '0'); }
  function isoDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function hojeISO() { return isoDate(new Date()); }
  function parseData(iso) { const [a, m, d] = String(iso).slice(0, 10).split('-').map(Number); return new Date(a, m - 1, d); }
  function addDias(iso, n) { const d = parseData(iso); d.setDate(d.getDate() + n); return isoDate(d); }
  function addMeses(iso, n) {
    const d = parseData(iso), dia = d.getDate();
    d.setDate(1); d.setMonth(d.getMonth() + n);
    const ult = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    d.setDate(Math.min(dia, ult)); return isoDate(d);
  }
  function diasEntre(isoA, isoB) { return Math.round((parseData(isoB) - parseData(isoA)) / 86400000); }
  function diaLocal(ts) { return ts ? (String(ts).length === 10 ? ts : isoDate(new Date(ts))) : ''; }
  function data(v) {
    if (!v) return '—';
    if (String(v).length === 10) { const [a, m, d] = v.split('-'); return d + '/' + m + '/' + a; }
    const d = new Date(v); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  }
  function dataCurta(v) { return v ? data(v).slice(0, 5) : '—'; }
  function dataHora(v) {
    if (!v) return '—';
    const d = new Date(v);
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function hora(v) { const d = new Date(v); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function diaSemanaCurto(iso) { return ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][parseData(iso).getDay()]; }
  const DIAS_LONGOS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  function dataLonga(iso) {
    const s = parseData(iso).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function mesAno(isoMes) {
    const s = parseData(String(isoMes).slice(0, 7) + '-01').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  // Tempo decorrido amigável: "há 3 h", "há 2 dias"
  function haQuanto(ts) {
    const min = Math.max(0, Math.round((Date.now() - new Date(ts)) / 60000));
    if (min < 60) return 'há ' + min + ' min';
    const h = Math.round(min / 60);
    if (h < 24) return 'há ' + h + ' h';
    const d = Math.floor(h / 24);
    return 'há ' + d + (d === 1 ? ' dia' : ' dias');
  }
  function horasDesde(ts) { return (Date.now() - new Date(ts)) / 3600000; }

  // Inputs numéricos aceitam vírgula como decimal
  function parseNum(s) {
    if (typeof s === 'number') return s;
    s = String(s || '').trim();
    if (!s) return NaN;
    s = s.replace(/\s|R\$|%/g, '');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    return Number(s);
  }
  function r2(v) { return Math.round((Number(v) + Number.EPSILON) * 100) / 100; }

  // Formas de pagamento da Datacel
  const FORMAS = { pix: 'Pix', dinheiro: 'Dinheiro', debito: 'Débito', credito: 'Crédito' };
  function forma(f, parcelas) {
    if (f === 'credito') return parcelas > 1 ? 'Crédito ' + parcelas + 'x' : 'Crédito à vista';
    return FORMAS[f] || ({ boleto: 'Boleto' })[f] || f;
  }

  function fone(v) {
    const d = String(v || '').replace(/\D/g, '');
    if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
    if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
    return v || '';
  }
  function doc(v) {
    const d = String(v || '').replace(/\D/g, '');
    if (d.length === 11) return d.slice(0, 3) + '.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-' + d.slice(9);
    if (d.length === 14) return d.slice(0, 2) + '.' + d.slice(2, 5) + '.' + d.slice(5, 8) + '/' + d.slice(8, 12) + '-' + d.slice(12);
    return v || '';
  }
  function imei(v) {
    const d = String(v || '').replace(/\D/g, '');
    if (d.length === 15) return d.slice(0, 2) + ' ' + d.slice(2, 8) + ' ' + d.slice(8, 14) + ' ' + d.slice(14);
    return v || '—';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function semAcento(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function iniciais(nome) {
    const p = String(nome || '').trim().split(/\s+/).filter(x => x.length > 2);
    return ((p[0] || '?')[0] + ((p[1] || '')[0] || '')).toUpperCase();
  }
  function primeiro(nome) { return String(nome || '').split(' ')[0]; }

  // Token aleatório e difícil de adivinhar (links públicos da OS)
  function token(n = 14) {
    const a = new Uint8Array(n);
    try { crypto.getRandomValues(a); } catch (err) { for (let i = 0; i < n; i++) a[i] = Math.floor(Math.random() * 256); }
    return Array.from(a, b => (b % 36).toString(36)).join('');
  }

  return {
    token, moeda, moedaCurta, num, pct, data, dataCurta, dataHora, hora, hojeISO, isoDate, addDias, addMeses,
    parseData, diasEntre, diaLocal, diaSemanaCurto, DIAS_LONGOS, dataLonga, mesAno, haQuanto, horasDesde,
    parseNum, r2, forma, FORMAS, fone, whats: fone, doc, imei, esc, semAcento, iniciais, primeiro, pad
  };
})();
