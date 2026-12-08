const last = a => a[a.length - 1];
const getStock = (ds, g) => ds.stocks.find(s => s.code === g.stockCode) || ds.stocks[0];
const kpiHTML = kpis => `<div class="kpi-row">${kpis.map(k => `<div class="kpi-box"><div class="kpi-label">${k.label}</div><div class="kpi-val ${k.cls || ''}">${k.value}</div></div>`).join('')}</div><div class="chart-wrap"><canvas></canvas></div>`;
const baseOpt = (suf = '') => ({
  responsive: true, maintainAspectRatio: false,
  plugins: { legend: { labels: { color: '#e2e8f0', boxWidth: 12 } } },
  scales: {
    x: { ticks: { color: '#94a3b8', maxTicksLimit: 7 }, grid: { color: '#334155' } },
    y: { ticks: { color: '#94a3b8', callback: v => v + suf }, grid: { color: '#334155' } }
  }
});

export const drawdownModel = {
  id: 'drawdown', name: '1. 高點回撤對比',
  paramSchema: [
    { key: 'alertThreshold', label: '警戒回撤線', type: 'range', min: -50, max: -5, step: 5, default: -20, unit: '%' }
  ],
  compute(ds, g, p) {
    const s = getStock(ds, g);
    const calcDD = a => { let pk = a[0]; return a.map(v => { if (v > pk) pk = v; return Number(((v / pk - 1) * 100).toFixed(2)); }); };
    const sDD = calcDD(s.prices), mDD = calcDD(ds.taiex);
    const mdd = Math.min(...sDD), curDD = last(sDD);
    const req = Number(((1 / (1 + mdd / 100) - 1) * 100).toFixed(1));
    return {
      title: `${s.code} ${s.name} 高點回撤`, dates: ds.dates, s, sDD, mDD, p,
      kpis: [
        { label: '最新收盤', value: last(s.prices) },
        { label: '最大回撤(MDD)', value: `${mdd}%`, cls: 'down' },
        { label: '解套需漲幅', value: `+${req}%`, cls: 'up' },
        { label: '警戒狀態', value: curDD <= p.alertThreshold ? '已觸發' : '正常', cls: curDD <= p.alertThreshold ? 'down' : '' }
      ],
      tableHeaders: ['日期', '收盤', '個股回撤%', '大盤回撤%'],
      tableRows: ds.dates.slice(-6).map((d, i) => { const k = ds.dates.length - 6 + i; return [d, s.prices[k], sDD[k] + '%', mDD[k] + '%']; })
    };
  },
  render(el, r) {
    el.innerHTML = kpiHTML(r.kpis);
    return new Chart(el.querySelector('canvas'), {
      type: 'line',
      data: { labels: r.dates, datasets: [
        { label: `${r.s.name}回撤%`, data: r.sDD, borderColor: '#ef4444', backgroundColor: 'rgba(239,68,68,0.12)', fill: true, tension: 0.2 },
        { label: '大盤回撤%', data: r.mDD, borderColor: '#38bdf8', borderDash: [4, 4], tension: 0.2 },
        { label: `警戒(${r.p.alertThreshold}%)`, data: r.dates.map(() => r.p.alertThreshold), borderColor: '#f59e0b', pointRadius: 0, borderDash: [6, 3] }
      ]},
      options: baseOpt('%')
    });
  }
};

export const maTrendModel = {
  id: 'ma_trend', name: '2. 雙均線趨勢',
  paramSchema: [
    { key: 'shortWin', label: '短均線 (MA)', type: 'range', min: 3, max: 15, step: 1, default: 5, unit: '日' },
    { key: 'longWin', label: '長均線 (MA)', type: 'range', min: 10, max: 30, step: 1, default: 20, unit: '日' }
  ],
  compute(ds, g, p) {
    const s = getStock(ds, g);
    const ma = (a, w) => a.map((_, i) => i < w - 1 ? null : Number((a.slice(i - w + 1, i + 1).reduce((x, y) => x + y, 0) / w).toFixed(2)));
    const sMA = ma(s.prices, p.shortWin), lMA = ma(s.prices, p.longWin);
    const cur = last(s.prices), ls = last(sMA), ll = last(lMA);
    const bias = ll ? Number((((cur - ll) / ll) * 100).toFixed(2)) : 0;
    return {
      title: `${s.code} ${s.name} 均線 (MA${p.shortWin}/MA${p.longWin})`, dates: ds.dates, s, sMA, lMA, p,
      kpis: [
        { label: `MA${p.shortWin}`, value: ls ?? '-' },
        { label: `MA${p.longWin}`, value: ll ?? '-' },
        { label: '格局', value: (ls && ll && ls >= ll) ? '多頭排列' : '空頭排列', cls: (ls && ll && ls >= ll) ? 'up' : 'down' },
        { label: '長均乖離', value: `${bias > 0 ? '+' : ''}${bias}%`, cls: bias >= 0 ? 'up' : 'down' }
      ],
      tableHeaders: ['日期', '收盤', `MA${p.shortWin}`, `MA${p.longWin}`],
      tableRows: ds.dates.slice(-6).map((d, i) => { const k = ds.dates.length - 6 + i; return [d, s.prices[k], sMA[k] ?? '-', lMA[k] ?? '-']; })
    };
  },
  render(el, r) {
    el.innerHTML = kpiHTML(r.kpis);
    return new Chart(el.querySelector('canvas'), {
      type: 'line',
      data: { labels: r.dates, datasets: [
        { label: '收盤', data: r.s.prices, borderColor: '#f8fafc', borderWidth: 2, pointRadius: 0 },
        { label: `MA${r.p.shortWin}`, data: r.sMA, borderColor: '#ef4444', pointRadius: 0 },
        { label: `MA${r.p.longWin}`, data: r.lMA, borderColor: '#22c55e', pointRadius: 0 }
      ]},
      options: baseOpt()
    });
  }
};

