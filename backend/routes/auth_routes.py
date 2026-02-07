# routes/auth_routes.py
from flask import Blueprint, request, jsonify
from services.auth_service import hash_password, create_token, verify_password
from db import models

auth_bp = Blueprint("auth", __name__)

@auth_bp.route("/signup", methods=["POST"])
def signup():
    data = request.get_json() or {}
    email = data.get("email")
    pw = data.get("password")
    if not email or not pw:
        return {"error": "email and password required"}, 400
    if models.find_user_by_email(email):
        return {"error": "email exists"}, 400
    pw_hash = hash_password(pw)
    uid = models.create_user(email, pw_hash)
    token = create_token(uid)
    return jsonify({"token": token}), 201

@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    email = data.get("email")
    pw = data.get("password")
    if not email or not pw:
        return {"error": "email and password required"}, 400
    user = models.find_user_by_email(email)
    if not user:
        return {"error": "invalid credentials"}, 401
    if not verify_password(pw, user.get("password","")):
        return {"error": "invalid credentials"}, 401
    token = create_token(user["_id"])
    return jsonify({"token": token})
