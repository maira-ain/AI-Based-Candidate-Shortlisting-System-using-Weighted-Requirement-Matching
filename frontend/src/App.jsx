import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Home, User, Briefcase, Upload, CheckCircle, LogOut, 
  FileText, Lock, Download, ArrowLeft, Check, X, Plus, ShieldCheck 
} from 'lucide-react';
import './App.css';

const API_BASE_URL = 'http://127.0.0.1:8000';

export default function App() {
  // Authentication & Session State
  const [currentUser, setCurrentUser] = useState(() => {
    const savedRole = localStorage.getItem('userRole');
    const savedToken = localStorage.getItem('userToken');
    const savedUserId = localStorage.getItem('userId');
    const savedUsername = localStorage.getItem('username');
    return savedRole ? { role: savedRole, token: savedToken, userId: savedUserId, username: savedUsername } : null;
  });

  const [authMode, setAuthMode] = useState('login');
  const [authRole, setAuthRole] = useState('candidate');

  const [showAuth, setShowAuth] = useState(false);
  
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [staffId, setStaffId] = useState('');
  
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // Navigation State
  const [activeNav, setActiveNav] = useState(() => {
    const savedRole = localStorage.getItem('userRole')?.toLowerCase();
    if (savedRole === 'candidate') return 'my-application';
    if (savedRole === 'recruiter') return 'recruiter-hub';
    return 'my-application';
  });

  const [recruiterTab, setRecruiterTab] = useState('job-criteria');
  const [currentStep, setCurrentStep] = useState(1);
  const [applicantTab, setApplicantTab] = useState('pdf-upload');

  // Candidate Data & Upload States
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [parsedData, setParsedData] = useState(null);
  const [directForm, setDirectForm] = useState({ candidate_name: '', email: '', phone: '', education: '', experience: '', skills: '' });
  const [consentGiven, setConsentGiven] = useState(false);

  // Recruiter Job Criteria State
  const [targetRole, setTargetRole] = useState('Software Engineer');
  const [customRoleInput, setCustomRoleInput] = useState('');
  const [expType, setExpType] = useState('Preferred');
  const [expYears, setExpYears] = useState(3);
  const [expPts, setExpPts] = useState(30);

  const [eduType, setEduType] = useState('Mandatory');
  const [eduLevel, setEduLevel] = useState('Degree');
  const [eduField, setEduField] = useState('');
  const [eduPts, setEduPts] = useState(20);

  const [skillsType, setSkillsType] = useState('Preferred');
  const [reqSkills, setReqSkills] = useState(['Python', 'SQL', 'REST APIs', 'Git', 'Docker']);
  const [niceSkills, setNiceSkills] = useState(['Linux', 'CI/CD']);
  const [newSkillInput, setNewSkillInput] = useState('');
  const [newNiceSkillInput, setNewNiceSkillInput] = useState('');
  const [skillsPts, setSkillsPts] = useState(50);

  const pointsBudget = expPts + eduPts + skillsPts;

  // Auto-fetch default criteria & 100-point weights from MySQL when role changes
  useEffect(() => {
    if (targetRole) {
      axios.get(`${API_BASE_URL}/api/job-criteria/${encodeURIComponent(targetRole)}`)
        .then(res => {
          const data = res.data;
          // Pre-fill target experience years
          if (data.target_experience !== undefined) {
            setExpYears(data.target_experience);
          }
          // Pre-fill 100-point weight sliders (β1, β2, β3)
          if (data.weights) {
            if (data.weights.w_experience !== undefined) setExpPts(data.weights.w_experience);
            if (data.weights.w_education !== undefined) setEduPts(data.weights.w_education);
            if (data.weights.w_job_desc !== undefined) setSkillsPts(data.weights.w_job_desc);
          }
          // Pre-fill required skills tags from Kaggle baseline
          if (data.target_job_desc) {
            const skillsArr = data.target_job_desc.split(',').map(s => s.trim()).filter(Boolean);
            setReqSkills(skillsArr);
          }
        })
        .catch(err => {
          console.warn("Notice: Could not load default criteria for role:", err);
        });
    }
  }, [targetRole]);

  // Candidate Pool & XAI Rationale State
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [candidates, setCandidates] = useState([]);
  const [pdpaLogs, setPdpaLogs] = useState([]);

  // Authentication Handlers
  const handleAuthSubmit = async (e) => {
    e.preventDefault();
    setAuthError('');

    if (authMode === 'register') {
      // 1. Length Check (min 10 characters)
      if (password.length < 10) {
      setAuthError('Password must be at least 10 characters long.');
      return
    }

    // 2. Uppercase Letter Check
      if (!/[A-Z]/.test(password)) {
        setAuthError('Password must contain at least one uppercase letter (A-Z).');
        return;
      }

      // 3. Lowercase Letter Check
      if (!/[a-z]/.test(password)) {
        setAuthError('Password must contain at least one lowercase letter (a-z).');
        return;
      }

      // 4. Number Check
      if (!/[0-9]/.test(password)) {
        setAuthError('Password must contain at least one number (0-9).');
        return;
      }

      // 5. Special Character Check
      const specialCharRegex = /[!@#$%^&*(),.?":{}|<>\-_=+\\|/[\]~`]/;
      if (!specialCharRegex.test(password)) {
        setAuthError('Password must contain at least one special character (e.g. !@#$%^&*).');
        return;
      }
    }
    
    setAuthLoading(true);

    try {
      if (authMode === 'login') {
        const res = await axios.post(`${API_BASE_URL}/api/login`, { username, password, role: authRole });
        const data = res.data;
        const userObj = { role: data.role, token: data.token, userId: data.user_id, username: data.username };
        
        setCurrentUser(userObj);
        localStorage.setItem('userToken', data.token);
        localStorage.setItem('userRole', data.role);
        localStorage.setItem('userId', data.user_id);
        localStorage.setItem('username', data.username);

        setSuccessMsg(`Welcome back, ${data.full_name || data.username}!`);
        setTimeout(() => setSuccessMsg(''), 4000);

        if (data.role?.toLowerCase() === 'candidate') setActiveNav('my-application');
        else if (data.role?.toLowerCase() === 'recruiter') setActiveNav('recruiter-hub');
      } else {
        const res = await axios.post(`${API_BASE_URL}/api/register`, {
          username, password, full_name: fullName, email, role: authRole, staff_id: authRole === 'recruiter' ? staffId : null
        });
        setSuccessMsg(res.data.message || 'Account created successfully! Please sign in.');
        setAuthMode('login');
        setTimeout(() => setSuccessMsg(''), 4000);
      }
    } catch (err) {
      setAuthError(err.response?.data?.detail || 'Authentication failed. Please check your inputs.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    setCurrentUser(null);
    setActiveNav('my-application');
  };

  // Resume Upload & Submission Handlers
  const handleFileUpload = async (e) => {
    e.preventDefault();
    if (!file) return alert('Please select a PDF file first.');

    const selectedFile = file instanceof FileList ? file[0] : (file[0] || file);
    if (!selectedFile) return alert('No valid file selected.');

    setUploading(true);
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const res = await axios.post(`${API_BASE_URL}/upload-resume/`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setParsedData(res.data.parsed_profile);
      setCurrentStep(2);
      setSuccessMsg('Resume uploaded and parsed successfully!');
    } catch (err) {
      const rawDetail = err.response?.data?.detail;
      const errorMsg = typeof rawDetail === 'object'
        ? JSON.stringify(rawDetail)
        : (rawDetail || err.message || 'Error parsing resume.');

      alert(`Upload Error: ${errorMsg}`);
    } finally {
      setUploading(false);
      setTimeout(() => setSuccessMsg(''), 4000);
    }
  };

  const handleSubmitProfile = async () => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/submit-profile`, {
        user_id: currentUser?.userId ? parseInt(currentUser.userId) : 1,
        candidate_name: parsedData?.candidate_name || directForm?.candidate_name || '',
        email: Array.isArray(parsedData?.email) ? parsedData.email.join(', ') : (parsedData?.email || directForm?.email || ''),
        phone: Array.isArray(parsedData?.phone) ? parsedData.phone.join(', ') : (parsedData?.phone || directForm?.phone || ''),
        education: parsedData?.education || directForm?.education || '',
        experience: parsedData?.experience || directForm?.experience || '',
        skills: parsedData?.skills || directForm?.skills || ''
      });

      if (response.data.status === "Success" || response.status === 200) {
        setCurrentStep(3);
        setSuccessMsg('Your application and profile details have been saved to MySQL!');
        setTimeout(() => setSuccessMsg(''), 5000);
      }
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to save candidate profile to database.');
    }
  };

  // Recruiter Live Candidate Ranking Handler
  const fetchLiveRankings = async () => {
    try {
      const response = await axios.post(`${API_BASE_URL}/api/recruiter/rankings`, null, {
        params: {
          exp_req_years: expYears,
          edu_req_level: eduLevel,
          req_skills_str: reqSkills.join(','),
          beta_1: expPts / 100,
          beta_2: eduPts / 100,
          beta_3: skillsPts / 100
        }
      });
      if (response.data.candidates) {
        setCandidates(response.data.candidates);
        setRecruiterTab('candidate-ranking');
        setSuccessMsg('Live candidate rankings recalculated with FAISS vector similarity!');
        setTimeout(() => setSuccessMsg(''), 4000);
      }
    } catch (err) {
      alert(err.response?.data?.detail || 'Error fetching live candidate rankings from backend.');
    }
  };

    // Export Ranked Candidates to CSV File
  const handleExportShortlist = () => {
    if (!candidates || candidates.length === 0) {
      alert("No candidate rankings available to export.");
      return;
    }

    // 1. Define CSV Headers & Format Rows
    const headers = ["Rank", "Candidate Name", "Experience", "Education", "Skills", "Match Score", "Status"];
    const rows = candidates.map((c, i) => [
      `"#${i + 1}"`,
      `"${c.name || ''}"`,
      `"${c.expBreakdown || ''}"`,
      `"${c.eduBreakdown || ''}"`,
      `"${c.skillsBreakdown || ''}"`,
      `"${c.totalScore || 0} / 100"`,
      `"${c.totalScore >= 85 ? 'Shortlisted' : 'Under Review'}"`
    ]);

    // 2. Build CSV Content String
    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");

    // 3. Trigger Browser Download Anchor
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Candidate_Shortlist_Report_${targetRole.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const fetchPdpaAuditLogs = async () => {
    try {
      const response = await axios.get(`${API_BASE_URL}/api/pdpa/audit-logs`);
      if (response.data.logs) {
        setPdpaLogs(response.data.logs);
        setRecruiterTab('pdpa-reports');
      }
    } catch (err) {
      alert(err.response?.data?.detail || 'Error fetching PDPA audit logs.');
    }
  };

  // 1. Add Required Skill (on Enter)
  const handleAddReqSkill = (e) => {
    if (e.key === 'Enter' && newSkillInput.trim()) {
      e.preventDefault();
      if (!reqSkills.includes(newSkillInput.trim())) {
        setReqSkills([...reqSkills, newSkillInput.trim()]);
      }
      setNewSkillInput('');
    }
  };

  // 2. Remove Required Skill (on clicking '×')
  const handleRemoveReqSkill = (skillToRemove) => {
    setReqSkills(reqSkills.filter(s => s !== skillToRemove));
  };

  // 3. Add Nice-to-Have Skill (on Enter)
  const handleAddNiceSkill = (e) => {
    if (e.key === 'Enter' && newNiceSkillInput.trim()) {
      e.preventDefault();
      if (!niceSkills.includes(newNiceSkillInput.trim())) {
        setNiceSkills([...niceSkills, newNiceSkillInput.trim()]);
      }
      setNewNiceSkillInput('');
    }
  };

  // 4. Remove Nice-to-Have Skill (on clicking '×')
  const handleRemoveNiceSkill = (skillToRemove) => {
    setNiceSkills(niceSkills.filter(s => s !== skillToRemove));
  };

  // PDPA Governance Handlers
  const handleDownloadData = async () => {
    try {
      const cid = currentUser?.userId ? parseInt(currentUser.userId) : 1;
      const res = await axios.get(`${API_BASE_URL}/api/pdpa/download-data/${cid}`);
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(res.data, null, 2));
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute("href", dataStr);
      downloadAnchor.setAttribute("download", `pdpa_profile_candidate_${cid}.json`);
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      setSuccessMsg('Your personal data has been exported as JSON (PDPA Access Principle).');
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to export candidate profile data.');
    }
  };

  const handleWithdrawData = async () => {
    if (!window.confirm("Are you sure you want to withdraw your application and permanently delete your profile data? This action cannot be undone under PDPA 2010.")) return;

    try {
      const cid = currentUser?.userId ? parseInt(currentUser.userId) : 1;
      await axios.delete(`${API_BASE_URL}/api/pdpa/withdraw-data/${cid}`);
      alert("Your profile data has been permanently deleted in compliance with PDPA 2010.");
      handleLogout();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to delete profile data.');
    }
  };

  // Render Minimalist SaaS Homepage & Access Portal (ATS Enhancement Framing)
  if (!currentUser) {
    
    // VIEW B: SYSTEM ACCESS PORTAL (LOGIN / REGISTER)
    if (showAuth) {
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#f4f5f7',
          padding: '20px',
          fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          position: 'relative',
          overflow: 'hidden'
        }}>

          {/* AUTH CARD CONTAINER (ELEVATED ABOVE WAVES) */}
          <div style={{
            width: '100%',
            maxWidth: '430px',
            backgroundColor: 'rgba(255, 255, 255, 0.92)',
            backdropFilter: 'blur(12px)',
            borderRadius: '24px',
            padding: '40px 36px',
            boxShadow: '0 20px 40px -15px rgba(0, 0, 0, 0.06), 0 0 0 1px rgba(0, 0, 0, 0.04)',
            zIndex: 10,
            position: 'relative'
          }}>
            
            {/* Back Button */}
            <button 
              onClick={() => setShowAuth(false)}
              style={{ background: 'none', border: 'none', color: '#0d5c56', cursor: 'pointer', fontWeight: '700', fontSize: '13px', display: 'inline-flex', alignItems: 'center', gap: '6px', marginBottom: '24px', padding: 0 }}>
              ← Back to Homepage
            </button>

            {/* Header */}
            <div style={{ textAlign: 'center', marginBottom: '24px' }}>
              <div style={{ width: '56px', height: '56px', backgroundColor: '#e6f4f1', color: '#0d5c56', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '24px', margin: '0 auto 12px auto' }}>
                👤
              </div>
              <h2 style={{ fontSize: '22px', fontWeight: '800', color: '#0f172a', margin: '0 0 4px 0', letterSpacing: '-0.02em' }}>
                {authMode === 'login' ? 'System Access Portal' : 'Create New Account'}
              </h2>
              <p style={{ fontSize: '13px', color: '#64748b', margin: 0 }}>
                Weighted Requirement Matching System
              </p>
            </div>

            {/* Role Switcher */}
            <div style={{ marginBottom: '20px' }}>
              <label style={{ fontSize: '11px', fontWeight: '700', color: '#475569', display: 'block', marginBottom: '8px', letterSpacing: '0.05em' }}>
                SELECT USER ROLE:
              </label>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button 
                  type="button" 
                  onClick={() => setAuthRole('candidate')} 
                  style={{
                    flex: 1, padding: '11px', borderRadius: '12px', border: '1px solid',
                    borderColor: authRole === 'candidate' ? '#0d5c56' : '#cbd5e1',
                    backgroundColor: authRole === 'candidate' ? '#e6f4f1' : '#ffffff',
                    color: authRole === 'candidate' ? '#0d5c56' : '#475569',
                    fontWeight: '700', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
                  }}>
                  👤 Candidate
                </button>
                <button 
                  type="button" 
                  onClick={() => setAuthRole('recruiter')} 
                  style={{
                    flex: 1, padding: '11px', borderRadius: '12px', border: '1px solid',
                    borderColor: authRole === 'recruiter' ? '#0d5c56' : '#cbd5e1',
                    backgroundColor: authRole === 'recruiter' ? '#e6f4f1' : '#ffffff',
                    color: authRole === 'recruiter' ? '#0d5c56' : '#475569',
                    fontWeight: '700', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px'
                  }}>
                  💼 HR Recruiter
                </button>
              </div>
            </div>

            {/* Alerts */}
            {authError && (
              <div style={{ padding: '10px 14px', borderRadius: '10px', marginBottom: '16px', fontSize: '13px', backgroundColor: '#fef2f2', color: '#991b1b', border: '1px solid #fecaca' }}>
                ⚠️ {authError}
              </div>
            )}
            {successMsg && (
              <div style={{ padding: '10px 14px', borderRadius: '10px', marginBottom: '16px', fontSize: '13px', backgroundColor: '#f0fdf4', color: '#166534', border: '1px solid #bbf7d0' }}>
                ✅ {successMsg}
              </div>
            )}

            {/* Auth Form */}
            <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {authMode === 'register' && (
                <>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#334155', display: 'block', marginBottom: '5px' }}>Full Name</label>
                    <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} style={{ width: '100%', padding: '11px 14px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '14px', outline: 'none', backgroundColor: '#f8fafc' }} placeholder="Enter Name" />
                  </div>
                  <div>
                    <label style={{ fontSize: '12px', fontWeight: '600', color: '#334155', display: 'block', marginBottom: '5px' }}>Email Address</label>
                    <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} style={{ width: '100%', padding: '11px 14px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '14px', outline: 'none', backgroundColor: '#f8fafc' }} placeholder="name@example.com" />
                  </div>
                </>
              )}
              
              {authMode === 'register' && authRole === 'recruiter' && (
                <div>
                  <label style={{ fontSize: '12px', fontWeight: '600', color: '#334155', display: 'block', marginBottom: '5px' }}>HR Staff ID</label>
                  <input type="text" required value={staffId} onChange={(e) => setStaffId(e.target.value)} style={{ width: '100%', padding: '11px 14px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '14px', outline: 'none', backgroundColor: '#f8fafc' }} placeholder="e.g. HR-9921" />
                </div>
              )}

              <div>
                <label style={{ fontSize: '12px', fontWeight: '600', color: '#334155', display: 'block', marginBottom: '5px' }}>Username</label>
                <input type="text" required value={username} onChange={(e) => setUsername(e.target.value)} style={{ width: '100%', padding: '11px 14px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '14px', outline: 'none', backgroundColor: '#f8fafc' }} placeholder="Enter username" />
              </div>

              <div>
                <label style={{ fontSize: '12px', fontWeight: '600', color: '#334155', display: 'block', marginBottom: '5px' }}>Password</label>
                <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} style={{ width: '100%', padding: '11px 14px', borderRadius: '10px', border: '1px solid #cbd5e1', fontSize: '14px', outline: 'none', backgroundColor: '#f8fafc' }} placeholder="••••••••••" />

                {/* Password Requirement Hint */}
                {authMode === 'register' && (
                  <div style={{ fontSize: '11px', marginTop: '8px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <div style={{ color: password.length >= 10 ? '#166534' : '#64748b', fontWeight: password.length >= 10 ? '600' : '400' }}>
                      {password.length >= 10 ? '✓' : '•'} At least 10 characters
                    </div>
                    <div style={{ color: /[A-Z]/.test(password) ? '#166534' : '#64748b', fontWeight: /[A-Z]/.test(password) ? '600' : '400' }}>
                      {/[A-Z]/.test(password) ? '✓' : '•'} 1 uppercase letter (A-Z)
                    </div>
                    <div style={{ color: /[a-z]/.test(password) ? '#166534' : '#64748b', fontWeight: /[a-z]/.test(password) ? '600' : '400' }}>
                      {/[a-z]/.test(password) ? '✓' : '•'} 1 lowercase letter (a-z)
                    </div>
                    <div style={{ color: /\d/.test(password) ? '#166534' : '#64748b', fontWeight: /\d/.test(password) ? '600' : '400' }}>
                      {/\d/.test(password) ? '✓' : '•'} 1 number (0-9)
                    </div>
                    <div style={{ color: /[!@#$%^&*(),.?":{}|<>\-_=+\\|/[\]~`]/.test(password) ? '#166534' : '#64748b', fontWeight: /[!@#$%^&*(),.?":{}|<>\-_=+\\|/[\]~`]/.test(password) ? '600' : '400' }}>
                      {/[!@#$%^&*(),.?":{}|<>\-_=+\\|/[\]~`]/.test(password) ? '✓' : '•'} 1 special character (!@#$...)
                    </div>
                  </div>
                )}
              </div>
              

              <button type="submit" disabled={authLoading} style={{ marginTop: '6px', padding: '13px', borderRadius: '30px', border: 'none', backgroundColor: '#0d5c56', color: '#ffffff', fontWeight: '700', fontSize: '14px', cursor: 'pointer' }}>
                {authLoading ? 'Processing...' : (authMode === 'login' ? `Sign In as ${authRole === 'candidate' ? 'Candidate' : 'HR Recruiter'}` : 'Create Account')}
              </button>
            </form>

            {/* Toggle Link */}
            <div style={{ marginTop: '16px', textAlign: 'center', fontSize: '13px', color: '#64748b' }}>
              {authMode === 'login' ? (
                <>Don't have an account? <button type="button" onClick={() => { setAuthMode('register'); setAuthError(''); }} style={{ background: 'none', border: 'none', color: '#0d5c56', fontWeight: '700', cursor: 'pointer', padding: 0 }}>Register here</button></>
              ) : (
                <>Already have an account? <button type="button" onClick={() => { setAuthMode('login'); setAuthError(''); }} style={{ background: 'none', border: 'none', color: '#0d5c56', fontWeight: '700', cursor: 'pointer', padding: 0 }}>Sign in</button></>
              )}
            </div>

            {/* Security Footer */}
            <div style={{ marginTop: '20px', paddingTop: '14px', borderTop: '1px solid #f1f5f9', fontSize: '0.75rem', color: '#94a3b8', textAlign: 'center' }}>
              🔒 256-bit AES Encrypted • Malaysia PDPA 2010
            </div>

          </div>

          {/* DUAL-FLANKING SIDE-WAVE BACKGROUND */}
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 1 }}>
            <svg viewBox="0 0 1440 600" style={{ width: '100%', height: '100%', objectFit: 'cover' }}>
              <defs>
                <linearGradient id="leftFlankGradAuth" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#0d5c56" stopOpacity="0.75" />
                  <stop offset="60%" stopColor="#0284c7" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.2" />
                </linearGradient>

                <linearGradient id="rightFlankGradAuth" x1="100%" y1="100%" x2="0%" y2="0%">
                  <stop offset="0%" stopColor="#0284c7" stopOpacity="0.7" />
                  <stop offset="50%" stopColor="#0d5c56" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.15" />
                </linearGradient>
              </defs>

              {/* LEFT SIDE WAVE MESH */}
              <g opacity="0.85">
                <path d="M 0.0,0.0 C 40.0,120.0 180.0,250.0 320.0,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="0.80" fill="none" opacity="0.25" />
                <path d="M 0.0,15.0 C 49.4,130.0 188.2,260.0 331.8,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="0.87" fill="none" opacity="0.31" />
                <path d="M 0.0,30.0 C 58.8,140.0 196.5,270.0 343.5,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="0.94" fill="none" opacity="0.37" />
                <path d="M 0.0,45.0 C 68.2,150.0 204.7,280.0 355.3,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="1.01" fill="none" opacity="0.43" />
                <path d="M 0.0,60.0 C 77.6,160.0 212.9,290.0 367.1,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="1.08" fill="none" opacity="0.49" />
                <path d="M 0.0,75.0 C 87.1,170.0 221.2,300.0 378.8,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="1.15" fill="none" opacity="0.54" />
                <path d="M 0.0,90.0 C 96.5,180.0 229.4,310.0 390.6,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="1.22" fill="none" opacity="0.60" />
                <path d="M 0.0,105.0 C 105.9,190.0 237.6,320.0 402.4,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="1.29" fill="none" opacity="0.66" />
                <path d="M 0.0,120.0 C 115.3,200.0 245.9,330.0 414.1,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="1.36" fill="none" opacity="0.72" />
                <path d="M 0.0,135.0 C 124.7,210.0 254.1,340.0 425.9,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="1.29" fill="none" opacity="0.66" />
                <path d="M 0.0,150.0 C 134.1,220.0 262.4,350.0 437.6,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="1.22" fill="none" opacity="0.60" />
                <path d="M 0.0,165.0 C 143.5,230.0 270.6,360.0 449.4,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="1.15" fill="none" opacity="0.54" />
                <path d="M 0.0,180.0 C 152.9,240.0 278.8,370.0 461.2,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="1.08" fill="none" opacity="0.49" />
                <path d="M 0.0,195.0 C 162.4,250.0 287.1,380.0 472.9,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="1.01" fill="none" opacity="0.43" />
                <path d="M 0.0,210.0 C 171.8,260.0 295.3,390.0 484.7,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="0.94" fill="none" opacity="0.37" />
                <path d="M 0.0,225.0 C 181.2,270.0 303.5,400.0 496.5,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="0.87" fill="none" opacity="0.31" />
                <path d="M 0.0,240.0 C 190.6,280.0 311.8,410.0 508.2,520.0" stroke="url(#leftFlankGradAuth)" strokeWidth="0.80" fill="none" opacity="0.25" />
              </g>

              {/* RIGHT SIDE WAVE MESH */}
              <g opacity="0.85">
                <path d="M 940.0,520.0 C 1100.0,420.0 1260.0,300.0 1440.0,160.0" stroke="url(#rightFlankGradAuth)" strokeWidth="0.80" fill="none" opacity="0.25" />
                <path d="M 957.6,520.0 C 1111.8,415.0 1268.8,292.0 1440.0,175.0" stroke="url(#rightFlankGradAuth)" strokeWidth="0.87" fill="none" opacity="0.31" />
                <path d="M 975.3,520.0 C 1123.5,410.0 1277.6,285.0 1440.0,190.0" stroke="url(#rightFlankGradAuth)" strokeWidth="0.94" fill="none" opacity="0.37" />
                <path d="M 992.9,520.0 C 1135.3,405.0 1286.5,278.0 1440.0,205.0" stroke="url(#rightFlankGradAuth)" strokeWidth="1.01" fill="none" opacity="0.43" />
                <path d="M 1010.6,520.0 C 1147.1,400.0 1295.3,270.0 1440.0,220.0" stroke="url(#rightFlankGradAuth)" strokeWidth="1.08" fill="none" opacity="0.49" />
                <path d="M 1028.2,520.0 C 1158.8,395.0 1304.1,262.0 1440.0,235.0" stroke="url(#rightFlankGradAuth)" strokeWidth="1.15" fill="none" opacity="0.54" />
                <path d="M 1045.9,520.0 C 1170.6,390.0 1312.9,255.0 1440.0,250.0" stroke="url(#rightFlankGradAuth)" strokeWidth="1.22" fill="none" opacity="0.60" />
                <path d="M 1063.5,520.0 C 1182.4,385.0 1321.8,248.0 1440.0,265.0" stroke="url(#rightFlankGradAuth)" strokeWidth="1.29" fill="none" opacity="0.66" />
                <path d="M 1081.2,520.0 C 1194.1,380.0 1330.6,240.0 1440.0,280.0" stroke="url(#rightFlankGradAuth)" strokeWidth="1.36" fill="none" opacity="0.72" />
                <path d="M 1098.8,520.0 C 1205.9,375.0 1339.4,232.0 1440.0,295.0" stroke="url(#rightFlankGradAuth)" strokeWidth="1.29" fill="none" opacity="0.66" />
                <path d="M 1116.5,520.0 C 1217.6,370.0 1348.2,225.0 1440.0,310.0" stroke="url(#rightFlankGradAuth)" strokeWidth="1.22" fill="none" opacity="0.60" />
                <path d="M 1134.1,520.0 C 1229.4,365.0 1357.1,218.0 1440.0,325.0" stroke="url(#rightFlankGradAuth)" strokeWidth="1.15" fill="none" opacity="0.54" />
                <path d="M 1151.8,520.0 C 1241.2,360.0 1365.9,210.0 1440.0,340.0" stroke="url(#rightFlankGradAuth)" strokeWidth="1.08" fill="none" opacity="0.49" />
                <path d="M 1169.4,520.0 C 1252.9,355.0 1374.7,202.0 1440.0,355.0" stroke="url(#rightFlankGradAuth)" strokeWidth="1.01" fill="none" opacity="0.43" />
                <path d="M 1187.1,520.0 C 1264.7,350.0 1383.5,195.0 1440.0,370.0" stroke="url(#rightFlankGradAuth)" strokeWidth="0.94" fill="none" opacity="0.37" />
                <path d="M 1204.7,520.0 C 1276.5,345.0 1392.4,188.0 1440.0,385.0" stroke="url(#rightFlankGradAuth)" strokeWidth="0.87" fill="none" opacity="0.31" />
                <path d="M 1222.4,520.0 C 1288.2,340.0 1401.2,180.0 1440.0,400.0" stroke="url(#rightFlankGradAuth)" strokeWidth="0.80" fill="none" opacity="0.25" />
              </g>
            </svg>
          </div>
        </div>
      );
    }

    // VIEW A: CLEAN MINIMALIST HOMEPAGE
    return (
      <div style={{
        minHeight: '100vh',
        backgroundColor: '#f4f5f7',
        color: '#0f172a',
        fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden'
      }}>
        
        {/* MINIMALIST NAVBAR */}
        <header style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '16px 20px',
          backgroundColor: 'transparent',
          zIndex: 20
        }}>
          {/* Logo Brand */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <img 
              src="/logo.png" 
              alt="Logo" 
              style={{ width: '36px', height: '36px', objectFit: 'contain' }}
              onError={(e) => { e.target.style.display = 'none'; }} 
            />
            <span style={{ fontSize: '18px', fontWeight: '800', letterSpacing: '-0.02em', color: '#0f172a' }}>
              AI Candidate <span style={{ color: '#0d5c56' }}>Shortlisting</span>
            </span>
          </div>

          {/* Clean Nav Items */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '36px' }}>
            <nav style={{ display: 'flex', gap: '28px', fontSize: '13px', fontWeight: '600', color: '#475569' }}>
            <span
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              style={{ cursor: 'pointer', color: '#0f172a' }}>
              Home
            </span>
            <span 
              onClick={() => document.getElementById('weighted-logic')?.scrollIntoView({ behavior: 'smooth' })}
              style={{ cursor: 'pointer' }}>
              Weighted Logic
            </span>
            <span 
              onClick={() => document.getElementById('xai-transparency')?.scrollIntoView({ behavior: 'smooth' })}
              style={{ cursor: 'pointer' }}>
              XAI Transparency
            </span>
            <span 
              onClick={() => document.getElementById('pdpa-2010-compliance')?.scrollIntoView({ behavior: 'smooth' })} 
              style={{ cursor: 'pointer' }}>
              PDPA 2010 Compliance
            </span>
          </nav>

          {/* WHITE PILL BUTTON: BLACK PROFILE ICON + DEEP TEAL ARROW CIRCLE */}
          <button 
            onClick={() => { setAuthMode('login'); setShowAuth(true); }}
            title="System Access Portal"
            style={{
              padding: '6px 10px 6px 16px',
              backgroundColor: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '30px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)',
              transition: 'all 0.2s ease'
            }}>
            <span style={{ fontSize: '16px', color: '#0f172a', lineHeight: 1 }}>👤</span>
            <span style={{
              width: '26px',
              height: '26px',
              borderRadius: '50%',
              backgroundColor: '#0d5c56',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '11px',
              fontWeight: '700'
            }}>
              ➔
            </span>
          </button>
        </div>
      </header>

        {/* HERO SECTION */}
        <section style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          padding: '60px 24px 40px 24px',
          maxWidth: '900px',
          margin: '0 auto',
          zIndex: 10
        }}>
          {/* Main Display Title */}
          <h1 style={{
            fontSize: 'clamp(28px, 6vw, 56px)',
            fontWeight: '300',
            letterSpacing: 'clamp(0.05em, 2vw, 0.22em)',
            margin: '0 0 28px 0',
            color: '#0f172a',
            textTransform: 'uppercase'
          }}>
            DISCOVERING
          </h1>

          {/* Bracket Box & Stem Line Wrapper */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: '28px' }}></div>

          {/* Pill Subheadline focused on ATS enhancement */}
          <div style={{
            borderLeft: '1px solid #cbd5e1',
            borderBottom: '1px solid #cbd5e1',
            borderRight: '1px solid #cbd5e1',
            borderTop: 'none',
            borderRadius: '0 0 32px 32px',
            padding: '10px 36px 14px 36px',
            backgroundColor: 'rgba(255, 255, 255, 0.4)',
            backdropFilter: 'blur(8px)',
            display: 'inline-block'
          }}>
            <span style={{ fontSize: '20px', fontWeight: '400', color: '#334155', letterSpacing: '-0.01em' }}>
              true candidate potential in recruitment
            </span>
          </div>

          {/* Vertical Stem Line Connecting to Tagline Below */}
          <div style={{
            width: '1px',
            height: '32px',
            backgroundColor: '#cbd5e1',
          }}></div>

          {/* Clean Tagline */}
          <p style={{
            fontSize: '15px',
            color: '#64748b',
            lineHeight: '1.7',
            maxWidth: '560px',
            margin: '0 0 36px 0'
          }}>
            Moving beyond rigid ATS keyword matching to <strong style={{ color: '#0f172a', fontWeight: '600' }}>evaluate Candidate Real Capability</strong> through <strong style={{ color: '#0f172a', fontWeight: '600' }}>custom Weighted Requirements</strong> and <strong style={{ color: '#0f172a', fontWeight: '600' }}>transparent XAI Rationales</strong> <strong style={{ color: '#0f172a', fontWeight: '600' }}>PDPA 2010 Compliance.</strong>
          </p>
        </section>

        {/* FEATURE CARDS SECTION (TARGETED BY NAV LINKS) */}
        <section style={{
          maxWidth: '1000px',
          margin: '0 auto 80px auto',
          padding: '0 24px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '24px',
          zIndex: 10,
          position: 'relative'
        }}>

          {/* Card 1: Weighted Logic */}
          <div id="weighted-logic" style={{
            backgroundColor: 'rgba(255, 255, 255, 0.85)',
            backdropFilter: 'blur(10px)',
            border: '1px solid #cbd5e1',
            borderRadius: '20px',
            padding: '28px 24px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.03)',
            scrollMarginTop: '100px'
          }}>
            <div style={{ width: '40px', height: '40px', backgroundColor: '#e6f4f1', color: '#0d5c56', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', marginBottom: '16px' }}>
              ⚖️
            </div>
            <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a', margin: '0 0 8px 0' }}>
              Weighted Requirement Scoring
            </h3>
            <p style={{ fontSize: '13px', color: '#64748b', lineHeight: '1.6', margin: 0 }}>
              Configurable 100-point requirement budget across experience, education, and technical skills to prioritize essential criteria (eg: experience over nice-to-have skills).
            </p>
          </div>

          {/* Card 2: XAI Transparency */}
          <div id="xai-transparency" style={{
            backgroundColor: 'rgba(255, 255, 255, 0.85)',
            backdropFilter: 'blur(10px)',
            border: '1px solid #cbd5e1',
            borderRadius: '20px',
            padding: '28px 24px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.03)',
            scrollMarginTop: '100px'
          }}>
            <div style={{ width: '40px', height: '40px', backgroundColor: '#e6f4f1', color: '#0d5c56', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', marginBottom: '16px' }}>
              🔍
            </div>
            <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a', margin: '0 0 8px 0' }}>
              XAI Scoring Rationales
            </h3>
            <p style={{ fontSize: '13px', color: '#64748b', lineHeight: '1.6', margin: 0 }}>
              Transparent Explainable AI rationales that provide itemized breakdowns showing exactly how every point was calculated for complete auditability.
            </p>
          </div>

          {/* Card 3: PDPA Governance */}
          <div id="pdpa-2010-compliance" style={{
            backgroundColor: 'rgba(255, 255, 255, 0.85)',
            backdropFilter: 'blur(10px)',
            border: '1px solid #cbd5e1',
            borderRadius: '20px',
            padding: '28px 24px',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.03)',
            scrollMarginTop: '100px'
          }}>
            <div style={{ width: '40px', height: '40px', backgroundColor: '#e6f4f1', color: '#0d5c56', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', marginBottom: '16px' }}>
              🛡️
            </div>
            <h3 style={{ fontSize: '16px', fontWeight: '700', color: '#0f172a', margin: '0 0 8px 0' }}>
              PDPA 2010 Compliance
            </h3>
            <p style={{ fontSize: '13px', color: '#64748b', lineHeight: '1.6', margin: 0 }}>
              AES-256 encryption, candidate data access rights, and automated data retention/erasure workflows compliant with statutory data privacy standards.
            </p>
          </div>

        </section>

        {/* DUAL-FLANKING SIDE-WAVE BACKGROUND */}
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', zIndex: 1 }}>
          <svg viewBox="0 0 1440 600" style={{ width: '100%', height: '100%', objectFit: 'cover' }}>
            <defs>
              {/* Left Sweep Gradient */}
              <linearGradient id="leftFlankGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0d5c56" stopOpacity="0.75" />
                <stop offset="60%" stopColor="#0284c7" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.2" />
              </linearGradient>

              {/* Right Sweep Gradient */}
              <linearGradient id="rightFlankGrad" x1="100%" y1="100%" x2="0%" y2="0%">
                <stop offset="0%" stopColor="#0284c7" stopOpacity="0.7" />
                <stop offset="50%" stopColor="#0d5c56" stopOpacity="0.5" />
                <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.15" />
              </linearGradient>
            </defs>

            {/* LEFT SIDE WAVE MESH */}
            <g opacity="0.85">
              <path d="M 0.0,0.0 C 40.0,120.0 180.0,250.0 320.0,520.0" stroke="url(#leftFlankGrad)" strokeWidth="0.80" fill="none" opacity="0.25" />
              <path d="M 0.0,15.0 C 49.4,130.0 188.2,260.0 331.8,520.0" stroke="url(#leftFlankGrad)" strokeWidth="0.87" fill="none" opacity="0.31" />
              <path d="M 0.0,30.0 C 58.8,140.0 196.5,270.0 343.5,520.0" stroke="url(#leftFlankGrad)" strokeWidth="0.94" fill="none" opacity="0.37" />
              <path d="M 0.0,45.0 C 68.2,150.0 204.7,280.0 355.3,520.0" stroke="url(#leftFlankGrad)" strokeWidth="1.01" fill="none" opacity="0.43" />
              <path d="M 0.0,60.0 C 77.6,160.0 212.9,290.0 367.1,520.0" stroke="url(#leftFlankGrad)" strokeWidth="1.08" fill="none" opacity="0.49" />
              <path d="M 0.0,75.0 C 87.1,170.0 221.2,300.0 378.8,520.0" stroke="url(#leftFlankGrad)" strokeWidth="1.15" fill="none" opacity="0.54" />
              <path d="M 0.0,90.0 C 96.5,180.0 229.4,310.0 390.6,520.0" stroke="url(#leftFlankGrad)" strokeWidth="1.22" fill="none" opacity="0.60" />
              <path d="M 0.0,105.0 C 105.9,190.0 237.6,320.0 402.4,520.0" stroke="url(#leftFlankGrad)" strokeWidth="1.29" fill="none" opacity="0.66" />
              <path d="M 0.0,120.0 C 115.3,200.0 245.9,330.0 414.1,520.0" stroke="url(#leftFlankGrad)" strokeWidth="1.36" fill="none" opacity="0.72" />
              <path d="M 0.0,135.0 C 124.7,210.0 254.1,340.0 425.9,520.0" stroke="url(#leftFlankGrad)" strokeWidth="1.29" fill="none" opacity="0.66" />
              <path d="M 0.0,150.0 C 134.1,220.0 262.4,350.0 437.6,520.0" stroke="url(#leftFlankGrad)" strokeWidth="1.22" fill="none" opacity="0.60" />
              <path d="M 0.0,165.0 C 143.5,230.0 270.6,360.0 449.4,520.0" stroke="url(#leftFlankGrad)" strokeWidth="1.15" fill="none" opacity="0.54" />
              <path d="M 0.0,180.0 C 152.9,240.0 278.8,370.0 461.2,520.0" stroke="url(#leftFlankGrad)" strokeWidth="1.08" fill="none" opacity="0.49" />
              <path d="M 0.0,195.0 C 162.4,250.0 287.1,380.0 472.9,520.0" stroke="url(#leftFlankGrad)" strokeWidth="1.01" fill="none" opacity="0.43" />
              <path d="M 0.0,210.0 C 171.8,260.0 295.3,390.0 484.7,520.0" stroke="url(#leftFlankGrad)" strokeWidth="0.94" fill="none" opacity="0.37" />
              <path d="M 0.0,225.0 C 181.2,270.0 303.5,400.0 496.5,520.0" stroke="url(#leftFlankGrad)" strokeWidth="0.87" fill="none" opacity="0.31" />
              <path d="M 0.0,240.0 C 190.6,280.0 311.8,410.0 508.2,520.0" stroke="url(#leftFlankGrad)" strokeWidth="0.80" fill="none" opacity="0.25" />
            </g>

            {/* RIGHT SIDE WAVE MESH */}
            <g opacity="0.85">
              <path d="M 940.0,520.0 C 1100.0,420.0 1260.0,300.0 1440.0,160.0" stroke="url(#rightFlankGrad)" strokeWidth="0.80" fill="none" opacity="0.25" />
              <path d="M 957.6,520.0 C 1111.8,415.0 1268.8,292.0 1440.0,175.0" stroke="url(#rightFlankGrad)" strokeWidth="0.87" fill="none" opacity="0.31" />
              <path d="M 975.3,520.0 C 1123.5,410.0 1277.6,285.0 1440.0,190.0" stroke="url(#rightFlankGrad)" strokeWidth="0.94" fill="none" opacity="0.37" />
              <path d="M 992.9,520.0 C 1135.3,405.0 1286.5,278.0 1440.0,205.0" stroke="url(#rightFlankGrad)" strokeWidth="1.01" fill="none" opacity="0.43" />
              <path d="M 1010.6,520.0 C 1147.1,400.0 1295.3,270.0 1440.0,220.0" stroke="url(#rightFlankGrad)" strokeWidth="1.08" fill="none" opacity="0.49" />
              <path d="M 1028.2,520.0 C 1158.8,395.0 1304.1,262.0 1440.0,235.0" stroke="url(#rightFlankGrad)" strokeWidth="1.15" fill="none" opacity="0.54" />
              <path d="M 1045.9,520.0 C 1170.6,390.0 1312.9,255.0 1440.0,250.0" stroke="url(#rightFlankGrad)" strokeWidth="1.22" fill="none" opacity="0.60" />
              <path d="M 1063.5,520.0 C 1182.4,385.0 1321.8,248.0 1440.0,265.0" stroke="url(#rightFlankGrad)" strokeWidth="1.29" fill="none" opacity="0.66" />
              <path d="M 1081.2,520.0 C 1194.1,380.0 1330.6,240.0 1440.0,280.0" stroke="url(#rightFlankGrad)" strokeWidth="1.36" fill="none" opacity="0.72" />
              <path d="M 1098.8,520.0 C 1205.9,375.0 1339.4,232.0 1440.0,295.0" stroke="url(#rightFlankGrad)" strokeWidth="1.29" fill="none" opacity="0.66" />
              <path d="M 1116.5,520.0 C 1217.6,370.0 1348.2,225.0 1440.0,310.0" stroke="url(#rightFlankGrad)" strokeWidth="1.22" fill="none" opacity="0.60" />
              <path d="M 1134.1,520.0 C 1229.4,365.0 1357.1,218.0 1440.0,325.0" stroke="url(#rightFlankGrad)" strokeWidth="1.15" fill="none" opacity="0.54" />
              <path d="M 1151.8,520.0 C 1241.2,360.0 1365.9,210.0 1440.0,340.0" stroke="url(#rightFlankGrad)" strokeWidth="1.08" fill="none" opacity="0.49" />
              <path d="M 1169.4,520.0 C 1252.9,355.0 1374.7,202.0 1440.0,355.0" stroke="url(#rightFlankGrad)" strokeWidth="1.01" fill="none" opacity="0.43" />
              <path d="M 1187.1,520.0 C 1264.7,350.0 1383.5,195.0 1440.0,370.0" stroke="url(#rightFlankGrad)" strokeWidth="0.94" fill="none" opacity="0.37" />
              <path d="M 1204.7,520.0 C 1276.5,345.0 1392.4,188.0 1440.0,385.0" stroke="url(#rightFlankGrad)" strokeWidth="0.87" fill="none" opacity="0.31" />
              <path d="M 1222.4,520.0 C 1288.2,340.0 1401.2,180.0 1440.0,400.0" stroke="url(#rightFlankGrad)" strokeWidth="0.80" fill="none" opacity="0.25" />
            </g>
          </svg>
        </div>

        {/* FOOTER */}
        <footer style={{ padding: '20px 64px', borderTop: '1px solid #e2e8f0', backgroundColor: '#ffffff', textAlign: 'center', fontSize: '12px', color: '#94a3b8', zIndex: 10 }}>
          © AI-Based Candidate Shortlisting System using Weighted Requirement Matching • All Rights Reserved
        </footer>

      </div>
    );
  }

  const roleLower = currentUser?.role?.toLowerCase();

  return (
    <div className="app-container">
      {/* SIDEBAR NAVIGATION */}
      <aside className="sidebar">

        {/* UPDATED TOP-LEFT LOGO EMBLEM */}
        <div className="brand-logo" style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'center', 
          width: '100%', 
          gap: '10px', 
          marginBottom: '36px',
          paddingTop: '4px'
        }}>
          <img 
            src="/logo.png" 
            alt="Logo" 
            style={{ width: '36px', height: '36px', objectFit: 'contain' }}
            onError={(e) => { e.target.style.display = 'none'; }} 
           />
    </div>

                <nav className="sidebar-menu">
          {roleLower === 'candidate' && (
            <>
              <div className="menu-category">APPLICANT PORTAL</div>
              <button 
                className={`menu-btn ${activeNav === 'my-application' ? 'active' : ''}`} 
                onClick={() => setActiveNav('my-application')}
                style={{ display: 'flex', alignItems: 'center', gap: '10px' }}
              >
                <FileText size={16} /> My application
              </button>
              <button 
                className={`menu-btn ${activeNav === 'my-data' ? 'active' : ''}`} 
                onClick={() => setActiveNav('my-data')}
                style={{ display: 'flex', alignItems: 'center', gap: '10px' }}
              >
                <Lock size={16} /> My data and consent
              </button>
            </>
          )}

          {roleLower === 'recruiter' && (
            <>
              <div className="menu-category">RECRUITER HUB</div>
              <button 
                className={`menu-btn ${recruiterTab === 'job-criteria' ? 'active' : ''}`} 
                onClick={() => { setActiveNav('recruiter-hub'); setRecruiterTab('job-criteria'); }}
                style={{ display: 'flex', alignItems: 'center', gap: '10px' }}
              >
                <Briefcase size={16} /> Job criteria
              </button>
              <button 
                className={`menu-btn ${recruiterTab === 'candidate-ranking' || recruiterTab === 'view-rationale' ? 'active' : ''}`} 
                onClick={() => { setActiveNav('recruiter-hub'); fetchLiveRankings(); }}
                style={{ display: 'flex', alignItems: 'center', gap: '10px' }}
              >
                <User size={16} /> Candidate ranking
              </button>
              <button 
                className={`menu-btn ${recruiterTab === 'pdpa-reports' ? 'active' : ''}`} 
                onClick={() => { setActiveNav('recruiter-hub'); fetchPdpaAuditLogs(); }}
                style={{ display: 'flex', alignItems: 'center', gap: '10px' }}
              >
                <ShieldCheck size={16} /> PDPA reports
              </button>
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <button 
            onClick={handleLogout} 
            className="logout-btn" 
            style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '13px', fontWeight: '600' }}>
            <LogOut size={14} /> Log out ({currentUser.username || 'User'})
          </button>
        </div>
                {/* GENTLE SWEEPING SPIRAL ACCENT */}
        <div style={{
          position: 'absolute',
          top: '-40px',
          right: '-50px',
          bottom: '-40px',
          left: '-30px',
          pointerEvents: 'none',
          zIndex: 1,
          opacity: 0.5, /* 👈 Soft opacity keeps navigation perfectly readable */
          transform: 'rotate(-8deg)'
        }}>
          <svg viewBox="0 0 200 800" style={{ width: '100%', height: '100%' }} preserveAspectRatio="none">
            <defs>
              <linearGradient id="spiralGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#0d5c56" stopOpacity="0.8" />
                <stop offset="60%" stopColor="#0284c7" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#cbd5e1" stopOpacity="0.1" />
              </linearGradient>
            </defs>

            {/* Soft Helical Ribbon Curves */}
            <g stroke="url(#spiralGrad)" fill="none" opacity="0.85">
              {/* Primary Ribbon Sweeps */}
              <path d="M 30,-20 C 180,150 -40,320 160,490 C 260,590 10,680 120,820" strokeWidth="1.2" />
              <path d="M 45,-10 C 195,160 -25,330 175,500 C 275,600 25,690 135,830" strokeWidth="1.0" />
              <path d="M 60,0 C 210,170 -10,340 190,510 C 290,610 40,700 150,840" strokeWidth="0.8" />

              {/* Counter Echo Lines */}
              <path d="M 10,30 C 140,200 -20,380 140,550 C 220,640 -10,720 100,850" strokeWidth="0.7" opacity="0.6" />
              <path d="M -10,60 C 120,230 -40,410 120,580 C 200,670 -30,750 80,870" strokeWidth="0.6" opacity="0.4" />
            </g>
          </svg>
        </div>
      </aside>

      {/* MAIN CANVAS */}
      <main className="main-canvas">
        {successMsg && (
          <div className="alert-banner" style={{ padding: '12px', backgroundColor: '#f0fdf4', color: '#166534', borderRadius: '6px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CheckCircle size={16} /> {successMsg}
          </div>
        )}

        {/* CANDIDATE PORTAL VIEW */}
        {roleLower === 'candidate' && activeNav === 'my-application' && (
          <div className="applicant-view"style={{ position: 'relative', overflow: 'hidden', minHeight: '100%' }}>

            {/* 1. PORTAL CONTENT (ELEVATED ABOVE WAVES WITH Z-INDEX 10) */}
            <div style={{ position: 'relative', zIndex: 10 }}>
              {/* BOLD WELCOME GREETING */}
              <div style={{ 
                fontSize: '12px', 
                fontWeight: '700', 
                letterSpacing: '0.18em', 
                color: '#0d5c56', 
                textTransform: 'uppercase', 
                marginBottom: '8px' 
              }}>
                WELCOME, {currentUser?.username?.toUpperCase() || 'CANDIDATE'}
                </div>  

                {/* HOMEPAGE LIGHTWEIGHT TITLE */}
              <h1 style={{ 
                fontSize: '38px', 
                fontWeight: '300', 
                letterSpacing: '0.08em', 
                color: '#0f172a', 
                margin: '0 0 10px 0', 
                textTransform: 'uppercase' 
              }}>
                Send In Your Resume
              </h1>
              <p style={{ 
                fontSize: '14px', 
                color: '#64748b', 
                lineHeight: '1.6', 
                marginBottom: '24px' 
              }}>
                Use our template so the system reads your details correctly. You will check everything it read before anything is submitted.
                </p> 

              {/* ENHANCED CONNECTED STEPPER BAR */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '20px 0 32px 0', position: 'relative' }}>
  
              {/* Step 1 */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '8px 18px', borderRadius: '30px', backgroundColor: currentStep === 1 ? '#0d5c56' : currentStep > 1 ? '#e6f4f1' : '#ffffff', color: currentStep === 1 ? '#ffffff' : currentStep > 1 ? '#0d5c56' : '#64748b', border: '1px solid', borderColor: currentStep === 1 ? '#0d5c56' : currentStep > 1 ? '#b4e3dd' : '#cbd5e1', fontWeight: currentStep === 1 ? '700' : '600', fontSize: '13px', boxShadow: currentStep === 1 ? '0 4px 12px rgba(13, 92, 86, 0.2)' : 'none', transition: 'all 0.2s ease' }}>
                <span style={{ width: '22px', height: '22px', borderRadius: '50%', backgroundColor: currentStep === 1 ? 'rgba(255,255,255,0.25)' : currentStep > 1 ? '#0d5c56' : '#e2e8f0', color: currentStep === 1 ? '#ffffff' : currentStep > 1 ? '#ffffff' : '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '11px', fontWeight: '800' }}>
              {currentStep > 1 ? '✓' : '1'}
                </span>
                <span>Get template and upload</span>
                </div>

              {/* Connector Line 1 */}
                <div style={{ flex: 1, height: '2px', backgroundColor: currentStep > 1 ? '#0d5c56' : '#e2e8f0', maxWidth: '40px' }}></div>

              {/* Step 2 */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                padding: '8px 18px',
                borderRadius: '30px',
                backgroundColor: currentStep === 2 ? '#0d5c56' : currentStep > 2 ? '#e6f4f1' : '#ffffff',
                color: currentStep === 2 ? '#ffffff' : currentStep > 2 ? '#0d5c56' : '#64748b',
                border: '1px solid',
                borderColor: currentStep === 2 ? '#0d5c56' : currentStep > 2 ? '#b4e3dd' : '#cbd5e1',
                fontWeight: currentStep === 2 ? '700' : '600',
                fontSize: '13px',
                boxShadow: currentStep === 2 ? '0 4px 12px rgba(13, 92, 86, 0.2)' : 'none',
                transition: 'all 0.2s ease'
              }}>
                <span style={{
                  width: '22px',
                  height: '22px',
                  borderRadius: '50%',
                  backgroundColor: currentStep === 2 ? 'rgba(255,255,255,0.25)' : currentStep > 2 ? '#0d5c56' : '#e2e8f0',
                  color: currentStep === 2 ? '#ffffff' : currentStep > 2 ? '#ffffff' : '#64748b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '11px',
                  fontWeight: '800'
                }}>
                {currentStep > 2 ? '✓' : '2'}
                  </span>
                  <span>Check what we read</span>
                  </div>

               {/* Connector Line 2 */}
                 <div style={{ flex: 1, height: '2px', backgroundColor: currentStep > 2 ? '#0d5c56' : '#e2e8f0', maxWidth: '40px' }}></div>

                {/* Step 3 */}
                  <div style={{
                   display: 'flex',
                   alignItems: 'center',
                   gap: '10px',
                   padding: '8px 18px',
                   borderRadius: '30px',
                   backgroundColor: currentStep === 3 ? '#0d5c56' : '#ffffff',
                   color: currentStep === 3 ? '#ffffff' : '#64748b',
                   border: '1px solid',
                   borderColor: currentStep === 3 ? '#0d5c56' : '#cbd5e1',
                   fontWeight: currentStep === 3 ? '700' : '600',
                   fontSize: '13px',
                   boxShadow: currentStep === 3 ? '0 4px 12px rgba(13, 92, 86, 0.2)' : 'none',
                   transition: 'all 0.2s ease'
                  }}>
                    <span style={{
                      width: '22px',
                      height: '22px',
                      borderRadius: '50%',
                      backgroundColor: currentStep === 3 ? 'rgba(255,255,255,0.25)' : '#e2e8f0',
                      color: currentStep === 3 ? '#ffffff' : '#64748b',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '11px',
                      fontWeight: '800'
                    }}>
                       3
                      </span>
                      <span>Submitted</span>
                </div>

              </div>

            {currentStep === 1 && applicantTab === 'pdf-upload' && (
              <div className="two-column-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                
                {/* CARD 1: GET THE TEMPLATE */}
                <div className="content-card" style={{ padding: '24px', backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    {/* Header with Icon Badge */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: '#e6f4f1', color: '#0d5c56', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', fontWeight: '700' }}>
                        📥
                      </div>
                      <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: '#0f172a' }}>Get the template</h3>
                    </div>

                    <p className="card-instruction" style={{ fontSize: '13px', color: '#64748b', lineHeight: '1.5', margin: '0 0 16px 0' }}>
                      Open it in Word or Google Docs. Replace each grey hint with your details and keep the labels as they are.
                    </p>

                    {/* Styled Icon Instruction Pill Rows */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', margin: '18px 0 24px 0' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #f1f5f9', fontSize: '13px', color: '#334155' }}>
                        <span style={{ fontSize: '16px' }}>📅</span>
                        <span>Dates formatted as <strong>MM/YYYY</strong> or <strong>Present</strong></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #f1f5f9', fontSize: '13px', color: '#334155' }}>
                        <span style={{ fontSize: '16px' }}>🎓</span>
                        <span>Education level: <strong>Diploma, Bachelor, Master or PhD</strong></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #f1f5f9', fontSize: '13px', color: '#334155' }}>
                        <span style={{ fontSize: '16px' }}>⚡</span>
                        <span>Technical skills separated by <strong>commas</strong></span>
                      </div>
                    </div>
                  </div>

                  {/* Download Action Button */}
                  <a 
                    href="/standardized_resume_template.docx" 
                    download 
                    style={{ 
                      display: 'inline-flex', 
                      alignItems: 'center', 
                      justifyContent: 'center', 
                      gap: '8px', 
                      width: '100%', 
                      padding: '12px 16px', 
                      border: '1px solid #0d5c56', 
                      backgroundColor: '#ffffff', 
                      color: '#0d5c56', 
                      borderRadius: '8px', 
                      textDecoration: 'none', 
                      fontWeight: '700', 
                      fontSize: '13px', 
                      boxSizing: 'border-box' 
                    }}
                  >
                    <Download size={16} /> Download template (.docx)
                  </a>
                </div>

                {/* CARD 2: UPLOAD FILLED TEMPLATE */}
                <div className="content-card" style={{ padding: '24px', backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                  <div>
                    {/* Header with Icon Badge */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                      <div style={{ width: '36px', height: '36px', borderRadius: '10px', backgroundColor: '#e6f4f1', color: '#0d5c56', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px', fontWeight: '700' }}>
                        📤
                      </div>
                      <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '700', color: '#0f172a' }}>Upload your filled template</h3>
                    </div>

                    <p className="card-instruction" style={{ fontSize: '13px', color: '#64748b', lineHeight: '1.5', margin: '0 0 16px 0' }}>
                      Save your finished template as a PDF, then choose it here.
                    </p>

                    <form onSubmit={handleFileUpload}>
                      {/* Sleek Dashed Dropzone */}
                      <div style={{ border: '2px dashed #b4e3dd', backgroundColor: '#fafdfc', padding: '22px 16px', textAlign: 'center', borderRadius: '12px', margin: '14px 0' }}>
                        <div style={{ width: '44px', height: '44px', borderRadius: '50%', backgroundColor: '#e6f4f1', color: '#0d5c56', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 8px auto' }}>
                          <Upload size={22} color="#0d5c56" />
                        </div>
                        <div style={{ margin: '8px 0' }}>
                          <input type="file" accept=".pdf" onChange={(e) => setFile(e.target.files[0])} style={{ fontSize: '13px', color: '#475569' }} />
                        </div>
                        <span style={{ fontSize: '11px', color: '#64748b', fontWeight: '600', display: 'block', marginTop: '2px' }}>🔒 PDF files only</span>
                      </div>

                      {/* Security PDPA Consent Checkbox */}
                      <div style={{ 
                        margin: '14px 0', 
                        padding: '12px 14px', 
                        backgroundColor: '#f8fafc', 
                        borderRadius: '10px', 
                        border: '1px solid #e2e8f0',
                        display: 'flex', 
                        alignItems: 'flex-start', 
                        gap: '10px' 
                      }}>
                        <input 
                          type="checkbox" 
                          id="pdpaConsent"
                          checked={consentGiven}
                          onChange={(e) => setConsentGiven(e.target.checked)}
                          style={{ marginTop: '2px', cursor: 'pointer', width: '16px', height: '16px', accentColor: '#0d5c56' }}
                        />
                        <label htmlFor="pdpaConsent" style={{ fontSize: '12px', color: '#475569', lineHeight: '1.5', cursor: 'pointer' }}>
                          🛡️ I consent to the collection, processing, and secure storage of my profile details for recruitment evaluation in compliance with <strong>Malaysia PDPA 2010</strong>.
                        </label>
                      </div>

                      {/* Action Button */}
                      <button 
                        type="submit" 
                        disabled={uploading || !file || !consentGiven} 
                        style={{ 
                          width: '100%', 
                          padding: '12px', 
                          backgroundColor: consentGiven && file ? '#0d5c56' : '#94a3b8', 
                          color: '#fff', 
                          border: 'none', 
                          borderRadius: '8px', 
                          fontWeight: '700', 
                          fontSize: '14px',
                          cursor: consentGiven && file ? 'pointer' : 'not-allowed',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '8px'
                        }}
                      >
                        <FileText size={16} />
                        {uploading ? 'Parsing PDF...' : 'Upload and read my resume'}
                      </button>
                    </form>
                  </div>
                </div>

              </div>
            )}

            {currentStep === 2 && (
              <div className="content-card" style={{ padding: '24px', backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h3>Check what we read</h3>
                <p className="card-instruction">Please review the extracted data before final submission.</p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', margin: '20px 0' }}>
                  <div>
                    <label style={{ fontWeight: '600', display: 'block', marginBottom: '6px', fontSize: '14px' }}>Full Name</label>
                    <input type="text" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '14px' }} value={parsedData?.candidate_name || directForm?.candidate_name || ''} onChange={(e) => setParsedData && setParsedData({ ...parsedData, candidate_name: e.target.value })} />
                  </div>

                  <div>
                    <label style={{ fontWeight: '600', display: 'block', marginBottom: '6px', fontSize: '14px' }}>Email Address</label>
                    <input type="text" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '14px' }} value={Array.isArray(parsedData?.email) ? parsedData.email.join(', ') : (parsedData?.email || directForm?.email || '')} onChange={(e) => setParsedData && setParsedData({ ...parsedData, email: e.target.value })} />
                  </div>

                  <div>
                    <label style={{ fontWeight: '600', display: 'block', marginBottom: '6px', fontSize: '14px' }}>Phone Number</label>
                    <input type="text" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '14px' }} value={Array.isArray(parsedData?.phone) ? parsedData.phone.join(', ') : (parsedData?.phone || directForm?.phone || '')} onChange={(e) => setParsedData && setParsedData({ ...parsedData, phone: e.target.value })} />
                  </div>

                  <div>
                    <label style={{ fontWeight: '600', display: 'block', marginBottom: '6px', fontSize: '14px' }}>Education</label>
                    <textarea rows="3" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '14px', fontFamily: 'inherit' }} value={parsedData?.education || directForm?.education || ''} onChange={(e) => setParsedData && setParsedData({ ...parsedData, education: e.target.value })} />
                  </div>

                  <div>
                    <label style={{ fontWeight: '600', display: 'block', marginBottom: '6px', fontSize: '14px' }}>Work Experience</label>
                    <textarea rows="4" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '14px', fontFamily: 'inherit' }} value={parsedData?.experience || directForm?.experience || ''} onChange={(e) => setParsedData && setParsedData({ ...parsedData, experience: e.target.value })} />
                  </div>

                  <div>
                    <label style={{ fontWeight: '600', display: 'block', marginBottom: '6px', fontSize: '14px' }}>Technical & Job Skills</label>
                    <textarea rows="3" style={{ width: '100%', padding: '10px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '14px', fontFamily: 'inherit' }} value={parsedData?.skills || directForm?.skills || ''} onChange={(e) => setParsedData && setParsedData({ ...parsedData, skills: e.target.value })} placeholder="e.g. Python, SQL, REST APIs, Git, Docker" />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px' }}>
                  <button onClick={handleSubmitProfile} style={{ flex: 1, padding: '12px', backgroundColor: '#0d5c56', color: '#fff', border: 'none', borderRadius: '6px', fontWeight: '600', cursor: 'pointer' }}>Confirm & Submit Application</button>
                  <button onClick={() => setCurrentStep(1)} style={{ padding: '12px 20px', border: '1px solid #cbd5e1', backgroundColor: '#fff', borderRadius: '6px', cursor: 'pointer', fontWeight: '600' }}>Edit Submission</button>
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div className="content-card" style={{ maxWidth: '600px', textAlign: 'center', padding: '40px', backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', margin: '0 auto' }}>
                <CheckCircle size={48} color="#0d5c56" style={{ margin: '0 auto 16px' }} />
                <h2>Application Submitted!</h2>
                <p style={{ color: '#4b5563', marginTop: '8px' }}>Your profile has been processed and stored securely according to PDPA 2010 guidelines.</p>
              </div>
            )}

          </div>

        </div>  
        )}

        {/* CANDIDATE DATA AND CONSENT VIEW (PDPA 2010 CONTROL CENTER) */}
        {roleLower === 'candidate' && activeNav === 'my-data' && (
          <div className="applicant-view">
            
            {/* WELCOME HEADER */}
            <div style={{ fontSize: '12px', fontWeight: '700', letterSpacing: '0.18em', color: '#0d5c56', textTransform: 'uppercase', marginBottom: '8px' }}>
              WELCOME, {currentUser?.username?.toUpperCase() || 'CANDIDATE'}
            </div>

            <h1 style={{ fontSize: '34px', fontWeight: '300', letterSpacing: '0.08em', color: '#0f172a', margin: '0 0 10px 0', textTransform: 'uppercase' }}>
              My Data & Consent (PDPA 2010)
            </h1>

            <p className="page-subtext" style={{ fontSize: '13px', color: '#64748b', marginBottom: '20px' }}>
              In accordance with Malaysia's Personal Data Protection Act 2010, you have statutory rights to inspect, export, or permanently delete your personal profile records.
            </p>

            {/* 1. THREE TOP COMPLIANCE METRIC CARDS */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
              <div className="content-card" style={{ padding: '20px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '12px', fontWeight: '700', color: '#166534', textTransform: 'uppercase' }}>CONSENT STATUS</span>
                <h2 style={{ fontSize: '20px', fontWeight: '800', color: '#166534', margin: '8px 0 0 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  ✅ Active & Ticked
                </h2>
                <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>Granted upon resume submission</span>
              </div>

              <div className="content-card" style={{ padding: '20px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '12px', fontWeight: '700', color: '#0d5c56', textTransform: 'uppercase' }}>DATA ENCRYPTION</span>
                <h2 style={{ fontSize: '20px', fontWeight: '800', color: '#0d5c56', margin: '8px 0 0 0' }}>
                  🔐 AES-256 Active
                </h2>
                <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>Encrypted storage in MySQL</span>
              </div>

              <div className="content-card" style={{ padding: '20px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <span style={{ fontSize: '12px', fontWeight: '700', color: '#475569', textTransform: 'uppercase' }}>STATUTORY RIGHTS</span>
                <h2 style={{ fontSize: '20px', fontWeight: '800', color: '#0f172a', margin: '8px 0 0 0' }}>
                  📜 7 Principles
                </h2>
                <span style={{ fontSize: '11px', color: '#64748b', marginTop: '4px', display: 'block' }}>Full PDPA 2010 Protection</span>
              </div>
            </div>

            {/* 2. TWO-COLUMN INTERACTIVE DATA ACTION CARDS */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '24px' }}>
              
              {/* LEFT: THE ACCESS PRINCIPLE */}
              <div className="content-card" style={{ padding: '24px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#e6f4f1', color: '#0d5c56', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700' }}>📥</div>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>1. Right of Data Access (Sec 30)</h3>
                  </div>
                  <p style={{ color: '#64748b', fontSize: '13px', lineHeight: '1.5', margin: '0 0 16px 0' }}>
                    You have the legal right to request a complete machine-readable digital copy of your stored personal profile details, including parsed resume text and contact records.
                  </p>
                  <div style={{ padding: '12px', backgroundColor: '#f8fafc', borderRadius: '6px', fontSize: '12px', color: '#475569', marginBottom: '18px' }}>
                    📄 <strong>Export Format:</strong> JSON Document containing your candidate profile, work experience, education, and skills.
                  </div>
                </div>

                <button 
                  onClick={handleDownloadData} 
                  className="btn-outline" 
                  style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #0d5c56', color: '#0d5c56', backgroundColor: '#fff', cursor: 'pointer', fontWeight: '700', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                >
                  📥 Download My Data (JSON)
                </button>
              </div>

              {/* RIGHT: THE RETENTION & ERASURE PRINCIPLE */}
              <div className="content-card" style={{ padding: '24px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                    <div style={{ width: '32px', height: '32px', borderRadius: '8px', backgroundColor: '#fef2f2', color: '#991b1b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: '700' }}>🗑️</div>
                    <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>2. Right to Erasure (Sec 30)</h3>
                  </div>
                  <p style={{ color: '#64748b', fontSize: '13px', lineHeight: '1.5', margin: '0 0 16px 0' }}>
                    Under the Retention Principle, you may revoke your consent at any time to permanently remove your resume, FAISS vector embeddings, and application records from our system.
                  </p>
                  <div style={{ padding: '12px', backgroundColor: '#fef2f2', borderRadius: '6px', fontSize: '12px', color: '#991b1b', marginBottom: '18px' }}>
                    ⚠️ <strong>Warning:</strong> Deletion is immediate and non-reversible. Your active job application will be withdrawn.
                  </div>
                </div>

                <button 
                  onClick={handleWithdrawData} 
                  style={{ width: '100%', padding: '12px', borderRadius: '8px', border: '1px solid #fecaca', backgroundColor: '#fef2f2', color: '#991b1b', cursor: 'pointer', fontWeight: '700', fontSize: '13px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}
                >
                  Withdraw Application & Delete Data
                </button>
              </div>

            </div>

            {/* 3. PDPA 2010 STATUTORY GUARANTEES GRID */}
            <div className="content-card" style={{ padding: '24px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0', marginBottom: '24px' }}>
              <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>
                🛡️ Your Statutory Rights under PDPA 2010
              </h3>
              
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
                <div style={{ padding: '14px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                  <h4 style={{ margin: '0 0 4px 0', fontSize: '13px', color: '#0d5c56', fontWeight: '700' }}>1. General & Purpose Principle</h4>
                  <p style={{ margin: 0, fontSize: '12px', color: '#64748b', lineHeight: '1.5' }}>
                    Your data is strictly processed for automated candidate shortlisting using Weighted Requirement Matching and FAISS vector embeddings.
                  </p>
                </div>

                <div style={{ padding: '14px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                  <h4 style={{ margin: '0 0 4px 0', fontSize: '13px', color: '#0d5c56', fontWeight: '700' }}>2. Security Principle</h4>
                  <p style={{ margin: 0, fontSize: '12px', color: '#64748b', lineHeight: '1.5' }}>
                    Protected with 256-bit AES encryption at rest and role-based access controls to prevent unauthorized access by third parties.
                  </p>
                </div>

                <div style={{ padding: '14px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                  <h4 style={{ margin: '0 0 4px 0', fontSize: '13px', color: '#0d5c56', fontWeight: '700' }}>3. Access & Integrity Principle</h4>
                  <p style={{ margin: 0, fontSize: '12px', color: '#64748b', lineHeight: '1.5' }}>
                    You can inspect every field extracted from your resume during Step 2 of the application process before final submission.
                  </p>
                </div>

                <div style={{ padding: '14px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #f1f5f9' }}>
                  <h4 style={{ margin: '0 0 4px 0', fontSize: '13px', color: '#0d5c56', fontWeight: '700' }}>4. Retention Principle</h4>
                  <p style={{ margin: 0, fontSize: '12px', color: '#64748b', lineHeight: '1.5' }}>
                    Personal data is retained only for the duration of the recruitment drive and deleted automatically upon applicant request.
                  </p>
                </div>
              </div>
            </div>

            {/* 4. CANDIDATE CONSENT ACTIVITY TIMELINE */}
            <div className="content-card" style={{ padding: '24px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <h3 style={{ margin: '0 0 14px 0', fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>
                📜 Activity & Consent Log
              </h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', backgroundColor: '#f8fafc', borderRadius: '6px', fontSize: '12px' }}>
                  <span style={{ color: '#0f172a', fontWeight: '600' }}>✅ Explicit PDPA Consent Granted</span>
                  <span style={{ color: '#64748b' }}>Ticked during resume upload</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px', backgroundColor: '#f8fafc', borderRadius: '6px', fontSize: '12px' }}>
                  <span style={{ color: '#0f172a', fontWeight: '600' }}>🔐 Profile Data Encrypted & Stored</span>
                  <span style={{ color: '#64748b' }}>MySQL Table: candidate_profiles</span>
                </div>
              </div>
            </div>

          </div>
        )}

        {/* RECRUITER HUB VIEW */}
        {roleLower === 'recruiter' && activeNav === 'recruiter-hub' && (
          <div className="recruiter-view">
            
            {/* JOB CRITERIA TAB */}
            {recruiterTab === 'job-criteria' && (
              <div>
                <div style={{ fontSize: '12px', fontWeight: '700', letterSpacing: '0.18em', color: '#0d5c56', textTransform: 'uppercase', marginBottom: '8px' }}>WELCOME!</div>
                <h1 style={{ fontSize: '34px', fontWeight: '300', letterSpacing: '0.08em', color: '#0f172a', margin: '0 0 10px 0', textTransform: 'uppercase' }}>Set what this role needs</h1>
                <p className="page-subtext" style={{ fontSize: '13px', color: '#64748b', marginBottom: '20px' }}>
                  Pick the real requirements, then split 100 points across them. Every score you see later is worked out from these rules, so each number can be explained.
                </p>

                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px', alignItems: 'start' }}>
                  
                  {/* LEFT COLUMN: CRITERIA CONFIGURATION */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    
                    {/* Target Role Card */}
                    <div className="content-card" style={{ padding: '20px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                      <label style={{ fontSize: '13px', fontWeight: '700', color: '#1e293b', display: 'block', marginBottom: '6px' }}>Target role</label>
                      <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '8px' }}>Role for this hiring drive</span>
                      
                      <select 
                        value={targetRole} 
                        onChange={(e) => {
                          const selected = e.target.value;
                          setTargetRole(selected);

                          if (selected === 'Financial Analyst' || selected === 'Accountant / Finance Executive' || selected === 'Other') {
                            // Blank slate starting at 0 pts for 2 out-of-scope and custom role
                            setExpPts(0);
                            setEduPts(0);
                            setSkillsPts(0);
                            setReqSkills([]);
                            setEduField('');
                          } else if (selected === 'Software Engineer') {
                            setExpPts(30);
                            setEduPts(20);
                            setSkillsPts(50);
                            setReqSkills(['Python', 'SQL', 'REST APIs', 'Git', 'Docker']);
                          } else if (selected === 'Data Scientist') {
                            setExpPts(30);
                            setEduPts(30);
                            setSkillsPts(40);
                            setReqSkills(['Python', 'Machine Learning', 'SQL', 'Pandas', 'Statistics']);
                          } else if (selected === 'Data Analyst') {
                            setExpPts(25);
                            setEduPts(25);
                            setSkillsPts(50);
                            setReqSkills(['SQL', 'Power BI', 'Excel', 'Python', 'Data Visualization']);
                          }
                        }} 
                        style={{ 
                          width: '100%', 
                          padding: '10px 12px', 
                          borderRadius: '6px', 
                          border: '1px solid #cbd5e1', 
                          fontSize: '14px', 
                          fontWeight: '600', 
                          backgroundColor: '#fff', 
                          color: '#0f172a', 
                          marginBottom: targetRole === 'Other' ? '10px' : '0'
                        }}
                      >
                        {/* Tech Roles */}
                        <option value="Software Engineer">Software Engineer</option>
                        <option value="Data Scientist">Data Scientist</option>
                        <option value="Data Analyst">Data Analyst</option>

                        {/* Finance & Accounting Roles */}
                        <option value="Financial Analyst">Financial Analyst</option>
                        <option value="Accountant / Finance Executive">Accountant / Finance Executive</option>

                        {/* Custom Role */}
                        <option value="Other">Other (Specify Custom Role)</option>
                      </select>

                      {/* Custom Role Text Input */}
                      {targetRole === 'Other' && (
                        <input 
                          type="text" 
                          placeholder="e.g. HR Executive, Auditor, Digital Marketing Executive, Project Manager, ..."
                          value={customRoleInput}
                          onChange={(e) => setCustomRoleInput(e.target.value)}
                          style={{ 
                            width: '100%', 
                            padding: '9px 12px', 
                            borderRadius: '6px', 
                            border: '1px solid #cbd5e1', 
                            fontSize: '13px', 
                            boxSizing: 'border-box' 
                          }}
                        />
                      )}
                    </div>

                    {/* Section 1: Work Experience */}
                    <div className="content-card" style={{ padding: '20px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>1. Experience</h3>
                        <div style={{ display: 'inline-flex', backgroundColor: '#f1f5f9', borderRadius: '20px', padding: '3px' }}>
                          <button type="button" onClick={() => setExpType('Mandatory')} style={{ padding: '6px 14px', borderRadius: '16px', border: 'none', fontSize: '12px', fontWeight: '700', cursor: 'pointer', backgroundColor: expType === 'Mandatory' ? '#0d5c56' : 'transparent', color: expType === 'Mandatory' ? '#ffffff' : '#64748b' }}>Mandatory</button>
                          <button type="button" onClick={() => setExpType('Preferred')} style={{ padding: '6px 14px', borderRadius: '16px', border: 'none', fontSize: '12px', fontWeight: '700', cursor: 'pointer', backgroundColor: expType === 'Preferred' ? '#0d5c56' : 'transparent', color: expType === 'Preferred' ? '#ffffff' : '#64748b' }}>Preferred</button>
                        </div>
                      </div>

                      <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '8px' }}>Minimum years of experience</span>
                      
                      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                        {[0, 1, 2, 3, 5, 7].map((yr) => (
                          <button key={yr} type="button" onClick={() => setExpYears(yr)} style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid', borderColor: expYears === yr ? '#0d5c56' : '#cbd5e1', backgroundColor: expYears === yr ? '#0d5c56' : '#ffffff', color: expYears === yr ? '#ffffff' : '#334155', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}>
                            {yr === 7 ? '7+' : yr}
                          </button>
                        ))}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '13px', color: '#475569', fontWeight: '600' }}>Points for experience</span>
                        <span style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>{expPts} pts</span>
                      </div>
                      
                      <input type="range" min="0" max="100" value={expPts} onChange={(e) => setExpPts(Number(e.target.value))} style={{ width: '100%', accentColor: '#0d5c56', cursor: 'pointer' }} />

                      <div style={{ marginTop: '14px', padding: '12px', backgroundColor: '#f8fafc', borderRadius: '6px', fontSize: '12px', color: '#64748b', lineHeight: '1.4' }}>
                        Full points at {expYears} or more years. Fewer years earn points in proportion, so 2 years earn {Math.round((2/Math.max(expYears, 1))*100)}% of the points.
                      </div>
                    </div>

                    {/* Section 2: Education Level & Field */}
                    <div className="content-card" style={{ padding: '20px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>2. Education</h3>
                        <div style={{ display: 'inline-flex', backgroundColor: '#f1f5f9', borderRadius: '20px', padding: '3px' }}>
                          <button type="button" onClick={() => setEduType('Mandatory')} style={{ padding: '6px 14px', borderRadius: '16px', border: 'none', fontSize: '12px', fontWeight: '700', cursor: 'pointer', backgroundColor: eduType === 'Mandatory' ? '#0d5c56' : 'transparent', color: eduType === 'Mandatory' ? '#ffffff' : '#64748b' }}>Mandatory</button>
                          <button type="button" onClick={() => setEduType('Preferred')} style={{ padding: '6px 14px', borderRadius: '16px', border: 'none', fontSize: '12px', fontWeight: '700', cursor: 'pointer', backgroundColor: eduType === 'Preferred' ? '#0d5c56' : 'transparent', color: eduType === 'Preferred' ? '#ffffff' : '#64748b' }}>Preferred</button>
                        </div>
                      </div>

                      <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '8px' }}>Minimum education level</span>
                      
                      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                        {['Diploma', 'Degree', 'Master', 'PhD'].map((lvl) => (
                          <button key={lvl} type="button" onClick={() => setEduLevel(lvl)} style={{ padding: '8px 16px', borderRadius: '8px', border: '1px solid', borderColor: eduLevel === lvl ? '#0d5c56' : '#cbd5e1', backgroundColor: eduLevel === lvl ? '#0d5c56' : '#ffffff', color: eduLevel === lvl ? '#ffffff' : '#334155', fontWeight: '700', fontSize: '13px', cursor: 'pointer' }}>
                            {lvl}
                          </button>
                        ))}
                      </div>

                      <div style={{ marginBottom: '16px' }}>
                        <span style={{ fontSize: '12px', color: '#64748b', display: 'block', marginBottom: '6px' }}>
                          Preferred field of study (optional, small bonus)
                        </span>
                        <input 
                          type="text" 
                          value={eduField} 
                          onChange={(e) => setEduField(e.target.value)} 
                          placeholder="e.g. Computer Science, Finance, Business Administration, Data Analytics, IT..." 
                          style={{ width: '100%', padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box' 
                          }}
                        /> 
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '13px', color: '#475569', fontWeight: '600' }}>Points for education</span>
                        <span style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>{eduPts} pts</span>
                      </div>
                      
                      <input type="range" min="0" max="100" value={eduPts} onChange={(e) => setEduPts(Number(e.target.value))} style={{ width: '100%', accentColor: '#0d5c56', cursor: 'pointer' }} />

                      <div style={{ marginTop: '14px', padding: '12px', backgroundColor: '#f8fafc', borderRadius: '6px', fontSize: '12px', color: '#64748b', lineHeight: '1.4' }}>
                        Meets or exceeds a {eduLevel}: full points. One level below: half the points. Lower: no points.
                      </div>
                    </div>

                                        {/* Section 3: Job Skills (Polished Dual-Tier Design) */}
                    <div className="content-card" style={{ padding: '20px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                        <h3 style={{ margin: 0, fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>3. Job skills</h3>
                        <div style={{ display: 'inline-flex', backgroundColor: '#f1f5f9', borderRadius: '20px', padding: '3px' }}>
                          <button type="button" onClick={() => setSkillsType('Mandatory')} style={{ padding: '6px 14px', borderRadius: '16px', border: 'none', fontSize: '12px', fontWeight: '700', cursor: 'pointer', backgroundColor: skillsType === 'Mandatory' ? '#0d5c56' : 'transparent', color: skillsType === 'Mandatory' ? '#ffffff' : '#64748b' }}>Mandatory</button>
                          <button type="button" onClick={() => setSkillsType('Preferred')} style={{ padding: '6px 14px', borderRadius: '16px', border: 'none', fontSize: '12px', fontWeight: '700', cursor: 'pointer', backgroundColor: skillsType === 'Preferred' ? '#0d5c56' : 'transparent', color: skillsType === 'Preferred' ? '#ffffff' : '#64748b' }}>Preferred</button>
                        </div>
                      </div>

                      {/* A. REQUIRED SKILLS SUB-CARD */}
                      <div style={{ padding: '14px', backgroundColor: '#fafdfc', borderRadius: '8px', border: '1px solid #e6f4f1', marginBottom: '14px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                          <span style={{ fontSize: '12px', fontWeight: '700', color: '#0d5c56', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            🎯 Required Skills ({reqSkills.length})
                          </span>
                          <span style={{ fontSize: '11px', color: '#0d5c56', fontWeight: '600' }}>
                            Scored out of {skillsPts} pts
                          </span>
                        </div>

                        {/* Required Tags */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                          {reqSkills.map((sk, idx) => (
                            <span key={idx} style={{ backgroundColor: '#e6f4f1', color: '#0d5c56', padding: '6px 12px', borderRadius: '16px', fontSize: '13px', fontWeight: '700', display: 'inline-flex', alignItems: 'center', gap: '6px', border: '1px solid #b4e3dd' }}>
                              {sk}
                              <button type="button" onClick={() => handleRemoveReqSkill(sk)} style={{ background: 'none', border: 'none', color: '#0d5c56', cursor: 'pointer', padding: 0, fontSize: '14px', fontWeight: '800', lineHeight: 1 }}>×</button>
                            </span>
                          ))}
                        </div>

                        {/* Required Input */}
                        <input 
                          type="text" 
                          value={newSkillInput} 
                          onChange={(e) => setNewSkillInput(e.target.value)} 
                          onKeyDown={handleAddReqSkill} 
                          placeholder="➕ Add required skill & press Enter..." 
                          style={{ width: '100%', padding: '9px 12px', borderRadius: '6px', border: '1px solid #b4e3dd', fontSize: '13px', boxSizing: 'border-box', backgroundColor: '#ffffff' }} 
                        />
                      </div>

                      {/* B. NICE-TO-HAVE SKILLS SUB-CARD */}
                      <div style={{ padding: '14px', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #f1f5f9', marginBottom: '18px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                          <span style={{ fontSize: '12px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            ⭐ Nice-To-Have Skills ({niceSkills.length})
                          </span>
                          <span style={{ fontSize: '11px', color: '#64748b' }}>
                            Shown in XAI Rationale (0 pts)
                          </span>
                        </div>

                        {/* Nice-to-have Tags */}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                          {niceSkills.map((nsk, idx) => (
                            <span key={idx} style={{ backgroundColor: '#ffffff', color: '#475569', padding: '5px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: '600', display: 'inline-flex', alignItems: 'center', gap: '6px', border: '1px solid #cbd5e1' }}>
                              {nsk}
                              <button type="button" onClick={() => handleRemoveNiceSkill(nsk)} style={{ background: 'none', border: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0, fontSize: '13px', fontWeight: '800', lineHeight: 1 }}>×</button>
                            </span>
                          ))}
                        </div>

                        {/* Nice-to-have Input */}
                        <input 
                          type="text" 
                          value={newNiceSkillInput} 
                          onChange={(e) => setNewNiceSkillInput(e.target.value)} 
                          onKeyDown={handleAddNiceSkill} 
                          placeholder="➕ Add optional skill & press Enter..." 
                          style={{ width: '100%', padding: '9px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '13px', boxSizing: 'border-box', backgroundColor: '#ffffff' }} 
                        />
                      </div>

                      {/* POINTS SLIDER */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontSize: '13px', color: '#475569', fontWeight: '600' }}>Points for skills</span>
                        <span style={{ fontSize: '14px', fontWeight: '800', color: '#0f172a' }}>{skillsPts} pts</span>
                      </div>
                      
                      <input type="range" min="0" max="100" value={skillsPts} onChange={(e) => setSkillsPts(Number(e.target.value))} style={{ width: '100%', accentColor: '#0d5c56', cursor: 'pointer' }} />

                      <div style={{ marginTop: '14px', padding: '12px', backgroundColor: '#f8fafc', borderRadius: '6px', fontSize: '12px', color: '#64748b', lineHeight: '1.4' }}>
                        A skill counts as matched when it appears in the profile, or when the wording differs but the meaning is close (FAISS similarity of 0.70 or higher). For example, "database querying" matches SQL.
                      </div>
                    </div>

                  </div>

                  {/* RIGHT COLUMN: POINTS BUDGET SIDEBAR CARD */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                    <div className="content-card" style={{ padding: '24px', backgroundColor: '#fff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                      <span style={{ fontSize: '12px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>Points budget</span>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px', margin: '6px 0 16px 0' }}>
                        <span style={{ fontSize: '32px', fontWeight: '800', color: '#0f172a' }}>{pointsBudget}</span>
                        <span style={{ fontSize: '14px', color: '#64748b', fontWeight: '600' }}>/ 100 points</span>
                      </div>

                      <div style={{ height: '10px', width: '100%', backgroundColor: '#e2e8f0', borderRadius: '5px', overflow: 'hidden', display: 'flex', marginBottom: '14px' }}>
                        <div style={{ width: `${expPts}%`, backgroundColor: '#0d5c56' }} title="Experience"></div>
                        <div style={{ width: `${eduPts}%`, backgroundColor: '#16a34a' }} title="Education"></div>
                        <div style={{ width: `${skillsPts}%`, backgroundColor: '#eab308' }} title="Job Skills"></div>
                      </div>

                      <div style={{ padding: '10px 12px', borderRadius: '6px', backgroundColor: pointsBudget === 100 ? '#e6f4f1' : '#fef2f2', color: pointsBudget === 100 ? '#0d5c56' : '#991b1b', fontWeight: '700', fontSize: '12px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <CheckCircle size={14} />
                        {pointsBudget === 100 ? 'Balanced: all 100 points are assigned.' : `Unbalanced: ${pointsBudget} / 100 points assigned.`}
                      </div>

                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', borderBottom: '1px solid #f1f5f9', paddingBottom: '16px', marginBottom: '16px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                          <span style={{ color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ width: '8px', height: '8px', backgroundColor: '#0d5c56', borderRadius: '2px', display: 'inline-block' }}></span> Experience
                          </span>
                          <strong style={{ color: '#0f172a' }}>{expPts} pts</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                          <span style={{ color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ width: '8px', height: '8px', backgroundColor: '#16a34a', borderRadius: '2px', display: 'inline-block' }}></span> Education
                          </span>
                          <strong style={{ color: '#0f172a' }}>{eduPts} pts</strong>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px' }}>
                          <span style={{ color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <span style={{ width: '8px', height: '8px', backgroundColor: '#eab308', borderRadius: '2px', display: 'inline-block' }}></span> Job skills
                          </span>
                          <strong style={{ color: '#0f172a' }}>{skillsPts} pts</strong>
                        </div>
                      </div>

                      <div style={{ fontSize: '12px', color: '#64748b', lineHeight: '1.5', marginBottom: '20px' }}>
                        <strong style={{ display: 'block', color: '#334155', marginBottom: '4px' }}>How the percentage is worked out</strong>
                        Score % = points earned ÷ 100. A candidate who earns 80 of the 100 points scores 80%.
                      </div>

                      <button onClick={fetchLiveRankings} style={{ width: '100%', padding: '14px', backgroundColor: '#0d5c56', color: '#fff', border: 'none', borderRadius: '8px', fontWeight: '700', fontSize: '14px', cursor: 'pointer' }}>
                        Save and rank candidates
                      </button>
                    </div>
                  </div>

                </div>
              </div>
            )}

{/* CANDIDATE RANKING TAB */}
            {recruiterTab === 'candidate-ranking' && (
              <div>
                <div style={{ fontSize: '12px', fontWeight: '700', letterSpacing: '0.18em', color: '#0d5c56', textTransform: 'uppercase', marginBottom: '8px' }}>WELCOME!</div>
                <h1 style={{ fontSize: '34px', fontWeight: '300', letterSpacing: '0.08em', color: '#0f172a', margin: '0 0 10px 0', textTransform: 'uppercase' }}>Candidate Shortlist & Ranking</h1>
                <p className="page-subtext">Calculated dynamically using Weighted Requirement Matching, FAISS vector embeddings, and MySQL records.</p>

                {/* 3 Metric Summary Overview Cards */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', margin: '20px 0 16px 0' }}>
                  <div className="content-card" style={{ padding: '20px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#64748b', textTransform: 'uppercase' }}>TOTAL CANDIDATES RANKED</span>
                    <h2 style={{ fontSize: '28px', fontWeight: '800', color: '#0f172a', margin: '6px 0 0 0' }}>
                      {candidates.length} {candidates.length === 1 ? 'Candidate' : 'Candidates'}
                    </h2>
                  </div>

                  <div className="content-card" style={{ padding: '20px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#166534', textTransform: 'uppercase' }}>TOP CANDIDATE SCORE</span>
                    <h2 style={{ fontSize: '28px', fontWeight: '800', color: '#166534', margin: '6px 0 0 0' }}>
                      {candidates.length > 0 ? `${Math.max(...candidates.map(c => c.totalScore || 0))} / 100` : 'N/A'}
                    </h2>
                  </div>

                  <div className="content-card" style={{ padding: '20px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#0d5c56', textTransform: 'uppercase' }}>WEIGHTAGE BUDGET STATUS</span>
                    <h2 style={{ fontSize: '20px', fontWeight: '800', color: pointsBudget === 100 ? '#0d5c56' : '#991b1b', margin: '10px 0 0 0' }}>
                      {pointsBudget === 100 ? '✅ Balanced (100 pts)' : `⚠️ ${pointsBudget} / 100 pts`}
                    </h2>
                  </div>
                </div>

                {/* 1. FEATURE 1: Active Criteria Summary Banner */}
                <div style={{ padding: '12px 16px', backgroundColor: '#e6f4f1', borderRadius: '8px', border: '1px solid #b4e3dd', marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', color: '#0d5c56' }}>
                  <span>
                    🎯 <strong>Active Scoring Rule:</strong> Experience (<strong>{expPts} pts</strong>, ≥{expYears} yrs) • Education (<strong>{eduPts} pts</strong>, {eduLevel}) • Skills (<strong>{skillsPts} pts</strong>, {reqSkills.length} required)
                  </span>
                  <span style={{ fontWeight: '700', textTransform: 'uppercase', fontSize: '11px', letterSpacing: '0.05em' }}>
                    FAISS Vector Matching: Active
                  </span>
                </div>

                {/* 2. FEATURE 2: Search, Filter & CSV Export Toolbar */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', gap: '12px' }}>
                  <div style={{ display: 'flex', gap: '10px', flex: 1 }}>
                    <input 
                      type="text" 
                      placeholder="🔍 Search candidate by name..." 
                      style={{ padding: '9px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', width: '260px' }}
                    />
                    <select style={{ padding: '9px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '13px', backgroundColor: '#fff', color: '#334155', fontWeight: '600' }}>
                      <option value="all">All Match Scores</option>
                      <option value="top">Top Matches (≥ 85%)</option>
                      <option value="qualified">Qualified (≥ 70%)</option>
                    </select>
                  </div>

                  <button
                    onClick={handleExportShortlist} 
                    style={{ padding: '9px 16px', backgroundColor: '#ffffff', border: '1px solid #0d5c56', color: '#0d5c56', borderRadius: '8px', fontWeight: '700', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    📥 Export Shortlist (.CSV)
                  </button>
                </div>

                {/* Main Table Card */}
                <div className="content-card" style={{ padding: '24px', backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                  {candidates.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '40px 20px', color: '#64748b' }}>
                      <div style={{ fontSize: '36px', marginBottom: '12px' }}>📊</div>
                      <h4 style={{ margin: '0 0 6px 0', color: '#0f172a', fontSize: '16px', fontWeight: '700' }}>No Candidate Rankings Generated Yet</h4>
                      <p style={{ fontSize: '13px', margin: 0, color: '#64748b' }}>
                        Configure your weightings in <strong>Job Criteria</strong> and click <strong>"Save and rank candidates"</strong> to generate live rankings.
                      </p>
                    </div>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ borderBottom: '2px solid #e2e8f0', color: '#64748b', fontSize: '13px' }}>
                          <th style={{ padding: '12px' }}>Rank</th>
                          <th style={{ padding: '12px' }}>Candidate Name</th>
                          <th style={{ padding: '12px' }}>Experience</th>
                          <th style={{ padding: '12px' }}>Education</th>
                          <th style={{ padding: '12px' }}>Skills</th>
                          <th style={{ padding: '12px' }}>Match Score</th>
                          {/* FEATURE 4 Header */}
                          <th style={{ padding: '12px' }}>Status</th>
                          <th style={{ padding: '12px' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {candidates.map((cand, index) => (
                          <tr key={cand.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '12px', fontWeight: '700' }}>#{index + 1}</td>
                            <td style={{ padding: '12px', fontWeight: '600' }}>{cand.name}</td>
                            <td style={{ padding: '12px' }}>{cand.expBreakdown}</td>
                            <td style={{ padding: '12px' }}>{cand.eduBreakdown}</td>
                            <td style={{ padding: '12px' }}>{cand.skillsBreakdown}</td>
                            
                            {/* 3. FEATURE 3: Visual Score Progress Bar Cell */}
                            <td style={{ padding: '12px' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', width: '110px' }}>
                                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: '800', color: cand.totalScore >= 85 ? '#166534' : '#854d0e' }}>
                                  <span>{cand.totalScore} / 100</span>
                                  <span>{cand.totalScore}%</span>
                                </div>
                                <div style={{ width: '100%', height: '6px', backgroundColor: '#e2e8f0', borderRadius: '3px', overflow: 'hidden' }}>
                                  <div style={{ width: `${cand.totalScore}%`, height: '100%', backgroundColor: cand.totalScore >= 85 ? '#16a34a' : '#d97706', borderRadius: '3px' }}></div>
                                </div>
                              </div>
                            </td>

                            {/* 4. FEATURE 4: Status Badge Cell */}
                            <td style={{ padding: '12px' }}>
                              <span style={{ 
                                padding: '4px 10px', 
                                borderRadius: '12px', 
                                fontSize: '11px', 
                                fontWeight: '700', 
                                backgroundColor: cand.totalScore >= 85 ? '#f0fdf4' : '#f8fafc', 
                                color: cand.totalScore >= 85 ? '#166534' : '#64748b',
                                border: cand.totalScore >= 85 ? '1px solid #bbf7d0' : '1px solid #cbd5e1'
                              }}>
                                {cand.totalScore >= 85 ? '✓ Shortlisted' : 'Under Review'}
                              </span>
                            </td>

                            <td style={{ padding: '12px' }}>
                              <button onClick={() => { setSelectedCandidate(cand); setRecruiterTab('view-rationale'); }} style={{ padding: '6px 12px', border: '1px solid #cbd5e1', backgroundColor: '#fff', borderRadius: '6px', fontSize: '13px', cursor: 'pointer', fontWeight: '600' }}>
                                Why this score?
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

            {/* XAI RATIONALE TAB */}
            {recruiterTab === 'view-rationale' && selectedCandidate && (
              <div>
                <button onClick={() => setRecruiterTab('candidate-ranking')} style={{ background: 'none', border: 'none', color: '#0d5c56', cursor: 'pointer', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '16px' }}>
                  <ArrowLeft size={16} /> Back to candidate ranking
                </button>

                <div style={{fontSize: '12px', fontWeight: '700', letterSpacing: '0.18em', color: '#0d5c56', textTransform: 'uppercase', marginBottom: '8px'}}>EXPLAINABLE AI (XAI) BREAKDOWN</div>
                <h1 style={{fontSize: '34px', fontWeight: '300', letterSpacing: '0.08em', color: '#0f172a', margin: '0 0 10px 0', textTransform: 'uppercase'}}>Scoring Rationale: {selectedCandidate.name}</h1>
                <p className="page-subtext">Explainable AI (XAI) transparent breakdown of points calculation.</p>

                <div className="content-card" style={{ padding: '24px', backgroundColor: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', marginTop: '16px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '20px' }}>
                    <div style={{ padding: '16px', backgroundColor: '#f8fafc', borderRadius: '6px' }}>
                      <h4 style={{ margin: '0 0 8px 0' }}>Experience Calculation</h4>
                      <p style={{ fontSize: '13px', color: '#475569', margin: '4px 0' }}><strong>Required:</strong> {selectedCandidate.rationale?.expReq}</p>
                      <p style={{ fontSize: '13px', color: '#475569', margin: '4px 0' }}><strong>Extracted:</strong> {selectedCandidate.rationale?.expFound}</p>
                      <p style={{ fontSize: '13px', color: '#0d5c56', fontWeight: '600', margin: '8px 0 0 0' }}>{selectedCandidate.rationale?.expMath}</p>
                    </div>

                    <div style={{ padding: '16px', backgroundColor: '#f8fafc', borderRadius: '6px' }}>
                      <h4 style={{ margin: '0 0 8px 0' }}>Education Calculation</h4>
                      <p style={{ fontSize: '13px', color: '#475569', margin: '4px 0' }}><strong>Required:</strong> {selectedCandidate.rationale?.eduReq}</p>
                      <p style={{ fontSize: '13px', color: '#475569', margin: '4px 0' }}><strong>Extracted:</strong> {selectedCandidate.rationale?.eduFound}</p>
                      <p style={{ fontSize: '13px', color: '#0d5c56', fontWeight: '600', margin: '8px 0 0 0' }}>{selectedCandidate.rationale?.eduMath}</p>
                    </div>
                  </div>

                  <h4 style={{ marginBottom: '12px' }}>Skills Breakdown & Evidence</h4>
                  <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ borderBottom: '2px solid #e2e8f0', color: '#64748b', fontSize: '13px' }}>
                        <th style={{ padding: '10px' }}>Required Skill</th>
                        <th style={{ padding: '10px' }}>Match Result</th>
                        <th style={{ padding: '10px' }}>Evidence / Semantic Similarity</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedCandidate.rationale?.skillsList?.map((item, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                          <td style={{ padding: '10px', fontWeight: '600' }}>{item.skill}</td>
                          <td style={{ padding: '10px' }}>
                            <span style={{ color: item.result === 'Matched' ? '#166534' : '#991b1b', fontWeight: '600' }}>{item.result}</span>
                          </td>
                          <td style={{ padding: '10px', color: '#475569', fontSize: '13px' }}>{item.evidence}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* PDPA REPORTS TAB */}
            {recruiterTab === 'pdpa-reports' && (
              <div>
                <div style={{fontSize: '12px', fontWeight: '700', letterSpacing: '0.18em', color: '#0d5c56', textTransform: 'uppercase', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px'}}><ShieldCheck size={14} /> COMPLIANCE & GOVERNANCE DASHBOARD</div>
                <h1 style={{ fontSize: '34px', fontWeight: '300', letterSpacing: '0.08em', color: '#0f172a', margin: '0 0 10px 0', textTransform: 'uppercase'  }}>PDPA 2010 Audit Log & Compliance Reports</h1>
                <p className="page-subtext" style={{ fontSize: '13px', color: '#64748b', marginBottom: '20px' }}>
                  Monitors data governance activities across candidate data access (The Access Principle) and permanent data erasure (The Retention Principle).
                </p>

                {/* Audit Metrics Overview */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
                  <div className="content-card" style={{ padding: '20px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#64748b' }}>TOTAL AUDIT EVENTS</span>
                    <h2 style={{ fontSize: '28px', fontWeight: '800', color: '#0f172a', margin: '6px 0 0 0' }}>{pdpaLogs.length}</h2>
                  </div>
                  <div className="content-card" style={{ padding: '20px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#166534' }}>DATA EXPORTS (ACCESS)</span>
                    <h2 style={{ fontSize: '28px', fontWeight: '800', color: '#166534', margin: '6px 0 0 0' }}>
                      {pdpaLogs.filter(l => l.action_taken === 'DATA_EXPORT_REQUESTED').length}
                    </h2>
                  </div>
                  <div className="content-card" style={{ padding: '20px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#991b1b' }}>DATA ERASURES (RETENTION)</span>
                    <h2 style={{ fontSize: '28px', fontWeight: '800', color: '#991b1b', margin: '6px 0 0 0' }}>
                      {pdpaLogs.filter(l => l.action_taken === 'DATA_ERASURE_REQUESTED').length}  
                    </h2>
                  </div>
                  <div className="content-card" style={{ padding: '20px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                    <span style={{ fontSize: '12px', fontWeight: '700', color: '#0d5c56' }}>ENCRYPTION STANDARD</span>
                    <h2 style={{ fontSize: '18px', fontWeight: '800', color: '#0d5c56', margin: '10px 0 0 0' }}>AES-256 Active</h2>
                  </div>
                </div>

                {/* Audit Log Table */}
                <div className="content-card" style={{ padding: '24px', backgroundColor: '#fff', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                  <h3 style={{ margin: '0 0 16px 0', fontSize: '16px', fontWeight: '700', color: '#0f172a' }}>Immutable Governance Trail</h3>

                  {pdpaLogs.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '30px', color: '#64748b', fontSize: '14px' }}>
                      No PDPA governance audit logs recorded yet in MySQL.
                    </div>
                  ) : (
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                      <thead>
                        <tr style={{ borderBottom: '2px solid #e2e8f0', color: '#64748b', fontSize: '13px' }}>
                          <th style={{ padding: '12px' }}>Audit ID</th>
                          <th style={{ padding: '12px' }}>Candidate ID</th>
                          <th style={{ padding: '12px' }}>Action Triggered</th>
                          <th style={{ padding: '12px' }}>Compliance Standard</th>
                          <th style={{ padding: '12px' }}>Timestamp</th>
                        </tr>
                      </thead>
                      <tbody>
                        {pdpaLogs.map((log) => (
                          <tr key={log.audit_id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                            <td style={{ padding: '12px', fontWeight: '700', color: '#475569' }}>#{log.audit_id}</td>
                            <td style={{ padding: '12px', fontWeight: '600' }}>Candidate #{log.candidate_id}</td>
                            <td style={{ padding: '12px' }}>
                              <span style={{
                                padding: '4px 10px',
                                borderRadius: '12px', 
                                fontSize: '12px', 
                                fontWeight: '700',
                                backgroundColor: log.action_taken === 'DATA_ERASURE_REQUESTED' ? '#fef2f2' : '#f0fdf4',
                                color: log.action_taken === 'DATA_ERASURE_REQUESTED' ? '#991b1b' : '#166534'
                              }}>
                                {log.action_taken}
                              </span>
                            </td>
                            <td style={{ padding: '12px', fontSize: '13px', color: '#475569' }}>
                              {log.action_taken === 'DATA_ERASURE_REQUESTED' ? 'PDPA 2010 Sec 30 (Retention Principle)' : 'PDPA 2010 Sec 30 (Access Principle)'}
                            </td>
                            <td style={{ padding: '12px', fontSize: '13px', color: '#64748b' }}>
                              {log.timestamp ? new Date(log.timestamp).toLocaleString() : 'Just now'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            )}

          </div>
        )}

      </main>
    </div>
  );
}