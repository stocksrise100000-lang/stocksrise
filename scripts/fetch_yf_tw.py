import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
import pandas as pd
import yfinance as yf

# 想追蹤哪些股票，就在這裡增減（上市加 .TW，上櫃加 .TWO）
STOCK_LIST = [
    {"code": "2330", "ticker": "2330.TW", "name": "台積電", "sector": "半導體"},
    {"code": "2454", "ticker": "2454.TW", "name": "聯發科", "sector": "半導體"},
    {"code": "2317", "ticker": "2317.TW", "name": "鴻海", "sector": "電腦代工"},
    {"code": "2308", "ticker": "2308.TW", "name": "台達電", "sector": "AI硬體/零組件"},
    {"code": "2881", "ticker": "2881.TW", "name": "富邦金", "sector": "金融保險"},
    {"code": "2412", "ticker": "2412.TW", "name": "中華電", "sector": "電信民生"},
]

LOOKBACK_DAYS = 120  # 每次抓取最近 120 天的資料
DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def main():
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    tz_tw = timezone(timedelta(hours=8))
    now_tw = datetime.now(tz_tw)
    start_date = (now_tw - timedelta(days=LOOKBACK_DAYS)).strftime("%Y-%m-%d")

    # 批次下載大盤 (^TWII) 與個股
    all_tickers = ["^TWII"] + [s["ticker"] for s in STOCK_LIST]
    raw = yf.download(tickers=all_tickers, start=start_date, auto_adjust=False, progress=False)

    if raw.empty:
        raise RuntimeError("抓不到資料，中止本次更新")

    close_df = raw["Close"].copy()
    close_df.index = pd.to_datetime(close_df.index).strftime("%Y-%m-%d")
    valid_dates = close_df["^TWII"].dropna().index
    close_df = close_df.reindex(valid_dates).ffill().bfill()

    # 1. 存成 CSV（可用 Excel 直接開啟看）
    close_df.round(2).to_csv(DATA_DIR / "tw_stocks_close.csv", encoding="utf-8-sig")

    # 2. 存成 JSON（給網頁儀表板用）
    stocks_payload = []
    for idx, item in enumerate(STOCK_LIST, start=1):
        t = item["ticker"]
        if t in close_df.columns:
            stocks_payload.append({
                "rank": idx,
                "code": item["code"],
                "name": item["name"],
                "sector": item["sector"],
                "prices": [round(float(v), 2) for v in close_df[t].tolist()],
            })

    json_payload = {
        "meta": {
            "updatedAt": now_tw.strftime("%Y-%m-%d %H:%M:%S +08:00"),
            "source": "Yahoo Finance",
            "benchmarkName": "加權指數 (TAIEX)",
        },
        "dates": valid_dates.tolist(),
        "taiex": [round(float(v), 2) for v in close_df["^TWII"].tolist()],
        "stocks": stocks_payload,
    }

    with open(DATA_DIR / "stocks.json", "w", encoding="utf-8") as f:
        json.dump(json_payload, f, ensure_ascii=False, indent=2)

    print(f"成功更新！最新資料日期：{valid_dates[-1]}")


if __name__ == "__main__":
    main()
