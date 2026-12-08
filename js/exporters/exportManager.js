import { store } from '../core/store.js';

export class ExportManager {
  constructor(containerEl, panelRegistry) {
    this.containerEl = containerEl;
    this.registry = panelRegistry;
    this.exporters = [];
  }
  registerExporter(ex) { this.exporters.push(ex); }

  render() {
    const panels = this.registry.getPanelConfigs();
    const { exportSelection, panelModels } = store.state;
    this.containerEl.innerHTML = `
      <div class="export-card">
        <div class="export-top">
          <div class="panel-title">報表輸出中心（勾選欲納入報表之面板）</div>
          <div style="display:flex;gap:6px;">
            <button class="sm" id="exp-all">全選 10 面板</button>
            <button class="sm" id="exp-none">全部取消</button>
          </div>
        </div>
        <div class="export-checklist">
          ${panels.map(p => `<label class="check-item"><input type="checkbox" class="exp-cb" data-pid="${p.id}" ${exportSelection[p.id] ? 'checked' : ''}><span><strong>${p.shortTitle}</strong>：${this.registry.getModel(panelModels[p.id]).name}</span></label>`).join('')}
        </div>
        <div class="export-buttons">
          ${this.exporters.map(ex => `<button class="primary exp-btn" data-id="${ex.id}">${ex.label}</button>`).join('')}
        </div>
        <div class="status-bar" id="export-status">勾選上方面板後，點擊按鈕即可於瀏覽器直接產生報表。</div>
      </div>
    `;

    this.containerEl.querySelector('#exp-all').onclick = () => { store.setAllExportChecked(true); this.render(); };
    this.containerEl.querySelector('#exp-none').onclick = () => { store.setAllExportChecked(false); this.render(); };
    this.containerEl.querySelectorAll('.exp-cb').forEach(cb => {
      cb.onchange = e => store.setExportChecked(e.target.dataset.pid, e.target.checked);
    });
    this.containerEl.querySelectorAll('.exp-btn').forEach(btn => {
      btn.onclick = async (e) => {
        const ids = Object.entries(store.state.exportSelection).filter(([, v]) => v).map(([k]) => k);
        if (!ids.length) return alert('請至少勾選一個面板！');
        const ex = this.exporters.find(x => x.id === e.target.dataset.id);
        const st = this.containerEl.querySelector('#export-status');
        st.textContent = `正在產生 ${ex.label}（共 ${ids.length} 個面板）...`;
        try {
          await ex.export(this.registry.getReportPayload(ids), store.state.dataset?.meta);
          st.textContent = `${ex.label} 產生完成！`;
        } catch (err) { st.textContent = `匯出失敗：${err.message}`; }
      };
    });
  }
}
