import faiss
import numpy as np
from sentence_transformers import SentenceTransformer

# Load all-MiniLM-L6-v2 SentenceTransformer model (384-dimensional vector space)
print("Loading all-MiniLM-L6-v2 Sentence Transformer model...")
embedder = SentenceTransformer("all-MiniLM-L6-v2")

VECTOR_DIMENSION = 384


def generate_embedding(text: str) -> np.ndarray:
    """Converts text into a normalized 384-dimensional L2 vector."""
    if not text or len(text.strip()) == 0:
        return np.zeros((1, VECTOR_DIMENSION), dtype=np.float32)

    embedding = embedder.encode([text], convert_to_numpy=True)
    faiss.normalize_L2(embedding)  # L2 normalization for Cosine similarity
    return embedding.astype(np.float32)


def create_faiss_index() -> faiss.IndexFlatIP:
    """Creates an Inner Product (IP) FAISS index (equals Cosine Similarity on normalized vectors)."""
    return faiss.IndexFlatIP(VECTOR_DIMENSION)


def generate_candidate_vectors(parsed_candidate: dict) -> dict:
    """Generates section-level vector embeddings for a candidate profile."""
    exp_vector = generate_embedding(parsed_candidate.get("experience", ""))
    edu_vector = generate_embedding(parsed_candidate.get("education", ""))
    jd_vector = generate_embedding(parsed_candidate.get("skills", "") or parsed_candidate.get("job_description", ""))

    return {
        "candidate_name": parsed_candidate.get("candidate_name", "Unknown"),
        "exp_vector": exp_vector,
        "edu_vector": edu_vector,
        "jd_vector": jd_vector
    }


def calculate_semantic_similarity(candidate_skills: list, required_skill: str, threshold: float = 0.70) -> tuple:
    """
    Computes FAISS Cosine similarity between candidate skills list and target required skill.
    Returns: (is_matched: bool, best_score: float, match_evidence: str)
    """
    if not candidate_skills or not required_skill:
        return False, 0.0, "No skills provided"

    # 1. Exact match check
    req_clean = required_skill.strip().lower()
    for cs in candidate_skills:
        if req_clean == cs.strip().lower():
            return True, 1.0, "Exact wording"

    # 2. Dense Vector FAISS Similarity Search
    req_vec = generate_embedding(required_skill)
    cand_vecs = np.vstack([generate_embedding(s) for s in candidate_skills])

    index = create_faiss_index()
    index.add(cand_vecs)

    # Search top 1 nearest skill vector
    scores, indices = index.search(req_vec, 1)
    best_score = float(scores)
    best_match_idx = int(indices)
    matched_phrase = candidate_skills[best_match_idx]

    if best_score >= threshold:
        return True, round(best_score, 2), f'Similar meaning: "{matched_phrase}" (similarity {best_score:.2f}, above {threshold} threshold)'
    else:
        return False, round(best_score, 2), f'No close match (best similarity {best_score:.2f})'


if __name__ == "__main__":
    print("Vector Engine Module Ready!")