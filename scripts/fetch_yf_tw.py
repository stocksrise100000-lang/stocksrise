name: Daily Yahoo Finance TW Stock Import

on:
  schedule:
    # GitHub 使用 UTC 時間（台灣時間減 8 小時）
    - cron: '30 7 * * 1-5'   # 週一至週五 台灣時間 15:30（收盤後結算）
    - cron: '0 10 * * 1-5'   # 週一至週五 台灣時間 18:00（補抓確保資料完整）
  push:
    paths:
      - 'scripts/fetch_yf_tw.py'  # 修改股票清單存檔後，立刻自動抓資料
  workflow_dispatch:              # 保留手動觸發按鈕

permissions:
  contents: write

jobs:
  fetch-and-commit:
    runs-on: ubuntu-latest
    steps:
      - name: 1. 檢出儲存庫
        uses: actions/checkout@v4

      - name: 2. 安裝 Python 3.11
        uses: actions/setup-python@v5
        with:
          python-version: '3.11'

      - name: 3. 安裝套件
        run: pip install -r scripts/requirements.txt

      - name: 4. 抓取 Yahoo Finance 最新台股資料
        run: python scripts/fetch_yf_tw.py

      - name: 5. 有變動才自動存檔推回 GitHub
        run: |
          git config --local user.email "github-actions[bot]@users.noreply.github.com"
          git config --local user.name "github-actions[bot]"
          git add data/
          if git diff --staged --quiet; then
            echo "今日無新資料變動（可能為休市日），略過 Commit。"
          else
            git commit -m "自動更新台股資料 $(date +'%Y-%m-%d')"
            git push
          fi
