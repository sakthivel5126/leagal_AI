"""
Legal LLM Service Module.
Integrated with Qwen 2.5 1.5B Legal LLM (Hugging Face Transformers + LoRA).
"""

import os
import zipfile
import shutil
import logging
import json
import re

import torch
from transformers import AutoTokenizer, AutoModelForCausalLM
from peft import PeftModel

from preprocessing import preprocess_document
from schemas import AnalysisResponse
from utils import truncate_text, extract_json_block

logger = logging.getLogger(__name__)

# Base model and paths
BASE_MODEL_NAME = "Qwen/Qwen2.5-1.5B-Instruct"

# Maximum characters of document text to send to the model.
# Qwen2.5-1.5B has a 32k token context; 8000 chars ≈ 2000 tokens —
# well within limits while covering most legal document sections.
MAX_INPUT_CHARS = 8000

# Global variables for model and tokenizer
model = None
tokenizer = None
model_load_error = None
model_loaded = False


def get_project_root() -> str:
    """Traverse up to locate the project root directory (d:\\ideathon)."""
    current = os.path.abspath(os.path.dirname(__file__))
    parent = os.path.dirname(current)   # d:\ideathon\legal-document-assistant
    project_root = os.path.dirname(parent)  # d:\ideathon
    return project_root


def locate_and_extract_model() -> str:
    """Locate legal-qwen-lora.zip, extract and flatten it, and verify contents."""
    project_root = get_project_root()
    zip_path = os.path.join(project_root, "legal-qwen-lora.zip")
    extracted_dir = os.path.join(project_root, "legal-qwen-lora")

    # 1. Locate zip file or existing folder
    if not os.path.exists(zip_path) and not os.path.exists(extracted_dir):
        raise FileNotFoundError(
            f"Could not locate legal-qwen-lora.zip or legal-qwen-lora/ folder "
            f"at project root: {project_root}"
        )

    # 2. Extract if folder does not exist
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

        logger.info("Extraction and flattening complete.")

    # 3. Verify required files are present
    required_files = [
        "adapter_config.json",
        "adapter_model.safetensors",
        "tokenizer.json",
        "tokenizer_config.json",
        "special_tokens_map.json",
    ]
    missing_files = [f for f in required_files if not os.path.exists(os.path.join(extracted_dir, f))]
    if missing_files:
        raise ValueError(
            f"Required model file(s) missing from {extracted_dir}: {', '.join(missing_files)}"
        )

    return extracted_dir


