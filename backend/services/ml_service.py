# services/ml_service.py
import numpy as np
import pandas as pd
import yfinance as yf
from sklearn.preprocessing import MinMaxScaler
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_squared_error
import joblib

# optional heavy imports handled gracefully
try:
    import tensorflow as tf
    from tensorflow.keras.models import Sequential
    from tensorflow.keras.layers import LSTM, Dense, Dropout
    TF_AVAILABLE = True
except Exception:
    TF_AVAILABLE = False

try:
    from xgboost import XGBRegressor
    XGB_AVAILABLE = True
except Exception:
    XGB_AVAILABLE = False

# optional sentiment
try:
    import nltk
    from nltk.sentiment.vader import SentimentIntensityAnalyzer
    nltk.download("vader_lexicon", quiet=True)
    VADER_AVAILABLE = True
except Exception:
    VADER_AVAILABLE = False

def fetch_history(symbol: str, period: str = "1mo", interval: str = "1d") -> pd.DataFrame:
    t = yf.Ticker(symbol)
    df = t.history(period=period, interval=interval, auto_adjust=False)
    if df is None or df.empty:
        raise ValueError(f"No history for {symbol} with period {period} interval {interval}")
    df = df.reset_index()
    # yfinance uses 'Date' not 'Datetime', rename for consistency
    if 'Date' in df.columns:
        df = df.rename(columns={'Date': 'Datetime'})
    return df[["Datetime","Open","High","Low","Close","Volume"]]

# ----- Sentiment-augmented predictor -----
def _simple_sentiment(headlines):
    if not headlines:
        return 0.0
    if VADER_AVAILABLE:
        sid = SentimentIntensityAnalyzer()
        scores = [sid.polarity_scores(h).get("compound", 0.0) for h in headlines]
        return float(np.mean(scores)) if scores else 0.0
    # fallback heuristic
    pos = ["up","gain","beat","positive","bull"]
    neg = ["down","drop","loss","miss","negative","bear"]
    s = 0
    for h in headlines:
        lh = h.lower()
        s += sum(1 for w in pos if w in lh)
        s -= sum(1 for w in neg if w in lh)
    return float(s) / max(1, len(headlines))

def sentiment_augmented_predict(symbol: str, lookback: int = 60, predict_steps: int = 5):
    t = yf.Ticker(symbol)
    hist = t.history(period="6mo", interval="1d", auto_adjust=False)
    if hist is None or hist.empty:
        raise ValueError("no price history")
    try:
        news = t.news or []
        headlines = [ (n.get("title","") + " " + n.get("publisher","")).strip() for n in news[:20] ]
    except Exception:
        headlines = []
    avg_sent = _simple_sentiment(headlines)
    prices = hist["Close"].values
    if len(prices) < lookback + 1:
        raise ValueError("not enough history")
    scaler = MinMaxScaler()
    scaled = scaler.fit_transform(prices.reshape(-1,1)).flatten()
    X, y = [], []
    for i in range(lookback, len(scaled)):
        X.append(np.concatenate([scaled[i-lookback:i], [avg_sent]]))
        y.append(scaled[i])
    X = np.array(X); y = np.array(y)
    model = RandomForestRegressor(n_estimators=100, random_state=42)
    model.fit(X, y)
    seed = np.concatenate([scaled[-lookback:], [avg_sent]])
    preds_scaled = []
    cur = seed.copy()
    for _ in range(predict_steps):
        p = model.predict(cur.reshape(1,-1))[0]
        preds_scaled.append(p)
        cur = np.concatenate([cur[1:-1], [p], [avg_sent]])
    # Use the SAME scaler that was used to normalize the original data
    preds = scaler.inverse_transform(np.array(preds_scaled).reshape(-1,1)).flatten().tolist()
    return preds

# ----- Multi-step LSTM -----
def _build_lstm(input_shape, output_steps):
    model = Sequential()
    model.add(LSTM(64, input_shape=input_shape, return_sequences=True))
    model.add(Dropout(0.2))
    model.add(LSTM(32))
    model.add(Dropout(0.1))
    model.add(Dense(output_steps))
    model.compile(optimizer="adam", loss="mse")
    return model

def _prepare_series(series, lookback=60, horizon=5):
    X, y = [], []
    for i in range(lookback, len(series)-horizon+1):
        X.append(series[i-lookback:i])
        y.append(series[i:i+horizon])
    return np.array(X), np.array(y)

