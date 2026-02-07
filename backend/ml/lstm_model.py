"""
lstm_model.py

Multi-step LSTM for time series forecasting, with train / predict / save / load helpers.

Usage examples:

from lstm_model import train_lstm, predict_lstm, save_lstm, load_lstm

# train (quick demo)
model, scaler = train_lstm("AAPL", period="2y", lookback=60, horizon=10, epochs=3)

# predict using recent raw prices (numpy array or list of floats)
preds = predict_lstm(model, scaler, recent_prices=recent_raw_prices, lookback=60, horizon=10)

# save
save_lstm(model, scaler, "models/aapl_lstm")

# load
model, scaler = load_lstm("models/aapl_lstm")
"""

import os
import numpy as np
import pandas as pd
import yfinance as yf
from sklearn.preprocessing import MinMaxScaler
import joblib

# tensorflow is optional, show clear error if missing
try:
    import tensorflow as tf
    from tensorflow.keras.models import Sequential
    from tensorflow.keras.layers import LSTM, Dense, Dropout
    TF_AVAILABLE = True
except Exception:
    TF_AVAILABLE = False

def _fetch_history(symbol: str, period: str = "2y", interval: str = "1d") -> pd.DataFrame:
    t = yf.Ticker(symbol)
    df = t.history(period=period, interval=interval, auto_adjust=False)
    if df is None or df.empty:
        raise ValueError(f"No history for {symbol} period={period} interval={interval}")
    df = df.reset_index()
    # Normalise column names
    if "Date" in df.columns:
        df.rename(columns={"Date": "Datetime"}, inplace=True)
    return df[["Datetime", "Open", "High", "Low", "Close", "Volume"]]

def _build_model(lookback: int, horizon: int):
    model = Sequential()
    model.add(LSTM(64, input_shape=(lookback, 1), return_sequences=True))
    model.add(Dropout(0.2))
    model.add(LSTM(32))
    model.add(Dropout(0.1))
    model.add(Dense(horizon))
    model.compile(optimizer="adam", loss="mse")
    return model

def _prepare_sequences(series: np.ndarray, lookback: int, horizon: int):
    X, y = [], []
    for i in range(lookback, len(series) - horizon + 1):
        X.append(series[i - lookback:i])
        y.append(series[i:i + horizon])
    return np.array(X), np.array(y)

def train_lstm(symbol: str,
               period: str = "2y",
               lookback: int = 60,
               horizon: int = 10,
               epochs: int = 5,
               batch_size: int = 32,
               verbose: int = 1):
    """
    Train an LSTM on the symbol close prices. Returns (model, scaler).
    Training in-request is fine for demos, but train offline for production.
    """
    if not TF_AVAILABLE:
        raise RuntimeError("TensorFlow not available, install tensorflow to use LSTM model")

    df = _fetch_history(symbol, period=period, interval="1d")
    prices = df["Close"].values.astype("float32")
    if len(prices) < lookback + horizon:
        raise ValueError("Not enough data to train LSTM, increase period or reduce lookback/horizon")

    scaler = MinMaxScaler()
    s = scaler.fit_transform(prices.reshape(-1, 1)).flatten()

    X, y = _prepare_sequences(s, lookback, horizon)
    X = X.reshape((X.shape[0], X.shape[1], 1))

    model = _build_model(lookback, horizon)
    model.fit(X, y, epochs=epochs, batch_size=batch_size, verbose=verbose)

    return model, scaler

def predict_lstm(model, scaler: MinMaxScaler, recent_prices, lookback: int = 60, horizon: int = 10):
    """
    recent_prices: array-like raw close prices, must contain at least `lookback` entries
    Returns list of predicted prices (length == horizon)
    """
    if not TF_AVAILABLE:
        raise RuntimeError("TensorFlow not available at prediction time")

    recent = np.array(recent_prices).astype("float32")
    if recent.shape[0] < lookback:
        raise ValueError("recent_prices must contain at least lookback values")

    s = scaler.transform(recent.reshape(-1, 1)).flatten()
    seed = s[-lookback:]
    X = seed.reshape((1, lookback, 1))
    pred_scaled = model.predict(X)[0]
    pred = scaler.inverse_transform(pred_scaled.reshape(-1, 1)).flatten().tolist()
    return pred

def save_lstm(model, scaler: MinMaxScaler, path_prefix: str):
    """
    Save model and scaler. path_prefix is a directory prefix, e.g. 'models/aapl_lstm'.
    Saves:
      - TF model at {path_prefix}_tf (folder)
      - scaler at {path_prefix}_scaler.joblib
    """
    os.makedirs(os.path.dirname(path_prefix) or ".", exist_ok=True)
    tf_path = f"{path_prefix}_tf"
    scaler_path = f"{path_prefix}_scaler.joblib"
    if not TF_AVAILABLE:
        raise RuntimeError("TensorFlow not available, cannot save TF model")
    model.save(tf_path)
    joblib.dump(scaler, scaler_path)
    return {"model_path": tf_path, "scaler_path": scaler_path}

def load_lstm(path_prefix: str):
    """
    Load model and scaler from saved paths.
    """
