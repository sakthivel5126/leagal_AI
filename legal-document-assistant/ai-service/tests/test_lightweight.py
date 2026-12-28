import os
import sys
import unittest
from pathlib import Path

AI_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(AI_DIR))
os.environ["LIGHTWEIGHT_MODE"] = "true"

import preprocessing  # noqa: E402
from schemas import AnalysisResponse, AskResponse  # noqa: E402


class LightweightTests(unittest.TestCase):
    def test_preprocessing_and_schemas(self):
        sample = "This Agreement is effective 15 January 2026. Either party may terminate with 30 days notice."
        res = preprocessing.preprocess_document(sample)
        self.assertGreater(res["word_count"], 5)
        self.assertIn("Agreement", res["clean_text"])
        resp = AnalysisResponse(
            summary="Test summary",
            keyFacts=[],
            clauses=["Termination with 30 days notice"],
            rights=[],
            dates=["15 January 2026"],
            legalPhrases=[],
            risks=[],
            inferenceMode="lightweight-rag-fallback",
        )
        self.assertEqual(resp.inferenceMode, "lightweight-rag-fallback")
        ask = AskResponse(answer="30 days notice.", inferenceMode="lightweight-rag-fallback")
        self.assertIn("not formal legal advice", ask.disclaimer)


if __name__ == "__main__":
    unittest.main()
