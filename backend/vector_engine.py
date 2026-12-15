import os
import requests
import numpy as np
import faiss

VECTOR_DIMENSION = 384
HF_API_URL = "https://api-inference.huggingface.co/pipeline/feature-extraction/sentence-transformers/all-MiniLM-L6-v2"
HF_TOKEN = os.getenv("HF_TOKEN", "")  # Optional: set in Render Environment Variables if created


def generate_embedding(text: str) -> np.ndarray:
    """Converts text into a normalized 384-dimensional L2 vector via Hugging Face Inference API."""
    if not text or len(text.strip()) == 0:
        return np.zeros((1, VECTOR_DIMENSION), dtype=np.float32)

    headers = {"Authorization": f"Bearer {HF_TOKEN}"} if HF_TOKEN else {}
    payload = {
        "inputs": text,
        "options": {"wait_for_model": True}
    }

    try:
        response = requests.post(HF_API_URL, headers=headers, json=payload, timeout=10)
        if response.status_code == 200:
            raw_vec = response.json()
            # Convert response list to numpy array and reshape to (1, 384)
            embedding = np.array(raw_vec, dtype=np.float32).reshape(1, VECTOR_DIMENSION)
            faiss.normalize_L2(embedding)  # L2 normalization for Cosine similarity
            return embedding
        else:
            print(f"HF API Warning (Status {response.status_code}): Falling back to zero vector.")
            return np.zeros((1, VECTOR_DIMENSION), dtype=np.float32)
    except Exception as e:
        print(f"HF API Error: {e}")
        return np.zeros((1, VECTOR_DIMENSION), dtype=np.float32)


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
    best_score = float(scores[0][0]) if isinstance(scores, np.ndarray) and scores.ndim > 1 else float(scores)
    best_match_idx = int(indices[0][0]) if isinstance(indices, np.ndarray) and indices.ndim > 1 else int(indices)
    matched_phrase = candidate_skills[best_match_idx]

    if best_score >= threshold:
        return True, round(best_score, 2), f'Similar meaning: "{matched_phrase}" (similarity {best_score:.2f}, above {threshold} threshold)'
    else:
        return False, round(best_score, 2), f'No close match (best similarity {best_score:.2f})'


if __name__ == "__main__":
    print("Vector Engine Module Ready (API-powered)!")