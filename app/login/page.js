'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  useEffect(() => {
    // Nếu đã có token thì chuyển hướng về dashboard
    const savedToken = localStorage.getItem('admin_token');
    if (savedToken) {
      router.push('/');
    }
  }, [router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!token.trim()) {
      setError('Vui lòng nhập Admin Token');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Thử dùng token để lấy danh sách license xem có quyền không
      const res = await fetch('/api/license/list', {
        headers: {
          'Authorization': `Bearer ${token.trim()}`,
        },
      });

      if (res.ok) {
        localStorage.setItem('admin_token', token.trim());
        router.push('/');
      } else {
        const data = await res.json();
        setError(data.error || 'Token không hợp lệ');
      }
    } catch (err) {
      setError('Lỗi kết nối đến máy chủ: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <style jsx global>{`
        :root {
          --bg-dark: #0f172a;
          --bg-surface: rgba(30, 41, 59, 0.7);
          --accent: #6366f1;
          --accent-hover: #4f46e5;
          --text-primary: #f8fafc;
          --text-secondary: #94a3b8;
          --error: #ef4444;
          --success: #10b981;
          --radius: 16px;
        }

        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }

        body {
          background-color: var(--bg-dark);
          color: var(--text-primary);
          font-family: 'Outfit', 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
          min-height: 100vh;
          display: flex;
          align-items: center;
          justify-content: center;
          background-image: 
            radial-gradient(at 0% 0%, rgba(99, 102, 241, 0.15) 0px, transparent 50%),
            radial-gradient(at 100% 100%, rgba(244, 63, 94, 0.1) 0px, transparent 50%);
        }

        .login-container {
          width: 100%;
          max-width: 420px;
          padding: 20px;
        }

        .login-card {
          background: var(--bg-surface);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: var(--radius);
          padding: 40px 30px;
          box-shadow: 0 20px 25px -5px rgba(0, 0, 0, 0.3), 0 10px 10px -5px rgba(0, 0, 0, 0.2);
          text-align: center;
        }

        .logo {
          font-size: 2.5rem;
          margin-bottom: 10px;
        }

        .title {
          font-size: 1.5rem;
          font-weight: 700;
          margin-bottom: 8px;
          background: linear-gradient(to right, #a5b4fc, #6366f1);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        .subtitle {
          color: var(--text-secondary);
          font-size: 0.9rem;
          margin-bottom: 30px;
        }

        .form-group {
          margin-bottom: 20px;
          text-align: left;
        }

        label {
          display: block;
          font-size: 0.8rem;
          font-weight: 600;
          color: var(--text-secondary);
          margin-bottom: 8px;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .input {
          width: 100%;
          background: rgba(15, 23, 42, 0.6);
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 8px;
          padding: 12px 16px;
          color: white;
          font-size: 1rem;
          transition: all 0.2s;
        }

        .input:focus {
          outline: none;
          border-color: var(--accent);
          box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.2);
        }

        .btn {
          width: 100%;
          background: var(--accent);
          color: white;
          border: none;
          border-radius: 8px;
          padding: 14px;
          font-size: 1rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          margin-top: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
        }

        .btn:hover:not(:disabled) {
          background: var(--accent-hover);
          transform: translateY(-1px);
        }

        .btn:active:not(:disabled) {
          transform: translateY(0);
        }

        .btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .error-message {
          color: var(--error);
          background: rgba(239, 68, 68, 0.1);
          border: 1px solid rgba(239, 68, 68, 0.2);
          border-radius: 8px;
          padding: 10px;
          font-size: 0.85rem;
          margin-bottom: 20px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
        }

        .spinner {
          width: 20px;
          height: 20px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          border-top-color: white;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        }

        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>

      <div className="login-card">
        <div className="logo">🔑</div>
        <h1 className="title">CFB Admin</h1>
        <p className="subtitle">Đăng nhập hệ thống quản lý license key</p>

        {error && (
          <div className="error-message">
            <span>⚠️</span> {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="token">Mật khẩu hệ thống (Admin Token)</label>
            <input
              id="token"
              type="password"
              className="input"
              placeholder="Nhập ADMIN_TOKEN từ file .env..."
              value={token}
              onChange={(e) => setToken(e.target.value)}
              disabled={loading}
              autoFocus
            />
          </div>

          <button type="submit" className="btn" disabled={loading}>
            {loading ? (
              <>
                <div className="spinner"></div> Đang xác thực...
              </>
            ) : (
              'Đăng Nhập'
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
