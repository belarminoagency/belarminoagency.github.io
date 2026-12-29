/* Belarmino Hub — central de gestão interna da belarmino agency */
(() => {
'use strict';
const C = window.HUB_CONFIG;
const sb = supabase.createClient(C.url, C.chave, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

/* ===================== utilidades ===================== */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const R = v => BRL.format(+v || 0);
const N = v => new Intl.NumberFormat('pt-BR').format(+v || 0);
const TZ = 'America/Sao_Paulo';
const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
const addD = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dow = iso => new Date(iso + 'T12:00:00Z').getUTCDay();
const segunda = iso => addD(iso, -((dow(iso) + 6) % 7));
const mesIni = iso => iso.slice(0, 8) + '01';
const addM = (iso, n) => { const d = new Date(iso.slice(0, 8) + '01T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
const mesFim = iso => addD(addM(iso, 1), -1);
const BR = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '—';
const BRc = iso => iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '—';
const BRdt = ts => ts ? new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, dateStyle: 'short', timeStyle: 'short' }).format(new Date(ts)) : '—';
const BRhora = ts => new Intl.DateTimeFormat('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }).format(new Date(ts));
const isoDe = ts => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date(ts));
const MES = iso => { const s = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(iso.slice(0, 8) + '01T12:00:00Z')); return s[0].toUpperCase() + s.slice(1); };
const MESc = iso => new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' }).format(new Date(iso.slice(0, 8) + '01T12:00:00Z')).replace('.', '') + '/' + iso.slice(2, 4);
const num = v => { if (typeof v === 'number') return v; const s = String(v || '').trim().replace(/[R$\s]/g, ''); if (!s) return 0; const n = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s; return Math.round(parseFloat(n) * 100) / 100 || 0; };
const pct = (a, b) => b > 0 ? Math.round(a / b * 100) : 0;
const uid = () => D.me?.id;
const isAdmin = () => D.me?.papel === 'admin';
function toast(msg, ms = 2600) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hidden'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.add('hidden'), ms); }
function traduz(m) {
  m = String(m || '');
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/Email not confirmed/i.test(m)) return 'Confirme o seu e-mail pelo link que enviamos antes de entrar.';
  if (/User already registered/i.test(m)) return 'Este e-mail já tem acesso. Use "Entrar".';
  if (/Password should be at least/i.test(m)) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (/rate limit|too many/i.test(m)) return 'Muitas tentativas seguidas. Aguarde alguns minutos.';
  if (/row-level security|permission denied/i.test(m)) return 'Você não tem permissão para esta ação.';
  if (/duplicate key/i.test(m)) return 'Esse registro já existe.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão com a internet.';
  return m;
}
async function q(p, okMsg) { const { data, error } = await p; if (error) { toast(traduz(error.message), 4200); throw error; } if (okMsg) toast(okMsg); return data; }
const opt = (list, sel) => list.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(sel ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('');

/* ===================== dicionários ===================== */
let ETAPAS = [], ETAPA = {}, TIPOS = [], TIPO = {}, ENTRADAS = [], SAIDAS = [], CAT = {}, EVT = [], PERGUNTAS = [];
const ROT_BASE = {
  prioridade: ['Prioridade das tarefas', [['alta', 'Alta'], ['media', 'Média'], ['baixa', 'Baixa']]],
  tarefa_status: ['Status das tarefas', [['a_fazer', 'A fazer'], ['andamento', 'Em andamento'], ['concluida', 'Concluída']]],
  cliente_status: ['Status dos clientes', [['ativo', 'Ativo'], ['pausado', 'Pausado'], ['encerrado', 'Encerrado']]],
  contrato_status: ['Status dos contratos', [['ativo', 'Ativo'], ['encerrado', 'Encerrado'], ['cancelado', 'Cancelado']]],
  contrato_tipo: ['Tipos de contrato', [['recorrente', 'Mensal (recorrente)'], ['avulso', 'Avulso']]],
  papel: ['Papéis da equipe', [['membro', 'Membro'], ['admin', 'Administrador']]],
};
const ROT = g => ROT_BASE[g][1].map(([k, l]) => [k, cfg('rotulos', {})[g]?.[k] || l]);
const rot = (g, k) => (ROT(g).find(x => x[0] === k) || [k, k])[1];
let PRIO = ROT_BASE.prioridade[1], STT = ROT_BASE.tarefa_status[1];
const TAB_NOME = { perfis: 'Equipe', config: 'Configuração', empresas: 'CRM', atividades: 'Atividade comercial', empresa_historico: 'Histórico do CRM', clientes: 'Clientes', contratos: 'Contratos', reunioes: 'Reuniões', tarefas: 'Tarefas', eventos: 'Agenda', lancamentos: 'Financeiro', distribuicoes: 'Distribuição de lucro', operacao_meses: 'Operação 2027', tipos_meta: 'Metas (configuração)', etapas: 'Etapas do funil', categorias: 'Categorias financeiras' };
const ordena = l => [...l].sort((a, b) => a.ordem - b.ordem || a.nome.localeCompare(b.nome));
function recalc() {
  const et = ordena(D.etapas); ETAPAS = et.map(e => [e.chave, e.nome]); ETAPA = Object.fromEntries(ETAPAS);
  const tp = ordena(D.tipos); TIPOS = tp.filter(t => t.ativo).map(t => [t.chave, t.nome]); TIPO = Object.fromEntries(tp.map(t => [t.chave, t.nome]));
  const ct = ordena(D.categorias); ENTRADAS = ct.filter(c => c.ativo && c.tipo === 'entrada').map(c => [c.chave, c.nome]); SAIDAS = ct.filter(c => c.ativo && c.tipo === 'saida').map(c => [c.chave, c.nome]); CAT = Object.fromEntries(ct.map(c => [c.chave, c.nome]));
  EVT = cfg('tipos_evento', [['outro', 'Outro']]); PERGUNTAS = cfg('perguntas', []); PRIO = ROT('prioridade'); STT = ROT('tarefa_status');
}
const situ = ch => D.etapas.find(e => e.chave === ch)?.situacao || 'aberta';
const metasCfg = q => Object.fromEntries(D.tipos.filter(t => t.ativo).map(t => [t.chave, q === 's' ? t.meta_semanal : t.meta_mensal]));
const nomeReserva = () => cfg('reserva_nome', 'Reserva da agência');
const chaveDe = n => (n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 30) || 'item') + '_' + Math.random().toString(36).slice(2, 6);

/* ===================== estado e dados ===================== */
const D = { me: null, tipos: [], etapas: [], categorias: [], perfis: [], config: {}, empresas: [], atividades: [], historico: [], clientes: [], contratos: [], reunioes: [], tarefas: [], eventos: [], lancamentos: [], distribuicoes: [], operacao: [], auditoria: [] };
const TABS = { tipos: 'tipos_meta', etapas: 'etapas', categorias: 'categorias', perfis: 'perfis', config: 'config', empresas: 'empresas', atividades: 'atividades', historico: 'empresa_historico', clientes: 'clientes', contratos: 'contratos', reunioes: 'reunioes', tarefas: 'tarefas', eventos: 'eventos', lancamentos: 'lancamentos', distribuicoes: 'distribuicoes', operacao: 'operacao_meses' };
const KEY_OF = Object.fromEntries(Object.entries(TABS).map(([k, t]) => [t, k]));
async function buscaTudo(tabela) {
  let out = [], de = 0; const passo = 1000;
  for (;;) { const { data, error } = await sb.from(tabela).select('*').range(de, de + passo - 1); if (error) throw error; out = out.concat(data); if (data.length < passo) break; de += passo; }
  return out;
}
async function carrega(k) {
  const rows = await buscaTudo(TABS[k]);
  if (k === 'config') D.config = Object.fromEntries(rows.map(r => [r.chave, r.valor]));
  else D[k] = rows;
  if (k === 'perfis') D.me = rows.find(p => p.id === D.me?.id) || D.me;
  if (['tipos', 'etapas', 'categorias', 'config'].includes(k)) recalc();
}
async function carregaTudo() { await Promise.all(Object.keys(TABS).filter(k => k !== 'operacao' || isAdmin()).map(carrega)); }
const nome = id => D.perfis.find(p => p.id === id)?.nome || '—';
const equipe = () => D.perfis.filter(p => p.aprovado && p.ativo).sort((a, b) => a.nome.localeCompare(b.nome));
const optEquipe = (sel, vazio = 'Sem responsável') => `<option value="">${vazio}</option>` + equipe().map(p => `<option value="${p.id}"${p.id === sel ? ' selected' : ''}>${esc(p.nome)}</option>`).join('');
const cfg = (k, padrao) => D.config[k] ?? padrao;

/* ===================== cálculos ===================== */
function contaAtiv(ini, fim) { const c = Object.fromEntries(D.tipos.map(t => [t.chave, 0])); for (const a of D.atividades) if (a.data >= ini && a.data <= fim) c[a.tipo] = (c[a.tipo] || 0) + 1; return c; }
function fin(ini, fim) {
  let ent = 0, sai = 0; const porCat = {};
  for (const l of D.lancamentos) if (l.data >= ini && l.data <= fim) { const v = +l.valor; if (l.tipo === 'entrada') ent += v; else sai += v; porCat[l.categoria] = (porCat[l.categoria] || 0) + v; }
  return { ent, sai, lucro: Math.round((ent - sai) * 100) / 100, porCat };
}
function divisao(lucro, perc = cfg('divisao', {})) { const base = Math.max(lucro, 0); return Object.entries(perc).map(([k, p]) => [k, +p, Math.round(base * p) / 100]); }
function mrrEm(dia) { return D.contratos.filter(c => c.tipo === 'recorrente' && c.status !== 'cancelado' && c.inicio <= dia && (!c.fim || c.fim >= dia) && (c.status === 'ativo' || c.fim)).reduce((s, c) => s + +c.valor, 0); }
const reservaAgencia = () => D.distribuicoes.reduce((s, d) => s + (+(d.valores?.[d.reserva_nome]) || 0), 0);
const atrasadas = (soMinhas) => D.tarefas.filter(t => t.status !== 'concluida' && t.prazo && t.prazo < hoje() && (!soMinhas || t.responsavel === uid() || !t.responsavel));
function semanaLabel(seg) { return `${BRc(seg)} a ${BR(addD(seg, 6))}`; }

/* ===================== gráficos (SVG) ===================== */
function grafBarras(series, o = {}) {
  const W = 640, H = 230, pl = 54, pb = 28, pt = 14, pr = 10;
  const vals = series.flatMap(s => [s.v, s.v2 ?? 0]); const max = Math.max(o.meta || 0, ...vals, 1) * 1.1;
  const n = series.length, bw = (W - pl - pr) / n, y = v => pt + (H - pt - pb) * (1 - v / max);
  const fmt = o.fmt || (v => N(v));
  let g = '';
  for (let i = 0; i <= 4; i++) { const v = max * i / 4; g += `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" stroke="#E2E4F0"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end">${esc(fmt(v))}</text>`; }
  series.forEach((s, i) => {
    const x = pl + i * bw, w2 = o.duplo ? bw * .34 : bw * .6, x1 = x + (bw - (o.duplo ? w2 * 2 + 4 : w2)) / 2;
    g += `<rect x="${x1}" y="${y(s.v)}" width="${w2}" height="${Math.max(0, y(0) - y(s.v))}" rx="4" fill="${o.cor || '#17158F'}"><title>${esc(s.label)}: ${esc(fmt(s.v))}</title></rect>`;
    if (o.duplo) g += `<rect x="${x1 + w2 + 4}" y="${y(s.v2 || 0)}" width="${w2}" height="${Math.max(0, y(0) - y(s.v2 || 0))}" rx="4" fill="${o.cor2 || '#D7E928'}"><title>${esc(s.label)}: ${esc(fmt(s.v2 || 0))}</title></rect>`;
    g += `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle">${esc(s.label)}</text>`;
  });
  if (o.meta) g += `<line x1="${pl}" x2="${W - pr}" y1="${y(o.meta)}" y2="${y(o.meta)}" stroke="#D93838" stroke-dasharray="6 4" stroke-width="2"/><text x="${W - pr}" y="${y(o.meta) - 6}" text-anchor="end" style="fill:#D93838">meta ${esc(fmt(o.meta))}</text>`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.titulo || 'Gráfico')}">${g}</svg>`;
}
const fmtK = v => v >= 1000 ? 'R$ ' + (v / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : 'R$ ' + Math.round(v);
function serieMeses(n, fn) { const base = mesIni(hoje()); return Array.from({ length: n }, (_, i) => { const m = addM(base, i - n + 1); return { mes: m, label: MESc(m), ...fn(m) }; }); }

/* ===================== modal / impressão / download ===================== */
function abrir(html, bind) { $('#mbox').innerHTML = html; $('#modal').classList.remove('hidden'); $('#mbox').querySelector('[data-x]')?.addEventListener('click', fechar); bind?.($('#mbox')); setTimeout(() => $('#mbox').querySelector('input,select,textarea')?.focus(), 30); }
function fechar() { $('#modal').classList.add('hidden'); $('#mbox').innerHTML = ''; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') fechar(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').classList.contains('hidden')) fechar(); });
const fx = '<button class="btn o s" data-x type="button">Fechar</button>';
function imprimir(html) {
  $('#print').innerHTML = `<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px"><span class="mk" style="background:#17158F"><b style="color:#fff">b</b><i></i></span><div><b style="font-family:Archivo">belarmino agency</b><br><span style="font-size:10px">Belarmino Hub · gerado em ${esc(BRdt(new Date()))} por ${esc(D.me?.nome)}</span></div></div>${html}<p style="margin-top:24px;font-family:Archivo;font-weight:800;color:#17158F">Marcas reais. Resultados reais.</p>`;
  setTimeout(() => window.print(), 60);
}
function baixar(nomeArq, conteudo, tipo) { const b = new Blob([conteudo], { type: tipo }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = nomeArq; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function csv(rows) { if (!rows.length) return ''; const cols = [...new Set(rows.flatMap(r => Object.keys(r)))]; const c = v => { v = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }; return '\ufeff' + [cols.join(';'), ...rows.map(r => cols.map(k => c(r[k])).join(';'))].join('\n'); }

/* ===================== navegação ===================== */
const ICO = {
  painel: 'M3 13h8V3H3v10zm0 8h8v-6H3v6zm10 0h8V11h-8v10zm0-18v6h8V3h-8z',
  crm: 'M3 4h18l-7 8v6l-4 2v-8L3 4z',
  clientes: 'M16 11a4 4 0 1 0-4-4 4 4 0 0 0 4 4zM8 11a3 3 0 1 0-3-3 3 3 0 0 0 3 3zm0 2c-2.7 0-8 1.3-8 4v3h8v-3c0-1.1.4-2.1 1.2-3A11 11 0 0 0 8 13zm8 0c-2.7 0-8 1.3-8 4v3h16v-3c0-2.7-5.3-4-8-4z',
  tarefas: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
  agenda: 'M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V9h14z',
  financeiro: 'M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6',
  metas: 'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 16a6 6 0 1 1 6-6 6 6 0 0 1-6 6zm0-9a3 3 0 1 0 3 3 3 3 0 0 0-3-3z',
  reunioes: 'M17 12h-5v5h5zM16 1v2H8V1H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2h-1V1zm3 18H5V8h14z',
  operacao: 'M3 17l6-6 4 4 8-8M14 7h7v7',
  relatorios: 'M4 20h16M6 16V9m5 7V5m5 11v-5m4 5V8',
  equipe: 'M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5zm0 2c-3.3 0-10 1.7-10 5v3h20v-3c0-3.3-6.7-5-10-5z',
  registro: 'M13 3a9 9 0 0 0-9 9H1l4 4 4-4H6a7 7 0 1 1 2 4.9l-1.4 1.4A9 9 0 1 0 13 3zm-1 5v5l4.3 2.5.7-1.2-3.5-2.1V8z',
  ajustes: 'M19.4 13a7.5 7.5 0 0 0 0-2l2.1-1.6-2-3.5-2.5 1a7.7 7.7 0 0 0-1.7-1L15 3h-4l-.4 2.6a7.7 7.7 0 0 0-1.7 1l-2.5-1-2 3.5L6.6 11a7.5 7.5 0 0 0 0 2l-2.1 1.6 2 3.5 2.5-1a7.7 7.7 0 0 0 1.7 1L11 21h4l.4-2.6a7.7 7.7 0 0 0 1.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 1 1 3.5-3.5 3.5 3.5 0 0 1-3.5 3.5z'
};
const MODS = [['painel', 'Painel'], ['crm', 'CRM'], ['clientes', 'Clientes'], ['tarefas', 'Tarefas'], ['agenda', 'Agenda'], ['financeiro', 'Financeiro'], ['metas', 'Metas'], ['reunioes', 'Reuniões'], ['operacao', 'Operação 2027', true], ['relatorios', 'Relatórios'], ['equipe', 'Equipe'], ['registro', 'Registro'], ['ajustes', 'Ajustes']];
const svg = k => `<svg viewBox="0 0 24 24" fill="${['financeiro', 'operacao', 'relatorios'].includes(k) ? 'none' : 'currentColor'}" stroke="${['financeiro', 'operacao', 'relatorios'].includes(k) ? 'currentColor' : 'none'}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICO[k]}"/></svg>`;
const nomeMod = (k, l) => cfg('modulos', {})[k]?.nome || l;
const modVisivel = k => ['painel', 'ajustes'].includes(k) || cfg('modulos', {})[k]?.visivel !== false;
function montaNav() {
  const mods = MODS.filter(m => (!m[2] || isAdmin()) && modVisivel(m[0])).map(([k, l, a]) => [k, nomeMod(k, l), a]);
  const late = atrasadas(true).length;
  const html = mods.map(([k, l]) => `<a href="#${k}" data-k="${k}">${svg(k)}<span>${esc(l)}</span>${k === 'tarefas' && late ? `<span class="badge">${late}</span>` : ''}</a>`).join('');
  $('#nav').innerHTML = html;
  $('#bottom').innerHTML = mods.filter(m => ['painel', 'crm', 'tarefas', 'agenda', 'reunioes', 'financeiro', 'metas', 'clientes', 'operacao', 'relatorios', 'equipe', 'registro', 'ajustes'].includes(m[0])).map(([k, l]) => `<a href="#${k}" data-k="${k}">${svg(k)}<span>${esc(l.length > 12 ? l.split(' ')[0] : l)}</span>${k === 'tarefas' && late ? `<span class="badge">${late}</span>` : ''}</a>`).join('');
  marcaNav();
}
function marcaNav() { let k = (location.hash.slice(1) || 'painel').split('/')[0]; if (k === 'reuniao') k = 'reunioes'; $$('#nav a,#bottom a').forEach(a => a.classList.toggle('on', a.dataset.k === k)); }
let rota = '';
function render() {
  if (!D.me) return;
  const [k, arg] = (location.hash.slice(1) || 'painel').split('/');
  rota = k; marcaNav();
  const f = VIEWS[k] && (!MODS.find(m => m[0] === k)?.[2] || isAdmin()) ? VIEWS[k] : VIEWS.painel;
  const sy = scrollY, foco = document.activeElement?.id;
  f(arg);
  if (rota === k) { const el = foco && document.getElementById(foco); if (el && el.matches('input,textarea,select')) el.focus(); }
  if (render._kept === k) window.scrollTo(0, sy); render._kept = k;
}
addEventListener('hashchange', () => { render._kept = null; fechar(); render(); window.scrollTo(0, 0); });
const tMod = (k, t) => esc(cfg('modulos', {})[k]?.nome || t);
const cfgBtn = (aba, txt) => isAdmin() ? `<a class="btn o" href="#ajustes/${aba}">⚙ ${txt}</a>` : '';
const top_ = (t, sub, acoes = '') => `<div class="top"><div><h1>${t}</h1>${sub ? `<p>${sub}</p>` : ''}</div><div class="row">${acoes}<span class="sync" id="sync"><i></i>Ao vivo</span></div></div>`;
const M = () => $('#main');

/* ===================== PAINEL ===================== */
const VIEWS = {};
VIEWS.painel = () => {
  const h = hoje(), seg = segunda(h), mi = mesIni(h), mf = mesFim(h);
  const fm = fin(mi, mf), metaFat = +cfg('operacao', {}).meta_faturamento || 0, mrr = mrrEm(h);
  const sem = contaAtiv(seg, addD(seg, 6)), ms = metasCfg('s');
  const late = atrasadas(false);
  const minhas = D.tarefas.filter(t => t.status !== 'concluida' && t.responsavel === uid()).sort((a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999')).slice(0, 6);
  const reu = D.reunioes.find(r => r.semana_inicio === seg);
  const funil = ETAPAS.map(([e, l]) => [l, D.empresas.filter(x => x.etapa === e).length]);
  const fatSerie = serieMeses(6, m => ({ v: fin(m, mesFim(m)).ent }));
  M().innerHTML = top_(`Olá, ${esc(D.me.nome.split(' ')[0])}`, `${MES(h)} · semana de ${semanaLabel(seg)}`) + `
  <div class="grid g4">
    <div class="card dark kpi"><small>Faturamento do mês</small><b>${R(fm.ent)}</b><span>${metaFat ? pct(fm.ent, metaFat) + '% da meta de ' + R(metaFat) : ''}</span><div class="bar" style="margin-top:8px;background:#2B29A8"><i class="lime" style="width:${Math.min(100, pct(fm.ent, metaFat))}%"></i></div></div>
    <div class="card kpi"><small>Receita recorrente (MRR)</small><b>${R(mrr)}</b><span>${D.contratos.filter(c => c.status === 'ativo' && c.tipo === 'recorrente').length} contrato(s) ativo(s)</span></div>
    <div class="card kpi"><small>Lucro líquido do mês</small><b class="${fm.lucro < 0 ? 'down' : ''}">${R(fm.lucro)}</b><span>Entradas ${R(fm.ent)} · Despesas ${R(fm.sai)}</span></div>
    <div class="card kpi"><small>Clientes ativos</small><b>${D.clientes.filter(c => c.status === 'ativo').length}</b><span>${D.empresas.filter(e => situ(e.etapa) === 'aberta').length} empresa(s) no funil</span></div>
  </div>
  ${late.length ? `<div class="alert" style="margin-top:14px"><b>${late.length} tarefa(s) atrasada(s).</b> ${late.slice(0, 3).map(t => esc(t.titulo) + ' (' + esc(nome(t.responsavel)) + ')').join(' · ')} <a href="#tarefas">Ver tarefas</a></div>` : ''}
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Metas da semana <a class="btn o s" href="#metas">Detalhes</a></h3>${TIPOS.map(([t, l]) => barraMeta(l, sem[t], +ms[t] || 0)).join('')}</div>
    <div class="grid">
      <div class="card"><h3>Reunião semanal <a class="btn o s" href="#reunioes">Histórico</a></h3>
        ${reu ? `<p style="margin:0 0 10px"><b>${esc(BRdt(reu.inicio))}</b> · ${reu.status === 'realizada' ? '<span class="pill ok">Realizada</span>' : reu.status === 'cancelada' ? '<span class="pill bad">Cancelada</span>' : '<span class="pill ind">Agendada</span>'}</p><a class="btn" href="#reuniao/${reu.id}">Abrir pauta da semana</a>` : `<p class="note">A pauta desta semana é criada automaticamente na segunda-feira.</p><button class="btn" id="criaReu">Abrir pauta desta semana</button>`}
      </div>
      <div class="card"><h3>Minhas tarefas <a class="btn o s" href="#tarefas">Todas</a></h3>${minhas.length ? `<table class="tbl">${minhas.map(t => `<tr><td>${esc(t.titulo)}</td><td class="num">${prazoPill(t)}</td></tr>`).join('')}</table>` : '<div class="empty">Nenhuma tarefa pendente com você.</div>'}</div>
    </div>
  </div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Funil de vendas <a class="btn o s" href="#crm">Abrir CRM</a></h3>${funil.map(([l, n]) => `<div class="metar" style="grid-template-columns:1fr 50px 2fr"><span>${l}</span><b>${n}</b><div class="bar"><i style="width:${pct(n, Math.max(1, ...funil.map(f => f[1])))}%"></i></div></div>`).join('')}</div>
    <div class="card"><h3>Faturamento (6 meses)</h3>${grafBarras(fatSerie, { meta: metaFat, fmt: fmtK, titulo: 'Faturamento mensal' })}</div>
  </div>`;
  $('#criaReu')?.addEventListener('click', async () => { const id = await q(sb.rpc('hub_garantir_reuniao', { p_data: null })); await carrega('reunioes'); location.hash = 'reuniao/' + id; });
};
function barraMeta(l, v, m) { const p = pct(v, m); return `<div class="metar"><span>${esc(l)}</span><b>${v}/${m}</b><div class="bar"><i class="${p >= 100 ? 'ok' : ''}" style="width:${Math.min(100, p)}%"></i></div></div>`; }
function prazoPill(t) { if (t.status === 'concluida') return '<span class="pill ok">Concluída</span>'; if (!t.prazo) return '<span class="pill">Sem prazo</span>'; const h = hoje(); return t.prazo < h ? `<span class="pill bad">Atrasada · ${BRc(t.prazo)}</span>` : t.prazo === h ? '<span class="pill warn">Hoje</span>' : `<span class="pill">${BRc(t.prazo)}</span>`; }

/* ===================== CRM ===================== */
let crmBusca = '', crmResp = '';
VIEWS.crm = () => {
  const lista = D.empresas.filter(e => (!crmBusca || (e.nome + ' ' + e.segmento + ' ' + e.contato).toLowerCase().includes(crmBusca.toLowerCase())) && (!crmResp || e.responsavel === crmResp));
  M().innerHTML = top_(tMod('crm', 'CRM · Funil de vendas'), 'Mover uma empresa de etapa já conta a atividade nas metas, pela data em que aconteceu, sem duplicar.', cfgBtn('funil', 'Editar etapas') + '<button class="btn l" id="novaEmp">+ Nova empresa</button>') + `
  <div class="row" style="margin-bottom:12px"><input id="crmB" placeholder="Buscar empresa, segmento ou contato" value="${esc(crmBusca)}" style="max-width:340px"><select id="crmR" style="max-width:220px">${optEquipe(crmResp, 'Todos os responsáveis')}</select></div>
  <div class="kanban" style="grid-template-columns:repeat(${ETAPAS.length || 1},minmax(220px,1fr))">${ETAPAS.map(([e, l]) => { const its = lista.filter(x => x.etapa === e).sort((a, b) => b.atualizado_em.localeCompare(a.atualizado_em)); return `<div class="col" data-etapa="${e}"><h4>${l}<span>${its.length}</span></h4>${its.map(x => `<button class="lead" data-id="${x.id}"><b>${esc(x.nome)}</b><small>${esc(x.segmento || 'Sem segmento')} · ${esc(nome(x.responsavel))}</small>${x.proxima_data ? `<small>${x.proxima_data < hoje() ? '⚠ ' : ''}Próxima ação: ${BRc(x.proxima_data)} ${esc(x.proxima_acao)}</small>` : ''}${+x.valor_estimado ? `<small>${R(x.valor_estimado)}/mês</small>` : ''}</button>`).join('') || '<div class="empty" style="padding:12px">Vazio</div>'}</div>`; }).join('')}</div>`;
  $('#crmB').addEventListener('input', e => { crmBusca = e.target.value; clearTimeout(VIEWS.crm._t); VIEWS.crm._t = setTimeout(render, 250); });
  $('#crmR').addEventListener('change', e => { crmResp = e.target.value; render(); });
  $('#novaEmp').addEventListener('click', () => formEmpresa());
  $$('.lead').forEach(b => b.addEventListener('click', () => { if (!b.dataset.drag) verEmpresa(b.dataset.id); }));
  arrastaLeads();
};
/* Arrastar empresas entre etapas: mouse arrasta direto; no celular, segurar o card por meio segundo e arrastar */
let DRAG = null;
function arrastaLeads() {
  const kb = $('.kanban'); if (!kb) return;
  $$('.lead').forEach(b => {
    b.addEventListener('pointerdown', ev => { if (ev.pointerType !== 'mouse' || ev.button !== 0) return; DRAG = { b, id: b.dataset.id, orig: b.closest('.col').dataset.etapa, x: ev.clientX, y: ev.clientY, x0: ev.clientX, y0: ev.clientY }; });
    b.addEventListener('touchstart', ev => { const t = ev.touches[0]; DRAG = { b, id: b.dataset.id, orig: b.closest('.col').dataset.etapa, x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, touch: true }; DRAG.timer = setTimeout(() => DRAG && !DRAG.ghost && dragInicia(), 450); }, { passive: true });
    b.addEventListener('contextmenu', ev => ev.preventDefault());
  });
  if (arrastaLeads.ok) return; arrastaLeads.ok = true;
  addEventListener('pointermove', ev => { if (!DRAG || DRAG.touch) return; if (!DRAG.ghost) { if (Math.hypot(ev.clientX - DRAG.x0, ev.clientY - DRAG.y0) < 6) return; DRAG.x = ev.clientX; DRAG.y = ev.clientY; dragInicia(); } dragMove(ev.clientX, ev.clientY); });
  addEventListener('pointerup', () => { if (DRAG && !DRAG.touch) dragFim(); });
  addEventListener('touchmove', ev => { if (!DRAG || !DRAG.touch) return; const t = ev.touches[0]; if (!DRAG.ghost) { if (Math.hypot(t.clientX - DRAG.x0, t.clientY - DRAG.y0) > 10) { clearTimeout(DRAG.timer); DRAG = null; } return; } ev.preventDefault(); dragMove(t.clientX, t.clientY); }, { passive: false });
  addEventListener('touchend', () => { if (DRAG && DRAG.touch) dragFim(); });
  addEventListener('touchcancel', () => { if (DRAG && DRAG.touch) dragFim(true); });
  addEventListener('keydown', ev => { if (ev.key === 'Escape' && DRAG?.ghost) dragFim(true); });
}
const dragCol = (x, y) => document.elementFromPoint(x, y)?.closest('.kanban .col');
const dragLimpa = () => $$('.kanban .col.alvo').forEach(c => c.classList.remove('alvo'));
function dragInicia() {
  const s = DRAG, r = s.b.getBoundingClientRect(), g = s.b.cloneNode(true);
  g.className = 'lead ghost'; g.style.width = r.width + 'px'; s.dx = s.x - r.left; s.dy = s.y - r.top;
  document.body.appendChild(g); s.ghost = g; s.b.classList.add('arrastando'); document.body.classList.add('arrastandoLead');
  if (s.touch && navigator.vibrate) navigator.vibrate(15);
  const kb = $('.kanban'); const loop = () => { if (DRAG !== s) return; if (s.auto && kb) kb.scrollLeft += s.auto * 14; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  dragMove(s.x, s.y);
}
function dragMove(x, y) {
  const s = DRAG; s.x = x; s.y = y; if (!s.ghost) return;
  s.ghost.style.transform = `translate(${x - s.dx}px,${y - s.dy}px) rotate(2deg)`;
  dragLimpa(); const c = dragCol(x, y); if (c && c.dataset.etapa !== s.orig) c.classList.add('alvo');
  const r = $('.kanban')?.getBoundingClientRect(); s.auto = !r ? 0 : x < r.left + 60 ? -1 : x > r.right - 60 ? 1 : 0;
}
async function dragFim(cancelar) {
  const s = DRAG; DRAG = null; if (!s) return; clearTimeout(s.timer); if (!s.ghost) return;
  const c = !cancelar && dragCol(s.x, s.y);
  s.ghost.remove(); s.b.classList.remove('arrastando'); document.body.classList.remove('arrastandoLead'); dragLimpa();
  s.b.dataset.drag = '1'; setTimeout(() => delete s.b.dataset.drag, 80);
  if (!c || c.dataset.etapa === s.orig) return;
  const etapa = c.dataset.etapa, emp = D.empresas.find(e => e.id === s.id);
  if (emp) { emp.etapa = etapa; emp.atualizado_em = new Date().toISOString(); } render();
  try { await q(sb.from('empresas').update({ etapa }).eq('id', s.id), 'Movida para ' + ETAPA[etapa]); } catch (e) { }
  await Promise.all([carrega('empresas'), carrega('atividades')]); render();
  if (situ(etapa) === 'perdido') verEmpresa(s.id);
}
function formEmpresa(e = {}) {
  abrir(`<h2>${e.id ? 'Editar empresa' : 'Nova empresa'}</h2><form id="fE" class="fg">
    <label class="f full">Nome da empresa *<input name="nome" required value="${esc(e.nome)}"></label>
    <label class="f">Segmento<input name="segmento" value="${esc(e.segmento)}"></label>
    <label class="f">Cidade<input name="cidade" value="${esc(e.cidade ?? 'Petrópolis')}"></label>
    <label class="f">Contato (pessoa)<input name="contato" value="${esc(e.contato)}"></label>
    <label class="f">Telefone / WhatsApp<input name="telefone" inputmode="tel" value="${esc(e.telefone)}"></label>
    <label class="f">Instagram<input name="instagram" value="${esc(e.instagram)}"></label>
    <label class="f">Origem<input name="origem" placeholder="Indicação, Instagram, visita…" value="${esc(e.origem)}"></label>
    <label class="f">Etapa<select name="etapa">${opt(ETAPAS, e.etapa || 'pesquisada')}</select></label>
    <label class="f">Responsável<select name="responsavel">${optEquipe(e.responsavel ?? uid())}</select></label>
    <label class="f">Valor estimado (R$/mês)<input name="valor_estimado" inputmode="decimal" value="${e.valor_estimado ? String(e.valor_estimado).replace('.', ',') : ''}"></label>
    <label class="f">Próxima ação em<input name="proxima_data" type="date" value="${esc(e.proxima_data)}"></label>
    <label class="f full">Próxima ação<input name="proxima_acao" value="${esc(e.proxima_acao)}"></label>
    <label class="f full">Notas<textarea name="notas">${esc(e.notas)}</textarea></label>
    <div class="row full"><button class="btn">Salvar</button>${fx}</div></form>`, box => box.querySelector('#fE').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); f.valor_estimado = num(f.valor_estimado); f.responsavel = f.responsavel || null; f.proxima_data = f.proxima_data || null;
    if (e.id) await q(sb.from('empresas').update(f).eq('id', e.id), 'Empresa atualizada'); else await q(sb.from('empresas').insert(f), 'Empresa cadastrada');
    await Promise.all([carrega('empresas'), carrega('atividades')]); fechar(); render();
  }));
}
function verEmpresa(id) {
  const e = D.empresas.find(x => x.id === id); if (!e) return;
  const hist = D.historico.filter(h => h.empresa_id === id).sort((a, b) => b.criado_em.localeCompare(a.criado_em));
  const ativ = D.atividades.filter(a => a.empresa_id === id).sort((a, b) => b.data.localeCompare(a.data));
  const cli = D.clientes.find(c => c.empresa_id === id);
  abrir(`<h2>${esc(e.nome)}</h2>
  <div class="row" style="margin-bottom:12px"><span class="pill ind">${ETAPA[e.etapa]}</span><span class="note">${esc(e.segmento)} · ${esc(e.cidade)} · Responsável: ${esc(nome(e.responsavel))}</span></div>
  <p class="note" style="margin:0 0 12px">${e.contato ? 'Contato: ' + esc(e.contato) + ' · ' : ''}${e.telefone ? 'Tel.: ' + esc(e.telefone) + ' · ' : ''}${e.instagram ? 'Instagram: ' + esc(e.instagram) : ''}</p>
  <label class="f">Mover para a etapa<select id="eEt">${opt(ETAPAS, e.etapa)}</select></label>
  ${situ(e.etapa) === 'perdido' ? `<label class="f" style="margin-top:8px">Motivo da perda<input id="eMot" value="${esc(e.motivo_perda)}"></label>` : ''}
  <div class="row" style="margin:12px 0"><button class="btn o s" id="eAt">Registrar atividade</button><button class="btn o s" id="eEd">Editar dados</button>${situ(e.etapa) === 'ganho' && !cli ? '<button class="btn l s" id="eCli">Cadastrar como cliente</button>' : ''}${cli ? `<a class="btn o s" href="#clientes" data-x>Ver cliente</a>` : ''}${isAdmin() ? '<button class="btn r s" id="eDel">Excluir</button>' : ''}</div>
  ${e.notas ? `<p style="white-space:pre-wrap">${esc(e.notas)}</p>` : ''}
  <h3 class="m" style="font-size:15px;color:var(--ind);margin:14px 0 8px">Histórico de contatos</h3>
  <form id="eH" class="row"><input name="texto" placeholder="O que aconteceu? Ex.: mandei proposta pelo WhatsApp" required style="flex:1"><input name="data" type="date" value="${hoje()}" style="max-width:160px"><button class="btn s">Anotar</button></form>
  <div style="margin-top:8px">${hist.map(h => `<div style="padding:8px 0;border-bottom:1px solid var(--line);font-size:14px"><b>${BR(h.data)}</b> · ${esc(nome(h.usuario_id))}<br>${esc(h.texto)}</div>`).join('') || '<div class="note">Nenhuma anotação ainda.</div>'}</div>
  <h3 class="m" style="font-size:15px;color:var(--ind);margin:14px 0 8px">Atividades contadas nas metas</h3>
  <div>${ativ.map(a => `<span class="pill" style="margin:0 4px 4px 0">${esc(TIPO[a.tipo])} · ${BRc(a.data)}</span>`).join('') || '<span class="note">Nenhuma.</span>'}</div>
  <div class="row" style="margin-top:16px">${fx}</div>`, box => {
    box.querySelector('#eEt').addEventListener('change', async ev => { const etapa = ev.target.value; await q(sb.from('empresas').update({ etapa }).eq('id', id), 'Etapa atualizada'); await Promise.all([carrega('empresas'), carrega('atividades')]); verEmpresa(id); render(); });
    box.querySelector('#eMot')?.addEventListener('change', async ev => { await q(sb.from('empresas').update({ motivo_perda: ev.target.value }).eq('id', id), 'Salvo'); await carrega('empresas'); });
    box.querySelector('#eAt').addEventListener('click', () => formAtiv(null, id));
    box.querySelector('#eEd').addEventListener('click', () => formEmpresa(e));
    box.querySelector('#eCli')?.addEventListener('click', () => formCliente({ nome: e.nome, empresa_id: e.id, contato: e.contato, telefone: e.telefone, segmento: e.segmento, responsavel: e.responsavel }));
    box.querySelector('#eDel')?.addEventListener('click', async () => { if (!confirm('Excluir esta empresa e o histórico dela? As atividades já contadas continuam nas metas.')) return; await q(sb.from('empresas').delete().eq('id', id), 'Empresa excluída'); await carrega('empresas'); fechar(); render(); });
    box.querySelector('#eH').addEventListener('submit', async ev => { ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); await q(sb.from('empresa_historico').insert({ empresa_id: id, texto: f.texto, data: f.data || hoje() }), 'Anotado'); await carrega('historico'); verEmpresa(id); });
  });
}

/* ===================== CLIENTES E CONTRATOS ===================== */
VIEWS.clientes = () => {
  const lista = [...D.clientes].sort((a, b) => (a.status === 'ativo' ? 0 : 1) - (b.status === 'ativo' ? 0 : 1) || a.nome.localeCompare(b.nome));
  M().innerHTML = top_(tMod('clientes', 'Clientes e contratos'), `${D.clientes.filter(c => c.status === 'ativo').length} cliente(s) ativo(s) · MRR ${R(mrrEm(hoje()))}`, cfgBtn('rotulos', 'Editar status') + '<button class="btn l" id="novoCli">+ Novo cliente</button>') + `
  <div class="card scroll">${lista.length ? `<table class="tbl"><thead><tr><th>Cliente</th><th>Status</th><th>Responsável</th><th>Contratos ativos</th><th class="num">Mensal</th></tr></thead><tbody>${lista.map(c => { const ct = D.contratos.filter(x => x.cliente_id === c.id && x.status === 'ativo'); return `<tr class="click" data-id="${c.id}"><td><b>${esc(c.nome)}</b><br><span class="note">${esc(c.segmento)}</span></td><td>${c.status === 'ativo' ? `<span class="pill ok">${esc(rot('cliente_status', 'ativo'))}</span>` : c.status === 'pausado' ? `<span class="pill warn">${esc(rot('cliente_status', 'pausado'))}</span>` : `<span class="pill">${esc(rot('cliente_status', 'encerrado'))}</span>`}</td><td>${esc(nome(c.responsavel))}</td><td>${ct.length}</td><td class="num">${R(ct.filter(x => x.tipo === 'recorrente').reduce((s, x) => s + +x.valor, 0))}</td></tr>`; }).join('')}</tbody></table>` : '<div class="empty">Nenhum cliente cadastrado ainda. Cadastre o primeiro em "+ Novo cliente".</div>'}</div>`;
  $('#novoCli').addEventListener('click', () => formCliente());
  $$('tr.click').forEach(r => r.addEventListener('click', () => verCliente(r.dataset.id)));
};
function formCliente(c = {}) {
  abrir(`<h2>${c.id ? 'Editar cliente' : 'Novo cliente'}</h2><form id="fC" class="fg">
    <label class="f full">Nome *<input name="nome" required value="${esc(c.nome)}"></label>
    <label class="f">Contato<input name="contato" value="${esc(c.contato)}"></label>
    <label class="f">Telefone<input name="telefone" inputmode="tel" value="${esc(c.telefone)}"></label>
    <label class="f">E-mail<input name="email" type="email" value="${esc(c.email)}"></label>
    <label class="f">Segmento<input name="segmento" value="${esc(c.segmento)}"></label>
    <label class="f">Status<select name="status">${opt(ROT('cliente_status'), c.status || 'ativo')}</select></label>
    <label class="f">Responsável<select name="responsavel">${optEquipe(c.responsavel)}</select></label>
    <label class="f full">Notas<textarea name="notas">${esc(c.notas)}</textarea></label>
    <div class="row full"><button class="btn">Salvar</button>${fx}</div></form>`, box => box.querySelector('#fC').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); f.responsavel = f.responsavel || null; if (c.empresa_id) f.empresa_id = c.empresa_id;
    let id = c.id;
    if (id) await q(sb.from('clientes').update(f).eq('id', id), 'Cliente atualizado'); else id = (await q(sb.from('clientes').insert(f).select('id').single(), 'Cliente cadastrado')).id;
    await carrega('clientes'); verCliente(id); render();
  }));
}
function verCliente(id) {
  const c = D.clientes.find(x => x.id === id); if (!c) return;
  const cts = D.contratos.filter(x => x.cliente_id === id).sort((a, b) => b.inicio.localeCompare(a.inicio));
  const rec = D.lancamentos.filter(l => l.cliente_id === id && l.tipo === 'entrada').reduce((s, l) => s + +l.valor, 0);
  abrir(`<h2>${esc(c.nome)}</h2><p class="note" style="margin-top:-8px">${esc(c.contato)} ${c.telefone ? '· ' + esc(c.telefone) : ''} ${c.email ? '· ' + esc(c.email) : ''} · Responsável: ${esc(nome(c.responsavel))} · Recebido até hoje: <b>${R(rec)}</b></p>
  ${c.notas ? `<p style="white-space:pre-wrap">${esc(c.notas)}</p>` : ''}
  <div class="row" style="margin:10px 0"><button class="btn o s" id="cEd">Editar cliente</button>${isAdmin() ? '<button class="btn r s" id="cDel">Excluir</button>' : ''}</div>
  <h3 class="m" style="font-size:15px;color:var(--ind);margin:14px 0 8px">Contratos</h3>
  ${cts.length ? `<div class="scroll"><table class="tbl"><thead><tr><th>Descrição</th><th>Tipo</th><th>Período</th><th>Status</th><th class="num">Valor</th><th></th></tr></thead><tbody>${cts.map(k => `<tr><td>${esc(k.descricao)}</td><td>${k.tipo === 'recorrente' ? esc(rot('contrato_tipo', 'recorrente')) : esc(rot('contrato_tipo', 'avulso'))}</td><td>${BR(k.inicio)} → ${k.fim ? BR(k.fim) : 'sem fim'}</td><td>${k.status === 'ativo' ? `<span class="pill ok">${esc(rot('contrato_status', 'ativo'))}</span>` : `<span class="pill">${esc(rot('contrato_status', k.status))}</span>`}</td><td class="num">${R(k.valor)}</td><td><button class="btn o s" data-ct="${k.id}">Editar</button>${isAdmin() && k.status === 'ativo' ? ` <button class="btn l s" data-rec="${k.id}">Lançar recebimento</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : '<div class="note">Nenhum contrato.</div>'}
  <h3 class="m" style="font-size:15px;color:var(--ind);margin:16px 0 8px">Novo contrato</h3>
  <form id="fK" class="fg">
    <label class="f full">Descrição *<input name="descricao" required placeholder="Ex.: Gestão de Instagram"></label>
    <label class="f">Tipo<select name="tipo">${opt(ROT('contrato_tipo'), 'recorrente')}</select></label>
    <label class="f">Valor (R$) *<input name="valor" required inputmode="decimal" placeholder="0,00"></label>
    <label class="f">Início *<input name="inicio" type="date" required value="${hoje()}"></label>
    <label class="f">Fim (opcional)<input name="fim" type="date"></label>
    <div class="row full"><button class="btn">Adicionar contrato</button>${fx}</div></form>`, box => {
    box.querySelector('#cEd').addEventListener('click', () => formCliente(c));
    box.querySelector('#cDel')?.addEventListener('click', async () => { if (!confirm('Excluir o cliente e os contratos dele? Os lançamentos financeiros continuam no histórico.')) return; await q(sb.from('clientes').delete().eq('id', id), 'Cliente excluído'); await Promise.all([carrega('clientes'), carrega('contratos')]); fechar(); render(); });
    box.querySelector('#fK').addEventListener('submit', async ev => { ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); f.valor = num(f.valor); f.fim = f.fim || null; f.cliente_id = id; if (!(f.valor >= 0)) return toast('Valor inválido'); await q(sb.from('contratos').insert(f), 'Contrato adicionado'); await carrega('contratos'); verCliente(id); render(); });
    box.querySelectorAll('[data-ct]').forEach(b => b.addEventListener('click', () => formContrato(D.contratos.find(k => k.id === b.dataset.ct))));
    box.querySelectorAll('[data-rec]').forEach(b => b.addEventListener('click', () => { const k = D.contratos.find(x => x.id === b.dataset.rec); formLanc({ tipo: 'entrada', categoria: k.tipo === 'recorrente' ? 'contrato' : 'servico_avulso', descricao: `${c.nome} · ${k.descricao}`, valor: k.valor, cliente_id: id, contrato_id: k.id }); }));
  });
}
function formContrato(k) {
  abrir(`<h2>Editar contrato</h2><form id="fK2" class="fg">
    <label class="f full">Descrição<input name="descricao" value="${esc(k.descricao)}"></label>
    <label class="f">Tipo<select name="tipo">${opt(ROT('contrato_tipo'), k.tipo)}</select></label>
    <label class="f">Valor (R$)<input name="valor" inputmode="decimal" value="${String(k.valor).replace('.', ',')}"></label>
    <label class="f">Início<input name="inicio" type="date" value="${k.inicio}"></label>
    <label class="f">Fim<input name="fim" type="date" value="${k.fim || ''}"></label>
    <label class="f">Status<select name="status">${opt(ROT('contrato_status'), k.status)}</select></label>
    <div class="row full"><button class="btn">Salvar</button>${isAdmin() ? '<button class="btn r" type="button" id="kDel">Excluir</button>' : ''}${fx}</div></form>`, box => {
    box.querySelector('#fK2').addEventListener('submit', async ev => { ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); f.valor = num(f.valor); f.fim = f.fim || null; if (f.status !== 'ativo' && !f.fim) f.fim = hoje(); await q(sb.from('contratos').update(f).eq('id', k.id), 'Contrato atualizado'); await carrega('contratos'); verCliente(k.cliente_id); render(); });
    box.querySelector('#kDel')?.addEventListener('click', async () => { if (!confirm('Excluir este contrato?')) return; await q(sb.from('contratos').delete().eq('id', k.id), 'Contrato excluído'); await carrega('contratos'); verCliente(k.cliente_id); render(); });
  });
}

/* ===================== TAREFAS ===================== */
let tFiltro = 'minhas', tResp = '';
VIEWS.tarefas = () => {
  const h = hoje();
  let l = D.tarefas.filter(t => (tFiltro === 'minhas' ? t.responsavel === uid() : true) && (!tResp || t.responsavel === tResp));
  const pend = l.filter(t => t.status !== 'concluida');
  const grupos = [['Atrasadas', pend.filter(t => t.prazo && t.prazo < h)], ['Hoje', pend.filter(t => t.prazo === h)], ['Próximas', pend.filter(t => t.prazo && t.prazo > h).sort((a, b) => a.prazo.localeCompare(b.prazo))], ['Sem prazo', pend.filter(t => !t.prazo)], ['Concluídas nos últimos 30 dias', l.filter(t => t.status === 'concluida' && t.concluida_em && isoDe(t.concluida_em) >= addD(h, -30)).sort((a, b) => b.concluida_em.localeCompare(a.concluida_em))]];
  const notifBtn = ('Notification' in window) && Notification.permission !== 'granted' ? '<button class="btn o" id="ativNotif">Ativar notificações</button>' : '';
  M().innerHTML = top_(tMod('tarefas', 'Tarefas'), 'Tarefas pendentes nunca somem na virada da semana: ficam aqui até serem concluídas.', notifBtn + cfgBtn('rotulos', 'Editar status') + '<button class="btn l" id="novaT">+ Nova tarefa</button>') + `
  <div class="row" style="margin-bottom:12px"><div class="seg" id="tF"><button data-v="minhas" class="${tFiltro === 'minhas' ? 'on' : ''}">Minhas</button><button data-v="todas" class="${tFiltro === 'todas' ? 'on' : ''}">Equipe toda</button></div>${tFiltro === 'todas' ? `<select id="tR" style="max-width:220px">${optEquipe(tResp, 'Todos os responsáveis')}</select>` : ''}</div>
  ${grupos.map(([g, ts]) => ts.length ? `<div class="card" style="margin-bottom:12px"><h3>${g} <span class="pill ${g === 'Atrasadas' ? 'bad' : ''}">${ts.length}</span></h3><div class="scroll"><table class="tbl">${ts.map(linhaTarefa).join('')}</table></div></div>` : '').join('') || '<div class="card empty">Nenhuma tarefa por aqui.</div>'}`;
  $$('#tF button').forEach(b => b.addEventListener('click', () => { tFiltro = b.dataset.v; render(); }));
  $('#tR')?.addEventListener('change', e => { tResp = e.target.value; render(); });
  $('#novaT').addEventListener('click', () => formTarefa());
  $('#ativNotif')?.addEventListener('click', ativaNotif);
  ligaTarefas(M());
};
function linhaTarefa(t) { return `<tr><td style="width:36px"><input type="checkbox" data-done="${t.id}" ${t.status === 'concluida' ? 'checked' : ''} aria-label="Concluir ${esc(t.titulo)}" style="width:20px;height:20px"></td><td><button class="lead" style="background:none;padding:0;margin:0" data-t="${t.id}"><b style="${t.status === 'concluida' ? 'text-decoration:line-through;color:var(--mut)' : ''}">${esc(t.titulo)}</b><small>${esc(nome(t.responsavel))}${t.cliente_id ? ' · ' + esc(D.clientes.find(c => c.id === t.cliente_id)?.nome || '') : ''}${t.status === 'andamento' ? ' · Em andamento' : ''}</small></button></td><td class="num">${prazoPill(t)} <span class="pill ${t.prioridade === 'alta' ? 'bad' : t.prioridade === 'media' ? 'warn' : ''}">${PRIO.find(p => p[0] === t.prioridade)[1]}</span>${isAdmin() || t.criado_por === uid() ? ` <button class="btn r s" data-tdel="${t.id}" aria-label="Excluir tarefa">Excluir</button>` : ''}</td></tr>`; }
function ligaTarefas(root) {
  root.querySelectorAll('[data-done]').forEach(c => c.addEventListener('change', async () => { await q(sb.from('tarefas').update({ status: c.checked ? 'concluida' : 'a_fazer' }).eq('id', c.dataset.done), c.checked ? 'Tarefa concluída' : 'Tarefa reaberta'); await carrega('tarefas'); montaNav(); render(); }));
  root.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => formTarefa(D.tarefas.find(t => t.id === b.dataset.t))));
  root.querySelectorAll('[data-tdel]').forEach(b => b.addEventListener('click', async () => { if (!confirm('Excluir esta tarefa?')) return; await q(sb.from('tarefas').delete().eq('id', b.dataset.tdel), 'Tarefa excluída'); await carrega('tarefas'); montaNav(); render(); }));
}
function formTarefa(t = {}, extra = {}) {
  abrir(`<h2>${t.id ? 'Editar tarefa' : 'Nova tarefa'}</h2><form id="fT" class="fg">
    <label class="f full">Tarefa *<input name="titulo" required value="${esc(t.titulo)}"></label>
    <label class="f">Responsável<select name="responsavel">${optEquipe(t.responsavel ?? extra.responsavel ?? uid())}</select></label>
    <label class="f">Prazo<input name="prazo" type="date" value="${esc(t.prazo ?? extra.prazo ?? '')}"></label>
    <label class="f">Prioridade<select name="prioridade">${opt(PRIO, t.prioridade || 'media')}</select></label>
    <label class="f">Status<select name="status">${opt(STT, t.status || 'a_fazer')}</select></label>
    <label class="f full">Cliente (opcional)<select name="cliente_id"><option value="">—</option>${D.clientes.map(c => `<option value="${c.id}"${c.id === t.cliente_id ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>
    <label class="f full">Detalhes<textarea name="descricao">${esc(t.descricao)}</textarea></label>
    <div class="row full"><button class="btn">Salvar</button>${t.id && (isAdmin() || t.criado_por === uid()) ? '<button class="btn r" type="button" id="tDel">Excluir</button>' : ''}${fx}</div></form>`, box => {
    box.querySelector('#fT').addEventListener('submit', async ev => { ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); f.responsavel = f.responsavel || null; f.prazo = f.prazo || null; f.cliente_id = f.cliente_id || null; if (!t.id && extra.reuniao_id) f.reuniao_id = extra.reuniao_id;
      if (t.id) await q(sb.from('tarefas').update(f).eq('id', t.id), 'Tarefa salva'); else await q(sb.from('tarefas').insert(f), 'Tarefa criada');
      await carrega('tarefas'); fechar(); montaNav(); render(); });
    box.querySelector('#tDel')?.addEventListener('click', async () => { if (!confirm('Excluir esta tarefa?')) return; await q(sb.from('tarefas').delete().eq('id', t.id), 'Tarefa excluída'); await carrega('tarefas'); fechar(); montaNav(); render(); });
  });
}

/* ===================== AGENDA ===================== */
let agMes = null;
function itensDoDia(d) {
  const it = [];
  for (const r of D.reunioes) if (isoDe(r.inicio) === d && r.status !== 'cancelada') it.push({ c: 'reuniao', t: 'Reunião semanal ' + BRhora(r.inicio), href: '#reuniao/' + r.id, reu: r });
  for (const e of D.eventos) if (isoDe(e.inicio) === d) it.push({ c: '', t: BRhora(e.inicio) + ' ' + e.titulo, ev: e });
  for (const t of D.tarefas) if (t.prazo === d && t.status !== 'concluida') it.push({ c: t.prazo < hoje() ? 'atrasada' : 'tarefa', t: 'Tarefa: ' + t.titulo, tf: t });
  for (const e of D.empresas) if (e.proxima_data === d && situ(e.etapa) === 'aberta') it.push({ c: 'crm', t: 'CRM: ' + e.nome + (e.proxima_acao ? ' — ' + e.proxima_acao : ''), emp: e });
  return it;
}
VIEWS.agenda = () => {
  agMes = agMes || mesIni(hoje());
  const ini = segunda(agMes), fimM = mesFim(agMes), dias = []; for (let d = ini; d <= fimM || dow(d) !== 1; d = addD(d, 1)) dias.push(d);
  M().innerHTML = top_(tMod('agenda', 'Agenda da equipe'), 'Reuniões, eventos, prazos de tarefas e próximas ações do CRM.', cfgBtn('agenda', 'Editar tipos') + '<button class="btn l" id="novoEv">+ Novo evento</button>') + `
  <div class="row" style="margin-bottom:12px"><button class="btn o s" id="agP">‹</button><b class="m" style="font-size:18px;color:var(--ind);min-width:180px;text-align:center">${MES(agMes)}</b><button class="btn o s" id="agN">›</button><button class="btn o s" id="agH">Hoje</button>
  <div class="legend sp" style="justify-content:flex-end"><span><i style="background:#17158F"></i>Reunião</span><span><i style="background:#E6E8FF"></i>Evento</span><span><i style="background:#FFF4D6"></i>Tarefa</span><span><i style="background:#FCE4E4"></i>Atrasada</span><span><i style="background:#E3F5EA"></i>CRM</span></div></div>
  <div class="cal">${['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(d => `<div class="dh">${d}</div>`).join('')}${dias.map(d => { const it = itensDoDia(d); return `<div class="d ${d.slice(0, 7) !== agMes.slice(0, 7) ? 'out' : ''} ${d === hoje() ? 'today' : ''}" data-d="${d}" role="button" tabindex="0" aria-label="${BR(d)}: ${it.length} item(ns)"><b>${+d.slice(8)}</b>${it.slice(0, 4).map(i => `<span class="ev ${i.c}">${esc(i.t)}</span>`).join('')}${it.length > 4 ? `<span class="note">+${it.length - 4}</span>` : ''}</div>`; }).join('')}</div>`;
  $('#agP').onclick = () => { agMes = addM(agMes, -1); render(); }; $('#agN').onclick = () => { agMes = addM(agMes, 1); render(); }; $('#agH').onclick = () => { agMes = mesIni(hoje()); render(); };
  $('#novoEv').onclick = () => formEvento({}, hoje());
  $$('.cal .d').forEach(el => { const f = () => verDia(el.dataset.d); el.addEventListener('click', f); el.addEventListener('keydown', e => { if (e.key === 'Enter') f(); }); });
};
function verDia(d) {
  const it = itensDoDia(d);
  abrir(`<h2>${BR(d)}</h2>${it.length ? it.map((i, n) => `<div style="padding:10px 0;border-bottom:1px solid var(--line)"><span class="ev ${i.c}" style="display:inline-block">${i.c === 'reuniao' ? 'Reunião' : i.c === 'crm' ? 'CRM' : i.ev ? (EVT.find(x => x[0] === i.ev.tipo)?.[1] || 'Evento') : 'Tarefa'}</span> ${esc(i.t)} ${i.href ? `<a href="${i.href}" class="btn o s">Abrir</a>` : `<button class="btn o s" data-n="${n}">Abrir</button>`}${(i.ev && (isAdmin() || i.ev.criado_por === uid())) || (i.tf && (isAdmin() || i.tf.criado_por === uid())) ? ` <button class="btn r s" data-del="${n}">Excluir</button>` : ''}${i.reu && isAdmin() && i.reu.status === 'agendada' ? ` <button class="btn r s" data-canc="${n}">Cancelar reunião</button>` : ''}${i.ev?.participantes?.length ? `<br><span class="note">Participantes: ${i.ev.participantes.map(nome).map(esc).join(', ')}${i.ev.local ? ' · ' + esc(i.ev.local) : ''}</span>` : ''}</div>`).join('') : '<div class="empty">Nada marcado.</div>'}
  <div class="row" style="margin-top:14px"><button class="btn" id="evNovo">+ Evento neste dia</button>${fx}</div>`, box => {
    box.querySelector('#evNovo').onclick = () => formEvento({}, d);
    box.querySelectorAll('[data-n]').forEach(b => b.onclick = () => { const i = it[+b.dataset.n]; if (i.ev) formEvento(i.ev); else if (i.tf) formTarefa(i.tf); else if (i.emp) verEmpresa(i.emp.id); });
    box.querySelectorAll('[data-canc]').forEach(b => b.onclick = async () => { const r = it[+b.dataset.canc].reu; if (!confirm('Cancelar a reunião de ' + BRdt(r.inicio) + '? Ela some da agenda e fica no histórico como cancelada. Dá para reativar depois.')) return; await q(sb.from('reunioes').update({ status: 'cancelada' }).eq('id', r.id), 'Reunião cancelada'); await carrega('reunioes'); render(); verDia(d); });
    box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { const i = it[+b.dataset.del]; const ev = !!i.ev; if (!confirm(ev ? 'Excluir este evento da agenda?' : 'Excluir esta tarefa?')) return; await q(sb.from(ev ? 'eventos' : 'tarefas').delete().eq('id', (i.ev || i.tf).id), ev ? 'Evento excluído' : 'Tarefa excluída'); await carrega(ev ? 'eventos' : 'tarefas'); montaNav(); render(); verDia(d); });
  });
}
const dtLocal = ts => { const d = new Date(ts); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
function formEvento(e = {}, dia) {
  const ini = e.inicio ? dtLocal(e.inicio) : (dia || hoje()) + 'T09:00';
  abrir(`<h2>${e.id ? 'Editar evento' : 'Novo evento'}</h2><form id="fEv" class="fg">
    <label class="f full">Título *<input name="titulo" required value="${esc(e.titulo)}"></label>
    <label class="f">Tipo<select name="tipo">${opt(EVT, e.tipo || 'outro')}</select></label>
    <label class="f">Local<input name="local" value="${esc(e.local)}"></label>
    <label class="f">Início *<input name="inicio" type="datetime-local" required value="${ini}"></label>
    <label class="f">Fim<input name="fim" type="datetime-local" value="${e.fim ? dtLocal(e.fim) : ''}"></label>
    <fieldset class="full" style="border:0;padding:0;margin:0"><legend class="note" style="margin-bottom:6px">Participantes</legend><div class="chips">${equipe().map(p => `<label class="chip"><input type="checkbox" name="p" value="${p.id}" ${e.participantes?.includes(p.id) ? 'checked' : ''} style="width:auto;margin-right:6px">${esc(p.nome)}</label>`).join('')}</div></fieldset>
    <label class="f full">Descrição<textarea name="descricao">${esc(e.descricao)}</textarea></label>
    <div class="row full"><button class="btn">Salvar</button>${e.id && (isAdmin() || e.criado_por === uid()) ? '<button class="btn r" type="button" id="evDel">Excluir</button>' : ''}${fx}</div></form>`, box => {
    box.querySelector('#fEv').addEventListener('submit', async ev => { ev.preventDefault(); const fd = new FormData(ev.target); const f = { titulo: fd.get('titulo'), tipo: fd.get('tipo'), local: fd.get('local'), descricao: fd.get('descricao'), inicio: new Date(fd.get('inicio')).toISOString(), fim: fd.get('fim') ? new Date(fd.get('fim')).toISOString() : null, participantes: fd.getAll('p') };
      if (e.id) await q(sb.from('eventos').update(f).eq('id', e.id), 'Evento salvo'); else await q(sb.from('eventos').insert(f), 'Evento criado'); await carrega('eventos'); fechar(); render(); });
    box.querySelector('#evDel')?.addEventListener('click', async () => { if (!confirm('Excluir este evento?')) return; await q(sb.from('eventos').delete().eq('id', e.id), 'Evento excluído'); await carrega('eventos'); fechar(); render(); });
  });
}

/* ===================== FINANCEIRO ===================== */
let fMes = null;
VIEWS.financeiro = () => {
  fMes = fMes || mesIni(hoje());
  const fm = fin(fMes, mesFim(fMes)), dist = D.distribuicoes.find(d => d.mes === fMes);
  const perc = dist ? dist.percentuais : cfg('divisao', {}), partes = dist ? Object.entries(dist.valores).map(([k, v]) => [k, +perc[k], +v]) : divisao(fm.lucro);
  const somaP = Object.values(cfg('divisao', {})).reduce((s, v) => s + +v, 0);
  const lanc = D.lancamentos.filter(l => l.data >= fMes && l.data <= mesFim(fMes)).sort((a, b) => b.data.localeCompare(a.data));
  M().innerHTML = top_(tMod('financeiro', 'Financeiro'), isAdmin() ? 'Você pode lançar, editar e autorizar distribuições.' : 'Visualização. Lançamentos e distribuições são feitos pelo administrador.', isAdmin() ? cfgBtn('financeiro', 'Editar categorias') + cfgBtn('divisao', 'Editar divisão') + '<button class="btn o" id="lS">+ Despesa</button><button class="btn l" id="lE">+ Entrada</button>' : '') + `
  <div class="row" style="margin-bottom:12px"><button class="btn o s" id="fP">‹</button><b class="m" style="font-size:18px;color:var(--ind);min-width:180px;text-align:center">${MES(fMes)}</b><button class="btn o s" id="fN">›</button><span class="sp"></span><button class="btn o s" id="fPdf">Exportar PDF do mês</button></div>
  <div class="grid g4">
    <div class="card kpi"><small>Entradas</small><b>${R(fm.ent)}</b></div>
    <div class="card kpi"><small>Despesas</small><b>${R(fm.sai)}</b></div>
    <div class="card dark kpi"><small>Lucro líquido (após despesas)</small><b>${R(fm.lucro)}</b></div>
    <div class="card kpi"><small>Reserva da agência acumulada</small><b>${R(reservaAgencia())}</b><span>Soma das distribuições autorizadas</span></div>
  </div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Divisão do lucro ${dist ? `<span class="pill ok">Autorizada em ${BRdt(dist.autorizada_em)}</span>` : '<span class="pill warn">Prévia (não autorizada)</span>'}</h3>
      ${somaP !== 100 && !dist ? `<div class="alert">Os percentuais somam ${somaP}%. Ajuste em Ajustes para somar 100%.</div>` : ''}
      <table class="tbl"><thead><tr><th>Parte</th><th class="num">%</th><th class="num">Valor</th></tr></thead><tbody>${partes.map(([k, p, v]) => `<tr><td>${esc(k)}</td><td class="num">${N(p)}%</td><td class="num"><b>${R(v)}</b></td></tr>`).join('')}</tbody></table>
      ${fm.lucro <= 0 && !dist ? '<p class="note">Sem lucro positivo neste mês: nada a distribuir.</p>' : ''}
      ${isAdmin() ? (dist ? `<button class="btn r s" id="dDel" style="margin-top:10px">Desfazer distribuição</button>` : `<button class="btn" id="dOk" style="margin-top:10px" ${fm.lucro <= 0 || somaP !== 100 ? 'disabled' : ''}>Autorizar distribuição de ${MES(fMes)}</button>`) : ''}
      <p class="note">${dist ? 'Valores e percentuais congelados no momento da autorização.' : 'Ao autorizar, os percentuais atuais ficam gravados no histórico.'}</p></div>
    <div class="card"><h3>Despesas por categoria</h3>${SAIDAS.map(([c, l]) => `<div class="metar" style="grid-template-columns:1fr 110px 1.2fr"><span>${l}</span><b>${R(fm.porCat[c] || 0)}</b><div class="bar"><i style="width:${pct(fm.porCat[c] || 0, fm.sai || 1)}%"></i></div></div>`).join('')}</div>
  </div>
  <div class="card scroll" style="margin-top:14px"><h3>Lançamentos de ${MES(fMes)}</h3>${lanc.length ? `<table class="tbl"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th class="num">Valor</th>${isAdmin() ? '<th></th>' : ''}</tr></thead><tbody>${lanc.map(l => `<tr><td>${BR(l.data)}</td><td>${esc(l.descricao)}</td><td>${esc(CAT[l.categoria])}</td><td class="num ${l.tipo === 'entrada' ? 'up' : 'down'}">${l.tipo === 'entrada' ? '+' : '−'} ${R(l.valor)}</td>${isAdmin() ? `<td><button class="btn o s" data-l="${l.id}">Editar</button></td>` : ''}</tr>`).join('')}</tbody></table>` : '<div class="empty">Nenhum lançamento neste mês.</div>'}</div>
  <div class="card scroll" style="margin-top:14px"><h3>Histórico de distribuições</h3>${D.distribuicoes.length ? `<table class="tbl"><thead><tr><th>Mês</th><th class="num">Lucro</th><th>Percentuais usados</th><th>Valores</th><th>Autorizada</th></tr></thead><tbody>${[...D.distribuicoes].sort((a, b) => b.mes.localeCompare(a.mes)).map(d => `<tr><td>${MES(d.mes)}</td><td class="num">${R(d.lucro)}</td><td>${Object.entries(d.percentuais).map(([k, v]) => esc(k) + ' ' + v + '%').join(' · ')}</td><td>${Object.entries(d.valores).map(([k, v]) => esc(k) + ' ' + R(v)).join(' · ')}</td><td>${BRdt(d.autorizada_em)} · ${esc(nome(d.autorizada_por))}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nenhuma distribuição autorizada ainda.</div>'}</div>`;
  $('#fP').onclick = () => { fMes = addM(fMes, -1); render(); }; $('#fN').onclick = () => { fMes = addM(fMes, 1); render(); };
  $('#lE')?.addEventListener('click', () => formLanc({ tipo: 'entrada', data: fMes <= hoje() && hoje() <= mesFim(fMes) ? hoje() : fMes }));
  $('#lS')?.addEventListener('click', () => formLanc({ tipo: 'saida', data: fMes <= hoje() && hoje() <= mesFim(fMes) ? hoje() : fMes }));
  $$('[data-l]').forEach(b => b.addEventListener('click', () => formLanc(D.lancamentos.find(l => l.id === b.dataset.l))));
  $('#dOk')?.addEventListener('click', async () => {
    const p = cfg('divisao', {}), v = Object.fromEntries(divisao(fm.lucro, p).map(([k, , x]) => [k, x]));
    if (!confirm(`Autorizar a distribuição de ${MES(fMes)}?\nLucro: ${R(fm.lucro)}\n` + Object.entries(v).map(([k, x]) => `${k}: ${R(x)}`).join('\n'))) return;
    await q(sb.from('distribuicoes').insert({ mes: fMes, entradas: fm.ent, despesas: fm.sai, lucro: fm.lucro, percentuais: p, valores: v, reserva_nome: nomeReserva() }), 'Distribuição autorizada'); await carrega('distribuicoes'); render();
  });
  $('#dDel')?.addEventListener('click', async () => { if (!confirm('Desfazer a distribuição deste mês? Fica registrado no Registro de atividades.')) return; await q(sb.from('distribuicoes').delete().eq('id', dist.id), 'Distribuição desfeita'); await carrega('distribuicoes'); render(); });
  $('#fPdf').onclick = () => imprimir(`<h1>Financeiro · ${MES(fMes)}</h1><table class="tbl"><tr><td>Entradas</td><td class="num">${R(fm.ent)}</td></tr><tr><td>Despesas</td><td class="num">${R(fm.sai)}</td></tr><tr><td><b>Lucro líquido</b></td><td class="num"><b>${R(fm.lucro)}</b></td></tr></table><h2>Divisão do lucro ${dist ? '(autorizada)' : '(prévia)'}</h2><table class="tbl">${partes.map(([k, p, v]) => `<tr><td>${esc(k)}</td><td class="num">${N(p)}%</td><td class="num">${R(v)}</td></tr>`).join('')}</table><h2>Lançamentos</h2><table class="tbl"><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th class="num">Valor</th></tr>${lanc.map(l => `<tr><td>${BR(l.data)}</td><td>${esc(l.descricao)}</td><td>${esc(CAT[l.categoria])}</td><td class="num">${l.tipo === 'entrada' ? '+' : '−'} ${R(l.valor)}</td></tr>`).join('')}</table>`);
};
function formLanc(l = {}) {
  if (!isAdmin()) return toast('Somente o administrador edita o financeiro.');
  const ent = l.tipo === 'entrada';
  abrir(`<h2>${l.id ? 'Editar lançamento' : ent ? 'Nova entrada' : 'Nova despesa'}</h2><form id="fL" class="fg">
    <label class="f">Tipo<select name="tipo" id="lTipo">${opt([['entrada', 'Entrada'], ['saida', 'Despesa']], l.tipo || 'entrada')}</select></label>
    <label class="f">Categoria<select name="categoria" id="lCat">${opt(ent ? ENTRADAS : SAIDAS, l.categoria)}</select></label>
    <label class="f full">Descrição *<input name="descricao" required value="${esc(l.descricao)}"></label>
    <label class="f">Valor (R$) *<input name="valor" required inputmode="decimal" value="${l.valor ? String(l.valor).replace('.', ',') : ''}"></label>
    <label class="f">Data *<input name="data" type="date" required value="${esc(l.data || hoje())}"></label>
    <label class="f full">Cliente (opcional)<select name="cliente_id"><option value="">—</option>${D.clientes.map(c => `<option value="${c.id}"${c.id === l.cliente_id ? ' selected' : ''}>${esc(c.nome)}</option>`).join('')}</select></label>
    <div class="row full"><button class="btn">Salvar</button>${l.id ? '<button class="btn r" type="button" id="lDel">Excluir</button>' : ''}${fx}</div></form>`, box => {
    box.querySelector('#lTipo').onchange = e => { box.querySelector('#lCat').innerHTML = opt(e.target.value === 'entrada' ? ENTRADAS : SAIDAS); };
    box.querySelector('#fL').addEventListener('submit', async ev => { ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); f.valor = num(f.valor); f.cliente_id = f.cliente_id || null; if (l.contrato_id) f.contrato_id = l.contrato_id; if (!(f.valor > 0)) return toast('Informe um valor maior que zero.');
      if (l.id) await q(sb.from('lancamentos').update(f).eq('id', l.id), 'Lançamento salvo'); else await q(sb.from('lancamentos').insert(f), 'Lançamento registrado'); await carrega('lancamentos'); fechar(); render(); });
    box.querySelector('#lDel')?.addEventListener('click', async () => { if (!confirm('Excluir este lançamento?')) return; await q(sb.from('lancamentos').delete().eq('id', l.id), 'Lançamento excluído'); await carrega('lancamentos'); fechar(); render(); });
  });
}

/* ===================== METAS ===================== */
let mPer = 'semana', mRef = null;
VIEWS.metas = () => {
  mRef = mRef || hoje();
  const sem = mPer === 'semana', ini = sem ? segunda(mRef) : mesIni(mRef), fim = sem ? addD(ini, 6) : mesFim(mRef);
  const c = contaAtiv(ini, fim), metas = metasCfg(sem ? 's' : 'm');
  const ativ = D.atividades.filter(a => a.data >= ini && a.data <= fim).sort((a, b) => b.data.localeCompare(a.data));
  const tot = TIPOS.reduce((s, [t]) => s + Math.min(c[t], +metas[t] || 0), 0), totM = TIPOS.reduce((s, [t]) => s + (+metas[t] || 0), 0);
  M().innerHTML = top_(tMod('metas', 'Metas comerciais'), 'Contagem automática pela data em que a atividade aconteceu.', cfgBtn('metas', 'Editar metas') + '<button class="btn o" id="mReg">+ Registrar atividade</button>' + (TIPO.conteudo && TIPOS.some(t => t[0] === 'conteudo') ? '<button class="btn l" id="mCont">+ ' + esc(TIPO.conteudo) + '</button>' : '')) + `
  <div class="row" style="margin-bottom:12px"><div class="seg" id="mS"><button data-v="semana" class="${sem ? 'on' : ''}">Semana</button><button data-v="mes" class="${!sem ? 'on' : ''}">Mês</button></div><button class="btn o s" id="mP">‹</button><b class="m" style="color:var(--ind)">${sem ? 'Semana de ' + semanaLabel(ini) : MES(ini)}</b><button class="btn o s" id="mN">›</button>${isAdmin() ? '<span class="sp"></span><a class="btn o s" href="#ajustes">Editar metas</a>' : ''}</div>
  <div class="grid g2"><div class="card"><h3>Resultado do período <span class="pill ${pct(tot, totM) >= 100 ? 'ok' : 'ind'}">${pct(tot, totM)}% do total</span></h3>${TIPOS.map(([t, l]) => barraMeta(l, c[t] || 0, +metas[t] || 0)).join('')}</div>
  <div class="card scroll"><h3>Atividades registradas (${ativ.length})</h3>${ativ.length ? `<table class="tbl">${ativ.map(a => `<tr><td>${BRc(a.data)}</td><td>${esc(TIPO[a.tipo])}<br><span class="note">${esc(D.empresas.find(e => e.id === a.empresa_id)?.nome || a.descricao || '')} · ${esc(nome(a.usuario_id))}</span></td><td>${isAdmin() || a.usuario_id === uid() ? `<button class="btn r s" data-del="${a.id}" aria-label="Excluir">✕</button>` : ''}</td></tr>`).join('')}</table>` : '<div class="empty">Nenhuma atividade neste período.</div>'}</div></div>`;
  $$('#mS button').forEach(b => b.onclick = () => { mPer = b.dataset.v; render(); });
  $('#mP').onclick = () => { mRef = sem ? addD(ini, -7) : addM(ini, -1); render(); }; $('#mN').onclick = () => { mRef = sem ? addD(ini, 7) : addM(ini, 1); render(); };
  $('#mCont')?.addEventListener('click', () => formAtiv('conteudo')); $('#mReg').onclick = () => formAtiv();
  $$('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Excluir esta atividade da contagem?')) return; await q(sb.from('atividades').delete().eq('id', b.dataset.del), 'Atividade excluída'); await carrega('atividades'); render(); });
};
function formAtiv(tipo, empresaId) {
  abrir(`<h2>Registrar atividade</h2><form id="fA" class="fg">
    <label class="f">Tipo<select name="tipo">${opt(TIPOS, tipo || TIPOS[0]?.[0])}</select></label>
    <label class="f">Data em que aconteceu<input name="data" type="date" required value="${hoje()}" max="${hoje()}"></label>
    <label class="f full">Empresa (opcional)<select name="empresa_id"><option value="">—</option>${[...D.empresas].sort((a, b) => a.nome.localeCompare(b.nome)).map(e => `<option value="${e.id}"${e.id === empresaId ? ' selected' : ''}>${esc(e.nome)}</option>`).join('')}</select></label>
    <label class="f full">Descrição<input name="descricao" placeholder="Ex.: Reels sobre tráfego pago no @belarminoagency"></label>
    <p class="note full">Dica: para pesquisas, abordagens, propostas e contratos, prefira mover a empresa no CRM: a contagem é feita sozinha e sem duplicar.</p>
    <div class="row full"><button class="btn">Registrar</button>${fx}</div></form>`, box => box.querySelector('#fA').addEventListener('submit', async ev => {
    ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); f.empresa_id = f.empresa_id || null;
    const { error } = await sb.from('atividades').insert(f); if (error) return toast(/duplicate/.test(error.message) ? 'Essa atividade já foi contada para esta empresa.' : traduz(error.message), 4000);
    toast('Atividade registrada'); await carrega('atividades'); fechar(); render(); if (empresaId) verEmpresa(empresaId);
  }));
}

