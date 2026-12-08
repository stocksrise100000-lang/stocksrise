import { store } from './store.js';

export class UnifiedParamModule {
  constructor(containerEl, panelRegistry) {
    this.containerEl = containerEl;
    this.registry = panelRegistry;
    this.expandedAll = false;
  }

  render() {
    const { dataset, globalParams, panelModels, panelParams } = store.state;
    if (!dataset) return;
    const sectors = ['ALL', ...new Set(dataset.stocks.map(s => s.sector))];

    this.containerEl.innerHTML = `
      <div class="param-header">
        <h2 style="font-size:0.96rem;">統一參數控制中心 (10面板)</h2>
        <button class="sm" id="btn-toggle-all">${this.expandedAll ? '全部收合' : '全部展開'}</button>
      </div>
      <div class="param-group">
        <div style="font-size:0.8rem;font-weight:700;color:var(--accent);margin-bottom:8px;">全域共用參數 (ALL)</div>
        <div class="param-field">
          <label><span>目標個股</span><strong>${globalParams.stockCode}</strong></label>
          <select id="global-stock">
            ${dataset.stocks.map(s => `<option value="${s.code}" ${s.code === globalParams.stockCode ? 'selected' : ''}>${s.code} ${s.name} (${s.sector})</option>`).join('')}
          </select>
        </div>
        <div class="param-field">
          <label><span>產業篩選</span></label>
          <select id="global-sector">
            ${sectors.map(sec => `<option value="${sec}" ${sec === globalParams.sectorFilter ? 'selected' : ''}>${sec === 'ALL' ? '全部產業' : sec}</option>`).join('')}
          </select>
        </div>
      </div>
      ${this.registry.getPanelConfigs().map((p, idx) => {
        const m = this.registry.getModel(panelModels[p.id]);
        const vals = panelParams[p.id] || {};
        return `
          <details class="param-group" ${this.expandedAll || idx < 2 ? 'open' : ''}>
            <summary><span>${p.shortTitle}</span><span class="model-tag">${m.name}</span></summary>
            <div class="param-body">${m.paramSchema.map(f => this.renderField(p.id, f, vals[f.key])).join('')}</div>
          </details>`;
      }).join('')}
    `;
    this.bindEvents();
  }

  renderField(pid, f, val) {
    const v = val !== undefined ? val : f.default;
    const id = `p-${pid}-${f.key}`;
    if (f.type === 'range') {
      return `<div class="param-field"><label><span>${f.label}</span><strong id="v-${id}">${v}${f.unit || ''}</strong></label><input type="range" id="${id}" data-pid="${pid}" data-key="${f.key}" data-unit="${f.unit || ''}" min="${f.min}" max="${f.max}" step="${f.step || 1}" value="${v}"></div>`;
    }
    if (f.type === 'select') {
      return `<div class="param-field"><label><span>${f.label}</span></label><select id="${id}" data-pid="${pid}" data-key="${f.key}">${f.options.map(o => `<option value="${o.value}" ${String(o.value) === String(v) ? 'selected' : ''}>${o.label}</option>`).join('')}</select></div>`;
    }
    if (f.type === 'checkbox') {
      return `<div class="param-field"><label style="justify-content:flex-start;gap:8px;cursor:pointer;"><input type="checkbox" id="${id}" data-pid="${pid}" data-key="${f.key}" ${v ? 'checked' : ''}><span>${f.label}</span></label></div>`;
    }
    return '';
  }

  bindEvents() {
    this.containerEl.querySelector('#btn-toggle-all').onclick = () => {
      this.expandedAll = !this.expandedAll;
      this.containerEl.querySelectorAll('details.param-group').forEach(d => { d.open = this.expandedAll; });
      this.containerEl.querySelector('#btn-toggle-all').textContent = this.expandedAll ? '全部收合' : '全部展開';
    };
    this.containerEl.querySelector('#global-stock').onchange = e => store.setGlobalParam('stockCode', e.target.value);
    this.containerEl.querySelector('#global-sector').onchange = e => store.setGlobalParam('sectorFilter', e.target.value);
    this.containerEl.querySelectorAll('[data-pid]').forEach(el => {
      el.addEventListener(el.type === 'range' ? 'input' : 'change', () => {
        const val = el.type === 'checkbox' ? el.checked : (el.type === 'range' ? Number(el.value) : el.value);
        const sp = this.containerEl.querySelector(`#v-${el.id}`);
        if (sp) sp.textContent = `${val}${el.dataset.unit || ''}`;
        store.setPanelParam(el.dataset.pid, el.dataset.key, val);
      });
    });
  }
}
