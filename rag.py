
import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

KNOWLEDGE_DIR = BASE_DIR / "knowledge"
CHROMA_DIR = BASE_DIR / "chroma_db"

collection_name = "tokyodolltn_knowledge"

# Disable local RAG on Vercel
IS_VERCEL = (
    os.getenv("VERCEL") == "1"
    or os.getenv("DISABLE_LOCAL_RAG", "false").lower() == "true"
)

embedding_model = None
chroma = None

if not IS_VERCEL:
    import chromadb
    from fastembed import TextEmbedding

    EMBEDDING_MODEL_NAME = (
        "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    )

    embedding_model = TextEmbedding(
        model_name=EMBEDDING_MODEL_NAME
    )

    chroma = chromadb.PersistentClient(
        path=str(CHROMA_DIR)
    )


def split_text(text, chunk_size=700, overlap=100):
    chunks = []
    start = 0

    while start < len(text):
        end = start + chunk_size
        chunks.append(text[start:end])
        start += chunk_size - overlap

    return chunks


def build_knowledge_base():

    if IS_VERCEL:
        raise RuntimeError(
            "La création de la base RAG doit être effectuée localement."
        )

    if not KNOWLEDGE_DIR.exists():
        raise FileNotFoundError("Dossier knowledge introuvable")

    files = list(KNOWLEDGE_DIR.glob("*.md"))

    if not files:
        raise ValueError("Aucun fichier Markdown trouvé")

    documents = []
    metadatas = []
    ids = []

    for file in files:
        content = file.read_text(encoding="utf-8")

        for i, chunk in enumerate(split_text(content)):
            documents.append(chunk)
            metadatas.append({
                "source": file.name,
                "chunk": i
            })
            ids.append(f"{file.stem}_{i}")

    embeddings = [
        vector.tolist()
        for vector in embedding_model.embed(documents)
    ]

    existing = [
        c.name for c in chroma.list_collections()
    ]

    if collection_name in existing:
        chroma.delete_collection(collection_name)

    collection = chroma.create_collection(
        name=collection_name,
        metadata={"hnsw:space": "cosine"}
    )

    collection.add(
        documents=documents,
        embeddings=embeddings,
        metadatas=metadatas,
        ids=ids
    )

    print("Base de connaissances créée !")
    print(f"Chunks indexés : {len(documents)}")


def retrieve_context(question, top_k=4):

    # Vercel: use the built-in style guide and catalogue
    # instead of downloading a local embedding model.
    if IS_VERCEL:
        return ""

    try:
        collection = chroma.get_collection(
            name=collection_name
        )
    except Exception as e:
        raise RuntimeError(
            "Collection introuvable. Exécute d'abord : python rag.py"
        ) from e

    total = collection.count()

    if total == 0:
        return ""

    query_embedding = next(
        embedding_model.query_embed(question)
    ).tolist()

    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=min(top_k, total)
    )

    documents = results["documents"][0]

    return "\n\n".join(documents)


if __name__ == "__main__":
    build_knowledge_base()