/* ===================== REUNIÕES ===================== */
VIEWS.reunioes = () => {
  const seg = segunda(hoje());
  const lista = [...D.reunioes].sort((a, b) => b.semana_inicio.localeCompare(a.semana_inicio));
  const atual = lista.find(r => r.semana_inicio === seg);
  M().innerHTML = top_(tMod('reunioes', 'Reuniões semanais'), 'Toda quarta-feira, às 20h (Brasília). A pauta é criada automaticamente toda segunda-feira.', cfgBtn('reuniao', 'Editar perguntas') + (atual ? `<a class="btn l" href="#reuniao/${atual.id}">Abrir reunião desta semana</a>` : '<button class="btn l" id="rNova">Abrir reunião desta semana</button>')) + `
  <div class="card scroll"><h3>Histórico completo</h3>${lista.length ? `<table class="tbl"><thead><tr><th>Data</th><th>Semana</th><th>Status</th><th>Presentes</th><th></th></tr></thead><tbody>${lista.map(r => `<tr class="click" data-id="${r.id}"><td><b>${BRdt(r.inicio)}</b></td><td>${semanaLabel(r.semana_inicio)}</td><td>${r.status === 'cancelada' ? '<span class="pill bad">Cancelada</span>' : r.status === 'realizada' ? '<span class="pill ok">Realizada</span>' : r.semana_inicio === seg ? '<span class="pill lime">Esta semana</span>' : r.semana_inicio > seg ? '<span class="pill ind">Agendada</span>' : '<span class="pill warn">Não concluída</span>'}</td><td>${r.presentes.map(nome).map(esc).join(', ') || '—'}</td><td class="num"><a class="btn o s" href="#reuniao/${r.id}">Abrir</a></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nenhuma reunião ainda.</div>'}</div>`;
  $('#rNova')?.addEventListener('click', async () => { const id = await q(sb.rpc('hub_garantir_reuniao', { p_data: null })); await carrega('reunioes'); location.hash = 'reuniao/' + id; });
  $$('tr.click').forEach(r => r.addEventListener('click', e => { if (!e.target.closest('a')) location.hash = 'reuniao/' + r.dataset.id; }));
};
const pg = (r, path) => path.reduce((o, k) => o?.[k], r.pauta) ?? '';
function campo(r, path, label, ph = '') { const id = 'p_' + path.join('_').replace(/[^a-zA-Z0-9_]/g, ''); return `<div class="qa"><label for="${id}">${esc(label)}<span class="saved" data-s="${id}"></span></label><textarea id="${id}" data-path='${esc(JSON.stringify(path))}' placeholder="${esc(ph)}">${esc(pg(r, path))}</textarea></div>`; }
function resumoSemana(r) {
  const c = contaAtiv(r.semana_inicio, r.semana_fim), mi = mesIni(r.semana_inicio), f = fin(mi, mesFim(mi));
  return { atividades: c, metas: metasCfg('s'), financeiro: { mes: mi, ...f, divisao: divisao(f.lucro), meta: +cfg('operacao', {}).meta_faturamento || 0, mrr: mrrEm(r.semana_fim < hoje() ? r.semana_fim : hoje()) } };
}
VIEWS.reuniao = id => {
  const r = D.reunioes.find(x => x.id === id); if (!r) { M().innerHTML = top_('Reunião', '') + '<div class="card empty">Reunião não encontrada.</div>'; return; }
  const snap = r.status === 'realizada' && r.resumo ? r.resumo : resumoSemana(r);
  const PG = Array.isArray(r.pauta?.perguntas) ? r.pauta.perguntas : PERGUNTAS;
  const ativos = D.clientes.filter(c => c.status === 'ativo');
  const plano = D.tarefas.filter(t => t.reuniao_id === id);
  const pendAnt = D.tarefas.filter(t => t.status !== 'concluida' && t.reuniao_id !== id);
  const fm = snap.financeiro;
  M().innerHTML = top_(`Reunião semanal · ${BR(isoDe(r.inicio))}`, `Quarta-feira, ${BRhora(r.inicio)} · semana de ${semanaLabel(r.semana_inicio)} · ${r.status === 'realizada' ? 'Realizada em ' + BRdt(r.concluida_em) : r.status === 'cancelada' ? 'Reunião cancelada' : 'Pauta aberta: tudo salva sozinho'}`, `<a class="btn o" href="#reunioes">Histórico</a><button class="btn o" id="rPdf">Exportar PDF</button>${r.status === 'agendada' ? (isAdmin() ? '<button class="btn r" id="rCanc">Cancelar reunião</button>' : '') + '<button class="btn l" id="rOk">Concluir reunião</button>' : (isAdmin() ? `<button class="btn o" id="rReab">${r.status === 'cancelada' ? 'Reativar reunião' : 'Reabrir'}</button>` : '')}`) + `
  ${r.pauta?.herdado ? `<div class="card lime" style="margin-bottom:14px"><b>Assuntos que ficaram da reunião anterior:</b><p style="white-space:pre-wrap;margin:6px 0 0">${esc(r.pauta.herdado)}</p></div>` : ''}
  <h2 class="sec-h" data-n="01">Informações da reunião</h2>
  <div class="card"><div class="row"><span>Responsável: <b>${esc(equipe().find(p => p.papel === 'admin')?.nome || '—')}</b></span><span class="sp"></span><span class="note">Presença:</span><div class="chips">${equipe().map(p => `<button class="chip ${r.presentes.includes(p.id) ? 'on' : ''}" data-pres="${p.id}" aria-pressed="${r.presentes.includes(p.id)}">${esc(p.nome)}</button>`).join('')}</div></div></div>
  <h2 class="sec-h" data-n="02">Metas comerciais da semana</h2>
  <div class="card scroll"><table class="tbl"><thead><tr><th>Atividade</th><th class="num">Meta</th><th class="num">Resultado</th><th>Status</th></tr></thead><tbody>${Object.keys(snap.metas).map(t => [t, TIPO[t] || t]).map(([t, l]) => { const m = +snap.metas[t] || 0, v = snap.atividades[t] || 0; return `<tr><td>${l}</td><td class="num">${m}</td><td class="num"><b>${v}</b></td><td>${v >= m && m ? '<span class="pill ok">Atingida</span>' : v > 0 ? '<span class="pill warn">Parcial</span>' : '<span class="pill bad">Não atingida</span>'}</td></tr>`; }).join('')}</tbody></table><p class="note">Contado automaticamente pelo CRM e pelos registros de atividade${r.status === 'realizada' ? ' (valores congelados ao concluir a reunião)' : ''}.</p></div>
  <h2 class="sec-h" data-n="03">Acompanhamento financeiro · ${MES(fm.mes)}</h2>
  <div class="grid g4"><div class="card kpi"><small>Faturamento do mês</small><b>${R(fm.ent)}</b><span>${pct(fm.ent, fm.meta)}% da meta de ${R(fm.meta)}</span></div><div class="card kpi"><small>Receita recorrente</small><b>${R(fm.mrr)}</b></div><div class="card kpi"><small>Despesas</small><b>${R(fm.sai)}</b></div><div class="card dark kpi"><small>Lucro líquido</small><b>${R(fm.lucro)}</b></div></div>
  <div class="card" style="margin-top:10px"><b>Divisão prevista:</b> ${fm.divisao.map(([k, p, v]) => `${esc(k)} ${N(p)}% = ${R(v)}`).join(' · ')}</div>
  <h2 class="sec-h" data-n="04">Acompanhamento por área</h2>
  <div class="grid g3">${equipe().map(p => `<div class="card"><h3>${esc(p.nome)}${p.area ? `<span class="pill">${esc(p.area)}</span>` : ''}</h3>${campo(r, ['areas', p.id, 'entregas'], 'Entregas realizadas')}${campo(r, ['areas', p.id, 'pendencias'], 'Pendências')}${campo(r, ['areas', p.id, 'dificuldades'], 'Dificuldades')}${campo(r, ['areas', p.id, 'proximas'], 'Próximas ações')}</div>`).join('')}</div>
  <h2 class="sec-h" data-n="05">Acompanhamento dos clientes</h2>
  ${ativos.length ? `<div class="grid g2">${ativos.map(c => `<div class="card"><h3>${esc(c.nome)}</h3><div class="fg">${campo(r, ['clientes', c.id, 'demandas'], 'Demandas')}${campo(r, ['clientes', c.id, 'entregas'], 'Entregas realizadas')}${campo(r, ['clientes', c.id, 'pendencias'], 'Pendências')}${campo(r, ['clientes', c.id, 'resultados'], 'Resultados')}</div><label class="f">Satisfação do cliente<select data-sel='${esc(JSON.stringify(['clientes', c.id, 'satisfacao']))}'>${opt([['', '—'], ...ROT('prioridade')], pg(r, ['clientes', c.id, 'satisfacao']))}</select></label><div style="margin-top:10px">${campo(r, ['clientes', c.id, 'proximas'], 'Próximas ações')}</div></div>`).join('')}</div>` : '<div class="card empty">Nenhum cliente ativo cadastrado.</div>'}
  <h2 class="sec-h" data-n="06">Discussão estratégica</h2>
  <div class="card grid g2">${PG.map((p, i) => campo(r, ['discussao', 'q' + (i + 1)], p)).join('')}</div>
  <h2 class="sec-h" data-n="07">Plano de ação da próxima semana</h2>
  <div class="card"><div class="row" style="margin-bottom:10px"><span class="note">As tarefas criadas aqui entram no módulo Tarefas.</span><span class="sp"></span><button class="btn s" id="rTask">+ Tarefa do plano</button></div>${plano.length ? `<table class="tbl">${plano.map(linhaTarefa).join('')}</table>` : '<div class="empty">Nenhuma tarefa no plano ainda.</div>'}</div>
  ${pendAnt.length ? `<div class="card" style="margin-top:10px"><h3>Tarefas pendentes que continuam valendo <span class="pill">${pendAnt.length}</span></h3><table class="tbl">${pendAnt.sort((a, b) => (a.prazo || '9999').localeCompare(b.prazo || '9999')).map(linhaTarefa).join('')}</table></div>` : ''}
  <h2 class="sec-h" data-n="08">Decisões e compromissos</h2>
  <div class="card grid g3">${campo(r, ['decisoes'], 'Decisões tomadas')}${campo(r, ['compromissos'], 'Compromissos assumidos')}${campo(r, ['retomar'], 'Assuntos para retomar na próxima reunião', 'Isto aparece automaticamente na pauta da próxima semana')}</div>
  <h2 class="sec-h" data-n="09">Encerramento</h2>
  <div class="card dark" style="text-align:center"><p style="margin:0 0 6px;color:#C9CDF3">Próxima reunião: quarta-feira, ${BR(addD(r.semana_inicio, 9))}, às 20h</p><b class="m" style="font-size:24px;color:var(--lime)">Marcas reais. Resultados reais.</b></div>`;
  // presença
  $$('[data-pres]').forEach(b => b.onclick = async () => { const s = new Set(r.presentes); s.has(b.dataset.pres) ? s.delete(b.dataset.pres) : s.add(b.dataset.pres); await q(sb.from('reunioes').update({ presentes: [...s] }).eq('id', id)); await carrega('reunioes'); render(); });
  // campos de texto: salvam sozinhos, sem apagar o que outra pessoa escreve em outro campo
  $$('#main textarea[data-path]').forEach(t => { t.addEventListener('input', () => { clearTimeout(t._t); const s = $(`[data-s="${t.id}"]`); s.textContent = 'salvando…'; t._t = setTimeout(async () => { const path = JSON.parse(t.dataset.path); const { error } = await sb.rpc('hub_pauta_set', { p_id: id, p_path: path, p_valor: t.value }); if (error) { s.textContent = ''; toast(traduz(error.message)); } else { s.textContent = 'salvo'; setPauta(r, path, t.value); } }, 700); }); });
  $$('#main select[data-sel]').forEach(s => s.onchange = async () => { const path = JSON.parse(s.dataset.sel); await q(sb.rpc('hub_pauta_set', { p_id: id, p_path: path, p_valor: s.value }), 'Salvo'); setPauta(r, path, s.value); });
  ligaTarefas(M());
  $('#rTask').onclick = () => formTarefa({}, { reuniao_id: id, prazo: addD(r.semana_inicio, 13) });
  $('#rOk')?.addEventListener('click', async () => { if (!confirm('Concluir a reunião? Os números da semana ficam congelados no histórico.')) return; await q(sb.rpc('hub_pauta_set', { p_id: id, p_path: ['perguntas'], p_valor: PG })); await q(sb.from('reunioes').update({ status: 'realizada', concluida_em: new Date().toISOString(), resumo: resumoSemana(r) }).eq('id', id), 'Reunião concluída e salva no histórico'); await carrega('reunioes'); render(); });
  $('#rCanc')?.addEventListener('click', async () => { if (!confirm('Cancelar esta reunião? Ela some da agenda e fica no histórico como cancelada.')) return; await q(sb.from('reunioes').update({ status: 'cancelada' }).eq('id', id), 'Reunião cancelada'); await carrega('reunioes'); render(); });
  $('#rReab')?.addEventListener('click', async () => { await q(sb.from('reunioes').update({ status: 'agendada', concluida_em: null, resumo: null }).eq('id', id), 'Reunião reaberta'); await carrega('reunioes'); render(); });
  $('#rPdf').onclick = () => imprimir(pdfReuniao(r, snap, ativos, plano, pendAnt));
};
function setPauta(r, path, v) { let o = r.pauta; for (let i = 0; i < path.length - 1; i++) { o[path[i]] = o[path[i]] && typeof o[path[i]] === 'object' ? o[path[i]] : {}; o = o[path[i]]; } o[path[path.length - 1]] = v; }
function pdfReuniao(r, snap, ativos, plano, pendAnt) {
  const PG = Array.isArray(r.pauta?.perguntas) ? r.pauta.perguntas : PERGUNTAS;
  const t = (x) => `<div style="white-space:pre-wrap">${esc(x) || '—'}</div>`;
  return `<h1>Pauta de Reunião Semanal · ${BR(isoDe(r.inicio))}</h1><p>Operação Belarmino 2027 · Quarta-feira, ${BRhora(r.inicio)} · Semana de ${semanaLabel(r.semana_inicio)} · ${r.status === 'realizada' ? 'Realizada' : 'Em aberto'}</p><p><b>Presentes:</b> ${r.presentes.map(nome).map(esc).join(', ') || '—'}</p>
  ${r.pauta.herdado ? `<h2>Assuntos herdados da reunião anterior</h2>${t(r.pauta.herdado)}` : ''}
  <h2>Metas comerciais da semana</h2><table class="tbl"><tr><th>Atividade</th><th class="num">Meta</th><th class="num">Resultado</th></tr>${Object.keys(snap.metas).map(k => [k, TIPO[k] || k]).map(([k, l]) => `<tr><td>${esc(l)}</td><td class="num">${+snap.metas[k] || 0}</td><td class="num">${snap.atividades[k] || 0}</td></tr>`).join('')}</table>
  <h2>Financeiro · ${MES(snap.financeiro.mes)}</h2><table class="tbl"><tr><td>Faturamento</td><td class="num">${R(snap.financeiro.ent)}</td></tr><tr><td>Receita recorrente</td><td class="num">${R(snap.financeiro.mrr)}</td></tr><tr><td>Despesas</td><td class="num">${R(snap.financeiro.sai)}</td></tr><tr><td>Lucro líquido</td><td class="num">${R(snap.financeiro.lucro)}</td></tr>${snap.financeiro.divisao.map(([k, p, v]) => `<tr><td>${esc(k)} (${N(p)}%)</td><td class="num">${R(v)}</td></tr>`).join('')}</table>
  <h2>Por área</h2>${equipe().map(p => `<div class="card"><b>${esc(p.nome)}</b><br><i>Entregas:</i>${t(pg(r, ['areas', p.id, 'entregas']))}<i>Pendências:</i>${t(pg(r, ['areas', p.id, 'pendencias']))}<i>Dificuldades:</i>${t(pg(r, ['areas', p.id, 'dificuldades']))}<i>Próximas ações:</i>${t(pg(r, ['areas', p.id, 'proximas']))}</div>`).join('')}
  <h2>Clientes</h2>${ativos.map(c => `<div class="card"><b>${esc(c.nome)}</b> · Satisfação: ${esc(Object.fromEntries(ROT('prioridade'))[pg(r, ['clientes', c.id, 'satisfacao'])] || '—')}<br><i>Demandas:</i>${t(pg(r, ['clientes', c.id, 'demandas']))}<i>Entregas:</i>${t(pg(r, ['clientes', c.id, 'entregas']))}<i>Pendências:</i>${t(pg(r, ['clientes', c.id, 'pendencias']))}<i>Resultados:</i>${t(pg(r, ['clientes', c.id, 'resultados']))}<i>Próximas ações:</i>${t(pg(r, ['clientes', c.id, 'proximas']))}</div>`).join('') || '—'}
  <h2>Discussão estratégica</h2>${PG.map((p, i) => `<p><b>${p}</b></p>${t(pg(r, ['discussao', 'q' + (i + 1)]))}`).join('')}
  <h2>Plano de ação</h2><table class="tbl"><tr><th>Tarefa</th><th>Responsável</th><th>Prazo</th><th>Prioridade</th><th>Status</th></tr>${plano.map(x => `<tr><td>${esc(x.titulo)}</td><td>${esc(nome(x.responsavel))}</td><td>${BR(x.prazo)}</td><td>${PRIO.find(p => p[0] === x.prioridade)[1]}</td><td>${STT.find(s => s[0] === x.status)[1]}</td></tr>`).join('') || '<tr><td colspan="5">—</td></tr>'}</table>
  ${pendAnt.length ? `<h2>Tarefas pendentes anteriores</h2><table class="tbl">${pendAnt.map(x => `<tr><td>${esc(x.titulo)}</td><td>${esc(nome(x.responsavel))}</td><td>${BR(x.prazo)}</td></tr>`).join('')}</table>` : ''}
  <h2>Decisões e compromissos</h2><p><b>Decisões tomadas</b></p>${t(r.pauta.decisoes)}<p><b>Compromissos assumidos</b></p>${t(r.pauta.compromissos)}<p><b>Assuntos para a próxima reunião</b></p>${t(r.pauta.retomar)}`;
}

/* ===================== OPERAÇÃO BELARMINO 2027 ===================== */
VIEWS.operacao = () => {
  const op = cfg('operacao', {}), meta = +op.meta_faturamento || 0, metaK = +op.renda_kaique_meta || 0, mesesRes = +op.meses_reserva || 6, mesesEst = +op.meses_estabilidade || 3;
  const h = hoje(), mAtual = mesIni(h);
  const serie = serieMeses(12, m => { const f = fin(m, mesFim(m)); const om = D.operacao.find(o => o.mes === m); const dist = D.distribuicoes.find(d => d.mes === m); return { v: f.ent, lucro: f.lucro, renda: om ? +om.renda_kaique : null, sugestao: dist ? +(dist.valores?.Kaique || 0) : null, desp: om ? +om.despesas_essenciais : null, reserva: om ? +om.reserva_pessoal : null }; });
  const fechados = serie.filter(s => s.mes < mAtual);
  const ult3 = fechados.slice(-3); const fat3 = ult3.length ? ult3.reduce((s, x) => s + x.v, 0) / ult3.length : 0;
  // estabilidade: meses consecutivos (até o último fechado) com renda do Kaique ≥ meta
  let seguidos = 0; for (let i = fechados.length - 1; i >= 0; i--) { if (fechados[i].renda != null && fechados[i].renda >= metaK && metaK > 0) seguidos++; else break; }
  const regs = [...D.operacao].sort((a, b) => b.mes.localeCompare(a.mes));
  const ultReg = regs[0]; const despMed = (() => { const v = regs.slice(0, 3).map(r => +r.despesas_essenciais).filter(x => x > 0); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0; })();
  const alvoRes = despMed * mesesRes, resAtual = ultReg ? +ultReg.reserva_pessoal : 0;
  // projeção (tendência linear dos meses fechados com faturamento)
  const pts = fechados.map((s, i) => [i, s.v]).filter(p => p[1] > 0);
  let proj = 'Ainda não há meses suficientes com faturamento registrado para uma projeção (são necessários pelo menos 3).';
  if (pts.length >= 3) { const n = pts.length, sx = pts.reduce((s, p) => s + p[0], 0), sy = pts.reduce((s, p) => s + p[1], 0), sxy = pts.reduce((s, p) => s + p[0] * p[1], 0), sxx = pts.reduce((s, p) => s + p[0] * p[0], 0); const b = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1), a = (sy - b * sx) / n; const xi = fechados.length - 1; const atualT = a + b * xi;
    if (atualT >= meta) proj = `A tendência dos últimos meses já está na meta de ${R(meta)}. Confirme com a estabilidade de ${mesesEst} meses seguidos.`;
    else if (b <= 0) proj = `No ritmo atual (tendência de ${R(b)}/mês), o faturamento não está crescendo. É preciso acelerar as vendas para chegar a ${R(meta)}.`;
    else { const meses = Math.ceil((meta - atualT) / b); proj = `Mantido o ritmo atual (crescimento de ${R(b)}/mês), o faturamento chegaria a ${R(meta)} em cerca de <b>${meses} mês(es)</b>, por volta de <b>${MES(addM(mAtual, meses))}</b>. É uma projeção, não uma garantia.`; } }
  const checks = [[`Faturamento médio (3 meses) ≥ ${R(meta)}`, fat3 >= meta && meta > 0, `${R(fat3)}`], [`Sua renda da agência ≥ ${R(metaK)} por ${mesesEst} meses seguidos`, seguidos >= mesesEst, `${seguidos}/${mesesEst} meses`], [`Reserva pessoal ≥ ${mesesRes} meses de despesas essenciais`, alvoRes > 0 && resAtual >= alvoRes, alvoRes ? `${R(resAtual)} de ${R(alvoRes)}` : 'Registre suas despesas essenciais'], ['Reserva da agência formada', reservaAgencia() > 0, R(reservaAgencia())], ['Receita recorrente cobre a sua renda-meta', mrrEm(h) >= metaK && metaK > 0, `MRR ${R(mrrEm(h))}`]];
  const okN = checks.filter(c => c[1]).length;
  M().innerHTML = top_('Operação Belarmino 2027', 'Independência financeira e saída sustentável do CLT. Visível só para o administrador.', '<button class="btn l" id="oReg">Registrar mês</button><button class="btn o" id="oPdf">Exportar PDF</button>') + `
  <div class="grid g4">
    <div class="card dark kpi"><small>Faturamento médio (últimos 3 meses)</small><b>${R(fat3)}</b><span>${pct(fat3, meta)}% da meta de ${R(meta)}</span><div class="bar" style="margin-top:8px;background:#2B29A8"><i class="lime" style="width:${Math.min(100, pct(fat3, meta))}%"></i></div></div>
    <div class="card kpi"><small>Sua renda da agência (último mês registrado)</small><b>${ultReg ? R(ultReg.renda_kaique) : '—'}</b><span>Meta: ${R(metaK)} líquidos/mês</span></div>
    <div class="card kpi"><small>Reserva pessoal</small><b>${R(resAtual)}</b><span>${alvoRes ? pct(resAtual, alvoRes) + '% de ' + R(alvoRes) + ` (${mesesRes} meses)` : 'Registre as despesas essenciais'}</span></div>
    <div class="card kpi"><small>Reserva da agência</small><b>${R(reservaAgencia())}</b><span>Separada da reserva pessoal</span></div>
  </div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Indicadores de segurança <span class="pill ${okN === checks.length ? 'ok' : 'ind'}">${okN}/${checks.length}</span></h3>${checks.map(([l, ok, v]) => `<div class="metar" style="grid-template-columns:28px 1fr auto"><span>${ok ? '✅' : '⬜'}</span><span>${esc(l)}</span><b style="font-size:13px">${esc(v)}</b></div>`).join('')}<p class="note">O sistema não define uma data garantida de saída do CLT. Quando todos os indicadores estiverem verdes, a decisão fica mais segura.</p></div>
    <div class="card"><h3>Projeção</h3><p>${proj}</p><p class="note">Estabilidade mínima: ${mesesEst} meses consecutivos com a sua renda ≥ ${R(metaK)}. Hoje: ${seguidos} mês(es).</p></div>
  </div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Faturamento da agência × meta</h3>${grafBarras(serie.map(s => ({ label: s.label, v: s.v })), { meta, fmt: fmtK })}</div>
    <div class="card"><h3>Sua renda da agência × meta</h3>${grafBarras(serie.map(s => ({ label: s.label, v: s.renda || 0 })), { meta: metaK, fmt: fmtK, cor: '#AAB8FF' })}</div>
  </div>
  <div class="card scroll" style="margin-top:14px"><h3>Registros mensais (pessoal)</h3>${regs.length ? `<table class="tbl"><thead><tr><th>Mês</th><th class="num">Sua renda da agência</th><th class="num">Despesas essenciais</th><th class="num">Reserva pessoal</th><th class="num">Faturamento da agência</th><th></th></tr></thead><tbody>${regs.map(o => `<tr><td>${MES(o.mes)}</td><td class="num">${R(o.renda_kaique)}</td><td class="num">${R(o.despesas_essenciais)}</td><td class="num">${R(o.reserva_pessoal)}</td><td class="num">${R(fin(o.mes, mesFim(o.mes)).ent)}</td><td><button class="btn o s" data-om="${o.mes}">Editar</button></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nenhum mês registrado. Use "Registrar mês" para lançar sua renda, despesas essenciais e reserva pessoal.</div>'}</div>`;
  const form = (o = {}) => { const m = o.mes || mAtual; const dist = D.distribuicoes.find(d => d.mes === m); abrir(`<h2>Registro pessoal do mês</h2><form id="fO" class="fg">
    <label class="f">Mês<input name="mes" type="month" required value="${m.slice(0, 7)}"></label>
    <label class="f">Sua renda da agência (R$ líquidos)<input name="renda_kaique" inputmode="decimal" value="${o.renda_kaique != null ? String(o.renda_kaique).replace('.', ',') : dist ? String(dist.valores?.Kaique || '').replace('.', ',') : ''}"></label>
    <label class="f">Despesas essenciais do mês (R$)<input name="despesas_essenciais" inputmode="decimal" value="${o.despesas_essenciais != null ? String(o.despesas_essenciais).replace('.', ',') : ''}"></label>
    <label class="f">Saldo da reserva pessoal no fim do mês (R$)<input name="reserva_pessoal" inputmode="decimal" value="${o.reserva_pessoal != null ? String(o.reserva_pessoal).replace('.', ',') : ''}"></label>
    <label class="f full">Notas<textarea name="notas">${esc(o.notas)}</textarea></label>
    ${dist && o.renda_kaique == null ? `<p class="note full">Sugestão preenchida com a sua parte da distribuição autorizada (${R(dist.valores?.Kaique)}).</p>` : ''}
    <div class="row full"><button class="btn">Salvar</button>${o.mes ? '<button class="btn r" type="button" id="oDel">Excluir</button>' : ''}${fx}</div></form>`, box => {
    box.querySelector('#fO').addEventListener('submit', async ev => { ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); const row = { mes: f.mes + '-01', renda_kaique: num(f.renda_kaique), despesas_essenciais: num(f.despesas_essenciais), reserva_pessoal: num(f.reserva_pessoal), notas: f.notas, atualizado_em: new Date().toISOString() }; await q(sb.from('operacao_meses').upsert(row), 'Mês registrado'); await carrega('operacao'); fechar(); render(); });
    box.querySelector('#oDel')?.addEventListener('click', async () => { if (!confirm('Excluir o registro deste mês?')) return; await q(sb.from('operacao_meses').delete().eq('mes', o.mes), 'Registro excluído'); await carrega('operacao'); fechar(); render(); });
  }); };
  $('#oReg').onclick = () => form(D.operacao.find(o => o.mes === mAtual) || {});
  $$('[data-om]').forEach(b => b.onclick = () => form(D.operacao.find(o => o.mes === b.dataset.om)));
  $('#oPdf').onclick = () => imprimir(`<h1>Operação Belarmino 2027</h1><table class="tbl"><tr><td>Faturamento médio (3 meses)</td><td class="num">${R(fat3)} (${pct(fat3, meta)}% de ${R(meta)})</td></tr><tr><td>Renda-meta do Kaique</td><td class="num">${R(metaK)}</td></tr><tr><td>Meses seguidos na meta</td><td class="num">${seguidos}/${mesesEst}</td></tr><tr><td>Reserva pessoal</td><td class="num">${R(resAtual)} de ${R(alvoRes)}</td></tr><tr><td>Reserva da agência</td><td class="num">${R(reservaAgencia())}</td></tr></table><h2>Indicadores de segurança</h2><table class="tbl">${checks.map(([l, ok, v]) => `<tr><td>${ok ? 'OK' : 'Pendente'}</td><td>${esc(l)}</td><td>${esc(v)}</td></tr>`).join('')}</table><h2>Projeção</h2><p>${proj}</p><h2>Registros mensais</h2><table class="tbl"><tr><th>Mês</th><th class="num">Renda</th><th class="num">Despesas essenciais</th><th class="num">Reserva pessoal</th></tr>${regs.map(o => `<tr><td>${MES(o.mes)}</td><td class="num">${R(o.renda_kaique)}</td><td class="num">${R(o.despesas_essenciais)}</td><td class="num">${R(o.reserva_pessoal)}</td></tr>`).join('')}</table>`);
};

/* ===================== RELATÓRIOS E COMPARAÇÃO ===================== */
let rTipo = 'mes', rA = null, rB = null;
function periodo(tipo, ref) { return tipo === 'mes' ? [mesIni(ref), mesFim(ref)] : [segunda(ref), addD(segunda(ref), 6)]; }
function indicadores(ini, fim) {
  const c = contaAtiv(ini, fim), f = fin(ini, fim);
  return [...TIPOS.map(([t, l]) => [l, c[t], 'n']), ['Faturamento (entradas)', f.ent, 'r'], ['Despesas', f.sai, 'r'], ['Lucro líquido', f.lucro, 'r'], ['Receita recorrente no fim do período', mrrEm(fim < hoje() ? fim : hoje()), 'r'], ['Novos clientes', D.clientes.filter(x => isoDe(x.criado_em) >= ini && isoDe(x.criado_em) <= fim).length, 'n'], ['Novas empresas no CRM', D.empresas.filter(x => isoDe(x.criado_em) >= ini && isoDe(x.criado_em) <= fim).length, 'n'], ['Tarefas concluídas', D.tarefas.filter(x => x.concluida_em && isoDe(x.concluida_em) >= ini && isoDe(x.concluida_em) <= fim).length, 'n']];
}
VIEWS.relatorios = () => {
  const h = hoje(); if (!rA) { rA = rTipo === 'mes' ? addM(h, -1) : addD(h, -7); rB = h; }
  const [ai, af] = periodo(rTipo, rA), [bi, bf] = periodo(rTipo, rB), A = indicadores(ai, af), B = indicadores(bi, bf);
  const lab = (i, f) => rTipo === 'mes' ? MES(i) : 'Semana ' + semanaLabel(i);
  const fat = serieMeses(12, m => ({ v: fin(m, mesFim(m)).ent, v2: mrrEm(mesFim(m) < h ? mesFim(m) : h) }));
  const sems = Array.from({ length: 10 }, (_, i) => { const s = addD(segunda(h), (i - 9) * 7); const c = contaAtiv(s, addD(s, 6)); return { label: BRc(s), v: c.abordagem, v2: c.reuniao + c.proposta + c.contrato }; });
  const tabela = `<table class="tbl"><thead><tr><th>Indicador</th><th class="num">${lab(ai)}</th><th class="num">${lab(bi)}</th><th class="num">Variação</th></tr></thead><tbody>${A.map(([l, va, t], i) => { const vb = B[i][1], d = vb - va; const f = t === 'r' ? R : N; return `<tr><td>${l}</td><td class="num">${f(va)}</td><td class="num"><b>${f(vb)}</b></td><td class="num ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '+' : ''}${f(d)}${va ? ` (${d > 0 ? '+' : ''}${Math.round(d / Math.abs(va) * 100)}%)` : ''}</td></tr>`; }).join('')}</tbody></table>`;
  M().innerHTML = top_('Relatórios', 'Compare períodos, acompanhe o crescimento e exporte em PDF.', '<button class="btn o" id="rPdf2">Exportar PDF</button>') + `
  <div class="card"><h3>Comparação entre períodos</h3>
  <div class="row" style="margin-bottom:12px"><div class="seg" id="rT"><button data-v="semana" class="${rTipo === 'semana' ? 'on' : ''}">Semanas</button><button data-v="mes" class="${rTipo === 'mes' ? 'on' : ''}">Meses</button></div>
  <label class="f">Período A<input type="${rTipo === 'mes' ? 'month' : 'date'}" id="rAi" value="${rTipo === 'mes' ? rA.slice(0, 7) : rA}"></label><label class="f">Período B<input type="${rTipo === 'mes' ? 'month' : 'date'}" id="rBi" value="${rTipo === 'mes' ? rB.slice(0, 7) : rB}"></label></div>
  <div class="scroll">${tabela}</div></div>
  <div class="grid g2" style="margin-top:14px">
    <div class="card"><h3>Crescimento: faturamento e receita recorrente (12 meses)</h3>${grafBarras(fat, { duplo: true, fmt: fmtK, meta: +cfg('operacao', {}).meta_faturamento || 0 })}<div class="legend"><span><i style="background:#17158F"></i>Faturamento</span><span><i style="background:#D7E928"></i>MRR</span></div></div>
    <div class="card"><h3>Atividade comercial (10 semanas)</h3>${grafBarras(sems, { duplo: true })}<div class="legend"><span><i style="background:#17158F"></i>Abordagens</span><span><i style="background:#D7E928"></i>Reuniões + propostas + contratos</span></div></div>
  </div>
  <div class="card" style="margin-top:14px"><h3>Backup e exportação dos dados</h3><p class="note">O plano gratuito do Supabase não faz backup automático. Baixe um backup completo pelo menos uma vez por mês e guarde no Google Drive.</p>
  <div class="row"><button class="btn" id="bkJson">Baixar backup completo (JSON)</button>${Object.entries(TABS).filter(([k]) => k !== 'operacao' || isAdmin()).map(([k, t]) => `<button class="btn o s" data-csv="${k}">${TAB_NOME[t]} (CSV)</button>`).join('')}</div></div>`;
  $$('#rT button').forEach(b => b.onclick = () => { rTipo = b.dataset.v; rA = null; render(); });
  const norm = v => rTipo === 'mes' ? v + '-01' : v;
  $('#rAi').onchange = e => { if (e.target.value) { rA = norm(e.target.value); render(); } }; $('#rBi').onchange = e => { if (e.target.value) { rB = norm(e.target.value); render(); } };
  $('#rPdf2').onclick = () => imprimir(`<h1>Relatório comparativo</h1><p>${lab(ai)} × ${lab(bi)}</p>${tabela}<h2>Faturamento e MRR (12 meses)</h2><table class="tbl"><tr><th>Mês</th><th class="num">Faturamento</th><th class="num">MRR</th></tr>${fat.map(s => `<tr><td>${s.label}</td><td class="num">${R(s.v)}</td><td class="num">${R(s.v2)}</td></tr>`).join('')}</table>`);
  $('#bkJson').onclick = async () => { const out = { gerado_em: new Date().toISOString(), por: D.me.email, versao: 1 }; for (const [k, t] of Object.entries(TABS)) { if (k === 'operacao' && !isAdmin()) continue; out[t] = await buscaTudo(t); } baixar(`belarmino-hub-backup-${hoje()}.json`, JSON.stringify(out, null, 2), 'application/json'); toast('Backup baixado'); };
  $$('[data-csv]').forEach(b => b.onclick = async () => { const t = TABS[b.dataset.csv]; const rows = await buscaTudo(t); baixar(`hub-${t}-${hoje()}.csv`, csv(rows), 'text/csv;charset=utf-8'); });
};

/* ===================== EQUIPE ===================== */
VIEWS.equipe = () => {
  const lista = [...D.perfis].sort((a, b) => (a.aprovado ? 1 : 0) - (b.aprovado ? 1 : 0) || a.nome.localeCompare(b.nome));
  const pend = lista.filter(p => !p.aprovado && p.ativo);
  M().innerHTML = top_(tMod('equipe', 'Equipe e permissões'), isAdmin() ? 'Novos acessos só entram depois da sua liberação.' : 'Somente o administrador altera permissões.') + `
  ${isAdmin() && pend.length ? `<div class="card lime" style="margin-bottom:14px"><h3 style="color:var(--ind)">Pedidos de acesso (${pend.length})</h3>${pend.map(p => `<div class="row" style="padding:8px 0"><b>${esc(p.nome)}</b><span>${esc(p.email)}</span><span class="sp"></span><button class="btn s" data-ap="${p.id}">Liberar acesso</button><button class="btn r s" data-rc="${p.id}">Recusar</button></div>`).join('')}</div>` : ''}
  ${isAdmin() ? '<div class="row" style="margin-bottom:12px"><button class="btn l" id="eqConv">+ Adicionar funcionário</button></div>' : ''}
  <div class="card scroll"><table class="tbl"><thead><tr><th>Nome</th><th>E-mail</th><th>Área</th><th>Papel</th><th>Situação</th>${isAdmin() ? '<th></th>' : ''}</tr></thead><tbody>${lista.map(p => `<tr><td><b>${esc(p.nome)}</b>${p.id === uid() ? ' <span class="pill">você</span>' : ''}</td><td>${esc(p.email)}</td><td>${esc(p.area || '—')}</td><td>${p.papel === 'admin' ? `<span class="pill ind">${esc(rot('papel', 'admin'))}</span>` : `<span class="pill">${esc(rot('papel', 'membro'))}</span>`}</td><td>${!p.ativo ? '<span class="pill bad">Desativado</span>' : p.aprovado ? '<span class="pill ok">Ativo</span>' : '<span class="pill warn">Aguardando</span>'}</td>${isAdmin() ? `<td><button class="btn o s" data-ed="${p.id}">Editar</button>${p.id !== uid() ? ` <button class="btn r s" data-exc="${p.id}">Excluir</button>` : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div>
  <div class="card" style="margin-top:14px"><h3>Seus dados</h3><form id="fMe" class="row"><label class="f" style="flex:1">Nome<input name="nome" value="${esc(D.me.nome)}" required></label><label class="f" style="flex:1">Área<input name="area" value="${esc(D.me.area)}" placeholder="Ex.: Direção e comercial"></label><button class="btn">Salvar</button></form></div>`;
  $$('[data-ap]').forEach(b => b.onclick = async () => { await q(sb.from('perfis').update({ aprovado: true }).eq('id', b.dataset.ap), 'Acesso liberado'); await carrega('perfis'); render(); });
  $$('[data-rc]').forEach(b => b.onclick = async () => { if (!confirm('Recusar este pedido de acesso?')) return; await q(sb.from('perfis').update({ ativo: false }).eq('id', b.dataset.rc), 'Pedido recusado'); await carrega('perfis'); render(); });
  $$('[data-ed]').forEach(b => b.onclick = () => { const p = D.perfis.find(x => x.id === b.dataset.ed); abrir(`<h2>${esc(p.nome)}</h2><form id="fP" class="fg"><label class="f">Nome<input name="nome" value="${esc(p.nome)}"></label><label class="f">Área<input name="area" value="${esc(p.area)}"></label><label class="f">Papel<select name="papel">${opt(ROT('papel'), p.papel)}</select></label><label class="f">Situação<select name="sit">${opt([['ativo', 'Ativo'], ['aguardando', 'Aguardando liberação'], ['desativado', 'Desativado']], !p.ativo ? 'desativado' : p.aprovado ? 'ativo' : 'aguardando')}</select></label><div class="row full"><button class="btn">Salvar</button>${fx}</div></form>`, box => box.querySelector('#fP').addEventListener('submit', async ev => { ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); await q(sb.from('perfis').update({ nome: f.nome, area: f.area, papel: f.papel, aprovado: f.sit === 'ativo', ativo: f.sit !== 'desativado' }).eq('id', p.id), 'Permissões salvas'); await carrega('perfis'); fechar(); render(); })); });
  $('#eqConv')?.addEventListener('click', () => {
    abrir(`<h2>Adicionar funcionário</h2><p class="note">A pessoa recebe um e-mail para criar a senha e já entra com acesso liberado.</p><form id="fCv" class="fg"><label class="f">Nome<input name="nome" required></label><label class="f">E-mail<input name="email" type="email" required></label><label class="f">Área / função<input name="area" placeholder="Ex.: Social media"></label><label class="f">Papel<select name="papel">${opt(ROT('papel'), 'membro')}</select></label><div class="full row"><button class="btn">Enviar convite</button><button type="button" class="btn o" onclick="fechar()">Cancelar</button></div></form>`);
    $('#fCv').onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); const bt = e.target.querySelector('button'); bt.disabled = true; bt.textContent = 'Enviando…'; const { data, error } = await sb.functions.invoke('equipe-admin', { body: { acao: 'convidar', ...f } }); bt.disabled = false; bt.textContent = 'Enviar convite'; if (error || data?.erro) return toast(data?.erro || 'Não foi possível enviar o convite. Tente de novo.', 4500); toast('Convite enviado para ' + f.email); fechar(); await carrega('perfis'); render(); };
  });
  $$('[data-exc]').forEach(b => b.onclick = async () => { const p = D.perfis.find(x => x.id === b.dataset.exc); if (!confirm(`Excluir ${p.nome} da equipe? A pessoa perde o acesso. O que ela registrou continua no histórico.`)) return; const { data, error } = await sb.functions.invoke('equipe-admin', { body: { acao: 'excluir', user_id: p.id } }); if (error || data?.erro) return toast(data?.erro || 'Não foi possível excluir.', 4500); toast('Funcionário excluído'); await carrega('perfis'); render(); });
  $('#fMe').addEventListener('submit', async ev => { ev.preventDefault(); const f = Object.fromEntries(new FormData(ev.target)); await q(sb.from('perfis').update({ nome: f.nome, area: f.area }).eq('id', uid()), 'Dados salvos'); await carrega('perfis'); preencheMe(); render(); });
};

