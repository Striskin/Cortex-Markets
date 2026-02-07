"""
xgb_model.py

XGBoost model trained on technical indicators. Includes train / predict / save / load helpers.

Usage:

from xgb_model import train_xgb, predict_xgb, save_xgb, load_xgb

model, mse, feat = train_xgb("AAPL", period="2y", horizon=1)
val = predict_xgb(model, recent_df)  # recent_df is a DataFrame with OHLCV, at least last 1-60 rows
save_xgb(model, "models/aapl_xgb")
model = load_xgb("models/aapl_xgb")
"""

import os
import numpy as np
import pandas as pd
import yfinance as yf
import joblib
from sklearn.metrics import mean_squared_error

# optional xgboost and ta
try:
    from xgboost import XGBRegressor
    XGB_AVAILABLE = True
except Exception:
    XGB_AVAILABLE = False

try:
    import ta
    TA_AVAILABLE = True
except Exception:
    TA_AVAILABLE = False

def _fetch_history(symbol: str, period: str = "2y", interval: str = "1d") -> pd.DataFrame:
    t = yf.Ticker(symbol)
    df = t.history(period=period, interval=interval, auto_adjust=False)
    if df is None or df.empty:
        raise ValueError(f"No data for {symbol} period={period}")
    df = df.reset_index()
    return df[["Datetime", "Open", "High", "Low", "Close", "Volume"]]

def _technical_features(df: pd.DataFrame) -> pd.DataFrame:
    dfc = df.copy().reset_index(drop=True)
    dfc["sma_10"] = dfc["Close"].rolling(10).mean()
    dfc["sma_50"] = dfc["Close"].rolling(50).mean()

    if TA_AVAILABLE:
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
    else:
        dfc["rsi"] = 50.0
        dfc["macd"] = 0.0
        dfc["macd_signal"] = 0.0

    dfc = dfc.fillna(method="bfill").fillna(0.0)
    return dfc

def train_xgb(symbol: str,
              period: str = "2y",
              horizon: int = 1,
              n_estimators: int = 200,
              max_depth: int = 4,
              learning_rate: float = 0.05):
    """
    Train an XGBoost regressor to predict close price horizon days ahead.
    Returns model, mse_on_test, feature_dataframe (for inspection).
    """
    if not XGB_AVAILABLE:
        raise RuntimeError("XGBoost not installed")

    df = _fetch_history(symbol, period=period, interval="1d")
    feat = _technical_features(df)
    feat["target"] = feat["Close"].shift(-horizon)
    feat = feat.dropna().reset_index(drop=True)

    X = feat[["Close", "sma_10", "sma_50", "rsi", "macd", "macd_signal", "Volume"]]
    y = feat["target"]

    split_idx = int(len(X) * 0.8)
    X_train, X_test = X.iloc[:split_idx], X.iloc[split_idx:]
    y_train, y_test = y.iloc[:split_idx], y.iloc[split_idx:]

    model = XGBRegressor(n_estimators=n_estimators, max_depth=max_depth, learning_rate=learning_rate, verbosity=0)
    model.fit(X_train, y_train)

    preds = model.predict(X_test)
    mse = float(mean_squared_error(y_test, preds))
    return model, mse, feat

def predict_xgb(model, recent_df: pd.DataFrame):
    """
    recent_df: DataFrame with Open, High, Low, Close, Volume. Should include at least enough rows for indicators.
    Returns a scalar predicted price.
    """
    feat = _technical_features(recent_df)
    X = feat[["Close", "sma_10", "sma_50", "rsi", "macd", "macd_signal", "Volume"]].iloc[-1:]
    return float(model.predict(X)[0])

def predict_xgb_multistep(model, recent_df: pd.DataFrame, steps: int = 10):
    """
    Make multi-step predictions by iteratively predicting and updating features.
    recent_df: DataFrame with Open, High, Low, Close, Volume.
    Returns list of predicted prices for the next 'steps' days.
    """
    predictions = []
    df = recent_df.copy().reset_index(drop=True)
    
    for _ in range(steps):
        feat = _technical_features(df)
        X = feat[["Close", "sma_10", "sma_50", "rsi", "macd", "macd_signal", "Volume"]].iloc[-1:]
        pred_price = float(model.predict(X)[0])
        predictions.append(pred_price)
        
        # Add predicted price to dataframe for next iteration
        # Create a new row with the predicted close price
        new_row = df.iloc[-1].copy()
        new_row["Close"] = pred_price
        new_row["Open"] = pred_price
        new_row["High"] = pred_price * 1.01  # Slight variation
        new_row["Low"] = pred_price * 0.99
        df = pd.concat([df, pd.DataFrame([new_row])], ignore_index=True)
    
    return predictions

def save_xgb(model, path: str):
    os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
    joblib.dump(model, path)
    return path

def load_xgb(path: str):
    if not os.path.exists(path):
        raise FileNotFoundError(f"{path} not found")
    model = joblib.load(path)
    return model
