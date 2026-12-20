from __future__ import annotations

from typing import Any, Tuple, TypeVar

from loguru import logger
from openai import AzureOpenAI, OpenAI
from pydantic import BaseModel

from ..config import settings

T = TypeVar("T", bound=BaseModel)

_AZURE_OPENAI_API_VERSION = "2024-08-01-preview"
_GEMINI_OPENAI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/"


class BaseAgent:
    def __init__(self):
        self._client: OpenAI | None = None

    @property
    def client(self) -> OpenAI:
        if self._client is None:
            if not settings.llm_configured:
                raise RuntimeError("Chatbot model is not configured")
            if settings.llm_provider == "gemini":
                self._client = OpenAI(
                    api_key=settings.GEMINI_API_KEY.strip(),
                    base_url=_GEMINI_OPENAI_BASE_URL,
                )
            else:
                self._client = AzureOpenAI(
                    api_key=settings.AZURE_OPENAI_API_KEY,
                    api_version=_AZURE_OPENAI_API_VERSION,
                    azure_endpoint=settings.AZURE_OPENAI_ENDPOINT,
                )
        return self._client

    @property
    def model(self) -> str:
        if settings.llm_provider == "gemini":
            return settings.GEMINI_MODEL
        return settings.AZURE_OPENAI_DEPLOYMENT

    def parse(
        self,
        model: str,
        req: Tuple[str, str, float],
        response_schema: type[T],
        max_completion_tokens: int,
    ) -> tuple[T, Any]:
        """Parse LLM response into the given Pydantic schema."""
        system_prompt, user_prompt, temperature = req
        try:
            response = self.client.beta.chat.completions.parse(
                model=model,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                response_format=response_schema,
                temperature=temperature,
                max_completion_tokens=max_completion_tokens,
            )
            raw = response.choices[0].message.parsed
            if raw is None:
                raise ValueError("empty parsed message")
            return response_schema.model_validate(raw.model_dump()), response
        except Exception as e:
            logger.warning(
                "LLM request failed: provider={} error={} status={}",
                settings.llm_provider, type(e).__name__, getattr(e, "status_code", None),
            )
            raise
