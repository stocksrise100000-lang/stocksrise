const last = a => a[a.length - 1];
const getStock = (ds, g) => ds.stocks.find(s => s.code === g.stockCode) || ds.stocks[0];
const kpiHTML = kpis => `<div class="kpi-row">${kpis.map(k => `<div class="kpi-box"><div class="kpi-label">${k.label}</div><div class="kpi-val ${k.cls || ''}">${k.value}</div></div>`).join('')}</div><div class="chart-wrap"><canvas></canvas></div>`;
const baseOpt = (suf = '') => ({
  responsive: true, maintainAspectRatio: false,
  plugins: { legend: { labels: { color: '#e2e8f0', boxWidth: 12 } } },
  scales: {
    x: { ticks: { color: '#94a3b8' }, grid: { color: '#334155' } },
    y: { ticks: { color: '#94a3b8', callback: v => v + suf }, grid: { color: '#334155' } }
  }
});

export const volatilityRankModel = {
  id: 'vol_rank', name: '6. 產業漲跌與波動排行',
  paramSchema: [
    { key: 'topN', label: '顯示檔數', type: 'range', min: 3, max: 15, step: 1, default: 10, unit: '檔' },
    { key: 'sortBy', label: '排序指標', type: 'select', default: 'chgAsc', options: [
      { value: 'chgAsc', label: '區間跌幅最深' }, { value: 'chgDesc', label: '區間漲幅最高' }, { value: 'volDesc', label: '年化波動率最高' }
    ]}
  ],
  compute(ds, g, p) {
    const list = g.sectorFilter === 'ALL' ? ds.stocks : ds.stocks.filter(s => s.sector === g.sectorFilter);
    const rows = list.map(s => {
      const chg = Number(((last(s.prices) / s.prices[0] - 1) * 100).toFixed(2));
      const rets = s.prices.slice(1).map((v, i) => v / s.prices[i] - 1);
      const m = rets.reduce((a, b) => a + b, 0) / rets.length;
      const vol = Number((Math.sqrt((rets.reduce((a, b) => a + (b - m) ** 2, 0) / Math.max(1, rets.length - 1)) * 252) * 100).toFixed(1));
      return { code: s.code, name: s.name, sector: s.sector, chg, vol };
    });
    if (p.sortBy === 'chgAsc') rows.sort((a, b) => a.chg - b.chg);
    else if (p.sortBy === 'chgDesc') rows.sort((a, b) => b.chg - a.chg);
    else rows.sort((a, b) => b.vol - a.vol);
    const top = rows.slice(0, p.topN);
    const avg = Number((rows.reduce((a, b) => a + b.chg, 0) / rows.length).toFixed(2));
    return {
      title: `產業排行 (${g.sectorFilter === 'ALL' ? '全市場' : g.sectorFilter})`, top, p,
      kpis: [
        { label: '篩選檔數', value: `${rows.length} 檔` },
        { label: '等權平均漲跌', value: `${avg > 0 ? '+' : ''}${avg}%`, cls: avg >= 0 ? 'up' : 'down' },
        { label: '榜首標的', value: top[0]?.name || '-' }
      ],
      tableHeaders: ['代號', '名稱', '產業', '漲跌%', '年化波動%'],
      tableRows: top.map(r => [r.code, r.name, r.sector, r.chg + '%', r.vol + '%'])
    };
  },
  render(el, r) {
    el.innerHTML = kpiHTML(r.kpis);
    const opt = baseOpt('%'); opt.plugins.legend.display = false;
    return new Chart(el.querySelector('canvas'), {
      type: 'bar',
      data: { labels: r.top.map(x => x.name), datasets: [{
        data: r.top.map(x => r.p.sortBy === 'volDesc' ? x.vol : x.chg),
        backgroundColor: r.top.map(x => r.p.sortBy === 'volDesc' ? '#38bdf8' : (x.chg >= 0 ? '#ef4444' : '#22c55e'))
      }]},
      options: opt
    });
  }
};

