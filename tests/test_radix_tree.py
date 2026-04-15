import unittest

from app.core.radix_tree import RadixTree


class RadixTreeTests(unittest.TestCase):
    def setUp(self) -> None:
        self.tree = RadixTree()

    def test_insert_and_search_basic(self) -> None:
        created = self.tree.insert("apple", "qua tao")
        self.assertTrue(created)
        self.assertEqual(self.tree.search("apple"), "qua tao")

    def test_insert_update_meaning(self) -> None:
        self.tree.insert("book", "quyen sach")
        created = self.tree.insert("book", "sach")
        self.assertFalse(created)
        self.assertEqual(self.tree.search("book"), "sach")

    def test_prefix_split_insert(self) -> None:
        self.tree.insert("apple", "qua tao")
        self.tree.insert("app", "ung dung")
        self.tree.insert("application", "ung dung lon")

        self.assertEqual(self.tree.search("app"), "ung dung")
        self.assertEqual(self.tree.search("apple"), "qua tao")
        self.assertEqual(self.tree.search("application"), "ung dung lon")

    def test_delete_word_that_is_prefix_of_others(self) -> None:
        self.tree.insert("do", "lam")
        self.tree.insert("dog", "con cho")
        self.tree.insert("dove", "chim bo cau")

        self.assertTrue(self.tree.delete("do"))
        self.assertIsNone(self.tree.search("do"))
        self.assertEqual(self.tree.search("dog"), "con cho")
        self.assertEqual(self.tree.search("dove"), "chim bo cau")

    def test_delete_leaf_and_merge(self) -> None:
        self.tree.insert("car", "xe hoi")
        self.tree.insert("cart", "xe day")
        self.tree.insert("cat", "con meo")

        self.assertTrue(self.tree.delete("cart"))
        self.assertIsNone(self.tree.search("cart"))
        self.assertEqual(self.tree.search("car"), "xe hoi")
        self.assertEqual(self.tree.search("cat"), "con meo")

    def test_delete_not_found(self) -> None:
        self.tree.insert("hello", "xin chao")
        self.assertFalse(self.tree.delete("help"))

    def test_items_sorted(self) -> None:
        self.tree.insert("banana", "chuoi")
        self.tree.insert("apple", "tao")
        self.tree.insert("apricot", "mo")

        items = self.tree.items()
        self.assertEqual(
            items,
            [
                ("apple", "tao"),
                ("apricot", "mo"),
                ("banana", "chuoi"),
            ],
        )


if __name__ == "__main__":
    unittest.main()
