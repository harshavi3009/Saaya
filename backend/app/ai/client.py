"""AI client with fallback chain: DeepSeek -> Gemini -> NVIDIA.

Provides:
- chat(messages, json_mode=True) -> (text, provider)
- vision(image_bytes, prompt) -> (text, provider)  # uses vision-capable fallbacks
"""
import os
import time
import httpx
from typing import List, Dict, Tuple
from dotenv import load_dotenv

from ..db import BACKEND_DIR

load_dotenv(BACKEND_DIR / ".env")

TIMEOUT = float(os.getenv("AI_TIMEOUT_SECONDS", "20"))

# Provider configs from env - text models
PROVIDERS_TEXT = [
    {
        "name": "deepseek",
        "base_url": os.getenv("AI_PRIMARY_BASE_URL", "https://api.deepseek.com"),
        "key": os.getenv("AI_PRIMARY_KEY"),
        "model": os.getenv("AI_PRIMARY_MODEL", "deepseek-chat"),
    },
    {
        "name": "gemini",
        "base_url": os.getenv("AI_FALLBACK1_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai/"),
        "key": os.getenv("AI_FALLBACK1_KEY"),
        "model": os.getenv("AI_FALLBACK1_MODEL"),
    },
    {
        "name": "nvidia",
        "base_url": os.getenv("AI_FALLBACK2_BASE_URL", "https://integrate.api.nvidia.com/v1"),
        "key": os.getenv("AI_FALLBACK2_KEY"),
        "model": os.getenv("AI_FALLBACK2_MODEL"),
    },
]

# Provider configs from env - vision models
PROVIDERS_VISION = [
    {
        "name": "gemini",
        "base_url": os.getenv("AI_FALLBACK1_BASE_URL", "https://generativelanguage.googleapis.com/v1beta/openai/"),
        "key": os.getenv("AI_FALLBACK1_KEY"),
        "model": os.getenv("AI_FALLBACK1_VISION_MODEL"),
    },
    {
        "name": "nvidia",
        "base_url": os.getenv("AI_FALLBACK2_BASE_URL", "https://integrate.api.nvidia.com/v1"),
        "key": os.getenv("AI_FALLBACK2_KEY"),
        "model": os.getenv("AI_FALLBACK2_VISION_MODEL"),
    },
]


def _url(base_url: str) -> str:
    """Join base URL + path safely: works with or without a trailing slash
    (https://api.deepseek.com and .../v1beta/openai/ both work)."""
    return base_url.rstrip("/") + "/chat/completions"


def _post_chat(base_url: str, key: str, model: str, messages: List[Dict], json_mode: bool) -> str:
    """Call OpenAI-compatible chat completions endpoint."""
    headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}
    payload = {
        "model": model,
        "messages": messages,
        "temperature": 0.1,
    }
    if json_mode:
        payload["response_format"] = {"type": "json_object"}

    with httpx.Client(timeout=TIMEOUT) as client:
        resp = client.post(_url(base_url), headers=headers, json=payload)
        if resp.status_code == 400 and json_mode:
            # some models (often on NVIDIA) don't support JSON mode: ask again without it
            payload.pop("response_format", None)
            resp = client.post(_url(base_url), headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"] or ""


def _post_vision(base_url: str, key: str, model: str, image_bytes: bytes, prompt: str,
                 mime: str = "image/jpeg") -> str:
    """Call OpenAI-compatible vision endpoint with image."""
    import base64
    b64 = base64.b64encode(image_bytes).decode("utf-8")
    headers = {"Authorization": f"Bearer {key}", "Content-Type": "application/json"}
    payload = {
        "model": model,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}},
                ],
            }
        ],
        "temperature": 0.1,
        "max_tokens": 2000,
    }

    with httpx.Client(timeout=TIMEOUT) as client:
        resp = client.post(_url(base_url), headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()
        return data["choices"][0]["message"]["content"] or ""


# A model name in .env may be a comma list ("gemini-3.5-flash-lite,gemini-flash-lite-latest"): the next one is
# tried when one fails. Free keys have a per-minute limit PER MODEL, so a model that answered 429 (too many
# requests) is skipped for a minute instead of being asked again straight away.
_cooldown: Dict[str, float] = {}
COOLDOWN_SECONDS = 60


def _models(p: dict) -> List[str]:
    names = [m.strip() for m in (p["model"] or "").split(",") if m.strip()]
    now = time.time()
    ready = [m for m in names if _cooldown.get(m, 0) <= now]
    return ready or names[:1]          # all cooling down: still try the first one


def _try_models(p: dict, call) -> str:
    last = None
    for m in _models(p):
        try:
            return call(m)
        except Exception as e:
            last = e
            if "429" in str(e):
                _cooldown[m] = time.time() + COOLDOWN_SECONDS
            print(f"[ai] {p['name']} {m} failed: {e}")
    raise last or RuntimeError("no model configured")


def chat(messages: List[Dict], json_mode: bool = True) -> Tuple[str, str]:
    """
    Try providers in order: DeepSeek -> Gemini -> NVIDIA.
    Returns (text, provider_name).
    Raises if all providers fail (caller should handle fallback to cache).
    """
    last_error = None
    for p in PROVIDERS_TEXT:
        if not p["key"] or not p["model"]:
            continue
        try:
            text = _try_models(p, lambda m: _post_chat(p["base_url"], p["key"], m, messages, json_mode))
            return text, p["name"]
        except Exception as e:
            print(f"[ai] {p['name']} failed: {e}")
            last_error = e
            continue
    raise RuntimeError(f"All text providers failed. Last error: {last_error}")


def vision(image_bytes: bytes, prompt: str, mime: str = "image/jpeg") -> Tuple[str, str]:
    """
    Try vision providers in order: Gemini -> NVIDIA.
    Returns (text, provider_name).
    Raises if all providers fail.
    """
    last_error = None
    for p in PROVIDERS_VISION:
        if not p["key"] or not p["model"]:
            continue
        try:
            text = _try_models(p, lambda m: _post_vision(p["base_url"], p["key"], m, image_bytes, prompt, mime))
            return text, p["name"]
        except Exception as e:
            print(f"[ai] {p['name']} vision failed: {e}")
            last_error = e
            continue
    raise RuntimeError(f"All vision providers failed. Last error: {last_error}")
