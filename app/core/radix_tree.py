from __future__ import annotations

from dataclasses import dataclass, field
from typing import Iterable


@dataclass
class RadixNode:
    label: str
    children: dict[str, "RadixNode"] = field(default_factory=dict)
    meaning: str | None = None


class RadixTree:
    """Radix-Trie (compressed trie) for word -> meaning mapping."""

    def __init__(self) -> None:
        self.root = RadixNode(label="")

    def insert(self, word: str, meaning: str) -> bool:
        """Insert or update a word. Returns True if this is a new word."""
        clean_word = self._normalize_word(word)
        clean_meaning = meaning.strip()
        if not clean_word:
            raise ValueError("word không hợp lệ")
        if not clean_meaning:
            raise ValueError("meaning không hợp lệ")

        node = self.root
        remaining = clean_word

        while True:
            child = node.children.get(remaining[0])
            if child is None:
                node.children[remaining[0]] = RadixNode(label=remaining, meaning=clean_meaning)
                return True

            common_len = self._longest_common_prefix(remaining, child.label)

            if common_len == len(child.label) and common_len == len(remaining):
                is_new_word = child.meaning is None
                child.meaning = clean_meaning
                return is_new_word

            if common_len == len(child.label):
                node = child
                remaining = remaining[common_len:]
                continue

            common_prefix = remaining[:common_len]
            child_suffix = child.label[common_len:]
            new_suffix = remaining[common_len:]

            split_node = RadixNode(label=common_prefix)
            child.label = child_suffix
            split_node.children[child_suffix[0]] = child
            node.children[common_prefix[0]] = split_node

            if not new_suffix:
                split_node.meaning = clean_meaning
                return True

            split_node.children[new_suffix[0]] = RadixNode(label=new_suffix, meaning=clean_meaning)
            return True

    def delete(self, word: str) -> bool:
        clean_word = self._normalize_word(word)
        if not clean_word:
            raise ValueError("word không hợp lệ")

        deleted, _ = self._delete_recursive(node=self.root, remaining=clean_word, is_root=True)
        return deleted

    def search(self, word: str) -> str | None:
        clean_word = self._normalize_word(word)
        if not clean_word:
            raise ValueError("word không hợp lệ")

        node = self.root
        remaining = clean_word

        while remaining:
            child = node.children.get(remaining[0])
            if child is None:
                return None

            if not remaining.startswith(child.label):
                return None

            remaining = remaining[len(child.label):]
            node = child

        return node.meaning

    def items(self) -> list[tuple[str, str]]:
        collected: list[tuple[str, str]] = []
        self._collect_items(node=self.root, prefix="", out=collected)
        collected.sort(key=lambda item: item[0])
        return collected

    def to_visual_tree(self) -> dict:
        return self._node_to_visual(node=self.root, prefix="", is_root=True)

    @staticmethod
    def _normalize_word(word: str) -> str:
        return word.strip().lower()

    @staticmethod
    def _longest_common_prefix(left: str, right: str) -> int:
        index = 0
        limit = min(len(left), len(right))
        while index < limit and left[index] == right[index]:
            index += 1
        return index

    def _delete_recursive(self, node: RadixNode, remaining: str, is_root: bool) -> tuple[bool, bool]:
        if not remaining:
            if node.meaning is None:
                return False, False
            node.meaning = None
        else:
            key = remaining[0]
            child = node.children.get(key)
            if child is None:
                return False, False

            if not remaining.startswith(child.label):
                return False, False

            deleted, prune_child = self._delete_recursive(
                node=child,
                remaining=remaining[len(child.label):],
                is_root=False,
            )
            if not deleted:
                return False, False

            if prune_child:
                node.children.pop(key, None)

        if not is_root:
            if node.meaning is None and not node.children:
                return True, True

            if node.meaning is None and len(node.children) == 1:
                self._merge_with_only_child(node)

        return True, False

    @staticmethod
    def _merge_with_only_child(node: RadixNode) -> None:
        only_child = next(iter(node.children.values()))
        node.label = f"{node.label}{only_child.label}"
        node.meaning = only_child.meaning
        node.children = only_child.children

    def _collect_items(self, node: RadixNode, prefix: str, out: list[tuple[str, str]]) -> None:
        current_word = f"{prefix}{node.label}"
        if node.meaning is not None:
            out.append((current_word, node.meaning))

        for child in self._sorted_children(node.children.values()):
            self._collect_items(node=child, prefix=current_word, out=out)

    def _node_to_visual(self, node: RadixNode, prefix: str, is_root: bool = False) -> dict:
        current_word = f"{prefix}{node.label}"
        children_visual = [
            self._node_to_visual(node=child, prefix=current_word, is_root=False)
            for child in self._sorted_children(node.children.values())
        ]

        return {
            "label": "(root)" if is_root else node.label,
            "word": "" if is_root else current_word,
            "isWord": node.meaning is not None,
            "meaning": node.meaning,
            "children": children_visual,
        }

    @staticmethod
    def _sorted_children(children: Iterable[RadixNode]) -> list[RadixNode]:
        return sorted(children, key=lambda child: child.label)