export const rsiModel = {
  id: 'rsi', name: '3. RSI 強弱動能',
  paramSchema: [
    { key: 'period', label: 'RSI 週期', type: 'range', min: 5, max: 14, step: 1, default: 6, unit: '日' },
    { key: 'ob', label: '超買線', type: 'range', min: 65, max: 85, step: 5, default: 70, unit: '' },
    { key: 'os', label: '超賣線', type: 'range', min: 15, max: 35, step: 5, default: 30, unit: '' }
  ],
  compute(ds, g, p) {
    const s = getStock(ds, g);
    const rsi = s.prices.map((_, i) => {
      if (i < p.period) return null;
      let gain = 0, loss = 0;
      for (let j = i - p.period + 1; j <= i; j++) {
        const d = s.prices[j] - s.prices[j - 1];
        if (d > 0) gain += d; else loss -= d;
      }
      return loss === 0 ? 100 : Number((100 - 100 / (1 + gain / loss)).toFixed(1));
    });
    const cur = last(rsi) ?? 50;
    return {
      title: `${s.code} ${s.name} RSI(${p.period})`, dates: ds.dates, rsi, p,
      kpis: [
        { label: '最新 RSI', value: cur, cls: cur >= 50 ? 'up' : 'down' },
        { label: '區間判讀', value: cur >= p.ob ? '超買' : (cur <= p.os ? '超賣' : '中性') },
        { label: '高 / 低', value: `${Math.max(...rsi.filter(v => v !== null))} / ${Math.min(...rsi.filter(v => v !== null))}` }
      ],
      tableHeaders: ['日期', '收盤', `RSI(${p.period})`],
      tableRows: ds.dates.slice(-6).map((d, i) => { const k = ds.dates.length - 6 + i; return [d, s.prices[k], rsi[k] ?? '-']; })
    };
  },
  render(el, r) {
    el.innerHTML = kpiHTML(r.kpis);
    const opt = baseOpt(); opt.scales.y.min = 0; opt.scales.y.max = 100;
    return new Chart(el.querySelector('canvas'), {
      type: 'line',
      data: { labels: r.dates, datasets: [
        { label: `RSI(${r.p.period})`, data: r.rsi, borderColor: '#a855f7', backgroundColor: 'rgba(168,85,247,0.12)', fill: true, pointRadius: 0 },
        { label: `超買(${r.p.ob})`, data: r.dates.map(() => r.p.ob), borderColor: '#ef4444', borderDash: [4, 4], pointRadius: 0 },
        { label: `超賣(${r.p.os})`, data: r.dates.map(() => r.p.os), borderColor: '#22c55e', borderDash: [4, 4], pointRadius: 0 }
      ]},
      options: opt
    });
  }
};