def train_lstm(symbol: str, period="2y", lookback=60, horizon=5, epochs=3):
    if not TF_AVAILABLE:
        raise RuntimeError("tensorflow not available")
    df = fetch_history(symbol, period=period, interval="1d")
    prices = df["Close"].values
    scaler = MinMaxScaler()
    s = scaler.fit_transform(prices.reshape(-1,1)).flatten()
    if len(s) < lookback + horizon:
        raise ValueError("not enough data")
    X, y = _prepare_series(s, lookback=lookback, horizon=horizon)
    X = X.reshape((X.shape[0], X.shape[1], 1))
    model = _build_lstm((lookback, 1), horizon)
    model.fit(X, y, epochs=epochs, batch_size=32, verbose=1)
    return model, scaler

def predict_lstm(model, scaler, recent_prices, lookback=60, horizon=5):
    if len(recent_prices) < lookback:
        raise ValueError("need more recent prices")
    s = scaler.transform(np.array(recent_prices).reshape(-1,1)).flatten()
    seed = s[-lookback:]
    X = seed.reshape((1, lookback, 1))
    pred_scaled = model.predict(X)[0]
    pred = scaler.inverse_transform(pred_scaled.reshape(-1,1)).flatten().tolist()
    return pred

# ----- XGBoost + technical indicators -----
def _technical_features(df):
    dfc = df.copy().reset_index(drop=True)
    dfc["sma_10"] = dfc["Close"].rolling(10).mean()
    dfc["sma_50"] = dfc["Close"].rolling(50).mean()
    try:
        from ta.momentum import RSIIndicator
        from ta.trend import MACD
        dfc["rsi"] = RSIIndicator(close=dfc["Close"], window=14).rsi()
        macd = MACD(close=dfc["Close"])
        dfc["macd"] = macd.macd()
        dfc["macd_signal"] = macd.macd_signal()
    except Exception:
        dfc["rsi"] = 50.0
        dfc["macd"] = 0.0
        dfc["macd_signal"] = 0.0
    dfc = dfc.bfill().fillna(0.0)
    return dfc

def train_xgb(symbol: str, period="2y", horizon=1):
    if not XGB_AVAILABLE:
        raise RuntimeError("xgboost not installed")
    df = fetch_history(symbol, period=period, interval="1d")
    feat = _technical_features(df)
    feat["target"] = feat["Close"].shift(-horizon)
    feat = feat.dropna()
    
    if len(feat) < 20:
        raise ValueError("Not enough data after feature engineering")
    
    X = feat[["Close","sma_10","sma_50","rsi","macd","macd_signal","Volume"]].copy()
    y = feat["target"].copy()
    
    # Fill any NaN values with 0
    X = X.fillna(0.0)
    
    split = int(len(X)*0.8)
    X_train, X_test = X.iloc[:split], X.iloc[split:]
    y_train, y_test = y.iloc[:split], y.iloc[split:]
    
    if len(X_train) < 5 or len(X_test) < 2:
        raise ValueError("Not enough data to split for training and testing")
    
    model = XGBRegressor(n_estimators=200, max_depth=4, learning_rate=0.05, verbosity=0)
    model.fit(X_train, y_train)
    preds = model.predict(X_test)
    mse = float(mean_squared_error(y_test, preds))
    return model, mse, feat

def predict_xgb(model, recent_df):
    feat = _technical_features(recent_df)
    X = feat[["Close","sma_10","sma_50","rsi","macd","macd_signal","Volume"]].iloc[-1:]
    # Fill any remaining NaN values with 0
    X = X.fillna(0.0)
    return float(model.predict(X)[0])

def predict_xgb_multistep(model, recent_df, steps: int = 10):
    """
    Make multi-step predictions by iteratively predicting and updating features.
    """
    predictions = []
    df = recent_df.copy().reset_index(drop=True)
    
    for _ in range(steps):
        feat = _technical_features(df)
        X = feat[["Close","sma_10","sma_50","rsi","macd","macd_signal","Volume"]].iloc[-1:]
        X = X.fillna(0.0)
        pred_price = float(model.predict(X)[0])
        predictions.append(pred_price)
        
        # Add predicted price to dataframe for next iteration
        new_row = df.iloc[-1].copy()
        new_row["Close"] = pred_price
        new_row["Open"] = pred_price
        new_row["High"] = pred_price * 1.01
        new_row["Low"] = pred_price * 0.99
        df = pd.concat([df, pd.DataFrame([new_row])], ignore_index=True)
    
    return predictions
