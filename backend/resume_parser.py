import io
import re
import pdfplumber

# Safe SpaCy loader (falls back gracefully if model is unavailable)
nlp = None
try:
    import spacy
    try:
        nlp = spacy.load("en_core_web_sm")
    except Exception:
        nlp = None
except Exception:
    nlp = None


def clean_brackets(text: str) -> str:
    """Removes placeholder square brackets [ ] cleanly without regex risks."""
    if not text:
        return ""
    return text.replace("[", "").replace("]", "").strip()


def extract_candidate_name(text_lines, doc=None) -> str:
    """
    Universal Name Extraction:
    Extracts candidate name based on template header position.
    """
    for line in text_lines[:6]:
        clean_line = line.strip()
        
        # Skip empty lines, standard document headers, or template instructions
        if not clean_line or clean_line.lower() in ["curriculum vitae", "resume", "standardized resume"]:
            continue
            
        if any(label in clean_line.lower() for label in ["location:", "email:", "phone:", "address:", "website:", "contact:"]):
            continue

        # Check for explicit label (Name: or Full Name:)
        if re.match(r'^(?:name|full name)\s*:', clean_line, re.IGNORECASE):
            raw_name = re.sub(r'^(?:name|full name)\s*:', '', clean_line, flags=re.IGNORECASE).strip()
            return clean_brackets(raw_name)
            
        # First header line in template is the Candidate Name
        words = clean_line.split()
        if len(words) <= 5 and not any(char.isdigit() for char in clean_line) and "@" not in clean_line:
            if clean_line.upper() not in ["EDUCATION", "EXPERIENCE", "SKILLS", "SUMMARY", "PROFILE", "WORK EXPERIENCE"]:
                return clean_brackets(clean_line)

    # Fallback to SpaCy PERSON entity if model loaded
    if doc:
        for ent in doc.ents:
            if ent.label_ == "PERSON" and len(ent.text.strip()) > 2:
                return clean_brackets(ent.text.strip())

    return "Candidate Name"


def extract_email(text: str) -> str:
    """Extracts first valid email address safely as a string."""
    email_pattern = r'[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}'
    matches = re.findall(email_pattern, text)
    return matches[0].strip() if matches else ""


def extract_phone(text: str) -> str:
    """Extracts international phone numbers safely."""
    phone_pattern = r'\+?[0-9\s\-\\(\\)]{7,20}'
    matches = re.findall(phone_pattern, text)
    valid_phones = [p.strip() for p in matches if len(re.sub(r'\D', '', p)) >= 8]
    return valid_phones[0] if valid_phones else ""


def extract_sections(text: str):
    """
    Universal Section Splitter:
    Splits resume text into Education, Work Experience, and Technical Skills cleanly.
    """
    education_lines = []
    experience_lines = []
    skills_lines = []
    lines = text.split("\n")
    current_section = None

    instruction_keywords = [
        "save your completed resume",
        "describe impact, tools used",
        "uploading to the applicant portal"
    ]

    for line in lines:
        clean_line = line.strip()
        upper_line = clean_line.upper()

        if not clean_line:
            continue

        if any(inst in clean_line.lower() for inst in instruction_keywords):
            continue

        words = clean_line.split()
        is_bullet = clean_line.startswith(('•', '-', '*', '1.', '2.', '3.'))
        is_short_header = len(words) <= 5 and not is_bullet

        if is_short_header and any(h in upper_line for h in ["EDUCATION", "ACADEMIC", "QUALIFICATION"]):
            current_section = "education"
            continue
        elif is_short_header and any(h in upper_line for h in ["WORK EXPERIENCE", "EMPLOYMENT", "EXPERIENCE", "WORK HISTORY"]):
            current_section = "experience"
            continue
        elif is_short_header and any(h in upper_line for h in ["SKILLS", "TECHNICAL SKILLS", "COMPETENCIES", "TECHNOLOGIES"]):
            current_section = "skills"
            continue

        if current_section == "education":
            education_lines.append(clean_line)
        elif current_section == "experience":
            experience_lines.append(clean_line)
        elif current_section == "skills":
            skills_lines.append(clean_line)

    return (
        clean_brackets("\n".join(education_lines)),
        clean_brackets("\n".join(experience_lines)),
        clean_brackets("\n".join(skills_lines))
    )


def parse_resume(file_path_or_bytes):
    """Main universal parser function called by FastAPI /upload-resume/ endpoint."""
    extracted_text = ""
    
    if isinstance(file_path_or_bytes, str):
        with pdfplumber.open(file_path_or_bytes) as pdf:
            for page in pdf.pages:
                extracted_text += (page.extract_text() or "") + "\n"
    else:
        with pdfplumber.open(io.BytesIO(file_path_or_bytes)) as pdf:
            for page in pdf.pages:
                extracted_text += (page.extract_text() or "") + "\n"

    doc = nlp(extracted_text) if nlp else None
    text_lines = [l.strip() for l in extracted_text.split("\n") if l.strip()]

    candidate_name = extract_candidate_name(text_lines, doc)
    email = extract_email(extracted_text)
    phone = extract_phone(extracted_text)
    education, experience, skills = extract_sections(extracted_text)

    return {
        "candidate_name": candidate_name,
        "email": email,
        "phone": phone,
        "education": education,
        "experience": experience,
        "skills": skills,
        "raw_text": extracted_text
    }