"""
Legal LLM Service Module.
Integrated with Qwen 2.5 1.5B Legal LLM (Hugging Face Transformers + LoRA)
and statutory Indian Acts retrieval.
"""

import json
import logging
import os
import re
import shutil
import zipfile

import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

from legal_acts_rag import acts_index
from preprocessing import preprocess_document
from schemas import AnalysisResponse, MatchedAct
from utils import extract_json_block, truncate_text

logger = logging.getLogger(__name__)

BASE_MODEL_NAME = "Qwen/Qwen2.5-1.5B-Instruct"
MAX_INPUT_CHARS = 8000

model = None
tokenizer = None
model_load_error = None
model_loaded = False


def get_project_root() -> str:
    """Traverse up to locate the project root directory (d:\\ideathon)."""
    current = os.path.abspath(os.path.dirname(__file__))
    parent = os.path.dirname(current)
    return os.path.dirname(parent)


def locate_and_extract_model() -> str:
    """Locate legal-qwen-lora.zip, extract and flatten it, and verify contents."""
    project_root = get_project_root()
    zip_path = os.path.join(project_root, "legal-qwen-lora.zip")
    extracted_dir = os.path.join(project_root, "legal-qwen-lora")

    if not os.path.exists(zip_path) and not os.path.exists(extracted_dir):
        raise FileNotFoundError(
            f"Could not locate legal-qwen-lora.zip or legal-qwen-lora/ folder at {project_root}"
        )

    if not os.path.exists(extracted_dir):
        logger.info("Extracting %s to %s", zip_path, extracted_dir)
        os.makedirs(extracted_dir, exist_ok=True)
        with zipfile.ZipFile(zip_path, "r") as zip_ref:
            members = zip_ref.namelist()
            is_nested = any(m.startswith("content/legal-qwen-lora/") for m in members)

            for member in members:
                if is_nested:
                    if not member.startswith("content/legal-qwen-lora/"):
                        continue
                    rel_path = os.path.relpath(member, "content/legal-qwen-lora/")
                    if rel_path == ".":
                        continue
                else:
                    rel_path = member

                target_path = os.path.join(extracted_dir, rel_path)
                if member.endswith("/"):
                    os.makedirs(target_path, exist_ok=True)
                else:
                    os.makedirs(os.path.dirname(target_path), exist_ok=True)
                    with zip_ref.open(member) as source, open(target_path, "wb") as target:
                        shutil.copyfileobj(source, target)

    required_files = [
        "adapter_config.json",
        "adapter_model.safetensors",
        "tokenizer.json",
        "tokenizer_config.json",
        "special_tokens_map.json",
    ]
    missing_files = [f for f in required_files if not os.path.exists(os.path.join(extracted_dir, f))]
    if missing_files:
        raise ValueError(f"Required model file(s) missing from {extracted_dir}: {', '.join(missing_files)}")

    return extracted_dir


def load_model_and_tokenizer():
    """Load base model and LoRA adapter once at service startup."""
    global model, tokenizer, model_load_error, model_loaded
    try:
        extracted_dir = locate_and_extract_model()
        dtype = torch.float16 if torch.cuda.is_available() else torch.float32
        device_map = "auto" if torch.cuda.is_available() else None

        logger.info("Loading base model: %s (cuda=%s)", BASE_MODEL_NAME, torch.cuda.is_available())
        try:
            base_model = AutoModelForCausalLM.from_pretrained(
                BASE_MODEL_NAME,
                dtype=dtype,
                device_map=device_map,
                local_files_only=True,
            )
        except Exception:
            base_model = AutoModelForCausalLM.from_pretrained(
                BASE_MODEL_NAME,
                dtype=dtype,
                device_map=device_map,
            )

        logger.info("Loading LoRA adapter from: %s", extracted_dir)
        base_model.load_adapter(extracted_dir)
        model = base_model
        model.eval()

        logger.info("Loading tokenizer from: %s", extracted_dir)
        tokenizer = AutoTokenizer.from_pretrained(extracted_dir)

        model_loaded = True
        logger.info("Model and tokenizer loaded successfully.")
    except Exception as e:
        model_load_error = e
        logger.error("Failed to load model or tokenizer: %s", e, exc_info=True)


if os.environ.get("LIGHTWEIGHT_MODE", "").strip().lower() not in ("1", "true", "yes"):
    load_model_and_tokenizer()
else:
    logger.info("LIGHTWEIGHT_MODE enabled — skipping base LLM load and using RAG + deterministic extractor.")


