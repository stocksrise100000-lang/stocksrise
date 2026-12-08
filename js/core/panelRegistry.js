import { store } from './store.js';

export class PanelRegistry {
  constructor(workspaceEl) {
    this.workspaceEl = workspaceEl;
    this.models = new Map();
    this.panels = [];
    this.charts = {};
    this.results = {};
  }
  registerModel(m) { this.models.set(m.id, m); }
  getModel(id) { return this.models.get(id); }
  getAllModels() { return Array.from(this.models.values()); }
  getPanelConfigs() { return this.panels; }

  registerPanelSlot(cfg) {
    this.panels.push(cfg);
    const m = this.models.get(cfg.defaultModelId), defs = {};
    m.paramSchema.forEach(f => { defs[f.key] = f.default; });
    store.state.panelModels[cfg.id] = cfg.defaultModelId;
    store.state.panelParams[cfg.id] = defs;
    store.state.exportSelection[cfg.id] = true;
  }

  mountAll() {
    this.workspaceEl.innerHTML = this.panels.map(p => `
      <section class="panel-card" id="card-${p.id}">
        <div class="panel-header">
          <div class="panel-title">${p.slotTitle}</div>
          <select class="model-sw" data-pid="${p.id}">
            ${this.getAllModels().map(m => `<option value="${m.id}" ${store.state.panelModels[p.id] === m.id ? 'selected' : ''}>${m.name}</option>`).join('')}
          </select>
        </div>
        <div id="body-${p.id}"></div>
      </section>
    `).join('');

    this.workspaceEl.querySelectorAll('.model-sw').forEach(sel => {
      sel.addEventListener('change', (e) => {
        const m = this.getModel(e.target.value), defs = {};
        m.paramSchema.forEach(f => { defs[f.key] = f.default; });
        store.setPanelModel(e.target.dataset.pid, e.target.value, defs);
      });
    });
    this.renderAll();
  }

  renderAll() { this.panels.forEach(p => this.renderOne(p.id)); }

  renderOne(pid) {
    const { dataset, globalParams, panelModels, panelParams } = store.state;
    if (!dataset) return;
    const m = this.getModel(panelModels[pid]);
    const el = document.getElementById(`body-${pid}`);
    if (!m || !el) return;
    if (this.charts[pid]) { this.charts[pid].destroy(); delete this.charts[pid]; }

    const res = m.compute(dataset, globalParams, panelParams[pid] || {});
    this.results[pid] = {
      panelId: pid,
      slotTitle: this.panels.find(p => p.id === pid)?.slotTitle || pid,
      ...res
    };
    this.charts[pid] = m.render(el, res);
  }

  getReportPayload(selectedIds) {
    return selectedIds.map(id => {
      const cv = document.querySelector(`#body-${id} canvas`);
      return {
        ...this.results[id],
        chartImage: cv ? cv.toDataURL('image/png', 1.0) : null,
        domElement: document.getElementById(`card-${id}`)
      };
    }).filter(Boolean);
  }
}
