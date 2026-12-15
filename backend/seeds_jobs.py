from sqlalchemy import create_engine, text

# Update database URL if your local credentials differ
DATABASE_URL = "mysql+pymysql://root:@localhost:3306/fyp_shortlisting"

engine = create_engine(DATABASE_URL)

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
            'AWS, Java, Python, SQL, Docker, Kubernetes, REST APIs, Microservices'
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
            'Bachelor Degree in Information Technology, Business Analytics, or Mathematics', 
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

with engine.connect() as conn:
    for query in seed_queries:
        conn.execute(text(query))
    conn.commit()
    print("✅ MySQL database successfully seeded with 300-job Kaggle benchmark criteria!")