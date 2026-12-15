import React, { useState } from 'react';
import axios from 'axios';
import { LogIn, Lock, CheckCircle, User, Briefcase } from 'lucide-react';

const API_BASE_URL = 'http://127.0.0.1:8000';

export default function Login({ onLoginSuccess }) {
  const [role, setRole] = useState('candidate'); // 'candidate' | 'recruiter'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await axios.post(`${API_BASE_URL}/api/login`, {
        username: username.trim(),
        password: password.trim(),
        role: role
      });

      const data = response.data;
      if (data.status === 'Success' || response.status === 200) {
        const userObj = {
          role: data.role,
          token: data.token,
          userId: data.user_id,
          username: username
        };

        // Persist authentication tokens in local browser storage
        localStorage.setItem('userToken', data.token);
        localStorage.setItem('userRole', data.role);
        localStorage.setItem('userId', data.user_id);

        // Pass logged-in user state back to parent (App.jsx)
        if (onLoginSuccess) {
          onLoginSuccess(userObj);
        }
      }
    } catch (err) {
      setError(
        err.response?.data?.detail || 
        'Authentication failed. Please verify credentials and ensure FastAPI server is active.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mockup-view" style={{ maxWidth: '440px', margin: '40px auto' }}>
      <h1 className="page-heading" style={{ textAlign: 'center' }}>System Access</h1>
      <p className="sub-heading" style={{ textAlign: 'center', marginBottom: '20px' }}>
        PDPA 2010 COMPLIANT ROLE-BASED ACCESS CONTROL (RBAC)
      </p>

      {/* Role Switcher Tabs */}
      <div style={{ display: 'flex', marginBottom: '20px', borderRadius: '6px', overflow: 'hidden', border: '1px solid #2563eb' }}>
        <button
          type="button"
          style={{
            flex: 1,
            padding: '10px',
            background: role === 'candidate' ? '#2563eb' : '#f8fafc',
            color: role === 'candidate' ? '#ffffff' : '#1e293b',
            border: 'none',
            cursor: 'pointer',
            fontWeight: 'bold',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px'
          }}
          onClick={() => { setRole('candidate'); setError(''); }}
        >
          <User size={16} /> Candidate Login
        </button>
        <button
          type="button"
          style={{
            flex: 1,
            padding: '10px',
            background: role === 'recruiter' ? '#2563eb' : '#f8fafc',
            color: role === 'recruiter' ? '#ffffff' : '#1e293b',
            border: 'none',
            cursor: 'pointer',
            fontWeight: 'bold',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px'
          }}
          onClick={() => { setRole('recruiter'); setError(''); }}
        >
          <Briefcase size={16} /> Recruiter Login
        </button>
      </div>

      {error && (
        <div style={{ padding: '10px', background: '#fef2f2', color: '#dc2626', border: '1px solid #fca5a5', borderRadius: '6px', marginBottom: '16px', fontSize: '13px' }}>
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="form-container">
        <div className="field-group">
          <label style={{ fontSize: '12px', fontWeight: 'bold' }}>
            {role === 'candidate' ? 'CANDIDATE USERNAME / EMAIL' : 'STAFF ID / RECRUITER USERNAME'}
          </label>
          <input
            type="text"
            required
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder={role === 'candidate' ? 'e.g., candidate1' : 'e.g., staff_hr01'}
          />
        </div>

        <div className="field-group" style={{ marginTop: '12px' }}>
          <label style={{ fontSize: '12px', fontWeight: 'bold' }}>PASSWORD</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
          />
        </div>

        <div style={{ marginTop: '20px' }}>
          <button 
            type="submit" 
            disabled={loading} 
            className="dark-pill-button" 
            style={{ width: '100%', justifyContent: 'center' }}
          >
            {loading ? 'Authenticating...' : `Login as ${role === 'candidate' ? 'Candidate' : 'Recruiter'}`}
          </button>
        </div>
      </form>
    </div>
  );
}