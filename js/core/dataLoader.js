export async function fetchStockData(url = './data/stocks.json') {
  const res = await fetch(`${url}?t=${Date.now()}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}（找不到 ${url}）`);
  const json = await res.json();
  if (!json.stocks || !json.dates) throw new Error('JSON 缺少 stocks 或 dates 欄位');
  return json;
}

export function bindLocalUpload(inputEl, onLoaded) {
  inputEl.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const json = JSON.parse(ev.target.result);
        if (!json.stocks || !json.dates) throw new Error('格式缺少 stocks 或 dates');
        onLoaded(json);
      } catch (err) { alert('JSON 載入失敗：' + err.message); }
    };
    reader.readAsText(file);
  });
}
