# db/models.py
import os
from dotenv import load_dotenv
from pymongo import MongoClient
from bson import ObjectId


load_dotenv()
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
client = MongoClient(MONGO_URI)
db = client["cortexdb"] 
users = db.users

# ensure index once, ignore error if exists
try:
    users.create_index("email", unique=True)
except Exception:
    pass

def create_user(email: str, password_hash: str):
    doc = {
        "email": email,
        "password": password_hash,
        "created_at": None,
        "subscribed": False,
        "subscription": None,
        "profile": {}
    }
    res = users.insert_one(doc)
    return str(res.inserted_id)

def find_user_by_email(email: str):
    return users.find_one({"email": email})

def find_user_by_id(uid: str):
    try:
        return users.find_one({"_id": ObjectId(uid)})
    except Exception:
        return None

def public_user_safe(user_doc):
    if not user_doc:
        return None
    return {
        "id": str(user_doc.get("_id")),
        "email": user_doc.get("email"),
        "subscribed": bool(user_doc.get("subscribed", False)),
        "profile": user_doc.get("profile", {})
    }

def update_user_subscription(uid: str, sub_obj: dict):
    try:
        users.update_one({"_id": ObjectId(uid)}, {"$set": {"subscribed": True, "subscription": sub_obj}})
        return True
    except Exception:
        return False

def cancel_subscription(uid: str):
    try:
        users.update_one({"_id": ObjectId(uid)}, {"$set": {"subscribed": False, "subscription": None}})
        return True
    except Exception:
        return False
