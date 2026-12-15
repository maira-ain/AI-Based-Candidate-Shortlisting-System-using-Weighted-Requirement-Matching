from vector_engine import generate_embedding, generate_candidate_vectors
import numpy as np

def calculate_section_similarity(candidate_vector: np.ndarray, requirement_text: str) -> float:
    """Calculates cosine similarity percentage between candidate vector and recruiter requirement text."""
    if not requirement_text or len(requirement_text.strip()) == 0:
        return 0.0
    
    req_vector = generate_embedding(requirement_text)
    # Cosine similarity dot product of normalized vectors
    similarity = np.dot(candidate_vector, req_vector.T)
    # Extract scalar float using .item()
    score = max(0.0, float(similarity.item()) * 100)
    return round(score, 2)


def calculate_weighted_score(
    candidate_profile: dict, 
    recruiter_requirements: dict, 
    weights: dict
) -> dict:
    """
    Computes total weighted score S_total = (b1 * S_exp) + (b2 * S_edu) + (b3 * S_jd)
    and generates an Explainable AI (XAI) transparent rationale.
    """
    # 1. Generate candidate embeddings across 3 categories
    vectors = generate_candidate_vectors(candidate_profile)
    
    # 2. Compute sub-scores against recruiter requirements
    s_exp = calculate_section_similarity(vectors["exp_vector"], recruiter_requirements.get("experience", ""))
    s_edu = calculate_section_similarity(vectors["edu_vector"], recruiter_requirements.get("education", ""))
    s_jd = calculate_section_similarity(vectors["jd_vector"], recruiter_requirements.get("job_description", ""))
    
    # 3. Extract recruiter weights (default: 50% Exp, 30% Edu, 20% JD)
    b1 = weights.get("beta_1", 0.50)
    b2 = weights.get("beta_2", 0.30)
    b3 = weights.get("beta_3", 0.20)
    
    # Normalize weights so they sum to 1.0
    total_weight = b1 + b2 + b3
    if total_weight > 0:
        b1, b2, b3 = b1 / total_weight, b2 / total_weight, b3 / total_weight
        
    # 4. Calculate S_total
    s_total = round((b1 * s_exp) + (b2 * s_edu) + (b3 * s_jd), 2)
    
    # 5. Build Explainable AI (XAI) transparent rationale
    rationale = (
        f"Candidate scored {s_total}% overall. "
        f"Sub-score breakdown: Experience: {s_exp}% (Weight: {int(b1*100)}%), "
        f"Education: {s_edu}% (Weight: {int(b2*100)}%), "
        f"Job Description Match: {s_jd}% (Weight: {int(b3*100)}%)."
    )
    
    return {
        "candidate_name": candidate_profile.get("candidate_name", "Unknown"),
        "total_score": s_total,
        "score_breakdown": {
            "experience_score": s_exp,
            "education_score": s_edu,
            "job_description_score": s_jd
        },
        "weights_applied": {
            "beta_1_experience": round(b1, 2),
            "beta_2_education": round(b2, 2),
            "beta_3_job_description": round(b3, 2)
        },
        "xai_rationale": rationale
    }


if __name__ == "__main__":
    print("Matching Algorithm Module Ready!")