export const betaModel = {
  id: 'beta', name: '7. 大盤連動性 (Beta/R²)',
  paramSchema: [
    { key: 'lookback', label: '觀察交易日數', type: 'range', min: 15, max: 60, step: 5, default: 30, unit: '日' }
  ],
  compute(ds, g, p) {
    const s = getStock(ds, g);
    const n = Math.min(p.lookback, s.prices.length - 1);
    const sp = s.prices.slice(-(n + 1)), mp = ds.taiex.slice(-(n + 1));
    const sr = sp.slice(1).map((v, i) => (v / sp[i] - 1) * 100);
    const mr = mp.slice(1).map((v, i) => (v / mp[i] - 1) * 100);
    const mS = sr.reduce((a, b) => a + b, 0) / sr.length, mM = mr.reduce((a, b) => a + b, 0) / mr.length;
    let cov = 0, vM = 0, vS = 0;
    for (let i = 0; i < sr.length; i++) { cov += (mr[i] - mM) * (sr[i] - mS); vM += (mr[i] - mM) ** 2; vS += (sr[i] - mS) ** 2; }
    const beta = vM ? Number((cov / vM).toFixed(2)) : 0;
    const corr = (vM && vS) ? Number((cov / Math.sqrt(vM * vS)).toFixed(2)) : 0;
    const r2 = Number((corr * corr * 100).toFixed(1));
    return {
      title: `${s.code} ${s.name} vs 大盤日報酬 (近${n}日)`,
      pts: mr.map((x, i) => ({ x: Number(x.toFixed(2)), y: Number(sr[i].toFixed(2)) })),
      kpis: [{ label: 'Beta 係數', value: beta }, { label: '相關係數 r', value: corr }, { label: '解釋力 R²', value: `${r2}%` }],
      tableHeaders: ['指標', '數值'], tableRows: [['Beta', beta], ['相關係數 r', corr], ['R²', r2 + '%']]
    };
  },
  render(el, r) {
    el.innerHTML = kpiHTML(r.kpis);
    return new Chart(el.querySelector('canvas'), {
      type: 'scatter',
      data: { datasets: [{ label: '日報酬散點 (X:大盤%, Y:個股%)', data: r.pts, backgroundColor: '#38bdf8', pointRadius: 4 }] },
      options: baseOpt('%')
    });
  }
};

export const sectorAllocModel = {
  id: 'sector_alloc', name: '8. 產業結構集中度 (HHI)',
  paramSchema: [
    { key: 'metric', label: '統計口徑', type: 'select', default: 'count', options: [
      { value: 'count', label: '成分股檔數佔比' }, { value: 'mcap', label: '市值權重佔比 (若有市值)' }
    ]}
  ],
  compute(ds, g, p) {
    const useMcap = p.metric === 'mcap' && ds.stocks.some(s => s.mcap);
    const map = {}; let total = 0;
    ds.stocks.forEach(s => { const w = useMcap ? (s.mcap || 1) : 1; total += w; map[s.sector] = (map[s.sector] || 0) + w; });
    const labels = Object.keys(map);
    const vals = labels.map(k => Number(((map[k] / total) * 100).toFixed(1)));
    const hhi = Math.round(labels.reduce((a, k) => a + ((map[k] / total) ** 2) * 10000, 0));
    return {
      title: `產業結構 (${useMcap ? '市值權重' : '檔數佔比'})`, labels, vals,
      kpis: [{ label: '最大產業', value: labels[vals.indexOf(Math.max(...vals))] }, { label: '產業 HHI', value: hhi }, { label: '總檔數', value: `${ds.stocks.length} 檔` }],
      tableHeaders: ['產業', '佔比%'], tableRows: labels.map((l, i) => [l, vals[i] + '%'])
    };
  },
  render(el, r) {
    el.innerHTML = kpiHTML(r.kpis);
    return new Chart(el.querySelector('canvas'), {
      type: 'doughnut',
      data: { labels: r.labels, datasets: [{ data: r.vals, backgroundColor: ['#ef4444','#38bdf8','#f59e0b','#22c55e','#a855f7','#ec4899','#94a3b8'], borderColor: '#1e293b' }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'right', labels: { color: '#e2e8f0', boxWidth: 12 } } } }
    });
  }
};