/* ===================== REGISTRO DE ATIVIDADES ===================== */
let regLim = 200, regTab = '', regUser = '';
function resumoReg(a) { const o = a.depois || a.antes || {}; return o.nome || o.titulo || o.descricao || o.texto || (o.chave ? 'Configuração: ' + o.chave : '') || (o.mes ? MES(o.mes) : '') || (o.tipo ? TIPO[o.tipo] || o.tipo : '') || ''; }
function mudancas(a) { if (a.acao !== 'alterou' || !a.antes || !a.depois) return ''; const ign = ['atualizado_em', 'criado_em', 'pauta', 'resumo']; return Object.keys(a.depois).filter(k => !ign.includes(k) && JSON.stringify(a.antes[k]) !== JSON.stringify(a.depois[k])).map(k => k.replace(/_/g, ' ')).join(', '); }
VIEWS.registro = async () => {
  M().innerHTML = top_(tMod('registro', 'Registro de atividades'), 'Quem fez o quê e quando, em todo o sistema.') + '<div class="card empty">Carregando…</div>';
  let qq = sb.from('auditoria').select('*').order('em', { ascending: false }).limit(regLim); if (regTab) qq = qq.eq('tabela', regTab); if (regUser) qq = qq.eq('usuario_id', regUser);
  const { data, error } = await qq; if (error) { M().querySelector('.card').textContent = traduz(error.message); return; } if (rota !== 'registro') return;
  M().innerHTML = top_(tMod('registro', 'Registro de atividades'), 'Quem fez o quê e quando, em todo o sistema.') + `
  <div class="row" style="margin-bottom:12px"><select id="rgT" style="max-width:220px"><option value="">Todos os módulos</option>${Object.entries(TAB_NOME).map(([t, l]) => `<option value="${t}"${t === regTab ? ' selected' : ''}>${l}</option>`).join('')}</select><select id="rgU" style="max-width:220px">${optEquipe(regUser, 'Todas as pessoas')}</select></div>
  <div class="card scroll">${data.length ? `<table class="tbl"><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Módulo</th><th>Registro</th></tr></thead><tbody>${data.map(a => `<tr><td style="white-space:nowrap">${BRdt(a.em)}</td><td>${esc(a.usuario_nome)}</td><td>${a.acao === 'criou' ? '<span class="pill ok">Criou</span>' : a.acao === 'excluiu' ? '<span class="pill bad">Excluiu</span>' : '<span class="pill ind">Alterou</span>'}</td><td>${esc(TAB_NOME[a.tabela] || a.tabela)}</td><td>${esc(resumoReg(a))}${mudancas(a) ? `<br><span class="note">Campos: ${esc(mudancas(a))}</span>` : ''}</td></tr>`).join('')}</tbody></table>${data.length >= regLim ? '<button class="btn o" id="rgMais" style="margin-top:10px">Carregar mais</button>' : ''}` : '<div class="empty">Nada registrado ainda.</div>'}</div>`;
  $('#rgT').onchange = e => { regTab = e.target.value; render(); }; $('#rgU').onchange = e => { regUser = e.target.value; render(); };
  $('#rgMais')?.addEventListener('click', () => { regLim += 200; render(); });
};

