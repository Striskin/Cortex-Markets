# app.py
import os
from dotenv import load_dotenv
from flask import Flask
from flask_cors import CORS

load_dotenv()

PORT = int(os.getenv("PORT", 5000))

def create_app():
    app = Flask(__name__)
    app.config["JSON_SORT_KEYS"] = False

    app.config['CORS_HEADERS'] = 'Content-Type'
    CORS(
        app,
        resources={r"/api/*": {"origins": ["http://localhost:5173", "http://127.0.0.1:5173"]}},
        supports_credentials=True,
        allow_headers=["Content-Type", "Authorization", "X-Requested-With", "Accept"],
        methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"]
    )


    # register blueprints
    from routes.auth_routes import auth_bp
    from routes.user_routes import user_bp
    from routes.stock_routes import stock_bp
    from routes.ml_routes import ml_bp

    app.register_blueprint(auth_bp, url_prefix="/api/auth")
    app.register_blueprint(user_bp, url_prefix="/api/user")
    app.register_blueprint(stock_bp, url_prefix="/api/stock")
    app.register_blueprint(ml_bp, url_prefix="/api/ml")

    return app

if __name__ == "__main__":
    app = create_app()
    app.run(host="0.0.0.0", port=PORT, debug=True)