export const tailRiskModel = {
  id: 'tail_risk', name: '9. 左尾風險 (VaR/CVaR)',
  paramSchema: [
    { key: 'conf', label: '信賴水準', type: 'select', default: '95', options: [{ value: '90', label: '90%' }, { value: '95', label: '95%' }] },
    { key: 'bins', label: '直方圖分組', type: 'range', min: 6, max: 14, step: 2, default: 10, unit: '組' }
  ],
  compute(ds, g, p) {
    const s = getStock(ds, g);
    const rets = s.prices.slice(1).map((v, i) => (v / s.prices[i] - 1) * 100);
    const sorted = [...rets].sort((a, b) => a - b);
    const idx = Math.max(0, Math.floor((1 - Number(p.conf) / 100) * sorted.length));
    const varV = Number(sorted[idx].toFixed(2));
    const tail = sorted.slice(0, idx + 1);
    const cvarV = Number((tail.reduce((a, b) => a + b, 0) / tail.length).toFixed(2));
    const minR = sorted[0], maxR = last(sorted), step = (maxR - minR) / p.bins || 1;
    const counts = Array(p.bins).fill(0), labels = [];
    for (let b = 0; b < p.bins; b++) {
      const lo = minR + b * step, hi = lo + step;
      labels.push(`${lo.toFixed(1)}%`);
      rets.forEach(r => { if ((r >= lo && r < hi) || (b === p.bins - 1 && r === maxR)) counts[b]++; });
    }
    return {
      title: `${s.code} ${s.name} 日報酬與 ${p.conf}% VaR`, labels, counts, varV,
      kpis: [
        { label: `${p.conf}% VaR`, value: `${varV}%`, cls: 'down' },
        { label: `${p.conf}% CVaR`, value: `${cvarV}%`, cls: 'down' },
        { label: '單日最差', value: `${sorted[0].toFixed(2)}%`, cls: 'down' }
      ],
      tableHeaders: ['風險指標', '數值'],
      tableRows: [[`${p.conf}% VaR`, varV + '%'], [`${p.conf}% CVaR`, cvarV + '%'], ['單日最大漲幅', last(sorted).toFixed(2) + '%'], ['單日最大跌幅', sorted[0].toFixed(2) + '%']]
    };
  },
  render(el, r) {
    el.innerHTML = kpiHTML(r.kpis);
    const opt = baseOpt(); opt.plugins.legend.display = false;
    return new Chart(el.querySelector('canvas'), {
      type: 'bar',
      data: { labels: r.labels, datasets: [{ data: r.counts, backgroundColor: r.labels.map(l => parseFloat(l) <= r.varV ? '#22c55e' : '#38bdf8') }] },
      options: opt
    });
  }
};

export const stressSimModel = {
  id: 'stress', name: '10. 壓力測試與解套試算',
  paramSchema: [
    { key: 'shock', label: '額外壓力衝擊', type: 'range', min: -40, max: -5, step: 5, default: -20, unit: '%' },
    { key: 'ret', label: '預期修復年化報酬', type: 'range', min: 5, max: 25, step: 5, default: 15, unit: '%' }
  ],
  compute(ds, g, p) {
    const s = getStock(ds, g), peak = Math.max(...s.prices), cur = last(s.prices);
    const sp = Number((cur * (1 + p.shock / 100)).toFixed(2));
    const dd = Number(((sp / peak - 1) * 100).toFixed(1));
    const gain = Number(((peak / sp - 1) * 100).toFixed(1));
    const yrs = Number((Math.log(peak / sp) / Math.log(1 + p.ret / 100)).toFixed(2));
    const steps = [-10, -20, -30, -40, -50, -60];
    const curve = steps.map(d => Number(((1 / (1 + d / 100) - 1) * 100).toFixed(1)));
    return {
      title: `${s.code} ${s.name} 壓力測試 (${p.shock}%)`, steps, curve,
      kpis: [
        { label: '衝擊預估價', value: sp },
        { label: '累計回撤', value: `${dd}%`, cls: 'down' },
        { label: '回本需漲幅', value: `+${gain}%`, cls: 'up' },
        { label: `修復年數(${p.ret}%)`, value: `${yrs} 年` }
      ],
      tableHeaders: ['回撤', '回本需漲幅', `年化${p.ret}%年數`],
      tableRows: steps.map((d, i) => [d + '%', '+' + curve[i] + '%', (Math.log(1 / (1 + d / 100)) / Math.log(1 + p.ret / 100)).toFixed(2) + ' 年'])
    };
  },
  render(el, r) {
    el.innerHTML = kpiHTML(r.kpis);
    return new Chart(el.querySelector('canvas'), {
      type: 'line',
      data: { labels: r.steps.map(x => `跌${x}%`), datasets: [{ label: '回本所需漲幅%', data: r.curve, borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.15)', fill: true, tension: 0.3 }] },
      options: baseOpt('%')
    });
  }
};