/* ===================== AJUSTES ===================== */
VIEWS.ajustes = (aba) => {
  const adm = isAdmin(); aba = aba || 'metas';
  const ABAS = [['metas', 'Metas'], ['funil', 'Funil do CRM'], ['financeiro', 'Financeiro'], ['divisao', 'Divisão do lucro'], ['agenda', 'Agenda'], ['reuniao', 'Reunião'], ['rotulos', 'Status e nomes'], ['abas', 'Abas do menu'], ['operacao', 'Operação 2027'], ['aparelho', 'Este aparelho']];
  const dis = adm ? '' : 'disabled';
  const linha = (cols) => `<tr>${cols.map(c => `<td>${c}</td>`).join('')}</tr>`;
  const mover = (i, n) => `<button type="button" class="btn o s" data-up="${i}" ${i === 0 || !adm ? 'disabled' : ''} aria-label="Subir">↑</button> <button type="button" class="btn o s" data-dn="${i}" ${i === n - 1 || !adm ? 'disabled' : ''} aria-label="Descer">↓</button>`;
  let corpo = '';
  if (aba === 'metas') {
    const l = ordena(D.tipos);
    corpo = `<div class="card scroll"><h3>Metas comerciais</h3><p class="note">Renomeie, ajuste os números, mude a ordem, adicione ou apague metas. Uma meta com histórico é arquivada (some das telas, mas o histórico fica).</p>
    <table class="tbl cfgt"><thead><tr><th>Ordem</th><th>Nome da meta</th><th>Semanal</th><th>Mensal</th><th>Conta 1× por empresa</th><th>Situação</th><th></th></tr></thead><tbody>${l.map((t, i) => linha([mover(i, l.length), `<input data-f="nome" data-k="${t.chave}" value="${esc(t.nome)}" ${dis}>`, `<input type="number" min="0" data-f="meta_semanal" data-k="${t.chave}" value="${t.meta_semanal}" ${dis} style="max-width:80px">`, `<input type="number" min="0" data-f="meta_mensal" data-k="${t.chave}" value="${t.meta_mensal}" ${dis} style="max-width:80px">`, `<input type="checkbox" data-f="unico_por_empresa" data-k="${t.chave}" ${t.unico_por_empresa ? 'checked' : ''} ${dis} style="width:20px;height:20px" aria-label="Conta uma vez por empresa">`, t.ativo ? '<span class="pill ok">Ativa</span>' : '<span class="pill">Arquivada</span>', adm ? (t.ativo ? `<button class="btn r s" data-rm="${t.chave}">Apagar</button>` : `<button class="btn o s" data-reat="${t.chave}">Reativar</button>`) : ''])).join('')}</tbody></table>
    ${adm ? '<form id="addT" class="row" style="margin-top:12px"><input name="nome" placeholder="Nova meta, ex.: Posts no Google Meu Negócio" required style="flex:1;min-width:220px"><input name="s" type="number" min="0" placeholder="Semanal" style="max-width:110px"><input name="m" type="number" min="0" placeholder="Mensal" style="max-width:110px"><button class="btn l">+ Adicionar meta</button></form>' : ''}
    <p class="note">"Conta 1× por empresa": ligado, cada empresa conta só uma vez nessa meta (ex.: abordagem). Desligado, conta uma vez por dia (ex.: visitas).</p></div>`;
  } else if (aba === 'funil') {
    const l = ordena(D.etapas);
    corpo = `<div class="card scroll"><h3>Etapas do funil do CRM</h3><p class="note">Cada etapa pode somar automaticamente em uma meta. Só dá para apagar uma etapa sem empresas dentro.</p>
    <table class="tbl cfgt"><thead><tr><th>Ordem</th><th>Nome da etapa</th><th>Tipo</th><th>Ao entrar, conta na meta</th><th>Empresas</th><th></th></tr></thead><tbody>${l.map((e, i) => linha([mover(i, l.length), `<input data-f="nome" data-k="${e.chave}" value="${esc(e.nome)}" ${dis}>`, `<select data-f="situacao" data-k="${e.chave}" ${dis}>${opt([['aberta', 'Em andamento'], ['ganho', 'Ganho (fechou)'], ['perdido', 'Perdido']], e.situacao)}</select>`, `<select data-f="tipo_meta" data-k="${e.chave}" ${dis}><option value="">Nenhuma</option>${ordena(D.tipos).filter(t => t.ativo || t.chave === e.tipo_meta).map(t => `<option value="${t.chave}"${t.chave === e.tipo_meta ? ' selected' : ''}>${esc(t.nome)}</option>`).join('')}</select>`, String(D.empresas.filter(x => x.etapa === e.chave).length), adm ? `<button class="btn r s" data-rm="${e.chave}">Apagar</button>` : ''])).join('')}</tbody></table>
    ${adm ? '<form id="addE" class="row" style="margin-top:12px"><input name="nome" placeholder="Nova etapa, ex.: Negociação" required style="flex:1;min-width:220px"><button class="btn l">+ Adicionar etapa</button></form>' : ''}</div>`;
  } else if (aba === 'financeiro') {
    const l = ordena(D.categorias);
    corpo = `<div class="card scroll"><h3>Categorias de entradas e despesas</h3><p class="note">Uma categoria com lançamentos é arquivada ao apagar (o histórico fica).</p>
    <table class="tbl cfgt"><thead><tr><th>Ordem</th><th>Nome</th><th>Tipo</th><th>Situação</th><th></th></tr></thead><tbody>${l.map((c, i) => linha([mover(i, l.length), `<input data-f="nome" data-k="${c.chave}" value="${esc(c.nome)}" ${dis}>`, c.tipo === 'entrada' ? '<span class="pill ok">Entrada</span>' : '<span class="pill bad">Despesa</span>', c.ativo ? '<span class="pill ok">Ativa</span>' : '<span class="pill">Arquivada</span>', adm ? (c.ativo ? `<button class="btn r s" data-rm="${c.chave}">Apagar</button>` : `<button class="btn o s" data-reat="${c.chave}">Reativar</button>`) : ''])).join('')}</tbody></table>
    ${adm ? `<form id="addC" class="row" style="margin-top:12px"><input name="nome" placeholder="Nova categoria, ex.: Equipamentos" required style="flex:1;min-width:200px"><select name="tipo" style="max-width:160px">${opt([['saida', 'Despesa'], ['entrada', 'Entrada']], 'saida')}</select><button class="btn l">+ Adicionar categoria</button></form>` : ''}</div>`;
  } else if (aba === 'divisao') {
    const dv = Object.entries(cfg('divisao', {})), res = nomeReserva();
    corpo = `<div class="card"><h3>Divisão do lucro líquido</h3><p class="note">Adicione, renomeie ou remova partes. Marque qual parte é a reserva da agência. Distribuições já autorizadas mantêm os percentuais e nomes da época.</p>
    <form id="fDv"><div id="dvL">${dv.map(([k, v]) => `<div class="row dvr" style="margin-bottom:8px"><input class="dvn" value="${esc(k)}" ${dis} style="flex:1;min-width:150px" aria-label="Nome da parte"><input class="dvp" type="number" min="0" max="100" step="0.5" value="${v}" ${dis} style="max-width:100px" aria-label="Percentual"><span>%</span><label class="chip"><input type="radio" name="res" ${k === res ? 'checked' : ''} ${dis} style="width:auto;margin-right:6px">Reserva</label>${adm ? '<button type="button" class="btn r s dvx">Remover</button>' : ''}</div>`).join('')}</div>
    <p id="dvS" class="note"></p>${adm ? '<div class="row"><button type="button" class="btn o" id="dvAdd">+ Adicionar parte</button><button class="btn">Salvar divisão</button></div>' : ''}</form></div>`;
  } else if (aba === 'agenda') {
    corpo = listaEdit('Tipos de evento da agenda', 'Ex.: Visita a cliente', cfg('tipos_evento', []).map(x => x[1]), adm);
  } else if (aba === 'reuniao') {
    corpo = listaEdit('Perguntas da discussão estratégica', 'Nova pergunta', cfg('perguntas', []), adm) + '<p class="note" style="margin-top:8px">Reuniões já concluídas guardam as perguntas da época.</p>';
  } else if (aba === 'rotulos') {
    corpo = `<form id="fRt"><div class="grid g2">${Object.entries(ROT_BASE).map(([g, [tit, base]]) => `<div class="card"><h3>${tit}</h3>${base.map(([k, l]) => `<label class="f">Padrão: ${esc(l)}<input data-rg="${g}" data-rk="${k}" value="${esc(rot(g, k))}" ${dis}></label>`).join('')}</div>`).join('')}</div>${adm ? '<button class="btn" style="margin-top:12px">Salvar nomes</button>' : ''}</form><p class="note" style="margin-top:8px">Aqui você troca os nomes que aparecem nas telas. O funcionamento continua o mesmo (ex.: "Ativo" é o que conta no faturamento mensal).</p>`;
  } else if (aba === 'abas') {
    const mo = cfg('modulos', {});
    corpo = `<div class="card scroll"><h3>Abas do menu</h3><p class="note">Renomeie ou esconda abas para toda a equipe. Painel e Ajustes não podem ser escondidos.</p><form id="fMo"><table class="tbl cfgt"><thead><tr><th>Aba</th><th>Nome no menu</th><th>Mostrar</th></tr></thead><tbody>${MODS.map(([k, l]) => linha([esc(l), `<input data-mk="${k}" value="${esc(mo[k]?.nome || l)}" ${dis}>`, ['painel', 'ajustes'].includes(k) ? '—' : `<input type="checkbox" data-mv="${k}" ${mo[k]?.visivel === false ? '' : 'checked'} ${dis} style="width:20px;height:20px" aria-label="Mostrar ${esc(l)}">`])).join('')}</tbody></table>${adm ? '<button class="btn" style="margin-top:10px">Salvar abas</button>' : ''}</form></div>`;
  } else if (aba === 'operacao') {
    const op = cfg('operacao', {});
    corpo = `<div class="card"><h3>Operação Belarmino 2027</h3><form id="aOp" class="fg"><label class="f">Faturamento inicial (R$/mês)<input name="faturamento_inicial" inputmode="decimal" value="${op.faturamento_inicial ?? ''}" ${dis}></label><label class="f">Meta de faturamento (R$/mês)<input name="meta_faturamento" inputmode="decimal" value="${op.meta_faturamento ?? ''}" ${dis}></label><label class="f">Sua renda-meta (R$ líquidos/mês)<input name="renda_kaique_meta" inputmode="decimal" value="${op.renda_kaique_meta ?? ''}" ${dis}></label><label class="f">Reserva pessoal (meses de despesas)<input name="meses_reserva" type="number" min="1" value="${op.meses_reserva ?? 6}" ${dis}></label><label class="f">Estabilidade mínima (meses seguidos)<input name="meses_estabilidade" type="number" min="1" value="${op.meses_estabilidade ?? 3}" ${dis}></label>${adm ? '<div class="full"><button class="btn">Salvar</button></div>' : ''}</form></div>`;
  } else {
    corpo = `<div class="card"><h3>Notificações neste aparelho</h3><p class="note">Avisos de tarefas atrasadas enquanto o Hub estiver aberto ou instalado.</p>${'Notification' in window ? (Notification.permission === 'granted' ? '<div class="ok-box">Notificações ativadas neste aparelho.</div>' : '<button class="btn" id="aNot">Ativar notificações</button>') : '<p class="note">Este navegador não suporta notificações.</p>'}<h3 style="margin-top:16px">Instalar no celular</h3><p class="note">Android (Chrome): menu ⋮ → "Instalar app". iPhone (Safari): compartilhar → "Adicionar à Tela de Início".</p></div>`;
  }
  M().innerHTML = top_('Ajustes', adm ? 'Tudo aqui é configurável por você. As alterações ficam no Registro de atividades.' : 'Somente o administrador altera estas configurações.') + `<div class="chips" style="margin-bottom:14px">${ABAS.map(([k, l]) => `<a class="chip ${k === aba ? 'on' : ''}" href="#ajustes/${k}" style="text-decoration:none">${l}</a>`).join('')}</div>${corpo}`;
  $('#aNot')?.addEventListener('click', ativaNotif);
  if (!adm) return;
  const salvaCfg = async (chave, valor) => { const ex = chave in D.config; await q(ex ? sb.from('config').update({ valor, atualizado_em: new Date().toISOString(), atualizado_por: uid() }).eq('chave', chave) : sb.from('config').insert({ chave, valor, atualizado_por: uid() }), 'Salvo'); await carrega('config'); montaNav(); render(); };
  // edição de linhas das tabelas (metas, etapas, categorias): salva ao sair do campo
  const tabela = { metas: ['tipos_meta', 'tipos', D.tipos], funil: ['etapas', 'etapas', D.etapas], financeiro: ['categorias', 'categorias', D.categorias] }[aba];
  if (tabela) {
    const [tb, key, rows] = tabela; const l = ordena(rows);
    $$('#main [data-f]').forEach(el => el.addEventListener('change', async () => { let v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? (+el.value || 0) : el.value.trim(); if (el.dataset.f === 'tipo_meta') v = v || null; if (el.dataset.f === 'nome' && !v) return toast('O nome não pode ficar vazio.'); await q(sb.from(tb).update({ [el.dataset.f]: v }).eq('chave', el.dataset.k), 'Salvo'); await carrega(key); montaNav(); }));
    const troca = async (i, j) => { const a = l[i], b = l[j]; await q(sb.from(tb).update({ ordem: j + 1 }).eq('chave', a.chave)); await q(sb.from(tb).update({ ordem: i + 1 }).eq('chave', b.chave)); for (let n = 0; n < l.length; n++) if (n !== i && n !== j && l[n].ordem !== n + 1) await sb.from(tb).update({ ordem: n + 1 }).eq('chave', l[n].chave); await carrega(key); render(); };
    $$('#main [data-up]').forEach(b => b.onclick = () => troca(+b.dataset.up, +b.dataset.up - 1));
    $$('#main [data-dn]').forEach(b => b.onclick = () => troca(+b.dataset.dn, +b.dataset.dn + 1));
    $$('#main [data-reat]').forEach(b => b.onclick = async () => { await q(sb.from(tb).update({ ativo: true }).eq('chave', b.dataset.reat), 'Reativado'); await carrega(key); render(); });
    $$('#main [data-rm]').forEach(b => b.onclick = async () => {
      const k = b.dataset.rm, nomeI = rows.find(r => r.chave === k)?.nome;
      if (tb === 'etapas') { const n = D.empresas.filter(e => e.etapa === k).length; if (n) return toast(`Mova as ${n} empresa(s) desta etapa antes de apagar.`, 4200); if (!confirm(`Apagar a etapa "${nomeI}"?`)) return; await q(sb.from('etapas').delete().eq('chave', k), 'Etapa apagada'); await carrega('etapas'); return render(); }
      const usado = tb === 'tipos_meta' ? D.atividades.some(a => a.tipo === k) || D.etapas.some(e => e.tipo_meta === k) : D.lancamentos.some(x => x.categoria === k);
      if (!confirm(usado ? `"${nomeI}" tem histórico. Ela será arquivada: some das telas, mas o histórico fica. Continuar?` : `Apagar "${nomeI}"?`)) return;
      if (usado) await q(sb.from(tb).update({ ativo: false }).eq('chave', k), 'Arquivada'); else await q(sb.from(tb).delete().eq('chave', k), 'Apagada');
      await carrega(key); render();
    });
  }
  $('#addT')?.addEventListener('submit', async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); await q(sb.from('tipos_meta').insert({ chave: chaveDe(f.nome), nome: f.nome.trim(), meta_semanal: +f.s || 0, meta_mensal: +f.m || 0, ordem: D.tipos.length + 1, unico_por_empresa: false, ativo: true }), 'Meta adicionada'); await carrega('tipos'); render(); });
  $('#addE')?.addEventListener('submit', async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); await q(sb.from('etapas').insert({ chave: chaveDe(f.nome), nome: f.nome.trim(), ordem: D.etapas.length + 1 }), 'Etapa adicionada'); await carrega('etapas'); render(); });
  $('#addC')?.addEventListener('submit', async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); await q(sb.from('categorias').insert({ chave: chaveDe(f.nome), nome: f.nome.trim(), tipo: f.tipo, ordem: D.categorias.length + 1, ativo: true }), 'Categoria adicionada'); await carrega('categorias'); render(); });
  // divisão do lucro
  if (aba === 'divisao') {
    const soma = () => { const s = $$('.dvp').reduce((t, i) => t + (+i.value || 0), 0); $('#dvS').innerHTML = `Soma: <b class="${s === 100 ? 'up' : 'down'}">${s}%</b>${s !== 100 ? ' (precisa ser 100%)' : ''}`; return s; };
    const liga = () => { $$('.dvp').forEach(i => i.oninput = soma); $$('.dvx').forEach(b => b.onclick = () => { b.closest('.dvr').remove(); soma(); }); soma(); };
    liga();
    $('#dvAdd').onclick = () => { $('#dvL').insertAdjacentHTML('beforeend', '<div class="row dvr" style="margin-bottom:8px"><input class="dvn" placeholder="Nome (ex.: Novo integrante)" style="flex:1;min-width:150px" aria-label="Nome da parte"><input class="dvp" type="number" min="0" max="100" step="0.5" value="0" style="max-width:100px" aria-label="Percentual"><span>%</span><label class="chip"><input type="radio" name="res" style="width:auto;margin-right:6px">Reserva</label><button type="button" class="btn r s dvx">Remover</button></div>'); liga(); };
    $('#fDv').onsubmit = async e => { e.preventDefault(); if (soma() !== 100) return toast('Os percentuais precisam somar 100%.'); const rows = $$('.dvr').map(r => [r.querySelector('.dvn').value.trim(), +r.querySelector('.dvp').value || 0, r.querySelector('input[type=radio]').checked]); if (rows.some(r => !r[0])) return toast('Dê um nome para cada parte.'); if (new Set(rows.map(r => r[0])).size !== rows.length) return toast('Há partes com o mesmo nome.'); const res = rows.find(r => r[2]); await salvaCfg('reserva_nome', res ? res[0] : ''); await salvaCfg('divisao', Object.fromEntries(rows.map(r => [r[0], r[1]]))); };
  }
  // listas simples (tipos de evento, perguntas)
  if (aba === 'agenda' || aba === 'reuniao') {
    const salvaLista = () => { const v = $$('.lsi').map(i => i.value.trim()).filter(Boolean); if (aba === 'agenda') { const atual = cfg('tipos_evento', []); return salvaCfg('tipos_evento', v.map((n, i) => [atual[i]?.[1] === n ? atual[i][0] : (atual.find(x => x[1] === n)?.[0] || chaveDe(n)), n])); } return salvaCfg('perguntas', v); };
    $$('.lsi').forEach(i => i.onchange = salvaLista);
    $$('.lsx').forEach(b => b.onclick = () => { b.closest('.row').remove(); salvaLista(); });
    $$('.lsu').forEach(b => b.onclick = () => { const r = b.closest('.row'); r.previousElementSibling?.before(r); salvaLista(); });
    $('#lsAdd').onsubmit = e => { e.preventDefault(); const n = e.target.n.value.trim(); if (!n) return; $('#lsL').insertAdjacentHTML('beforeend', `<div class="row"><input class="lsi" value="${esc(n)}"></div>`); salvaLista(); };
  }
  $('#fRt')?.addEventListener('submit', e => { e.preventDefault(); const v = {}; $$('[data-rg]').forEach(i => { const t = i.value.trim(); if (t) (v[i.dataset.rg] ||= {})[i.dataset.rk] = t; }); salvaCfg('rotulos', v); });
  $('#fMo')?.addEventListener('submit', e => { e.preventDefault(); salvaCfg('modulos', Object.fromEntries(MODS.map(([k, l]) => [k, { nome: (($(`[data-mk="${k}"]`).value.trim() || l) === l ? null : $(`[data-mk="${k}"]`).value.trim()), visivel: ['painel', 'ajustes'].includes(k) ? true : $(`[data-mv="${k}"]`).checked }]))); });
  $('#aOp')?.addEventListener('submit', e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); salvaCfg('operacao', { ...cfg('operacao', {}), faturamento_inicial: num(f.faturamento_inicial), meta_faturamento: num(f.meta_faturamento), renda_kaique_meta: num(f.renda_kaique_meta), meses_reserva: +f.meses_reserva || 6, meses_estabilidade: +f.meses_estabilidade || 3 }); });
};
function listaEdit(titulo, ph, itens, adm) {
  return `<div class="card"><h3>${titulo}</h3><div id="lsL" class="grid" style="gap:8px">${itens.map(n => `<div class="row"><input class="lsi" value="${esc(n)}" ${adm ? '' : 'disabled'} style="flex:1">${adm ? '<button type="button" class="btn o s lsu" aria-label="Subir">↑</button><button type="button" class="btn r s lsx">Remover</button>' : ''}</div>`).join('')}</div>${adm ? `<form id="lsAdd" class="row" style="margin-top:12px"><input name="n" placeholder="${esc(ph)}" style="flex:1"><button class="btn l">+ Adicionar</button></form>` : ''}<p class="note">As alterações são salvas na hora.</p></div>`;
}

