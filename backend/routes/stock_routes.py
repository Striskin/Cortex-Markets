# routes/stock_routes.py
from flask import Blueprint, request, jsonify
from services.ml_service import fetch_history
import pandas as pd
import numpy as np

stock_bp = Blueprint("stock", __name__)

@stock_bp.route("/", methods=["GET"], strict_slashes=False)
def stock():
    symbol = request.args.get("symbol")
    period = request.args.get("period", "1mo")
    interval = request.args.get("interval", "1d")
    if not symbol:
        return {"error": "symbol required"}, 400

    try:
        df = fetch_history(symbol, period=period, interval=interval)
        if df is None or df.empty:
            return {"error": "no data returned from data provider"}, 404

        out = []
        for _, r in df.iterrows():
            dt = r["Datetime"]
            try:
                iso = pd.Timestamp(dt).isoformat()
            except Exception:
                iso = str(dt)
            vol = int(r["Volume"]) if not pd.isna(r["Volume"]) else 0
            out.append({
                "date": iso,
                "open": float(r["Open"]),
                "high": float(r["High"]),
                "low": float(r["Low"]),
                "close": float(r["Close"]),
                "volume": vol
            })
        return jsonify({"symbol": symbol.upper(), "data": out})
    except ValueError as ve:
        # likely empty data from yfinance
        return {"error": str(ve)}, 404
    except KeyError as ke:
        return {"error": str(ke)}, 500
    except Exception as e:
        # Return clean error message, but check backend logs for the traceback
        return {"error": "internal server error, check backend logs for details"}, 500
