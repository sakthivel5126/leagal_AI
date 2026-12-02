"""
Lightweight Legal Acts Retrieval module backed by DOCUMENTS/acts_csv.csv.

Matches statutory Act names, section numbers, and legal keywords from an
uploaded document against the Indian Acts corpus (~35k sections).
"""

import csv
import logging
import os
import re
import sys
from collections import defaultdict

csv.field_size_limit(min(sys.maxsize, 10 * 1024 * 1024))

logger = logging.getLogger(__name__)

_STOPWORDS = {
    "the", "and", "for", "that", "with", "this", "from", "shall", "such",
    "have", "been", "being", "under", "which", "where", "there", "their",
    "other", "into", "upon", "than", "then", "also", "made", "make", "said",
    "may", "can", "will", "not", "are", "was", "were", "any", "all", "each",
    "per", "section", "act", "clause", "agreement", "party", "parties",
}


class LegalActsIndex:
    """In-memory keyword & Act-name index for fast statutory lookup."""

    def __init__(self) -> None:
        self.rows: list[dict] = []
        self.act_names_lower: dict[str, list[int]] = defaultdict(list)
        self.term_index: dict[str, list[int]] = defaultdict(list)
        self.loaded = False

    def _locate_csv(self) -> str | None:
        here = os.path.abspath(os.path.dirname(__file__))
        candidates = [
            os.path.join(os.path.dirname(os.path.dirname(here)), "DOCUMENTS", "acts_csv.csv"),
            os.path.join(os.path.dirname(here), "DOCUMENTS", "acts_csv.csv"),
        ]
        for path in candidates:
            if os.path.isfile(path):
                return path
        return None

    def load(self) -> int:
        if self.loaded:
            return len(self.rows)

        csv_path = self._locate_csv()
        if not csv_path:
            logger.warning("acts_csv.csv not found; statutory act matching disabled.")
            self.loaded = True
            return 0

        try:
            with open(csv_path, "r", encoding="utf-8", errors="replace", newline="") as f:
                reader = csv.DictReader(f)
                for idx, row in enumerate(reader):
                    name = (row.get("name") or "").strip()
                    section = (row.get("section") or "").strip()
                    text = (row.get("text") or "").strip()
                    if not name or not text:
                        continue

                    row_id = len(self.rows)
                    self.rows.append({
                        "name": name,
                        "section": section,
                        "text": text,
                    })
                    self.act_names_lower[name.lower()].append(row_id)

                    # Index distinctive tokens from act name + first 350 chars of text
                    tokens = set(re.findall(r"[a-z]{4,}", f"{name} {text[:350]}".lower())) - _STOPWORDS
                    for tok in tokens:
                        bucket = self.term_index[tok]
                        if len(bucket) < 400:
                            bucket.append(row_id)

            self.loaded = True
            logger.info("Indexed %d statutory sections from %s", len(self.rows), csv_path)
            return len(self.rows)
        except Exception as exc:
            logger.warning("Failed to load acts_csv.csv: %s", exc)
            self.loaded = True
            return 0

    def search(self, query: str, limit: int = 8) -> list[dict]:
        if not self.loaded:
            self.load()
        if not self.rows or not query or not query.strip():
            return []

        q_lower = query.lower()
        scores: dict[int, float] = defaultdict(float)

        # Boost exact Act name mentions (e.g., "Indian Contract Act", "Companies Act")
        for act_lower, row_ids in self.act_names_lower.items():
            # Strip trailing year for looser match, e.g., "indian contract act"
            base_name = re.sub(r"\s+\d{4}$", "", act_lower).strip()
            if len(base_name) >= 6 and base_name in q_lower:
                for rid in row_ids[:15]:
                    scores[rid] += 8.0

        # Score by legal/domain keywords
        q_tokens = set(re.findall(r"[a-z]{4,}", q_lower)) - _STOPWORDS
        for tok in list(q_tokens)[:60]:
            for rid in self.term_index.get(tok, []):
                scores[rid] += 1.0

        # Boost explicit section number matches mentioned in query
        sec_nums = set(re.findall(r"\bsection\s+(\d+[a-z]?)\b", q_lower))
        if sec_nums:
            for rid in list(scores.keys()):
                if self.rows[rid]["section"].lower() in sec_nums:
                    scores[rid] += 4.0

        ranked = sorted(scores.items(), key=lambda x: x[1], reverse=True)[:limit]
        results = []
        for rid, score in ranked:
            r = self.rows[rid]
            excerpt = r["text"][:320].strip()
            if len(r["text"]) > 320:
                excerpt += "..."
            results.append({
                "actName": r["name"],
                "section": r["section"] or "General",
                "excerpt": excerpt,
                "score": round(score, 2),
            })
        return results


acts_index = LegalActsIndex()