/* ===================== notificações ===================== */
async function ativaNotif() { if (!('Notification' in window)) return toast('Este navegador não suporta notificações.'); const p = await Notification.requestPermission(); if (p === 'granted') { toast('Notificações ativadas'); avisaAtrasadas(true); } else toast('Permissão negada no navegador.'); render(); }
async function avisaAtrasadas(forcar) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const l = atrasadas(true); if (!l.length) return;
  const chave = 'hub-notif-' + hoje(); try { if (!forcar && localStorage.getItem(chave)) return; localStorage.setItem(chave, '1'); } catch (e) { }
  const corpo = l.slice(0, 3).map(t => `• ${t.titulo} (venceu ${BRc(t.prazo)})`).join('\n') + (l.length > 3 ? `\n+${l.length - 3} outra(s)` : '');
  try { const reg = await navigator.serviceWorker?.getRegistration(); if (reg) reg.showNotification(`${l.length} tarefa(s) atrasada(s)`, { body: corpo, icon: 'icone-192.png', tag: 'hub-atrasadas' }); else new Notification(`${l.length} tarefa(s) atrasada(s)`, { body: corpo, icon: 'icone-192.png' }); } catch (e) { }
}

/* ===================== tempo real ===================== */
let canal = null; const pendRT = new Set(); let rtT = null;
function tempoReal() {
  if (canal) sb.removeChannel(canal);
  canal = sb.channel('hub-ao-vivo').on('postgres_changes', { event: '*', schema: 'public' }, p => {
    const k = KEY_OF[p.table]; if (!k) return; pendRT.add(k); clearTimeout(rtT);
    rtT = setTimeout(async () => { const ks = [...pendRT]; pendRT.clear(); try { await Promise.all(ks.map(carrega)); } catch (e) { return; }
      montaNav(); if (!$('#modal').classList.contains('hidden')) return; // não atrapalha quem está preenchendo um formulário
      const ae = document.activeElement; if (ae && ae.matches('textarea[data-path],input,select') && rota === 'reuniao') { atualizaCamposReuniao(); return; }
      render(); }, 600);
  }).subscribe(s => { const el = $('#sync'); if (el) { el.classList.toggle('off', s !== 'SUBSCRIBED'); el.lastChild.textContent = s === 'SUBSCRIBED' ? 'Ao vivo' : 'Reconectando…'; } });
}
function atualizaCamposReuniao() { const id = location.hash.split('/')[1]; const r = D.reunioes.find(x => x.id === id); if (!r) return; $$('#main textarea[data-path]').forEach(t => { if (t !== document.activeElement) t.value = pg(r, JSON.parse(t.dataset.path)); }); }

