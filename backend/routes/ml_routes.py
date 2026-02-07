# routes/ml_routes.py
from flask import Blueprint, request, jsonify
import traceback
import os

# prefer the consolidated service (lighter import)
from services import ml_service

# optional direct ml module imports for load/save if you put them at backend/ml/
try:
    from ml import lstm_model as ml_lstm
except Exception:
    ml_lstm = None

try:
    from ml import sentient_model as ml_sentiment
except Exception:
    ml_sentiment = None

try:
    from ml import xgb_model as ml_xgb
except Exception:
    ml_xgb = None

ml_bp = Blueprint("ml", __name__)

def _json_error(msg, code=400):
    return jsonify({"error": msg}), code

@ml_bp.route("/predict", methods=["GET"])
def predict():
    """
    Query params:
      - symbol: ticker symbol (required)
      - model: 'sentiment' | 'lstm' | 'xgboost' (required)
      - use_saved: optional '1' to attempt using saved model artifacts if available
    """
    symbol = (request.args.get("symbol") or "").strip().upper()
    model_name = (request.args.get("model") or "").strip().lower()
    use_saved = request.args.get("use_saved", "0") == "1"

    if not symbol or not model_name:
        return _json_error("symbol and model query params required", 400)

    try:
        # ---------------- SENTIMENT ----------------
        if model_name in ("sentiment", "sentiment-aug", "sentient"):
            # If you saved a model using sentient_model.save_model and put it at models/<symbol>_sentiment_*
            if use_saved and ml_sentiment is not None:
                prefix = f"models/{symbol.lower()}_sentiment"
                try:
                    model, scaler, avg = ml_sentiment.load_model(prefix)
                    # fetch recent prices for prediction
                    hist = ml_service.fetch_history(symbol, period="6mo", interval="1d")
                    recent = hist["Close"].values
                    preds = ml_sentiment.sentiment_predict_run(model, scaler, avg, recent_prices=recent, lookback=60, predict_steps=10)
                    return jsonify({"model": "sentiment", "symbol": symbol, "predictions": preds})
                except FileNotFoundError:
                    # fallback to training on-request
                    pass
                except Exception:
                    traceback.print_exc()
                    return _json_error("failed to load saved sentiment model", 500)

            # default: use service quick pipeline (trains a small RF and predicts)
            preds = ml_service.sentiment_augmented_predict(symbol, lookback=60, predict_steps=10)
            return jsonify({"model": "sentiment", "symbol": symbol, "predictions": preds})

        # ---------------- LSTM ----------------
        if model_name in ("lstm", "multi-step-lstm"):
            if not ml_service.TF_AVAILABLE:
                return _json_error("tensorflow not available on server", 500)

            # Try loading saved LSTM if requested and module exists
            if use_saved and ml_lstm is not None:
                prefix = f"models/{symbol.lower()}_lstm"
                try:
                    model, scaler = ml_lstm.load_lstm(prefix)
                    hist = ml_service.fetch_history(symbol, period="6mo", interval="1d")
                    recent = hist["Close"].values
                    preds = ml_lstm.predict_lstm(model, scaler, recent_prices=recent, lookback=60, horizon=10)
                    return jsonify({"model": "lstm", "symbol": symbol, "predictions": preds})
                except FileNotFoundError:
                    # saved model not found, fall back to training
                    pass
                except Exception:
                    traceback.print_exc()
                    return _json_error("failed to load saved LSTM model", 500)

            # Train a small LSTM on-request (demo)
            model_obj, scaler = ml_service.train_lstm(symbol, period="2y", lookback=60, horizon=10, epochs=2)
            hist = ml_service.fetch_history(symbol, period="6mo", interval="1d")
            recent = hist["Close"].values
            preds = ml_service.predict_lstm(model_obj, scaler, recent_prices=recent, lookback=60, horizon=10)
            return jsonify({"model": "lstm", "symbol": symbol, "predictions": preds})

        # ---------------- XGBOOST ----------------
        if model_name in ("xgboost", "xgb", "xg"):
            if not ml_service.XGB_AVAILABLE:
                return _json_error("xgboost not available on server", 500)

            # Try loading saved XGB if requested and module exists
            if use_saved and ml_xgb is not None:
                path = f"models/{symbol.lower()}_xgb.joblib"
                try:
                    xgb_model = ml_xgb.load_xgb(path)
                    # need a recent df for indicators
                    hist = ml_service.fetch_history(symbol, period="2y", interval="1d")
                    recent_df = hist[["Open","High","Low","Close","Volume"]].iloc[-120:].copy()
                    preds = ml_xgb.predict_xgb_multistep(xgb_model, recent_df, steps=10)
                    return jsonify({"model": "xgboost", "symbol": symbol, "predictions": preds})
                except FileNotFoundError:
                    pass
                except Exception:
                    traceback.print_exc()
                    return _json_error("failed to load saved xgboost model", 500)

            # train small xgb on-request (demo)
            model_xgb, mse, feat = ml_service.train_xgb(symbol, period="2y", horizon=1)
            recent_raw = feat[["Open","High","Low","Close","Volume"]].iloc[-60:].copy()
            preds = ml_service.predict_xgb_multistep(model_xgb, recent_raw, steps=10)
            return jsonify({"model": "xgboost", "symbol": symbol, "predictions": preds, "mse": float(mse)})

        return _json_error("unknown model, choose 'sentiment', 'lstm' or 'xgboost'", 400)

    except Exception as e:
        traceback.print_exc()
        return _json_error(str(e), 500)