def load_model_and_tokenizer():
    """Load base model and LoRA adapter once at service startup."""
    global model, tokenizer, model_load_error, model_loaded
    try:
        extracted_dir = locate_and_extract_model()

        logger.info("Loading base model: %s", BASE_MODEL_NAME)
        base_model = AutoModelForCausalLM.from_pretrained(
            BASE_MODEL_NAME,
            torch_dtype=torch.float16,
            device_map="auto",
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


# Load at module import (called once; inference is offloaded to a thread in main.py)
load_model_and_tokenizer()


def _try_parse_json(raw: str) -> dict:
    """
    Attempt to parse a JSON object from `raw` using several strategies:

    1. Direct json.loads on the extracted block.
    2. Append common closing suffixes to repair truncated JSON.
    3. Regex extraction of individual list/string fields as a last resort.

    Raises ValueError if all strategies fail.
    """
    # Strategy 1 — clean extraction
    try:
        json_str = extract_json_block(raw)
    except Exception:
        json_str = raw  # fall back to using the raw string

    # Strategy 2 — direct parse
    try:
        parsed = json.loads(json_str)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        pass

    # Strategy 3 — try closing suffixes for truncated JSON
    closing_attempts = ['"}', '"]', '"]}', "}}", ']}', "}"]
    for suffix in closing_attempts:
        try:
            parsed = json.loads(json_str + suffix)
            if isinstance(parsed, dict):
                logger.info("Rescued truncated JSON with suffix: %r", suffix)
                return parsed
        except json.JSONDecodeError:
            pass

    # Strategy 4 — regex field extraction
    data: dict = {}
    for key in ["summary", "dates", "keyFacts", "clauses", "risks", "rights", "legalPhrases"]:
        match = re.search(
            rf'"{key}"\s*:\s*(?:\[(.*?)\]|"(.*?)")',
            json_str,
            re.DOTALL,
        )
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
    """
    Analyze legal document text and return structured insights.

    Uses Qwen 2.5 1.5B + LoRA fine-tune. This function is CPU/GPU-bound
    and MUST be called from a thread pool (via asyncio.run_in_executor)
    so FastAPI's event loop stays responsive.
    """
    logger.info("Starting document analysis using Qwen LoRA model")
    logger.debug("Input preview: %s", truncate_text(text))

    if not model_loaded:
        raise ValueError(
            f"AI service model could not be loaded: {model_load_error}"
        )

    # Preprocess document
    preprocessed = preprocess_document(text)
    clean_txt = preprocessed["clean_text"]

    # Trim input to MAX_INPUT_CHARS (increased from 2000 to 8000).
    # Log a warning when text is actually truncated so it's visible in logs.
    input_text = clean_txt[:MAX_INPUT_CHARS]
    if len(clean_txt) > MAX_INPUT_CHARS:
        logger.warning(
            "Document text truncated from %d to %d characters for inference.",
            len(clean_txt),
            MAX_INPUT_CHARS,
        )

    messages = [
        {
            "role": "system",
            "content": (
                "You are a professional legal analysis AI. Analyze the user's legal document "
                "and respond with a JSON object. The response must follow this JSON schema exactly:\n"
                "{\n"
                '  "summary": "a concise summary of the legal document",\n'
                '  "dates": ["list of important dates like deadlines or effective dates"],\n'
                '  "keyFacts": ["list of key facts and obligations"],\n'
                '  "clauses": ["list of important legal clauses identified"],\n'
                '  "risks": ["list of risks or liabilities identified"]\n'
                "}\n"
                "Do not include any chat prefix or suffix. Return ONLY the JSON object "
                "inside a markdown code block."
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
    # Prime the model to output JSON immediately, reducing preamble hallucinations.
    prompt += "```json\n{\n"

    inputs = tokenizer(prompt, return_tensors="pt").to(model.device)

    with torch.no_grad():
        outputs = model.generate(
            **inputs,
            # Increased from 800 → 1200 so JSON responses are rarely cut off.
            max_new_tokens=1200,
            # Low temperature keeps output structured without being fully greedy.
            do_sample=True,
            temperature=0.1,
            top_p=0.95,
            pad_token_id=tokenizer.pad_token_id,
            eos_token_id=tokenizer.eos_token_id,
        )

    # Decode only newly generated tokens (exclude the prompt)
    generated_tokens = outputs[0][len(inputs.input_ids[0]):]
    raw_output = tokenizer.decode(generated_tokens, skip_special_tokens=True)
    # Re-attach the primed prefix we injected before generation
    raw_output = "```json\n{\n" + raw_output
    logger.info("Inference complete. Parsing response.")

    try:
        data = _try_parse_json(raw_output)
    except ValueError as exc:
        logger.error("JSON parsing failed after all rescue attempts: %s", exc)
        raise

    def to_list(val):
        if isinstance(val, list):
            return [str(x).strip() for x in val if x]
        if isinstance(val, str):
            return [line.strip().lstrip("-*•").strip() for line in val.split("\n") if line.strip()]
        return []

    return AnalysisResponse(
        summary=str(data.get("summary", "")),
        keyFacts=to_list(data.get("keyFacts", [])),
        clauses=to_list(data.get("clauses", [])),
        rights=to_list(data.get("rights", [])),
        dates=to_list(data.get("dates", [])),
        legalPhrases=to_list(data.get("legalPhrases", [])),
        risks=to_list(data.get("risks", [])),
    )
