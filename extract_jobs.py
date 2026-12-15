import pandas as pd

print("Loading postings.csv from project folder...")

# Reads postings.csv from C:\Users\ainhu\fyp\postings.csv
df = pd.read_csv('postings.csv')

target_roles = ['Software Engineer', 'Data Scientist', 'Data Analyst']
extracted_dfs = []

# Extract top 100 matching postings for each role
for role in target_roles:
    matches = df[df['title'].str.contains(role, case=False, na=False)].head(100)
    print(f"Found {len(matches)} postings for role: '{role}'")
    extracted_dfs.append(matches)

# Combine into a clean DataFrame (300 rows total)
result_df = pd.concat(extracted_dfs, ignore_index=True)

# Save as a clean CSV dataset
result_df.to_csv('extracted_300_jobs.csv', index=False)

# Save summaries into a text file
with open('extracted_300_jobs.txt', 'w', encoding='utf-8') as f:
    for idx, row in result_df.iterrows():
        f.write(f"=== JOB #{idx+1}: {row['title']} ({row.get('company_name', 'N/A')}) ===\n")
        f.write(f"{str(row.get('description', ''))}\n\n")

print("\nDone! Saved 300 job postings to 'extracted_300_jobs.csv' and 'extracted_300_jobs.txt'")