/* ===================== login e início ===================== */
let modo = 'entrar';
$$('#gtabs button').forEach(b => b.onclick = () => { modo = b.dataset.t; $$('#gtabs button').forEach(x => x.classList.toggle('on', x === b)); $('#gnomeL').classList.toggle('hidden', modo !== 'criar'); $('#gbtn').textContent = modo === 'criar' ? 'Criar acesso' : 'Entrar'; $('#gsenha').autocomplete = modo === 'criar' ? 'new-password' : 'current-password'; $('#gesq').classList.toggle('hidden', modo === 'criar'); msg(''); });
const msg = (t, tipo = 'err') => { const m = $('#gmsg'); m.textContent = t; m.className = 'gmsg ' + tipo; };
$('#gform').addEventListener('submit', async e => {
  e.preventDefault(); const email = $('#gemail').value.trim().toLowerCase(), senha = $('#gsenha').value; const b = $('#gbtn'); b.disabled = true; msg('');
  try {
    if (modo === 'criar') {
      const nomeV = $('#gnome').value.trim(); if (!nomeV) { msg('Informe seu nome.'); return; }
      const { data, error } = await sb.auth.signUp({ email, password: senha, options: { data: { nome: nomeV }, emailRedirectTo: C.site } });
      if (error) { msg(traduz(error.message)); return; }
      if (!data.session) msg('Enviamos um link de confirmação para ' + email + '. Confirme o e-mail e depois entre aqui.', 'ok');
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password: senha }); if (error) msg(traduz(error.message));
    }
  } finally { b.disabled = false; }
});
$('#gesq').onclick = async () => { const email = $('#gemail').value.trim(); if (!email) return msg('Digite seu e-mail acima e toque de novo em "Esqueci a senha".'); const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: C.site }); msg(error ? traduz(error.message) : 'Se o e-mail tiver acesso, enviamos um link para criar uma nova senha.', error ? 'err' : 'ok'); };
const sair = async () => { await sb.auth.signOut(); location.hash = ''; location.reload(); };
$('#sair').onclick = sair; $('#sair2').onclick = sair; $('#gsair').onclick = sair;
function preencheMe() { $('#meNome').textContent = D.me.nome; $('#mePapel').textContent = D.me.papel === 'admin' ? 'Administrador' : 'Membro'; }

