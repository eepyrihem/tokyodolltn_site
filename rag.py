"""Lightweight knowledge retrieval for TokyoDollTN.

The knowledge base is tiny (two Markdown files), so a vector database and an
embedding model would add hundreds of megabytes to the Vercel function for no
real benefit. Instead, the Markdown files are bundled with the app and chunks
are ranked with a simple keyword-overlap score.

This works the same locally and on Vercel, with no build step and no database.
"""

from __future__ import annotations

import re
import unicodedata
from collections import Counter
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
KNOWLEDGE_DIR = BASE_DIR / "knowledge"

MAX_CHUNK_CHARS = 900
MIN_CHUNK_CHARS = 40

# Common French words that carry no useful meaning for retrieval.
STOPWORDS = frozenset(
    """
    au aux avec ce ces cette dans de des du elle elles en est et eu eux il ils
    je la le les leur lui ma mais me mes moi mon ne nos notre nous on ou par
    pas pour qu que quel quelle quels quelles qui sa se ses si son sont sur ta
    te tes toi ton tu un une vos votre vous y a ai as avons avez ont etre être
    avoir fait faire plus moins tres très bien aussi donc car comme comment
    pourquoi quand quoi dont quelqu un quelques cela ceci celui celle ceux
    the and for with from this that these those what which how why when where
    """.split()
)

# Words that indicate a general style/advice question. When such a question
# does not match a specific chunk, the whole (small) knowledge base is sent.
OVERVIEW_TERMS = frozenset(
    """
    style styles choisir conseil conseils conseille conseiller aide aider
    guide look looks tenue tenues mode univers esthetique aesthetic commencer
    debuter trouver recherche inspiration
    """.split()
)

MAX_FALLBACK_CHUNKS = 8


def _normalize(text: str) -> str:
    """Lowercase, strip accents and keep only letters/digits."""
    decomposed = unicodedata.normalize("NFKD", text.casefold())
    without_accents = "".join(
        char for char in decomposed if not unicodedata.combining(char)
    )
    return re.sub(r"[^a-z0-9]+", " ", without_accents).strip()


def _term_list(text: str) -> list[str]:
    return [
        term
        for term in _normalize(text).split()
        if len(term) > 2 and term not in STOPWORDS
    ]


def _terms(text: str) -> set[str]:
    return set(_term_list(text))


def _split_long_section(text: str) -> list[str]:
    """Split an oversized section on blank lines, keeping chunks under the cap."""
    if len(text) <= MAX_CHUNK_CHARS:
        return [text]

    paragraphs = [
        paragraph.strip()
        for paragraph in re.split(r"\n\s*\n", text)
        if paragraph.strip()
    ]

    chunks: list[str] = []
    current = ""

    for paragraph in paragraphs:
        candidate = f"{current}\n\n{paragraph}".strip()
        if current and len(candidate) > MAX_CHUNK_CHARS:
            chunks.append(current)
            current = paragraph
        else:
            current = candidate

    if current:
        chunks.append(current)

    return chunks


def load_chunks() -> list[dict[str, str]]:
    """Read knowledge/*.md and split them into heading-based chunks."""
    if not KNOWLEDGE_DIR.exists():
        return []

    chunks: list[dict[str, str]] = []

    for path in sorted(KNOWLEDGE_DIR.glob("*.md")):
        try:
            content = path.read_text(encoding="utf-8").strip()
        except OSError:
            continue

        # Split before every "## " heading. The short document preamble is
        # dropped by the MIN_CHUNK_CHARS check below.
        sections = re.split(r"(?m)^(?=##\s+)", content)
        added_for_file = 0

        for section in sections:
            section = section.strip()
            if len(section) < MIN_CHUNK_CHARS:
                continue

            title = section.splitlines()[0].lstrip("# ").strip() or path.stem

            for piece in _split_long_section(section):
                chunks.append(
                    {
                        "source": path.name,
                        "title": title,
                        "text": piece,
                    }
                )
                added_for_file += 1

        # Never silently ignore a small document that has no long section.
        if added_for_file == 0 and content:
            chunks.append(
                {
                    "source": path.name,
                    "title": content.splitlines()[0].lstrip("# ").strip()
                    or path.stem,
                    "text": content,
                }
            )

    return chunks


def _score_chunk(query_terms: set[str], chunk: dict[str, str]) -> int:
    text_counts = Counter(_term_list(chunk["text"]))
    title_terms = _terms(chunk["title"])

    matched = query_terms & text_counts.keys()
    if not matched:
        return 0

    # Reward distinct matches first, then term frequency and title matches.
    score = sum(1 + text_counts[term] for term in matched)
    score += 2 * len(query_terms & title_terms)
    return score


def _format_chunks(chunks: list[dict[str, str]]) -> str:
    return "\n\n".join(
        f"[{chunk['source']} — {chunk['title']}]\n{chunk['text']}"
        for chunk in chunks
    )


def retrieve_context(question: str, top_k: int = 4) -> str:
    """Return the most relevant knowledge chunks for a question.

    General style/advice questions that do not match a specific section get the
    whole knowledge base, because it is small. Other questions return an empty
    string when nothing matches, so the caller can use the built-in guide.
    """
    try:
        question = (question or "").strip()
        query_terms = _terms(question)

        if not query_terms:
            return ""

        ranked = [
            (_score_chunk(query_terms, chunk), position, chunk)
            for position, chunk in enumerate(load_chunks())
        ]
        ranked = [item for item in ranked if item[0] > 0]
        ranked.sort(key=lambda item: (-item[0], item[1]))

        if not ranked:
            if query_terms & OVERVIEW_TERMS:
                return _format_chunks(load_chunks()[:MAX_FALLBACK_CHUNKS])
            return ""

        # Drop weak matches (e.g. a shared word such as "kei") so the model
        # does not receive unrelated sections.
        cutoff = ranked[0][0] * 0.6
        ranked = [item for item in ranked if item[0] >= cutoff]

        selected = ranked[: max(1, top_k)]

        return _format_chunks([chunk for _, _, chunk in selected])
    except Exception as exc:  # Retrieval must never break the chat endpoint.
        print(f"RAG : récupération impossible ({exc!r})")
        return ""


def knowledge_stats() -> dict[str, object]:
    """Small summary used by the health endpoint."""
    chunks = load_chunks()
    return {
        "chunks": len(chunks),
        "sources": sorted({chunk["source"] for chunk in chunks}),
    }


def build_knowledge_base() -> int:
    """Validate the knowledge base and report what will be sent to the model."""
    if not KNOWLEDGE_DIR.exists():
        raise FileNotFoundError(
            f"Dossier knowledge introuvable : {KNOWLEDGE_DIR}"
        )

    chunks = load_chunks()

    if not chunks:
        raise ValueError(
            "Aucun contenu exploitable dans knowledge/ (fichiers .md vides ?)"
        )

    print("Base de connaissances prête !")
    print(f"Chunks disponibles : {len(chunks)}")

    for chunk in chunks:
        print(
            f"- {chunk['source']} — {chunk['title']} "
            f"({len(chunk['text'])} caractères)"
        )

    return len(chunks)


if __name__ == "__main__":
    build_knowledge_base()
