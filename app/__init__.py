from flask import Flask

from .routes.dictionary import dictionary_bp


def create_app() -> Flask:
    app = Flask(__name__)
    app.register_blueprint(dictionary_bp)
    return app
