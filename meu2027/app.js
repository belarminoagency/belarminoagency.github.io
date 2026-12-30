/* Kaique 2027 — sistema pessoal de metas, dinheiro e treino */
(() => {
'use strict';
const C = window.HUB_CONFIG;
const sb = supabase.createClient(C.url, C.chave, { auth: { persistSession: true, autoRefreshToken: true } });
const ANO = 2027;

/* ---------- utilidades ---------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const R = v => BRL.format(Math.round(+v || 0));
const KG = v => (+v).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' kg';
const TZ = 'America/Sao_Paulo';
const hoje = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
const addD = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const dow = iso => new Date(iso + 'T12:00:00Z').getUTCDay();
const segunda = iso => addD(iso, -((dow(iso) + 6) % 7));
const mes = iso => iso.slice(0, 7);
const addM = (ym, n) => { const d = new Date(ym + '-01T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };
const MESc = ym => new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' }).format(new Date(ym + '-01T12:00:00Z')).replace('.', '');
const MESl = ym => { const s = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(ym + '-01T12:00:00Z')); return s[0].toUpperCase() + s.slice(1); };
const BRd = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7);
const num = v => { const s = String(v ?? '').trim().replace(/[R$\s]/g, ''); if (!s) return 0; const n = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s; return Math.round(parseFloat(n) * 100) / 100 || 0; };
const pct = (a, b) => b > 0 ? Math.max(0, Math.min(100, Math.round(a / b * 100))) : 0;
function toast(m, ms = 2400) { const t = $('#toast'); t.textContent = m; t.classList.remove('hidden'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.add('hidden'), ms); }
function traduz(m) {
  m = String(m || '');
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.';
  if (/Failed to fetch|NetworkError/i.test(m)) return 'Sem conexão com a internet.';
  if (/rate limit|too many/i.test(m)) return 'Muitas tentativas. Aguarde alguns minutos.';
  return m;
}
async function q(p) { const { data, error } = await p; if (error) { toast(traduz(error.message), 4000); throw error; } return data; }

const FONTES = ['Agência', 'Ebook', 'Apps', 'Afiliados', 'Sites / freela', 'CLT', 'Outro'];
const TIPOS_TREINO = ['Força + luta', 'Força', 'Luta / sombra', 'Cardio', 'Outro'];
const TIPO_DIN = { renda: 'Entrou dinheiro', reserva: 'Guardei na reserva', retirada: 'Tirei da reserva' };

/* ---------- dados ---------- */
let D = { cfg: null, din: [], tre: [], peso: [], metas: [], sem: [] };
let VIEW = 'inicio';
async function carregar() {
  const [cfg, din, tre, peso, metas, sem] = await Promise.all([
    q(sb.from('eu_config').select('*').maybeSingle()),
    q(sb.from('eu_dinheiro').select('*').order('data', { ascending: false }).order('criado_em', { ascending: false })),
    q(sb.from('eu_treinos').select('*').order('data', { ascending: false }).order('criado_em', { ascending: false })),
    q(sb.from('eu_peso').select('*').order('data')),
    q(sb.from('eu_metas').select('*').order('feito').order('ordem').order('criado_em')),
    q(sb.from('eu_semanas').select('*').order('semana', { ascending: false })),
  ]);
  D = { cfg, din, tre, peso, metas, sem };
}

/* ---------- cálculos ---------- */
const meta = () => +D.cfg?.meta_renda || 0;
const rendaMes = ym => D.din.filter(x => x.tipo === 'renda' && x.fonte !== 'CLT' && mes(x.data) === ym).reduce((s, x) => s + +x.valor, 0);
const reserva = () => D.din.reduce((s, x) => s + (x.tipo === 'reserva' ? +x.valor : x.tipo === 'retirada' ? -x.valor : 0), 0);
const reservaAlvo = () => (+D.cfg?.despesas_mes || 0) * (+D.cfg?.meses_reserva || 6);
function mesesSeguidos() {
  const m = meta(); if (!m) return 0;
  let ym = mes(hoje()); let n = 0;
  if (rendaMes(ym) < m) ym = addM(ym, -1);
  while (rendaMes(ym) >= m && n < 60) { n++; ym = addM(ym, -1); }
  return n;
}
const diasTreino = (ini, fim) => new Set(D.tre.filter(x => x.data >= ini && x.data <= fim).map(x => x.data)).size;
const treinosSemana = () => { const s = segunda(hoje()); return diasTreino(s, addD(s, 6)); };
function semanasSeguidas() {
  const alvo = +D.cfg?.treinos_semana || 5; let s = segunda(hoje()); let n = 0;
  if (diasTreino(s, addD(s, 6)) < alvo) s = addD(s, -7);
  while (diasTreino(s, addD(s, 6)) >= alvo && n < 60) { n++; s = addD(s, -7); }
  return n;
}
const pesoAtual = () => D.peso.length ? +D.peso[D.peso.length - 1].kg : null;
const pesoInicio = () => D.peso.length ? +D.peso[0].kg : null;
function progMeta(g) {
  if (g.feito) return 100;
  if (!g.alvo) return 0;
  if (g.unidade === 'kg' && pesoInicio() != null) { const ini = pesoInicio(), at = pesoAtual(); return pct(at - ini, +g.alvo - ini); }
  return pct(+g.atual || 0, +g.alvo);
}

/* ---------- roteamento ---------- */
function ir(v) { VIEW = v; $$('[data-v]').forEach(a => a.classList.toggle('on', a.dataset.v === v)); render(); scrollTo(0, 0); }
$$('[data-v]').forEach(a => a.onclick = () => ir(a.dataset.v));
function render() { $('#view').innerHTML = ({ inicio, dinheiro, treino, metas, semana })[VIEW](); ligar(); }

/* ---------- telas ---------- */
function inicio() {
  const c = D.cfg, h = hoje(), ym = mes(h);
  const ini = ANO + '-01-01', antes = h < ini;
  const dia = antes ? 0 : Math.min(365, Math.round((new Date(h) - new Date(ini)) / 864e5) + 1);
  const faltam = antes ? Math.round((new Date(ini) - new Date(h)) / 864e5) : 0;
  const rm = rendaMes(ym), res = reserva(), ra = reservaAlvo();
  const ts = treinosSemana(), ta = +c.treinos_semana || 5;
  const pa = pesoAtual(), pm = +c.peso_meta || 0, pi = pesoInicio();
  const ms = mesesSeguidos(), mn = +c.meses_seguidos || 3;
  const okMeses = ms >= mn, okRes = ra > 0 && res >= ra;
  const abertas = D.metas.filter(g => !g.feito).slice(0, 3);
  return `
  <div class="hero">
    <div class="eyebrow">Kaique ${ANO}</div>
    <div class="frase">${esc(c.frase || 'Este é o ano de arriscar.')}</div>
    <div class="yr"><span>${antes ? `Faltam <b>${faltam} dia${faltam > 1 ? 's' : ''}</b> pra ${ANO}` : `Dia <b>${dia}</b> de 365`}</span><span>${pct(dia, 365)}% do ano</span></div>
    <div class="bar2"><i style="width:${pct(dia, 365)}%"></i></div>
  </div>
  <div class="quick">
    <button data-a="din"><b>R$</b>Dinheiro</button>
    <button data-a="treino"><b>+</b>Treinei</button>
    <button data-a="peso"><b>kg</b>Peso</button>
  </div>
  <div class="grid g2">
    <div class="card"><div class="lbl">Renda própria · ${MESl(ym)}</div><div class="val">${R(rm)}</div><div class="sub">meta ${R(meta())}</div><div class="bar2"><i style="width:${pct(rm, meta())}%"></i></div></div>
    <div class="card"><div class="lbl">Reserva</div><div class="val">${R(res)}</div><div class="sub">${ra ? 'alvo ' + R(ra) : 'defina suas despesas'}</div><div class="bar2"><i style="width:${pct(res, ra)}%"></i></div></div>
    <div class="card"><div class="lbl">Treinos da semana</div><div class="val">${ts}<small> / ${ta}</small></div><div class="sub">${semanasSeguidas()} semana(s) seguidas batendo</div><div class="bar2 amb"><i style="width:${pct(ts, ta)}%"></i></div></div>
    <div class="card"><div class="lbl">Peso</div><div class="val">${pa != null ? KG(pa) : '—'}</div><div class="sub">meta ${pm ? KG(pm) : '—'}${pi != null && pa != null ? ` · ${pa - pi >= 0 ? '+' : ''}${(pa - pi).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} kg` : ''}</div><div class="bar2 amb"><i style="width:${pi != null && pm ? pct(pa - pi, pm - pi) : 0}%"></i></div></div>
  </div>
  <div class="card sec">
    <div class="lbl">Plano de saída do CLT</div>
    <h3 style="margin-top:6px">${okMeses && okRes ? 'Você está pronto pra arriscar. 🔥' : 'Quando os dois estiverem verdes, é hora.'}</h3>
    <div class="chk">
      <div class="${okMeses ? 'ok' : ''}"><i>${okMeses ? '✓' : ''}</i><span>${mn} meses seguidos batendo a meta de renda<small>${ms} de ${mn} até agora</small></span></div>
      <div class="${okRes ? 'ok' : ''}"><i>${okRes ? '✓' : ''}</i><span>Reserva de ${c.meses_reserva || 6} meses guardada<small>${R(res)} de ${ra ? R(ra) : '—'}</small></span></div>
    </div>
  </div>
  <div class="card sec">
    <div style="display:flex;justify-content:space-between;align-items:center"><div class="lbl">Próximas metas</div><a data-go="metas" style="color:var(--g);font-size:13px;font-weight:600;cursor:pointer">Ver todas →</a></div>
    ${abertas.length ? abertas.map(goalHtml).join('') : '<div class="empty">Nenhuma meta aberta. Crie a primeira em Metas.</div>'}
  </div>`;
}

function dinheiro() {
  const ym = mes(hoje()), m = meta();
  const meses = Array.from({ length: 6 }, (_, i) => addM(ym, i - 5));
  const vals = meses.map(rendaMes); const mx = Math.max(m, ...vals, 1);
  const porFonte = {}; D.din.filter(x => x.tipo === 'renda' && mes(x.data) === ym).forEach(x => porFonte[x.fonte || 'Outro'] = (porFonte[x.fonte || 'Outro'] || 0) + +x.valor);
  const clt = porFonte['CLT'] || 0;
  return `
  <div class="head"><h2>Dinheiro</h2><p>Renda própria é tudo que entra fora do CLT.</p></div>
  <button class="btn" data-a="din">+ Lançar dinheiro</button>
  <div class="grid g2 sec">
    <div class="card"><div class="lbl">Renda própria · ${MESl(ym)}</div><div class="val">${R(rendaMes(ym))}</div><div class="sub">${m ? (rendaMes(ym) >= m ? 'meta batida ✓' : 'faltam ' + R(m - rendaMes(ym))) : ''}</div><div class="bar2"><i style="width:${pct(rendaMes(ym), m)}%"></i></div></div>
    <div class="card"><div class="lbl">Reserva</div><div class="val">${R(reserva())}</div><div class="sub">${reservaAlvo() ? pct(reserva(), reservaAlvo()) + '% do alvo de ' + R(reservaAlvo()) : ''}</div><div class="bar2"><i style="width:${pct(reserva(), reservaAlvo())}%"></i></div></div>
  </div>
  <div class="card sec"><div class="lbl">Renda própria · últimos 6 meses</div>
    <div class="chart">${meses.map((x, i) => `<div><em>${vals[i] ? R(vals[i]).replace('R$', '').trim() : ''}</em><span class="${m && vals[i] >= m ? 'hit' : ''}" style="height:${Math.max(2, vals[i] / mx * 100)}%"></span><small>${MESc(x)}</small></div>`).join('')}</div>
    <div class="sub" style="margin-top:8px">Verde = mês que bateu a meta de ${R(m)}.</div>
  </div>
  <div class="card sec"><div class="lbl">De onde veio · ${MESl(ym)}</div>
    <div class="list">${Object.keys(porFonte).length ? Object.entries(porFonte).sort((a, b) => b[1] - a[1]).map(([f, v]) => `<div class="row"><div class="t"><b>${esc(f)}</b>${f === 'CLT' ? '<small>não conta na renda própria</small>' : ''}</div><div class="v">${R(v)}</div></div>`).join('') : '<div class="empty">Nada lançado este mês.</div>'}</div>
    ${clt ? '' : ''}
  </div>
  <div class="card sec"><div class="lbl">Lançamentos</div>
    <div class="list">${D.din.length ? D.din.slice(0, 40).map(x => `<div class="row"><div class="t"><b>${esc(x.tipo === 'renda' ? (x.fonte || 'Renda') : TIPO_DIN[x.tipo])}</b><small>${BRd(x.data)}${x.nota ? ' · ' + esc(x.nota) : ''}</small></div><div class="v ${x.tipo === 'retirada' ? 'neg' : 'pos'}">${x.tipo === 'retirada' ? '−' : '+'}${R(x.valor)}</div><button class="x" data-del="eu_dinheiro:${x.id}" aria-label="Apagar">×</button></div>`).join('') : '<div class="empty">Nenhum lançamento ainda.</div>'}</div>
  </div>`;
}

function treino() {
  const h = hoje(), s = segunda(h), ta = +D.cfg.treinos_semana || 5;
  const dias = Array.from({ length: 7 }, (_, i) => addD(s, i));
  const feitos = new Set(D.tre.map(x => x.data));
  const nomes = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
  const ym = mes(h), noMes = new Set(D.tre.filter(x => mes(x.data) === ym).map(x => x.data)).size;
  return `
  <div class="head"><h2>Treino</h2><p>Força + luta, todo dia de treino. Meta: ${ta}x por semana.</p></div>
  <div class="grid g2"><button class="btn" data-a="treino">+ Treinei hoje</button><button class="btn o" data-a="peso">Registrar peso</button></div>
  <div class="card sec"><div class="lbl">Esta semana · ${treinosSemana()} de ${ta}</div>
    <div class="dots">${dias.map((d, i) => `<div class="${feitos.has(d) ? 'on' : ''} ${d === h ? 'today' : ''} ${d > h ? 'off' : ''}">${nomes[i]}</div>`).join('')}</div>
  </div>
  <div class="grid g2 sec">
    <div class="card"><div class="lbl">Dias treinados · ${MESl(ym)}</div><div class="val">${noMes}</div></div>
    <div class="card"><div class="lbl">Semanas seguidas</div><div class="val">${semanasSeguidas()}</div><div class="sub">batendo ${ta}x</div></div>
  </div>
  <div class="card sec"><div class="lbl">Peso</div>
    <div class="val">${pesoAtual() != null ? KG(pesoAtual()) : '—'} <small>meta ${D.cfg.peso_meta ? KG(D.cfg.peso_meta) : '—'}</small></div>
    ${spark()}
    <div class="list">${D.peso.slice(-6).reverse().map(x => `<div class="row"><div class="t"><b>${KG(x.kg)}</b><small>${BRd(x.data)}</small></div><button class="x" data-del="eu_peso:${x.id}" aria-label="Apagar">×</button></div>`).join('') || '<div class="empty">Registre seu peso toda semana.</div>'}</div>
  </div>
  <div class="card sec"><div class="lbl">Últimos treinos</div>
    <div class="list">${D.tre.length ? D.tre.slice(0, 30).map(x => `<div class="row"><div class="t"><b>${esc(x.tipo)}</b><small>${BRd(x.data)}${x.minutos ? ' · ' + x.minutos + ' min' : ''}${x.esforco ? ' · esforço ' + x.esforco + '/5' : ''}${x.nota ? ' · ' + esc(x.nota) : ''}</small></div><button class="x" data-del="eu_treinos:${x.id}" aria-label="Apagar">×</button></div>`).join('') : '<div class="empty">Nenhum treino registrado ainda.</div>'}</div>
  </div>`;
}
function spark() {
  const p = D.peso.slice(-20); if (p.length < 2) return '';
  const ks = p.map(x => +x.kg); const pm = +D.cfg.peso_meta || 0;
  const lo = Math.min(...ks, pm || Infinity) - 1, hi = Math.max(...ks, pm || -Infinity) + 1;
  const W = 600, H = 120, X = i => i / (p.length - 1) * W, Y = v => H - (v - lo) / (hi - lo) * H;
  const pts = ks.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${pm ? `<line x1="0" x2="${W}" y1="${Y(pm)}" y2="${Y(pm)}" stroke="#FFC23D" stroke-dasharray="6 6" stroke-width="2" vector-effect="non-scaling-stroke"/>` : ''}<polyline points="${pts}" fill="none" stroke="#2BFF7A" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg><div class="sub">Linha amarela = peso que você quer chegar.</div>`;
}

function goalHtml(g) {
  const p = progMeta(g), num = g.alvo != null && +g.alvo > 0;
  return `<div class="goal"><div class="top"><button class="tick ${g.feito ? 'on' : ''}" data-tick="${g.id}" aria-label="Concluir">${g.feito ? '✓' : ''}</button><b class="${g.feito ? 'done' : ''}" data-edit="${g.id}" style="cursor:pointer">${esc(g.titulo)}</b><span class="tag ${g.area}">${g.area}</span></div>
    ${num ? `<div class="sub" style="margin:8px 0 0 36px">${g.unidade === 'R$' ? R(g.atual) + ' de ' + R(g.alvo) : g.unidade === 'kg' ? (pesoAtual() != null ? KG(pesoAtual()) : '—') + ' → ' + KG(g.alvo) : (+g.atual || 0).toLocaleString('pt-BR') + ' de ' + (+g.alvo).toLocaleString('pt-BR') + (g.unidade ? ' ' + esc(g.unidade) : '')} · ${p}%${g.prazo ? ' · até ' + BRd(g.prazo) : ''}</div><div class="bar2" style="margin-left:36px"><i style="width:${p}%"></i></div>` : g.prazo ? `<div class="sub" style="margin:6px 0 0 36px">até ${BRd(g.prazo)}/${g.prazo.slice(2, 4)}</div>` : ''}
  </div>`;
}
function metas() {
  const areas = [['dinheiro', 'Dinheiro'], ['treino', 'Treino'], ['vida', 'Vida']];
  const feitas = D.metas.filter(g => g.feito).length;
  return `
  <div class="head"><h2>Metas de ${ANO}</h2><p>${feitas} de ${D.metas.length} concluídas. Toque no nome pra editar.</p></div>
  <button class="btn" data-a="meta">+ Nova meta</button>
  ${areas.map(([a, l]) => { const gs = D.metas.filter(g => g.area === a); return gs.length ? `<div class="card sec"><div class="lbl">${l}</div>${gs.map(goalHtml).join('')}</div>` : ''; }).join('')}
  ${D.metas.length ? '' : '<div class="empty">Nenhuma meta ainda.</div>'}`;
}

function semana() {
  const s = segunda(hoje()), f = addD(s, 6);
  const atual = D.sem.find(x => x.semana === s) || {};
  const rs = D.din.filter(x => x.tipo === 'renda' && x.fonte !== 'CLT' && x.data >= s && x.data <= f).reduce((a, x) => a + +x.valor, 0);
  return `
  <div class="head"><h2>Revisão da semana</h2><p>${BRd(s)} a ${BRd(f)}. Leva 2 minutos. Faça todo domingo.</p></div>
  <div class="grid g2">
    <div class="card"><div class="lbl">Renda própria</div><div class="val">${R(rs)}</div></div>
    <div class="card"><div class="lbl">Treinos</div><div class="val">${treinosSemana()}<small> / ${D.cfg.treinos_semana || 5}</small></div></div>
  </div>
  <form id="fsem" class="card form sec">
    <label class="f">Nota da semana (1 a 10)<input name="nota" type="number" min="1" max="10" value="${esc(atual.nota ?? '')}"></label>
    <label class="f">Maior vitória<textarea name="vitoria" placeholder="O que deu certo?">${esc(atual.vitoria)}</textarea></label>
    <label class="f">O que aprendi<textarea name="aprendi" placeholder="Erro, lição, insight…">${esc(atual.aprendi)}</textarea></label>
    <label class="f">Foco da próxima semana<textarea name="proxima" placeholder="1 a 3 coisas que vão mover o ponteiro">${esc(atual.proxima)}</textarea></label>
    <button class="btn" type="submit">Salvar revisão</button>
  </form>
  ${D.sem.filter(x => x.semana !== s).length ? `<div class="card sec"><div class="lbl">Semanas anteriores</div><div class="list">${D.sem.filter(x => x.semana !== s).map(x => `<div class="row"><div class="t"><b>Semana de ${BRd(x.semana)}${x.nota ? ' · nota ' + x.nota : ''}</b><small>${esc(x.vitoria || x.proxima || '')}</small></div></div>`).join('')}</div></div>` : ''}`;
}

/* ---------- formulários ---------- */
function abrir(html, onSubmit) {
  $('#sheet').innerHTML = html; $('#modal').classList.remove('hidden');
  const f = $('#sheet form'); if (f) f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('[type=submit]'); b.disabled = true; try { await onSubmit(new FormData(f)); fechar(); await recarregar(); } catch { b.disabled = false; } };
  $$('#sheet .seg').forEach(sg => sg.querySelectorAll('button').forEach(bt => bt.onclick = () => { sg.querySelectorAll('button').forEach(x => x.classList.remove('on')); bt.classList.add('on'); const inp = $('#sheet input[name="' + sg.dataset.name + '"]'); inp.value = bt.dataset.val; inp.dispatchEvent(new Event('change')); }));
  setTimeout(() => $('#sheet input:not([type=hidden])')?.focus(), 250);
}
function fechar() { $('#modal').classList.add('hidden'); }
$('#modal').onclick = e => { if (e.target.id === 'modal') fechar(); };
addEventListener('keydown', e => { if (e.key === 'Escape') fechar(); });
const seg = (name, list, sel) => `<div class="seg" data-name="${name}">${list.map(([v, l]) => `<button type="button" data-val="${esc(v)}" class="${v === sel ? 'on' : ''}">${esc(l)}</button>`).join('')}</div><input type="hidden" name="${name}" value="${esc(sel)}">`;

function formDin() {
  abrir(`<h2>Lançar dinheiro</h2><form class="form">
    ${seg('tipo', Object.entries(TIPO_DIN), 'renda')}
    <label class="f" id="lfonte">De onde veio<select name="fonte">${FONTES.map(f => `<option>${f}</option>`).join('')}</select></label>
    <div class="two"><label class="f">Valor (R$)<input name="valor" inputmode="decimal" required placeholder="0,00"></label><label class="f">Data<input name="data" type="date" value="${hoje()}" required></label></div>
    <label class="f">Nota (opcional)<input name="nota" maxlength="140" placeholder="ex.: venda do ebook pelo afiliado"></label>
    <button class="btn" type="submit">Salvar</button></form>`, async fd => {
    const valor = num(fd.get('valor')); if (!valor) { toast('Digite um valor.'); throw 0; }
    const tipo = fd.get('tipo');
    await q(sb.from('eu_dinheiro').insert({ tipo, fonte: tipo === 'renda' ? fd.get('fonte') : null, valor, data: fd.get('data'), nota: fd.get('nota') || null }));
    toast(tipo === 'renda' ? 'Boa! Dinheiro lançado 💸' : 'Reserva atualizada.');
  });
  const ti = $('#sheet input[name=tipo]'); ti.onchange = () => $('#lfonte').classList.toggle('hidden', ti.value !== 'renda');
}
function formTreino() {
  abrir(`<h2>Treinei</h2><form class="form">
    ${seg('tipo', TIPOS_TREINO.map(t => [t, t]), 'Força + luta')}
    <div class="two"><label class="f">Data<input name="data" type="date" value="${hoje()}" required></label><label class="f">Minutos (opcional)<input name="minutos" type="number" min="1" max="600" placeholder="60"></label></div>
    <label class="f">Esforço (opcional)</label>${seg('esforco', [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4'], ['5', '5']], '')}
    <label class="f">Nota (opcional)<input name="nota" maxlength="140" placeholder="ex.: 6 rounds de sombra + supino"></label>
    <button class="btn" type="submit">Salvar treino</button></form>`, async fd => {
    await q(sb.from('eu_treinos').insert({ tipo: fd.get('tipo'), data: fd.get('data'), minutos: +fd.get('minutos') || null, esforco: +fd.get('esforco') || null, nota: fd.get('nota') || null }));
    toast('Treino registrado. Disciplina 💪');
  });
}
function formPeso() {
  abrir(`<h2>Registrar peso</h2><form class="form">
    <div class="two"><label class="f">Peso (kg)<input name="kg" inputmode="decimal" required placeholder="${pesoAtual() ?? '58'}"></label><label class="f">Data<input name="data" type="date" value="${hoje()}" required></label></div>
    <div class="sub">Dica: se pese no mesmo dia da semana, de manhã, em jejum.</div>
    <button class="btn" type="submit">Salvar</button></form>`, async fd => {
    const kg = num(fd.get('kg')); if (kg < 30 || kg > 250) { toast('Peso inválido.'); throw 0; }
    await q(sb.from('eu_peso').upsert({ owner: SESS.user.id, kg, data: fd.get('data') }, { onConflict: 'owner,data' }));
    toast('Peso salvo.');
  });
}
function formMeta(g) {
  g = g || { area: 'dinheiro', titulo: '', alvo: '', atual: '', unidade: '', prazo: '' };
  abrir(`<h2>${g.id ? 'Editar meta' : 'Nova meta'}</h2><form class="form">
    ${seg('area', [['dinheiro', 'Dinheiro'], ['treino', 'Treino'], ['vida', 'Vida']], g.area)}
    <label class="f">Meta<input name="titulo" required maxlength="120" value="${esc(g.titulo)}" placeholder="ex.: Vender 100 ebooks"></label>
    <div class="two"><label class="f">Alvo (opcional)<input name="alvo" inputmode="decimal" value="${esc(g.alvo ?? '')}" placeholder="100"><small>Deixe vazio pra meta de marcar ✓</small></label><label class="f">Unidade<select name="unidade">${[['', '—'], ['R$', 'R$'], ['kg', 'kg (usa seu peso)'], ['vendas', 'vendas'], ['clientes', 'clientes'], ['vezes', 'vezes']].map(([v, l]) => `<option value="${v}"${v === (g.unidade || '') ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
    <div class="two"><label class="f">Onde estou hoje<input name="atual" inputmode="decimal" value="${esc(g.atual ?? '')}" placeholder="0"></label><label class="f">Prazo (opcional)<input name="prazo" type="date" value="${esc(g.prazo ?? '')}"></label></div>
    <button class="btn" type="submit">Salvar</button>
    ${g.id ? `<button class="btn del" type="button" id="delMeta">Apagar meta</button>` : ''}</form>`, async fd => {
    const row = { area: fd.get('area'), titulo: fd.get('titulo').trim(), alvo: fd.get('alvo') ? num(fd.get('alvo')) : null, atual: num(fd.get('atual')), unidade: fd.get('unidade') || null, prazo: fd.get('prazo') || null };
    if (g.id) await q(sb.from('eu_metas').update(row).eq('id', g.id)); else await q(sb.from('eu_metas').insert({ ...row, ordem: D.metas.length }));
    toast('Meta salva.');
  });
  if (g.id) $('#delMeta').onclick = async () => { if (!confirm('Apagar esta meta?')) return; await q(sb.from('eu_metas').delete().eq('id', g.id)); fechar(); toast('Meta apagada.'); recarregar(); };
}
function formAjustes() {
  const c = D.cfg;
  abrir(`<h2>Ajustes</h2><form class="form">
    <label class="f">Frase do ano<input name="frase" maxlength="120" value="${esc(c.frase)}"></label>
    <div class="two"><label class="f">Meta de renda própria/mês (R$)<input name="meta_renda" inputmode="decimal" value="${esc(c.meta_renda ?? '')}"></label><label class="f">Despesas essenciais/mês (R$)<input name="despesas_mes" inputmode="decimal" value="${esc(c.despesas_mes ?? '')}"></label></div>
    <div class="two"><label class="f">Meses de reserva<input name="meses_reserva" type="number" min="1" max="24" value="${esc(c.meses_reserva)}"></label><label class="f">Meses seguidos batendo a meta<input name="meses_seguidos" type="number" min="1" max="12" value="${esc(c.meses_seguidos)}"></label></div>
    <div class="two"><label class="f">Peso meta (kg)<input name="peso_meta" inputmode="decimal" value="${esc(c.peso_meta ?? '')}"></label><label class="f">Treinos por semana<input name="treinos_semana" type="number" min="1" max="7" value="${esc(c.treinos_semana)}"></label></div>
    <button class="btn" type="submit">Salvar ajustes</button>
    <button class="btn o" type="button" id="bSair">Sair da conta</button></form>`, async fd => {
    await q(sb.from('eu_config').update({ frase: fd.get('frase'), meta_renda: num(fd.get('meta_renda')) || null, despesas_mes: num(fd.get('despesas_mes')) || null, meses_reserva: +fd.get('meses_reserva') || 6, meses_seguidos: +fd.get('meses_seguidos') || 3, peso_meta: num(fd.get('peso_meta')) || null, treinos_semana: +fd.get('treinos_semana') || 5, atualizado_em: new Date().toISOString() }).eq('owner', SESS.user.id));
    toast('Ajustes salvos.');
  });
  $('#bSair').onclick = async () => { await sb.auth.signOut(); location.reload(); };
}
$('#bAjustes').onclick = formAjustes;

function ligar() {
  $$('[data-a]').forEach(b => b.onclick = () => ({ din: formDin, treino: formTreino, peso: formPeso, meta: () => formMeta() })[b.dataset.a]());
  $$('[data-go]').forEach(b => b.onclick = () => ir(b.dataset.go));
  $$('[data-del]').forEach(b => b.onclick = async () => { if (!confirm('Apagar este registro?')) return; const [t, id] = b.dataset.del.split(':'); await q(sb.from(t).delete().eq('id', id)); toast('Apagado.'); recarregar(); });
  $$('[data-tick]').forEach(b => b.onclick = async () => { const g = D.metas.find(x => x.id === b.dataset.tick); await q(sb.from('eu_metas').update({ feito: !g.feito }).eq('id', g.id)); if (!g.feito) toast('Meta concluída! 🏆'); recarregar(); });
  $$('[data-edit]').forEach(b => b.onclick = () => formMeta(D.metas.find(x => x.id === b.dataset.edit)));
  const fs = $('#fsem'); if (fs) fs.onsubmit = async e => { e.preventDefault(); const fd = new FormData(fs); await q(sb.from('eu_semanas').upsert({ owner: SESS.user.id, semana: segunda(hoje()), nota: +fd.get('nota') || null, vitoria: fd.get('vitoria') || null, aprendi: fd.get('aprendi') || null, proxima: fd.get('proxima') || null, atualizado_em: new Date().toISOString() }, { onConflict: 'owner,semana' })); toast('Revisão salva ✓'); recarregar(); };
}
async function recarregar() { await carregar(); render(); }

/* ---------- primeiro acesso ---------- */
$('#sform').onsubmit = async e => {
  e.preventDefault(); const fd = new FormData(e.target); const b = e.target.querySelector('button'); b.disabled = true;
  try {
    const pm = num(fd.get('peso_meta')), peso = num(fd.get('peso')), ts = +fd.get('treinos_semana') || 5;
    await q(sb.from('eu_config').insert({ owner: SESS.user.id, frase: fd.get('frase'), meta_renda: num(fd.get('meta_renda')) || null, despesas_mes: num(fd.get('despesas_mes')) || null, meses_reserva: +fd.get('meses_reserva') || 6, meses_seguidos: +fd.get('meses_seguidos') || 3, peso_meta: pm || null, treinos_semana: ts }));
    if (peso) await q(sb.from('eu_peso').upsert({ owner: SESS.user.id, kg: peso, data: hoje() }, { onConflict: 'owner,data' }));
    await q(sb.from('eu_metas').insert([
      { area: 'dinheiro', titulo: 'Sair do CLT com segurança', prazo: ANO + '-12-31', ordem: 0 },
      { area: 'dinheiro', titulo: 'Bater a meta de renda própria todo mês', ordem: 1 },
      { area: 'treino', titulo: `Chegar a ${pm.toLocaleString('pt-BR')} kg`, alvo: pm || null, unidade: 'kg', prazo: ANO + '-12-31', ordem: 2 },
      { area: 'treino', titulo: `Treinar ${ts}x por semana o ano todo`, ordem: 3 },
    ]));
    await carregar(); $('#setup').classList.add('hidden'); $('#app').classList.remove('hidden'); ir('inicio');
  } catch { b.disabled = false; }
};

/* ---------- login ---------- */
let SESS = null, iniciou = false;
$('#gform').onsubmit = async e => {
  e.preventDefault(); const m = $('#gmsg'); m.className = 'gmsg'; m.textContent = 'Entrando…';
  const { error } = await sb.auth.signInWithPassword({ email: $('#gemail').value.trim(), password: $('#gsenha').value });
  if (error) { m.className = 'gmsg err'; m.textContent = traduz(error.message); }
};
async function entrou(session) {
  SESS = session; $('#load').classList.add('hidden');
  if (!session) { $('#gate').classList.remove('hidden'); $('#app').classList.add('hidden'); $('#setup').classList.add('hidden'); iniciou = false; return; }
  if (iniciou) return; iniciou = true;
  $('#gate').classList.add('hidden');
  try { await carregar(); } catch { iniciou = false; return; }
  if (!D.cfg) { $('#setup').classList.remove('hidden'); return; }
  $('#app').classList.remove('hidden'); ir('inicio');
}
sb.auth.onAuthStateChange((ev, s) => setTimeout(() => entrou(s), 0));
})();
