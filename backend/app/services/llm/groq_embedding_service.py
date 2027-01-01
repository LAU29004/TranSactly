from app.services.assistant.untrusted_data import classification_messages
from app.config.settings import settings
from app.services.llm.groq_service import complete, live_enabled
import logging

logger = logging.getLogger(__name__)


def classify_text_via_groq(text: str, contextual_options: list) -> str:
    """
    Uses Llama 3.3 to directly match text to a specific category option.
    Replaces mathematical embedding similarity checks.
    """
    if not live_enabled():
        from app.services.intelligence.decision_engine import classify_by_keyword
        category = classify_by_keyword(text)
        return category if category in contextual_options else "Others"
    try:
        from app.services.intelligence.decision_engine import CATEGORY_CONTEXTS
        allowed = [name for name in CATEGORY_CONTEXTS if name in contextual_options]
        if not allowed:
            return "Others"
        task = ("Classify the transaction label. Return one category name only: "
                + ", ".join(allowed) + ". Fallback: Others.")
        completion = complete(
            model=settings.GROQ_MODEL,
            messages=classification_messages(task, text),
            temperature=0.0,  # Forces deterministic matching
            max_tokens=15
        )
        
        result = completion.choices[0].message.content.strip()
        
        # Validate that the model returned an allowed option
        for option in allowed:
            if result.lower() == option.lower():
                return option
                
        return "Others"
    except Exception as e:
        logger.error("Provider request failed")
        return "Others"
