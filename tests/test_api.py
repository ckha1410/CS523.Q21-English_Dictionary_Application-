import unittest
from uuid import uuid4

from app import create_app


class DictionaryApiTests(unittest.TestCase):
    def setUp(self) -> None:
        app = create_app()
        app.config["TESTING"] = True
        self.client = app.test_client()
        self.created_words: list[str] = []

    def tearDown(self) -> None:
        for word in self.created_words:
            self.client.delete(f"/api/words/{word}")

    def _unique_word(self, prefix: str) -> str:
        token = uuid4().hex[:8]
        return f"{prefix}{token}"

    def _state_count(self) -> int:
        state_res = self.client.get("/api/state")
        self.assertEqual(state_res.status_code, 200)
        state_data = state_res.get_json()
        return int(state_data["entryCount"])

    def test_add_search_delete_flow(self) -> None:
        baseline_count = self._state_count()
        word = self._unique_word("zetaapple")

        add_res = self.client.post(
            "/api/words",
            json={"word": word, "meaning": "quả táo kiểm thử"},
        )
        self.assertEqual(add_res.status_code, 200)
        add_data = add_res.get_json()
        self.assertEqual(add_data["state"]["entryCount"], baseline_count + 1)
        self.created_words.append(word)

        search_res = self.client.get(f"/api/words/{word}")
        self.assertEqual(search_res.status_code, 200)
        search_data = search_res.get_json()
        self.assertEqual(search_data["meaning"], "quả táo kiểm thử")

        delete_res = self.client.delete(f"/api/words/{word}")
        self.assertEqual(delete_res.status_code, 200)
        delete_data = delete_res.get_json()
        self.assertEqual(delete_data["state"]["entryCount"], baseline_count)

        self.created_words.remove(word)

        missing_res = self.client.get(f"/api/words/{word}")
        self.assertEqual(missing_res.status_code, 404)
        missing_data = missing_res.get_json()
        self.assertEqual(missing_data["state"]["entryCount"], baseline_count)

    def test_state_changes_on_prefix_cases(self) -> None:
        baseline_count = self._state_count()
        base = self._unique_word("zpref")
        word_1 = f"{base}a"
        word_2 = f"{base}able"
        word_3 = f"{base}ation"

        add_1 = self.client.post("/api/words", json={"word": word_1, "meaning": "tiền tố gốc"})
        self.assertEqual(add_1.status_code, 200)

        add_2 = self.client.post("/api/words", json={"word": word_2, "meaning": "nhánh thứ nhất"})
        self.assertEqual(add_2.status_code, 200)

        add_3 = self.client.post("/api/words", json={"word": word_3, "meaning": "nhánh thứ hai"})
        self.assertEqual(add_3.status_code, 200)

        self.created_words.extend([word_1, word_2, word_3])

        state_res = self.client.get("/api/state")
        self.assertEqual(state_res.status_code, 200)
        state_data = state_res.get_json()
        self.assertEqual(state_data["entryCount"], baseline_count + 3)

        del_res = self.client.delete(f"/api/words/{word_1}")
        self.assertEqual(del_res.status_code, 200)
        del_data = del_res.get_json()
        self.assertEqual(del_data["state"]["entryCount"], baseline_count + 2)
        self.created_words.remove(word_1)

        search_2 = self.client.get(f"/api/words/{word_2}")
        self.assertEqual(search_2.status_code, 200)
        self.assertEqual(search_2.get_json()["meaning"], "nhánh thứ nhất")

        search_3 = self.client.get(f"/api/words/{word_3}")
        self.assertEqual(search_3.status_code, 200)
        self.assertEqual(search_3.get_json()["meaning"], "nhánh thứ hai")


if __name__ == "__main__":
    unittest.main()