let iniciado = false;
async function entrou(session) {
  if (!session) { $('#gate').classList.remove('hidden'); $('#app').classList.add('hidden'); $('#bottom').classList.add('hidden'); $('#gform').classList.remove('hidden'); $('#gtabs').classList.remove('hidden'); $('#gwait').classList.add('hidden'); return; }
  const { data: p, error } = await sb.from('perfis').select('*').eq('id', session.user.id).maybeSingle();
  if (error || !p) { msg(error ? traduz(error.message) : 'Perfil não encontrado.'); return; }
  D.me = p;
  if (!p.aprovado || !p.ativo) { $('#gate').classList.remove('hidden'); $('#app').classList.add('hidden'); $('#gform').classList.add('hidden'); $('#gtabs').classList.add('hidden'); $('#gwait').classList.remove('hidden'); $('#gsub').textContent = 'Olá, ' + p.nome + '.'; if (!p.ativo) $('#gwait .ok-box').textContent = 'Este acesso está desativado. Fale com o administrador.'; msg(''); return; }
  if (iniciado) return; iniciado = true;
  $('#gate').classList.add('hidden'); $('#app').classList.remove('hidden'); $('#bottom').classList.remove('hidden');
  preencheMe(); M().innerHTML = '<div class="empty" style="padding:60px">Carregando o Hub…</div>';
  try { await carregaTudo(); } catch (e) { M().innerHTML = `<div class="alert">Não foi possível carregar os dados: ${esc(traduz(e.message))}</div>`; return; }
  // garante a pauta da semana (caso o agendamento automático ainda não tenha rodado)
  const seg = segunda(hoje()); if (!D.reunioes.some(r => r.semana_inicio === seg)) { try { await sb.rpc('hub_garantir_reuniao', { p_data: null }); await carrega('reunioes'); } catch (e) { } }
  preencheMe(); montaNav(); render(); tempoReal(); avisaAtrasadas(false);
}
let precisaSenha = /type=(invite|recovery)/.test(location.hash);
function pedeSenha() {
  precisaSenha = false;
  abrir(`<h2>Crie a sua senha</h2><p class="note">Ela será usada para entrar no Hub daqui em diante.</p><form id="fSn" class="fg"><label class="f full">Nova senha (mínimo 8 caracteres)<input name="s1" type="password" minlength="8" autocomplete="new-password" required></label><label class="f full">Repita a senha<input name="s2" type="password" minlength="8" autocomplete="new-password" required></label><div class="full"><button class="btn">Salvar senha</button></div></form>`);
  $('#fSn').onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); if (f.s1 !== f.s2) return toast('As senhas não são iguais.'); const { error } = await sb.auth.updateUser({ password: f.s1 }); if (error) return toast(traduz(error.message), 4500); toast('Senha salva'); fechar(); };
}
sb.auth.onAuthStateChange((ev, session) => { if (ev === 'PASSWORD_RECOVERY' || (precisaSenha && session)) setTimeout(pedeSenha, 600); if (ev === 'SIGNED_OUT') { iniciado = false; } setTimeout(() => entrou(session), 0); });
document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible' && iniciado) { try { await carregaTudo(); montaNav(); if ($('#modal').classList.contains('hidden')) render(); } catch (e) { } } });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
