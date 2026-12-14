import { store } from './core/store.js';
import { fetchStockData, bindLocalUpload } from './core/dataLoader.js';
import { UnifiedParamModule } from './core/paramModule.js';
import { PanelRegistry } from './core/panelRegistry.js';
import { ExportManager } from './exporters/exportManager.js';

import { drawdownModel, maTrendModel, rsiModel, bollingerModel, macdModel } from './models/technicalModels.js';
import { volatilityRankModel, betaModel, sectorAllocModel, tailRiskModel, stressSimModel } from './models/riskModels.js';
import { pdfExporter, pptExporter, wordExporter } from './exporters/adapters.js';

const workspaceEl = document.getElementById('panels-workspace');
const registry = new PanelRegistry(workspaceEl);
const paramCenter = new UnifiedParamModule(document.getElementById('param-center'), registry);
const exportMgr = new ExportManager(document.getElementById('export-center'), registry);

// 1. 註冊 10 套可互換分析模型
const allModels = [
  drawdownModel, maTrendModel, rsiModel, bollingerModel, macdModel,
  volatilityRankModel, betaModel, sectorAllocModel, tailRiskModel, stressSimModel
];
allModels.forEach(m => registry.registerModel(m));

// 2. 建立 10 個獨立分析面板插槽
allModels.forEach((m, idx) => {
  const num = String(idx + 1).padStart(2, '0');
  registry.registerPanelSlot({
    id: `panel-${num}`,
    shortTitle: `面板 ${num}`,
    slotTitle: `面板 ${num}｜${m.name.replace(/^\d+\.\s*/, '')}`,
    defaultModelId: m.id
  });
});

// 3. 註冊報表匯出適配器 (PDF / PPT / Word)
[pdfExporter, pptExporter, wordExporter].forEach(ex => exportMgr.registerExporter(ex));

// 4. 訂閱狀態連動
store.subscribe((type, st, pl) => {
  if (type === 'DATA_UPDATED') {
    document.getElementById('data-meta').textContent =
      `資料更新：${st.dataset.meta?.updatedAt || '已載入'}（${st.dataset.stocks.length} 檔｜自動刷新中）`;
    paramCenter.render();
    registry.mountAll();
    exportMgr.render();
  } else if (type === 'MODEL_SWAPPED') {
    paramCenter.render();
    registry.renderOne(pl.panelId);
    exportMgr.render();
  } else if (type === 'PARAM_UPDATED') {
    if (pl.scope === 'global') registry.renderAll();
    else registry.renderOne(pl.scope);
  }
});

// 5. 介面按鈕與資料載入
document.getElementById('btn-layout').onclick = (e) => {
  workspaceEl.classList.toggle('single-col');
  e.target.textContent = workspaceEl.classList.contains('single-col') ? '切換雙欄' : '切換單欄';
};

let lastUpdatedAt = null;
async function initLoad(isAuto = false) {
  try {
    const data = await fetchStockData();
    // 自動刷新時，若後端資料時間沒變就不重複重繪畫面，避免打斷操作
    if (isAuto && lastUpdatedAt && data.meta?.updatedAt === lastUpdatedAt) return;
    lastUpdatedAt = data.meta?.updatedAt || Date.now();
    store.setDataset(data);
  } catch (err) {
    if (!isAuto) {
      document.getElementById('data-meta').textContent = '載入失敗';
      workspaceEl.innerHTML = `<div class="error-box"><strong>讀取資料失敗：</strong>${err.message}<br/>請確認透過 GitHub Pages 網址開啟且 <code>data/stocks.json</code> 存在。</div>`;
    }
  }
}

document.getElementById('btn-refresh').onclick = () => initLoad(false);
bindLocalUpload(document.getElementById('file-upload'), (json) => {
  lastUpdatedAt = 'manual';
  store.setDataset(json);
});

// 啟動首次載入
initLoad(false);

// 每 30 分鐘（1,800,000 毫秒）自動檢查一次伺服器是否有新資料
setInterval(() => initLoad(true), 30 * 60 * 1000);