def _prepare_input_text(clean_txt: str) -> str:
    """Keep full text if within limit, or preserve both opening and closing clauses."""
    if len(clean_txt) <= MAX_INPUT_CHARS:
        return clean_txt
    logger.warning(
        "Document text (%d chars) exceeds %d chars; sampling head and tail sections.",
        len(clean_txt),
        MAX_INPUT_CHARS,
    )
    head = clean_txt[:5500]
    tail = clean_txt[-2300:]
    return f"{head}\n\n[... middle section truncated ...]\n\n{tail}"


def _try_parse_json(raw: str) -> dict:
    """Attempt to parse a JSON object from raw model output with repair fallbacks."""
    try:
        json_str = extract_json_block(raw)
    except Exception:
        json_str = raw

    try:
        parsed = json.loads(json_str)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    for suffix in ['"}', '"]', '"]}', "}}", ']}', "}"]:
        try:
            parsed = json.loads(json_str + suffix)
            if isinstance(parsed, dict):
                logger.info("Rescued truncated JSON with suffix: %r", suffix)
                return parsed
        except json.JSONDecodeError:
            pass

    data: dict = {}
    for key in ["summary", "dates", "keyFacts", "clauses", "rights", "legalPhrases", "risks"]:
        match = re.search(rf'"{key}"\s*:\s*(?:\[(.*?)\]|"(.*?)")', json_str, re.DOTALL)
        if match:
            if match.group(1):
                data[key] = re.findall(r'"(.*?)"', match.group(1))
            elif match.group(2):
                data[key] = match.group(2)

    if data:
        logger.info("Rescued partial JSON via regex extraction.")
        return data

    raise ValueError(f"Could not parse JSON from model output. Raw snippet: {json_str[:200]}")


def analyze_document(text: str) -> AnalysisResponse:
    """Analyze legal document text with Qwen 2.5 1.5B + LoRA and match statutory Acts."""
    logger.info("Starting document analysis using Qwen LoRA model")
    logger.debug("Input preview: %s", truncate_text(text))

    if not model_loaded:
        raise ValueError(f"AI service model could not be loaded: {model_load_error}")

    preprocessed = preprocess_document(text)
    clean_txt = preprocessed["clean_text"]
    input_text = _prepare_input_text(clean_txt)

    messages = [
        {
            "role": "system",
            "content": (
                "You are a professional legal analysis AI. Analyze the user's legal document "
                "and respond with a JSON object matching this exact schema:\n"
                "{\n"
                '  "summary": "a concise summary of the legal document",\n'
                '  "keyFacts": ["list of key facts and parties"],\n'
                '  "clauses": ["list of important legal clauses identified"],\n'
                '  "rights": ["list of rights and obligations of the parties"],\n'
                '  "dates": ["list of important dates, deadlines, or durations"],\n'
                '  "legalPhrases": ["notable legal terms or Latin/statutory phrases"],\n'
                '  "risks": ["list of potential legal risks or liabilities"]\n'
                "}\n"
                "Return ONLY the JSON object inside a ```json markdown code block."
            ),
        },
        {
            "role": "user",
            "content": f"Analyze the following legal document:\n\n{input_text}",
        },
    ]

    prompt = tokenizer.apply_chat_template(
        messages,
        tokenize=False,
        add_generation_prompt=True,
    )
    prompt += "```json\n{\n"

    inputs = tokenizer(prompt, return_tensors="pt").to(model.device)

    with torch.no_grad():
        outputs = model.generate(
            **inputs,
            max_new_tokens=1400,
            do_sample=True,
            temperature=0.1,
            top_p=0.95,
            pad_token_id=tokenizer.pad_token_id,
            eos_token_id=tokenizer.eos_token_id,
        )

    generated_tokens = outputs[0][len(inputs.input_ids[0]):]
    raw_output = "```json\n{\n" + tokenizer.decode(generated_tokens, skip_special_tokens=True)
    logger.info("Inference complete. Parsing response.")

    data = _try_parse_json(raw_output)

    def to_list(val):
        if isinstance(val, list):
            return [str(x).strip() for x in val if x]
        if isinstance(val, str):
            return [line.strip().lstrip("-*•").strip() for line in val.split("\n") if line.strip()]
        return []

    matched_acts = [MatchedAct(**item) for item in acts_index.search(clean_txt, limit=5)]

    return AnalysisResponse(
        summary=str(data.get("summary", "")),
        keyFacts=to_list(data.get("keyFacts", [])),
        clauses=to_list(data.get("clauses", [])),
        rights=to_list(data.get("rights", [])),
        dates=to_list(data.get("dates", [])),
        legalPhrases=to_list(data.get("legalPhrases", [])),
        risks=to_list(data.get("risks", [])),
        matchedActs=matched_acts,
        wordCount=preprocessed["word_count"],
        sentenceCount=preprocessed["sentence_count"],
        inferenceMode="qwen-lora-model",
    )


