import os
import shutil
import hashlib
from typing import Optional, Dict, Any, List
from fastapi import FastAPI, UploadFile, File, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from sqlalchemy.orm import Session
from sqlalchemy import text
from cryptography.fernet import Fernet

# Import custom backend engine modules
from resume_parser import parse_resume
from matching_algorithm import calculate_weighted_score
from database import get_db, RecruiterModel, CandidateModel, engine
from vector_engine import calculate_semantic_similarity

app = FastAPI(
    title="AI Candidate Shortlisting API",
    description="FastAPI Backend Engine with AES-256 PII Encryption at Rest, PBKDF2 Password Hashing, FAISS Semantic Vector Embeddings, Resume Parsing, and PDPA 2010 Governance",
    version="2.3.0"
)

# Enable CORS for React Frontend (port 5173)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Directory for temporary PDF file processing
UPLOAD_DIR = "temp_uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

### ==========================================
### Automatic MySQL Seeding on Backend Startup
### ==========================================
@app.on_event("startup")
def auto_seed_default_jobs():
    """
    Runs automatically on Uvicorn startup.
    Ensures Job_Profile & Weight_Configuration tables exist and are seeded
    with default Kaggle baseline criteria for Software Engineer, Data Scientist, and Data Analyst.
    """
    print("🔄 Checking MySQL database for default job criteria...")

    seed_queries = [
        """
        CREATE TABLE IF NOT EXISTS Job_Profile (
            job_id INT AUTO_INCREMENT PRIMARY KEY,
            role_title VARCHAR(100) NOT NULL UNIQUE,
            target_experience INT NOT NULL,
            target_education VARCHAR(150) NOT NULL,
            target_job_desc TEXT NOT NULL,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        );
        """,
        """
        CREATE TABLE IF NOT EXISTS Weight_Configuration (
            weight_id INT AUTO_INCREMENT PRIMARY KEY,
            job_id INT NOT NULL,
            w_experience INT NOT NULL DEFAULT 30,
            w_education INT NOT NULL DEFAULT 20,
            w_job_desc INT NOT NULL DEFAULT 50,
            FOREIGN KEY (job_id) REFERENCES Job_Profile(job_id) ON DELETE CASCADE
        );
        """,
        """
        INSERT INTO Job_Profile (role_title, target_experience, target_education, target_job_desc)
        VALUES 
            (
                'Software Engineer',
                3,
                'Bachelor Degree in Computer Science or Software Engineering',
                'AWS, Java, Python, SQL, Docker, Kubernetes, REST APIs'
            ),
            (
                'Data Scientist',
                2,
                'Bachelor Degree in Data Science, Statistics, or Computer Science',
                'Python, Machine Learning, Statistics, SQL, R, PyTorch, Tableau, NLP'
            ),
            (
                'Data Analyst',
                1,
                'Bachelor Degree in IT, Business Analytics, or Mathematics', 
                'SQL, Excel, Python, Power BI, Tableau, Statistics, Data Modeling'
            )
        ON DUPLICATE KEY UPDATE 
            target_experience = VALUES(target_experience),
            target_education = VALUES(target_education),
            target_job_desc = VALUES(target_job_desc);
        """,
        """
        INSERT INTO Weight_Configuration (job_id, w_experience, w_education, w_job_desc)
        SELECT job_id, 30, 20, 50 FROM Job_Profile
        ON DUPLICATE KEY UPDATE
            w_experience = 30,
            w_education = 20, 
            w_job_desc = 50;
        """
    ]

    try:
        with engine.connect() as conn:
            for query in seed_queries:
                conn.execute(text(query))
            conn.commit()
        print("✅ Default job criteria successfully loaded into MySQL!")
    except Exception as e:
        print(f"⚠️ Automatic seeding notice: {str(e)}")

# ==========================================
# Cryptography & Security Layer (Proposal Section 3.6.1)
# ==========================================
# Secret Key for AES-256 Symmetric Encryption
ENCRYPTION_KEY = os.getenv("SECRET_ENCRYPTION_KEY", "uYx83K9mPzL2qN5vR7wX1yZ0aB3cD4eF5gH6iJ7kL8m=")
cipher = Fernet(ENCRYPTION_KEY.encode() if isinstance(ENCRYPTION_KEY, str) else ENCRYPTION_KEY)


def encrypt_val(val: Optional[str]) -> str:
    """Encrypts sensitive PII fields using 256-bit AES Fernet cipher (Data at Rest)."""
    if not val:
        return ""
    return cipher.encrypt(val.encode("utf-8")).decode("utf-8")


