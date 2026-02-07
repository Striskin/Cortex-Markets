# routes/user_routes.py
from flask import Blueprint, request, jsonify
from services.auth_service import decode_token
from db import models

user_bp = Blueprint("user", __name__)

def _auth_user(req):
    auth = req.headers.get("Authorization")
    if not auth:
        return None
    parts = auth.split()
    if len(parts) != 2:
        return None
    token = parts[1]
    uid = decode_token(token)
    if not uid:
        return None
    return models.find_user_by_id(uid)

@user_bp.route("/me", methods=["GET"])
def me():
    u = _auth_user(request)
    if not u:
        return {"error": "unauthenticated"}, 401
    return jsonify({"user": models.public_user_safe(u)})

@user_bp.route("/subscribe", methods=["POST"])
def subscribe():
    u = _auth_user(request)
    if not u:
        return {"error": "unauthenticated"}, 401
    data = request.get_json() or {}
    card_last4 = data.get("card_last4", "0000")
    sub = {"plan": "monthly", "price": 10.99, "card_last4": card_last4}
    ok = models.update_user_subscription(str(u["_id"]), sub)
    if not ok:
        return {"error": "failed"}, 500
    return {"status": "subscribed"}
    
@user_bp.route("/unsubscribe", methods=["POST"])
def unsubscribe():
    u = _auth_user(request)
    if not u:
        return {"error": "unauthenticated"}, 401
    ok = models.cancel_subscription(str(u["_id"]))
    if not ok:
        return {"error": "failed to cancel"}, 500
    return {"status": "unsubscribed"}
