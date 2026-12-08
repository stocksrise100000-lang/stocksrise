class AppStore {
  constructor() {
    this.state = {
      dataset: null,
      globalParams: { stockCode: '', sectorFilter: 'ALL' },
      panelParams: {},
      panelModels: {},
      exportSelection: {}
    };
    this.listeners = new Set();
  }
  subscribe(fn) { this.listeners.add(fn); }
  emit(type, payload = {}) { this.listeners.forEach(fn => fn(type, this.state, payload)); }
  setDataset(dataset) {
    this.state.dataset = dataset;
    if (!dataset.stocks.some(s => s.code === this.state.globalParams.stockCode)) {
      this.state.globalParams.stockCode = dataset.stocks[0]?.code || '';
    }
    this.emit('DATA_UPDATED');
  }
  setGlobalParam(key, val) {
    this.state.globalParams[key] = val;
    this.emit('PARAM_UPDATED', { scope: 'global' });
  }
  setPanelParam(panelId, key, val) {
    if (!this.state.panelParams[panelId]) this.state.panelParams[panelId] = {};
    this.state.panelParams[panelId][key] = val;
    this.emit('PARAM_UPDATED', { scope: panelId });
  }
  setPanelModel(panelId, modelId, defaults) {
    this.state.panelModels[panelId] = modelId;
    this.state.panelParams[panelId] = { ...defaults };
    this.emit('MODEL_SWAPPED', { panelId, modelId });
  }
  setExportChecked(panelId, checked) { this.state.exportSelection[panelId] = checked; }
  setAllExportChecked(checked) {
    Object.keys(this.state.exportSelection).forEach(k => { this.state.exportSelection[k] = checked; });
  }
}
export const store = new AppStore();