def decrypt_val(val: Optional[str]) -> str:
    """Decrypts AES-256 cipher string; safely falls back if data is unencrypted legacy text."""
    if not val:
        return ""
    try:
        return cipher.decrypt(val.encode("utf-8")).decode("utf-8")
    except Exception:
        # If decryption fails for an encrypted token, don't leak 'gAAAAA...' to the UI
        if str(val).startswith("gAAAAA"):
            return ""
        return val


def hash_password(password: str) -> str:
    """Hashes user password using PBKDF2 with SHA-256 and a random 16-byte salt."""
    salt = os.urandom(16)
    hashed = hashlib.pbkdf2_hmac('sha256', password.encode('utf-8'), salt, 100000)
    return f"{salt.hex()}:{hashed.hex()}"


def verify_password(stored_password: str, provided_password: str) -> bool:
    """Verifies candidate or recruiter password against PBKDF2 hash or legacy plaintext."""
    if not stored_password:
        return False
    if ":" not in stored_password:
        return stored_password == provided_password
    try:
        salt_hex, hash_hex = stored_password.split(":", 1)
        salt = bytes.fromhex(salt_hex)
        hashed = hashlib.pbkdf2_hmac('sha256', provided_password.encode('utf-8'), salt, 100000)
        return hashed.hex() == hash_hex
    except Exception:
        return False


# ==========================================
# 1. Pydantic Request Schemas
# ==========================================
class LoginRequest(BaseModel):
    username: str
    password: str
    role: str


class RegisterRequest(BaseModel):
    username: str
    password: str
    full_name: str
    email: str
    role: str
    staff_id: Optional[str] = None


class CandidateProfileSubmit(BaseModel):
    user_id: int
    candidate_name: str
    email: str
    phone: str
    education: str
    experience: str
    skills: str


class MatchRequest(BaseModel):
    candidate_profile: Dict[str, Any]
    exp_req: Optional[str] = ""
    edu_req: Optional[str] = ""
    jd_req: Optional[str] = ""
    beta_1: Optional[float] = 0.30
    beta_2: Optional[float] = 0.20
    beta_3: Optional[float] = 0.50


# ==========================================
# 2. System Status & Auth Endpoints
# ==========================================
@app.get("/")
def root():
    return {
        "status": "Active",
        "security_standard": "Section 3.6.1 Compliant (AES-256 PII Encryption at Rest & PBKDF2 Hashing)",
        "message": "AI Candidate Shortlisting Engine API is running!"
    }


@app.post("/api/register")
def register_endpoint(payload: RegisterRequest, db: Session = Depends(get_db)):
    """Registers a new Candidate or Recruiter account with salted PBKDF2 password hashing."""
    username = payload.username.strip()
    raw_password = payload.password.strip()
    full_name = payload.full_name.strip()
    email = payload.email.strip()
    role = payload.role.lower().strip()

    hashed_pw = hash_password(raw_password)

    if role == "candidate":
        existing = db.query(CandidateModel).filter(CandidateModel.username == username).first()
        if existing:
            raise HTTPException(status_code=400, detail="Username is already taken. Please choose another.")
        
        new_candidate = CandidateModel(
            username=username,
            password=hashed_pw,
            full_name=full_name,
            email=email
        )
        db.add(new_candidate)
        db.commit()
        db.refresh(new_candidate)
        return {"status": "Success", "message": "Candidate account created securely! You can now log in."}

    elif role == "recruiter":
        staff_id = payload.staff_id.strip() if payload.staff_id else f"STAFF-{username.upper()}"
        existing = db.query(RecruiterModel).filter(
            (RecruiterModel.username == username) | (RecruiterModel.staff_id == staff_id)
        ).first()
        
        if existing:
            raise HTTPException(status_code=400, detail="Staff ID or Username already exists.")
        
        new_recruiter = RecruiterModel(
            staff_id=staff_id,
            username=username,
            password=hashed_pw,
            full_name=full_name,
            email=email
        )
        db.add(new_recruiter)
        db.commit()
        db.refresh(new_recruiter)
        return {"status": "Success", "message": "Recruiter account registered successfully! You can now log in."}

    else:
        raise HTTPException(status_code=400, detail="Invalid role specified. Must be 'candidate' or 'recruiter'.")


