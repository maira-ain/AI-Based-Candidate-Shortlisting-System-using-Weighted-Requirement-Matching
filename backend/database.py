from sqlalchemy import create_engine, Column, Integer, String
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# Default XAMPP MySQL Connection String (root user, no password)
DATABASE_URL = "mysql+pymysql://root:@localhost:3306/shortlisting_db"

engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    pool_recycle=3600
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


# ==========================================
# SQLAlchemy ORM Models (Matching ERD Figure 4.5)
# ==========================================

class RecruiterModel(Base):
    __tablename__ = "Recruiter"

    staff_id = Column(String(50), primary_key=True, index=True)
    username = Column(String(100), unique=True, nullable=False, index=True)
    password = Column(String(255), nullable=False)
    full_name = Column(String(150), nullable=False)
    email = Column(String(150), nullable=False)


class CandidateModel(Base):
    __tablename__ = "Candidate"

    candidate_id = Column(Integer, primary_key=True, autoincrement=True, index=True)
    username = Column(String(100), unique=True, nullable=False, index=True)
    password = Column(String(255), nullable=False)
    full_name = Column(String(150), nullable=False)
    email = Column(String(150), nullable=False)


# Dependency to get DB session per request
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()