export const bollingerModel = {
  id: 'bollinger', name: '4. 布林通道區間',
  paramSchema: [
    { key: 'win', label: '中軌週期', type: 'range', min: 5, max: 20, step: 1, default: 10, unit: '日' },
    { key: 'k', label: '標準差倍數', type: 'range', min: 1.5, max: 3.0, step: 0.5, default: 2.0, unit: 'σ' }
  ],
  compute(ds, g, p) {
    const s = getStock(ds, g);
    const mid = [], up = [], lo = [];
    s.prices.forEach((_, i) => {
      if (i < p.win - 1) { mid.push(null); up.push(null); lo.push(null); return; }
      const sl = s.prices.slice(i - p.win + 1, i + 1);
      const m = sl.reduce((a, b) => a + b, 0) / p.win;
      const sd = Math.sqrt(sl.reduce((a, b) => a + (b - m) ** 2, 0) / p.win);
      mid.push(Number(m.toFixed(2))); up.push(Number((m + p.k * sd).toFixed(2))); lo.push(Number((m - p.k * sd).toFixed(2)));
    });
    const cur = last(s.prices), u = last(up), l = last(lo), m = last(mid);
    const pctB = (u && l && u !== l) ? Number((((cur - l) / (u - l)) * 100).toFixed(1)) : 50;
    return {
      title: `${s.code} ${s.name} 布林通道 (${p.win}日/${p.k}σ)`, dates: ds.dates, s, mid, up, lo,
      kpis: [
        { label: '上軌 / 下軌', value: `${u ?? '-'} / ${l ?? '-'}` },
        { label: '通道寬度', value: m ? `${(((u - l) / m) * 100).toFixed(1)}%` : '-' },
        { label: '%B 位置', value: `${pctB}%`, cls: pctB >= 50 ? 'up' : 'down' }
      ],
      tableHeaders: ['日期', '收盤', '上軌', '中軌', '下軌'],
      tableRows: ds.dates.slice(-6).map((d, i) => { const k = ds.dates.length - 6 + i; return [d, s.prices[k], up[k] ?? '-', mid[k] ?? '-', lo[k] ?? '-']; })
    };
  },
  render(el, r) {
    el.innerHTML = kpiHTML(r.kpis);
    return new Chart(el.querySelector('canvas'), {
      type: 'line',
      data: { labels: r.dates, datasets: [
        { label: '收盤', data: r.s.prices, borderColor: '#f8fafc', borderWidth: 2, pointRadius: 0 },
        { label: '上軌', data: r.up, borderColor: '#ef4444', borderDash: [3, 3], pointRadius: 0 },
        { label: '中軌', data: r.mid, borderColor: '#38bdf8', pointRadius: 0 },
        { label: '下軌', data: r.lo, borderColor: '#22c55e', borderDash: [3, 3], pointRadius: 0 }
      ]},
      options: baseOpt()
    });
  }
};

export const macdModel = {
  id: 'macd', name: '5. MACD 趨勢柱狀',
  paramSchema: [
    { key: 'fast', label: '快線 EMA', type: 'range', min: 4, max: 12, step: 1, default: 6, unit: '日' },
    { key: 'slow', label: '慢線 EMA', type: 'range', min: 12, max: 26, step: 1, default: 13, unit: '日' },
    { key: 'sig', label: '訊號 EMA', type: 'range', min: 3, max: 9, step: 1, default: 5, unit: '日' }
  ],
  compute(ds, g, p) {
    const s = getStock(ds, g);
    const ema = (a, n) => { const k = 2 / (n + 1), o = [a[0]]; for (let i = 1; i < a.length; i++) o.push(a[i] * k + o[i - 1] * (1 - k)); return o; };
    const dif = ema(s.prices, p.fast).map((v, i) => Number((v - ema(s.prices, p.slow)[i]).toFixed(2)));
    const dem = ema(dif, p.sig).map(v => Number(v.toFixed(2)));
    const osc = dif.map((v, i) => Number((v - dem[i]).toFixed(2)));
    return {
      title: `${s.code} ${s.name} MACD (${p.fast},${p.slow},${p.sig})`, dates: ds.dates, dif, dem, osc,
      kpis: [
        { label: '最新 DIF', value: last(dif), cls: last(dif) >= 0 ? 'up' : 'down' },
        { label: '最新 DEM', value: last(dem) },
        { label: '最新 OSC', value: last(osc), cls: last(osc) >= 0 ? 'up' : 'down' }
      ],
      tableHeaders: ['日期', 'DIF', 'DEM', 'OSC'],
      tableRows: ds.dates.slice(-6).map((d, i) => { const k = ds.dates.length - 6 + i; return [d, dif[k], dem[k], osc[k]]; })
    };
  },
  render(el, r) {
    el.innerHTML = kpiHTML(r.kpis);
    return new Chart(el.querySelector('canvas'), {
      type: 'bar',
      data: { labels: r.dates, datasets: [
        { type: 'bar', label: 'OSC', data: r.osc, backgroundColor: r.osc.map(v => v >= 0 ? 'rgba(239,68,68,0.75)' : 'rgba(34,197,94,0.75)') },
        { type: 'line', label: 'DIF', data: r.dif, borderColor: '#38bdf8', pointRadius: 0 },
        { type: 'line', label: 'DEM', data: r.dem, borderColor: '#f59e0b', pointRadius: 0 }
      ]},
      options: baseOpt()
    });
  }
};