@app.post("/api/login")
def login_endpoint(payload: LoginRequest, db: Session = Depends(get_db)):
    """Authenticates user credentials against PBKDF2 password hashes."""
    username = payload.username.strip()
    password = payload.password.strip()
    role = payload.role.lower().strip()

    if role == "candidate":
        user = db.query(CandidateModel).filter(CandidateModel.username == username).first()
        if not user or not verify_password(user.password, password):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Candidate credentials.")

        return {
            "status": "Success",
            "role": "candidate",
            "user_id": user.candidate_id,
            "username": user.username,
            "full_name": user.full_name,
            "token": f"bearer-token-candidate-{user.candidate_id}",
            "redirect_url": "/applicant-portal"
        }

    elif role == "recruiter":
        user = db.query(RecruiterModel).filter(RecruiterModel.username == username).first()
        if not user or not verify_password(user.password, password):
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid Recruiter credentials.")

        return {
            "status": "Success",
            "role": "recruiter",
            "user_id": user.staff_id,
            "username": user.username,
            "full_name": user.full_name,
            "token": f"bearer-token-recruiter-{user.staff_id}",
            "redirect_url": "/recruiter-hub"
        }

    else:
        raise HTTPException(status_code=400, detail="Invalid role specified.")

@app.get("/api/job-criteria/{role_title}")
def get_job_criteria(role_title: str):
    """
    Fetches stored default requirements and 100-point weight configuration
    for the selected role from MySQL.
    """
    query = text("""
        SELECT j.job_id, j.role_title, j.target_experience, j.target_education, j.target_job_desc,
               w.w_experience, w.w_education, w.w_job_desc
        FROM Job_Profile j
        JOIN Weight_Configuration w ON j.job_id = w.job_id
        WHERE j.role_title = :role_title
    
    """)

    with engine.connect() as conn:
        result = conn.execute(query, {"role_title": role_title}).fetchone()

    if not result:
        raise HTTPException(status_code=404, detail=f"Role '{role_title}' not found in database.")

    return {
        "job_id": result.job_id,
        "role_title": result.role_title,
        "target_experience": result.target_experience,
        "target_education": result.target_education,
        "target_job_desc": result.target_job_desc,
        "weights": {
            "w_experience": result.w_experience,
            "w_education": result.w_education,
            "w_job_desc": result.w_job_desc
        }    
    }

