from __future__ import annotations

from app.core.radix_tree import RadixTree


DEFAULT_SEED_ENTRIES: list[tuple[str, str]] = [
    ("apple", "quả táo"),
    ("airport", "sân bay"),
    ("artist", "nghệ sĩ"),
    ("autumn", "mùa thu"),
    ("banana", "quả chuối"),
    ("beach", "bãi biển"),
    ("book", "quyển sách"),
    ("bridge", "cây cầu"),
    ("butterfly", "con bướm"),
    ("cat", "con mèo"),
    ("city", "thành phố"),
    ("cloud", "đám mây"),
    ("coffee", "cà phê"),
    ("dog", "con chó"),
    ("doctor", "bác sĩ"),
    ("dragon", "rồng"),
    ("computer", "máy tính"),
    ("dictionary", "từ điển"),
    ("dream", "giấc mơ"),
    ("earth", "trái đất"),
    ("education", "giáo dục"),
    ("engineer", "kỹ sư"),
    ("family", "gia đình"),
    ("flower", "bông hoa"),
    ("forest", "khu rừng"),
    ("friend", "bạn bè"),
    ("future", "tương lai"),
    ("garden", "khu vườn"),
    ("gold", "vàng"),
    ("happiness", "hạnh phúc"),
    ("house", "ngôi nhà"),
    ("island", "hòn đảo"),
    ("journey", "hành trình"),
    ("king", "vua"),
    ("language", "ngôn ngữ"),
    ("library", "thư viện"),
    ("light", "ánh sáng"),
    ("market", "chợ"),
    ("memory", "ký ức"),
    ("mountain", "núi"),
    ("music", "âm nhạc"),
    ("nature", "thiên nhiên"),
    ("night", "ban đêm"),
    ("ocean", "đại dương"),
    ("orange", "quả cam"),
    ("painting", "bức tranh"),
    ("pencil", "bút chì"),
    ("planet", "hành tinh"),
    ("poetry", "thơ ca"),
    ("rain", "mưa"),
    ("river", "dòng sông"),
    ("school", "trường học"),
    ("science", "khoa học"),
    ("sea", "biển"),
    ("silver", "bạc"),
    ("smile", "nụ cười"),
    ("spring", "mùa xuân"),
    ("star", "ngôi sao"),
    ("story", "câu chuyện"),
    ("student", "học sinh"),
    ("summer", "mùa hè"),
    ("teacher", "giáo viên"),
    ("technology", "công nghệ"),
    ("theater", "nhà hát"),
    ("time", "thời gian"),
    ("train", "tàu hỏa"),
    ("travel", "du lịch"),
    ("tree", "cây xanh"),
    ("university", "trường đại học"),
    ("victory", "chiến thắng"),
    ("village", "làng quê"),
    ("voice", "giọng nói"),
    ("water", "nước"),
    ("window", "cửa sổ"),
    ("winter", "mùa đông"),
    ("world", "thế giới"),
    ("youth", "tuổi trẻ"),
    ("zebra", "ngựa vằn"),
]


class DictionaryService:
    def __init__(self, preload_seed: bool = True) -> None:
        self.tree = RadixTree()
        if preload_seed:
            for word, meaning in DEFAULT_SEED_ENTRIES:
                self.tree.insert(word=word, meaning=meaning)

    def add_word(self, word: str, meaning: str) -> bool:
        return self.tree.insert(word=word, meaning=meaning)

    def remove_word(self, word: str) -> bool:
        return self.tree.delete(word=word)

    def find_meaning(self, word: str) -> str | None:
        return self.tree.search(word=word)

    def snapshot(self) -> dict:
        entries = [
            {"word": word, "meaning": meaning}
            for word, meaning in self.tree.items()
        ]

        return {
            "entryCount": len(entries),
            "entries": entries,
            "tree": self.tree.to_visual_tree(),
        }
