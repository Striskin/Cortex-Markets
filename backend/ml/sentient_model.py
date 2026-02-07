"""
sentient_model.py

Sentiment-augmented price predictor.

Functions:
- sentiment_predict_train(...)
- sentiment_predict_run(...)
- save_model(...)
- load_model(...)

The pipeline is simple, robust, and quick to test locally.
"""

import os
import numpy as np
import pandas as pd
import yfinance as yf
from sklearn.preprocessing import MinMaxScaler
from sklearn.ensemble import RandomForestRegressor
import joblib

# optional VADER
try:
    import nltk
    from nltk.sentiment.vader import SentimentIntensityAnalyzer
    nltk.download("vader_lexicon", quiet=True)
    VADER_AVAILABLE = True
except Exception:
    VADER_AVAILABLE = False

def _fetch_history(symbol: str, period: str = "6mo", interval: str = "1d") -> pd.DataFrame:
    t = yf.Ticker(symbol)
    df = t.history(period=period, interval=interval, auto_adjust=False)
    if df is None or df.empty:
        raise ValueError(f"No history for {symbol}")
    df = df.reset_index()
    return df[["Datetime", "Open", "High", "Low", "Close", "Volume"]]

def _fetch_headlines(symbol: str, max_items: int = 20):
    t = yf.Ticker(symbol)
    try:
        news = t.news or []
        headlines = [ (n.get("title","") + " " + n.get("publisher","")).strip() for n in news[:max_items] ]
    except Exception:
        headlines = []
    return headlines

def _avg_sentiment_from_headlines(headlines):
    if not headlines:
        return 0.0
    if VADER_AVAILABLE:
        sid = SentimentIntensityAnalyzer()
        scores = [sid.polarity_scores(h).get("compound", 0.0) for h in headlines]
        return float(np.mean(scores)) if scores else 0.0
    # fallback simple heuristic
    pos = ["up", "gain", "beat", "positive", "bull"]
    neg = ["down", "drop", "loss", "miss", "negative", "bear"]
    s = 0.0
    for h in headlines:
        lh = h.lower()
        s += sum(1 for w in pos if w in lh)
        s -= sum(1 for w in neg if w in lh)
    return float(s) / max(1.0, len(headlines))

def sentiment_predict_train(symbol: str,
                            lookback: int = 60,
                            predict_steps: int = 5,
                            period: str = "6mo"):
    """
    Train a RandomForest that uses last `lookback` scaled closes plus an average sentiment score
    to predict next-step prices. Returns (model, scaler, avg_sentiment).
    """
    df = _fetch_history(symbol, period=period, interval="1d")
    prices = df["Close"].values.astype("float32")
    if len(prices) < lookback + 1:
        raise ValueError("Not enough data for training")

    headlines = _fetch_headlines(symbol)
    avg_sent = _avg_sentiment_from_headlines(headlines)

    scaler = MinMaxScaler()
    scaled = scaler.fit_transform(prices.reshape(-1,1)).flatten()

    X = []
    y = []
    for i in range(lookback, len(scaled)):
        X.append(np.concatenate([scaled[i-lookback:i], [avg_sent]]))
        y.append(scaled[i])
    X = np.array(X)
    y = np.array(y)

    model = RandomForestRegressor(n_estimators=150, random_state=42)
    model.fit(X, y)
    return model, scaler, avg_sent

def sentiment_predict_run(model, scaler, avg_sentiment, recent_prices, lookback: int = 60, predict_steps: int = 5):
    """
    Generate a multi-step forecast using the trained model.
    recent_prices must contain at least lookback entries.
    Returns list of price floats (length predict_steps).
    """
    recent = np.array(recent_prices).astype("float32")
    if recent.shape[0] < lookback:
        raise ValueError("Need at least lookback entries in recent_prices")

    s = scaler.transform(recent.reshape(-1,1)).flatten()
    seed = np.concatenate([s[-lookback:], [avg_sentiment]])
    preds_scaled = []
    cur = seed.copy()
    for _ in range(predict_steps):
        p = model.predict(cur.reshape(1, -1))[0]
        preds_scaled.append(p)
        # slide window: drop first of scaled window, append new p, keep sentiment at end
        cur = np.concatenate([cur[1:-1], [p], [avg_sentiment]])
    # inverse transform
    preds = scaler.inverse_transform(np.array(preds_scaled).reshape(-1,1)).flatten().tolist()
    return preds

def save_model(model, scaler, avg_sentiment, path_prefix: str):
    """
    Save RandomForest model and scaler and sentiment value.
    Files:
      {path_prefix}_rf.joblib
      {path_prefix}_scaler.joblib
      {path_prefix}_sentiment.joblib
    """
    os.makedirs(os.path.dirname(path_prefix) or ".", exist_ok=True)
    joblib.dump(model, f"{path_prefix}_rf.joblib")
    joblib.dump(scaler, f"{path_prefix}_scaler.joblib")
    joblib.dump({"avg_sentiment": avg_sentiment}, f"{path_prefix}_sentiment.joblib")
    return {
        "model": f"{path_prefix}_rf.joblib",
        "scaler": f"{path_prefix}_scaler.joblib",
        "sentiment": f"{path_prefix}_sentiment.joblib"
    }

def load_model(path_prefix: str):
    model = joblib.load(f"{path_prefix}_rf.joblib")
    scaler = joblib.load(f"{path_prefix}_scaler.joblib")
    sent = joblib.load(f"{path_prefix}_sentiment.joblib")
    return model, scaler, sent.get("avg_sentiment", 0.0)