# ==========================================
# 3. Resume Upload & Parsing Endpoint
# ==========================================
@app.post("/upload-resume/")
async def upload_and_parse_resume(file: UploadFile = File(...)):
    """Accepts PDF resume upload, extracts text layout via pdfplumber & SpaCy NER."""
    if not file.filename.endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported.")

    safe_filename = file.filename.replace(" ", "_")
    file_path = os.path.join(UPLOAD_DIR, file.filename)

    try:
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        parsed_data = parse_resume(file_path)
        
        return {
            "filename": file.filename,
            "status": "Success",
            "saved_location": file_path,
            "parsed_profile": parsed_data
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Parsing error: {str(e)}")
    finally:
        if os.path.exists(file_path):
            os.remove(file_path)


# ==========================================
# 4. Profile Submission (AES-256 Encrypted MySQL Storage)
# ==========================================
@app.post("/api/submit-profile")
def submit_candidate_profile(payload: CandidateProfileSubmit, db: Session = Depends(get_db)):
    """
    Saves or updates candidate's profile in MySQL.
    Applies 256-bit AES encryption at rest to Name, Email, and Phone fields (Section 3.6.1).
    """
    try:
        db.execute(text("""
            CREATE TABLE IF NOT EXISTS Candidate_Profile (
                profile_id INT AUTO_INCREMENT PRIMARY KEY,
                candidate_id INT NOT NULL,
                full_name TEXT,
                email TEXT,
                phone TEXT,
                education TEXT,
                experience TEXT,
                skills TEXT,
                submission_date DATETIME DEFAULT CURRENT_TIMESTAMP,
                INDEX (candidate_id)
            )
        """))
        db.commit()

        enc_name = encrypt_val(payload.candidate_name)
        enc_email = encrypt_val(payload.email)
        enc_phone = encrypt_val(payload.phone)

        existing = db.execute(
            text("SELECT profile_id FROM Candidate_Profile WHERE candidate_id = :cid"),
            {"cid": payload.user_id}
        ).fetchone()

        if existing:
            db.execute(
                text("""
                    UPDATE Candidate_Profile 
                    SET full_name = :name, email = :email, phone = :phone, 
                        education = :edu, experience = :exp, skills = :skills
                    WHERE candidate_id = :cid
                """),
                {
                    "name": enc_name,
                    "email": enc_email,
                    "phone": enc_phone,
                    "edu": payload.education,
                    "exp": payload.experience,
                    "skills": payload.skills,
                    "cid": payload.user_id
                }
            )
        else:
            db.execute(
                text("""
                    INSERT INTO Candidate_Profile (candidate_id, full_name, email, phone, education, experience, skills)
                    VALUES (:cid, :name, :email, :phone, :edu, :exp, :skills)
                """),
                {
                    "cid": payload.user_id,
                    "name": enc_name,
                    "email": enc_email,
                    "phone": enc_phone,
                    "edu": payload.education,
                    "exp": payload.experience,
                    "skills": payload.skills
                }
            )
        db.commit()
        return {"status": "Success", "message": "Candidate profile encrypted (AES-256) and saved in MySQL database!"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Database storage error: {str(e)}")


# ==========================================
# 5. Recruiter Endpoint: FAISS Semantic Matching & Scoring
# ==========================================
@app.post("/api/recruiter/rankings")
def get_candidate_rankings(
    exp_req_years: int = 3,
    edu_req_level: str = "Degree",
    req_skills_str: str = "Python, SQL, REST APIs, Git, Docker",
    beta_1: float = 0.30,
    beta_2: float = 0.20,
    beta_3: float = 0.50,
    db: Session = Depends(get_db)
):
    """
    Reads candidate profiles from MySQL, decrypts PII, computes Weighted Requirement Matching scores,
    and executes FAISS Vector Semantic Search (all-MiniLM-L6-v2).
    """
    try:
        profiles = db.execute(text("SELECT * FROM Candidate_Profile")).mappings().fetchall()
        candidate_list = []

        required_skills_list = [s.strip() for s in req_skills_str.split(",") if s.strip()]

        for row in profiles:
            p = dict(row)
            
            candidate_name = decrypt_val(p.get("full_name")) or f"Candidate #{p.get('candidate_id')}"
            
            exp_text = str(p.get("experience") or "").lower()
            exp_score = (beta_1 * 100) if exp_text else (beta_1 * 50)

            edu_text = str(p.get("education") or "").lower()
            edu_matched = any(kw in edu_text for kw in ["degree", "bachelor", "bsc", "b.sc", "bcomp", "beng", "master", "phd"]) if edu_req_level.lower() == "degree" else (edu_req_level.lower() in edu_text)
            edu_score = (beta_2 * 100) if edu_matched else (beta_2 * 50)

            cand_skills = [s.strip() for s in str(p.get("skills") or "").split(",") if s.strip()]
            matched_count = 0
            skills_rationales = []

            for req_skill in required_skills_list:
                is_matched, sim_score, evidence_text = calculate_semantic_similarity(
                    candidate_skills=cand_skills,
                    required_skill=req_skill,
                    threshold=0.70
                )

                if is_matched:
                    matched_count += 1
                    skills_rationales.append({
                        "skill": req_skill,
                        "result": "Matched",
                        "evidence": evidence_text
                    })
                else:
                    skills_rationales.append({
                        "skill": req_skill,
                        "result": "Not found",
                        "evidence": evidence_text
                    })

            skills_ratio = matched_count / len(required_skills_list) if required_skills_list else 0.0
            skills_score = round(skills_ratio * (beta_3 * 100), 1)

            total_score = round(exp_score + edu_score + skills_score, 1)

            candidate_list.append({
                "id": p.get("profile_id"),
                "name": candidate_name,
                "expBreakdown": f"{int(exp_score)} / {int(beta_1 * 100)}",
                "eduBreakdown": f"{int(edu_score)} / {int(beta_2 * 100)}",
                "skillsBreakdown": f"{int(skills_score)} / {int(beta_3 * 100)}",
                "totalScore": total_score,
                "mandatoryCheck": "Meets all" if edu_score >= (beta_2 * 100) else "Partial",
                "rationale": {
                    "expReq": f"{exp_req_years} years or more (Preferred)",
                    "expFound": p.get("experience") or "No work experience specified",
                    "expMath": f"Experience evaluation = {int(exp_score)} / {int(beta_1 * 100)} pts",
                    "eduReq": f"{edu_req_level} level (Mandatory)",
                    "eduFound": p.get("education") or "No degree specified",
                    "eduMath": f"Education level evaluation = {int(edu_score)} / {int(beta_2 * 100)} pts",
                    "skillsMath": f"{matched_count} of {len(required_skills_list)} skills matched = {skills_ratio:.2f}, yielding {skills_score} / {int(beta_3 * 100)} pts",
                    "skillsList": skills_rationales
                }
            })

        candidate_list.sort(key=lambda x: x["totalScore"], reverse=True)
        return {"status": "Success", "candidates": candidate_list}

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Ranking calculation error: {str(e)}")


# ==========================================
# 6. PDPA 2010 Data Governance Endpoints
# ==========================================
@app.get("/api/pdpa/download-data/{candidate_id}")
def download_candidate_data(candidate_id: int, db: Session = Depends(get_db)):
    """PDPA Access Principle: Log export event and return JSON payload."""
    try:
        db.execute(text("""
            CREATE TABLE IF NOT EXISTS PDPA_Governance (
                audit_id INT AUTO_INCREMENT PRIMARY KEY,
                candidate_id INT,
                action_taken VARCHAR(100),
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """))
        db.commit()

        db.execute(
            text("INSERT INTO PDPA_Governance (candidate_id, action_taken) VALUES (:cid, 'DATA_EXPORT_REQUESTED')"),
            {"cid": candidate_id}
        )
        db.commit()

        profile = db.execute(
            text("SELECT * FROM Candidate_Profile WHERE candidate_id = :cid"),
            {"cid": candidate_id}
        ).mappings().fetchone()

        if not profile:
            raise HTTPException(status_code=404, detail="Candidate profile not found.")

        return dict(profile)
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/pdpa/audit-logs")
def get_pdpa_audit_logs(db: Session = Depends(get_db)):
    """Fetch PDPA compliance audit trail for Recruiter Hub dashboard."""
    try:
        db.execute(text("""
            CREATE TABLE IF NOT EXISTS PDPA_Governance (
                audit_id INT AUTO_INCREMENT PRIMARY KEY,
                candidate_id INT,
                action_taken VARCHAR(100),
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """))
        db.commit()

        logs = db.execute(text("SELECT * FROM PDPA_Governance ORDER BY timestamp DESC")).mappings().fetchall()
        return {"status": "Success", "logs": [dict(log) for log in logs]}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error fetching audit logs: {str(e)}")

@app.delete("/api/pdpa/withdraw-data/{candidate_id}")
def withdraw_candidate_data(candidate_id: int, db: Session = Depends(get_db)):
    """PDPA Retention Principle: Permanently erases candidate profile records upon request."""
    try:
        # 1. Ensure table exists with candidate_id column
        db.execute(text("""
            CREATE TABLE IF NOT EXISTS PDPA_Governance (
                audit_id INT AUTO_INCREMENT PRIMARY KEY,
                candidate_id INT,
                action_taken VARCHAR(100),
                timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        """))
        db.commit()

        # 2. Add candidate_id column if table existed previously without it
        try:
            db.execute(text("ALTER TABLE PDPA_Governance ADD COLUMN candidate_id INT"))
            db.commit()
        except Exception:
            db.rollback()  # Column already exists, safe to continue

        # 3. Insert PDPA Governance Audit Trail
        db.execute(
            text("INSERT INTO PDPA_Governance (candidate_id, action_taken) VALUES (:cid, 'DATA_ERASURE_REQUESTED')"),
            {"cid": candidate_id}
        )

        # 4. Permanently delete candidate profile record
        db.execute(
            text("DELETE FROM Candidate_Profile WHERE candidate_id = :cid"),
            {"cid": candidate_id}
        )
        
        db.commit()
        return {
            "status": "Success", 
            "message": "Your profile data has been permanently deleted in compliance with PDPA 2010."
        }
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=f"Data deletion error: {str(e)}")

# ==========================================
# 7. Single Candidate Weighted Matching Endpoint
# ==========================================
@app.post("/match-candidate/")
def match_candidate_endpoint(payload: MatchRequest):
    """Calculates single candidate suitability score (out of 100) using Weighted Requirement Matching."""
    recruiter_requirements = {
        "experience": payload.exp_req,
        "education": payload.edu_req,
        "job_description": payload.jd_req
    }
    weights = {
        "beta_1": payload.beta_1,
        "beta_2": payload.beta_2,
        "beta_3": payload.beta_3
    }

    return calculate_weighted_score(payload.candidate_profile, recruiter_requirements, weights)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)