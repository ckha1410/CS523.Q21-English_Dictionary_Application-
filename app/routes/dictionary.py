from __future__ import annotations

from flask import Blueprint, jsonify, render_template, request

from app.services.dictionary_service import DictionaryService


dictionary_bp = Blueprint("dictionary", __name__)
service = DictionaryService()


@dictionary_bp.get("/")
def home():
    return render_template("index.html")


@dictionary_bp.get("/api/state")
def get_state():
    return jsonify(service.snapshot())


@dictionary_bp.post("/api/words")
def add_word():
    payload = request.get_json(silent=True) or {}
    word = str(payload.get("word", "")).strip().lower()
    meaning = str(payload.get("meaning", "")).strip()

    if not word or not meaning:
        return jsonify({"message": "word và meaning là bắt buộc", "state": service.snapshot()}), 400

    try:
        created = service.add_word(word=word, meaning=meaning)
    except ValueError as ex:
        return jsonify({"message": str(ex), "state": service.snapshot()}), 400
    except Exception:
        return jsonify({"message": "Không thể thêm mục từ", "state": service.snapshot()}), 500

    if created:
        message = "Thêm từ thành công"
    else:
        message = "Cập nhật nghĩa của từ thành công"

    return jsonify({"message": message, "state": service.snapshot()})


@dictionary_bp.delete("/api/words/<word>")
def delete_word(word: str):
    clean_word = word.strip().lower()
    if not clean_word:
        return jsonify({"message": "word không hợp lệ", "state": service.snapshot()}), 400

    try:
        deleted = service.remove_word(word=clean_word)
    except ValueError as ex:
        return jsonify({"message": str(ex), "state": service.snapshot()}), 400
    except Exception:
        return jsonify({"message": "Không thể xóa mục từ", "state": service.snapshot()}), 500

    if not deleted:
        return jsonify({"message": "Không tìm thấy từ để xóa", "state": service.snapshot()}), 404

    return jsonify({"message": "Xóa từ thành công", "state": service.snapshot()})


@dictionary_bp.get("/api/words/<word>")
def search_word(word: str):
    clean_word = word.strip().lower()
    if not clean_word:
        return jsonify({"message": "word không hợp lệ", "state": service.snapshot()}), 400

    try:
        meaning = service.find_meaning(word=clean_word)
    except ValueError as ex:
        return jsonify({"message": str(ex), "state": service.snapshot()}), 400
    except Exception:
        return jsonify({"message": "Không thể tìm nghĩa từ", "state": service.snapshot()}), 500

    if meaning is None:
        return jsonify({"message": "Không tìm thấy nghĩa của từ", "state": service.snapshot()}), 404

    return jsonify({"word": clean_word, "meaning": meaning, "state": service.snapshot()})