def analyze_document_lightweight(text: str) -> AnalysisResponse:
    """Deterministic CPU-friendly extraction + Indian Acts RAG when LLM weights are unavailable or disabled."""
    preprocessed = preprocess_document(text)
    clean_txt = preprocessed["clean_text"]
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", clean_txt) if len(s.strip()) > 15]

    summary = " ".join(sentences[:3]) if sentences else clean_txt[:400]
    dates = list(dict.fromkeys(re.findall(
        r"\b(?:\d{1,2}[-/]\d{1,2}[-/]\d{2,4}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4}|\d+\s+(?:days?|months?|years?))\b",
        clean_txt,
    )))[:10]

    clause_kw = ("shall", "hereby", "termination", "indemnif", "confidential", "arbitration", "jurisdiction", "liability", "payment", "warranty")
    clauses = [s for s in sentences if any(k in s.lower() for k in clause_kw)][:8]

    rights_kw = ("right to", "entitled to", "obligation", "must", "shall not", "duty", "agree to")
    rights = [s for s in sentences if any(k in s.lower() for k in rights_kw)][:6]

    risk_kw = ("penalty", "liable", "breach", "terminate", "forfeit", "damages", "default", "indemnity", "dispute", "void")
    risks = [s for s in sentences if any(k in s.lower() for k in risk_kw)][:6]

    phrase_matches = re.findall(
        r"\b(?:force majeure|bona fide|prima facie|hereinafter|whereas|notwithstanding|inter alia|mutatis mutandis|arbitration|indemnification)\b",
        clean_txt,
        re.I,
    )
    legal_phrases = list(dict.fromkeys(p.lower() for p in phrase_matches))[:10]
    matched_acts = [MatchedAct(**item) for item in acts_index.search(clean_txt, limit=5)]

    return AnalysisResponse(
        summary=summary,
        keyFacts=sentences[:5],
        clauses=clauses,
        rights=rights,
        dates=dates,
        legalPhrases=legal_phrases,
        risks=risks,
        matchedActs=matched_acts,
        wordCount=preprocessed["word_count"],
        sentenceCount=preprocessed["sentence_count"],
        inferenceMode="lightweight-rag-fallback",
    )


def answer_document_question(text: str, question: str) -> tuple[str, list[MatchedAct], str]:
    """Answer a question strictly grounded in the document text and Indian Acts RAG."""
    preprocessed = preprocess_document(text)
    clean_txt = preprocessed["clean_text"]
    citations = [MatchedAct(**item) for item in acts_index.search(f"{question} {clean_txt[:600]}", limit=4)]

    lightweight = os.environ.get("LIGHTWEIGHT_MODE", "").strip().lower() in ("1", "true", "yes")
    if model_loaded and not lightweight:
        messages = [
            {
                "role": "system",
                "content": (
                    "You are a legal document assistant. Answer the user's question using ONLY "
                    "the provided document text. Do not invent legal provisions or case citations. "
                    "If the document does not state the answer, say so clearly."
                ),
            },
            {
                "role": "user",
                "content": f"Document:\n{clean_txt[:5000]}\n\nQuestion: {question}",
            },
        ]
        prompt = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)
        inputs = tokenizer(prompt, return_tensors="pt").to(model.device)
        with torch.no_grad():
            outputs = model.generate(**inputs, max_new_tokens=350, do_sample=False, pad_token_id=tokenizer.pad_token_id)
        ans = tokenizer.decode(outputs[0][len(inputs.input_ids[0]):], skip_special_tokens=True).strip()
        return ans or "No relevant answer could be generated from the document.", citations, "qwen-lora-model"

    # Grounded extractive fallback
    q_words = {w for w in re.findall(r"[a-zA-Z]{3,}", question.lower()) if w not in {"what", "when", "where", "which", "does", "this", "that", "with", "from", "have", "about"}}
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", clean_txt) if len(s.strip()) > 10]
    scored = sorted(
        ((sum(1 for w in q_words if w in s.lower()), s) for s in sentences),
        key=lambda x: x[0],
        reverse=True,
    )
    top = [s for score, s in scored[:3] if score > 0]
    if top:
        answer = "Based on the uploaded document:\n\n" + "\n".join(f"- {s}" for s in top)
    else:
        answer = "No exact match for that question was found in the uploaded document text."
    return answer, citations, "lightweight-rag-fallback"
