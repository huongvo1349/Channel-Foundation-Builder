'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function AdminDashboard() {
  const [token, setToken] = useState('');
  const [licenses, setLicenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  
  // Form states
  const [email, setEmail] = useState('');
  const [plan, setPlan] = useState('pro');
  const [product, setProduct] = useState('cfb'); // default to cfb (Channel Foundation Builder)
  const [selectedProductFilter, setSelectedProductFilter] = useState('all');
  const [durationType, setDurationType] = useState('1month');
  const [customValue, setCustomValue] = useState('30'); // default 30 days
  const [maxDevices, setMaxDevices] = useState('1');
  const [submitLoading, setSubmitLoading] = useState(false);
  const [toast, setToast] = useState({ show: false, type: '', message: '' });

  // Modal device detail state
  const [activeDeviceList, setActiveDeviceList] = useState(null); // holds license object

  const router = useRouter();

  useEffect(() => {
    const savedToken = localStorage.getItem('admin_token');
    if (!savedToken) {
      router.push('/login');
      return;
    }
    setToken(savedToken);
    fetchLicenses(savedToken);
  }, [router]);

  // Tự động set max devices theo plan
  useEffect(() => {
    if (plan === 'pro') {
      setMaxDevices('1');
    } else {
      setMaxDevices('5');
    }
  }, [plan]);

  const showNotification = (type, message) => {
    setToast({ show: true, type, message });
    setTimeout(() => {
      setToast({ show: false, type: '', message: '' });
    }, 4000);
  };

  const fetchLicenses = async (authToken) => {
    setLoading(true);
    try {
      const res = await fetch('/api/license/list', {
        headers: {
          'Authorization': `Bearer ${authToken}`,
        },
      });
      if (res.ok) {
        const data = await res.json();
        setLicenses(data.licenses || []);
      } else if (res.status === 401) {
        localStorage.removeItem('admin_token');
        router.push('/login');
      } else {
        showNotification('error', 'Lỗi tải danh sách license');
      }
    } catch (err) {
      showNotification('error', 'Lỗi kết nối máy chủ');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateLicense = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      showNotification('error', 'Vui lòng nhập Email');
      return;
    }

    setSubmitLoading(true);

    const payload = {
      email: email.trim(),
      plan,
      durationType,
      maxDevices: parseInt(maxDevices) || 1,
      productId: product,
    };

    if (durationType === 'custom_days') {
      payload.durationType = 'custom';
      payload.customDays = parseInt(customValue) || 30;
    } else if (durationType === 'custom_months') {
      payload.durationType = 'custom';
      payload.customMonths = parseInt(customValue) || 1;
    }

    try {
      const res = await fetch('/api/license/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok) {
        showNotification('success', `Đã tạo License Key thành công cho ${email}`);
        setEmail('');
        setDurationType('1month');
        // Refresh danh sách
        fetchLicenses(token);
      } else {
        showNotification('error', data.error || 'Lỗi khi tạo license');
      }
    } catch (err) {
      showNotification('error', 'Lỗi hệ thống khi tạo license');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleRevoke = async (licenseKey) => {
    if (!confirm(`Bạn có chắc muốn THU HỒI license key này không? Khách hàng sẽ bị khóa app ngay lập tức.`)) {
      return;
    }

    try {
      const res = await fetch('/api/license/revoke', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ licenseKey }),
      });

      if (res.ok) {
        showNotification('info', 'Đã thu hồi license và ngắt kết nối các thiết bị');
        fetchLicenses(token);
      } else {
        const data = await res.json();
        showNotification('error', data.error || 'Lỗi thu hồi');
      }
    } catch (err) {
      showNotification('error', 'Lỗi hệ thống');
    }
  };

  const handleRestore = async (licenseKey) => {
    try {
      const res = await fetch('/api/license/revoke', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ licenseKey }),
      });

      if (res.ok) {
        showNotification('success', 'Đã kích hoạt lại trạng thái License thành công');
        fetchLicenses(token);
      } else {
        const data = await res.json();
        showNotification('error', data.error || 'Lỗi khôi phục');
      }
    } catch (err) {
      showNotification('error', 'Lỗi hệ thống');
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    showNotification('success', 'Đã copy License Key vào Clipboard!');
  };

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    router.push('/login');
  };

  // Tính toán stats
  const totalCount = licenses.length;
  const activeCount = licenses.filter(l => l.status === 'active').length;
  const revokedCount = licenses.filter(l => l.status === 'revoked').length;
  const expiredCount = licenses.filter(l => l.status === 'expired').length;

  const filteredLicenses = licenses.filter(l => {
    const matchesSearch = l.email.toLowerCase().includes(search.toLowerCase()) ||
      l.license_key.toLowerCase().includes(search.toLowerCase());
    
    // Nếu có product_id thì lọc theo product_id, nếu không mặc định là 'cfb'
    const licenseProduct = l.product_id || 'cfb';
    const matchesProduct = selectedProductFilter === 'all' || licenseProduct === selectedProductFilter;
    
    return matchesSearch && matchesProduct;
  });

  return (
    <div className="admin-container">
      <style jsx global>{`
        :root {
          --bg-dark: #090d16;
          --bg-surface: rgba(17, 24, 39, 0.7);
          --accent-primary: #6366f1;
          --accent-glow: rgba(99, 102, 241, 0.15);
          --text-primary: #f3f4f6;
          --text-secondary: #9ca3af;
          --text-muted: #6b7280;
          --border: rgba(255, 255, 255, 0.06);
          --color-success: #10b981;
          --color-warning: #f59e0b;
          --color-danger: #ef4444;
          --radius: 12px;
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
          background-image: 
            radial-gradient(at 10% 10%, rgba(99, 102, 241, 0.1) 0px, transparent 50%),
            radial-gradient(at 90% 90%, rgba(239, 68, 68, 0.05) 0px, transparent 50%);
        }

        .admin-container {
          max-width: 1400px;
          margin: 0 auto;
          padding: 40px 20px;
        }

        /* Header */
        header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 30px;
          border-bottom: 1px solid var(--border);
          padding-bottom: 20px;
        }

        .header-title h1 {
          font-size: 1.8rem;
          font-weight: 800;
          background: linear-gradient(135deg, #fff 0%, #a5b4fc 100%);
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
        }

        .header-title p {
          color: var(--text-secondary);
          font-size: 0.9rem;
          margin-top: 4px;
        }

        .btn-logout {
          background: rgba(239, 68, 68, 0.1);
          color: var(--color-danger);
          border: 1px solid rgba(239, 68, 68, 0.2);
          border-radius: 8px;
          padding: 8px 16px;
          font-size: 0.85rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
        }

        .btn-logout:hover {
          background: var(--color-danger);
          color: white;
        }

        /* Stat Cards */
        .stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 20px;
          margin-bottom: 30px;
        }

        .stat-card {
          background: var(--bg-surface);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          padding: 20px;
          display: flex;
          flex-direction: column;
          position: relative;
          overflow: hidden;
        }

        .stat-card::after {
          content: '';
          position: absolute;
          top: 0;
          left: 0;
          width: 4px;
          height: 100%;
          background: var(--accent-primary);
        }

        .stat-card.active::after { background: var(--color-success); }
        .stat-card.expired::after { background: var(--color-warning); }
        .stat-card.revoked::after { background: var(--color-danger); }

        .stat-label {
          color: var(--text-secondary);
          font-size: 0.8rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .stat-value {
          font-size: 2.2rem;
          font-weight: 700;
          margin-top: 8px;
        }

        /* Two Column Layout */
        .main-layout {
          display: grid;
          grid-template-columns: 360px 1fr;
          gap: 30px;
          align-items: start;
        }

        .card {
          background: var(--bg-surface);
          backdrop-filter: blur(12px);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          padding: 24px;
        }

        .card-title {
          font-size: 1.1rem;
          font-weight: 700;
          margin-bottom: 20px;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        /* Form Controls */
        .form-group {
          margin-bottom: 16px;
        }

        label {
          display: block;
          font-size: 0.8rem;
          font-weight: 600;
          color: var(--text-secondary);
          margin-bottom: 6px;
        }

        .input, .select {
          width: 100%;
          background: rgba(15, 23, 42, 0.8);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 8px;
          padding: 10px 12px;
          color: white;
          font-size: 0.9rem;
          transition: all 0.2s;
        }

        .input:focus, .select:focus {
          outline: none;
          border-color: var(--accent-primary);
          box-shadow: 0 0 0 2px var(--accent-glow);
        }

        .input-inline {
          display: flex;
          gap: 10px;
          align-items: center;
        }

        .input-inline .input {
          flex: 1;
        }

        .input-inline span {
          color: var(--text-secondary);
          font-size: 0.85rem;
          white-space: nowrap;
        }

        .btn-primary {
          width: 100%;
          background: var(--accent-primary);
          color: white;
          border: none;
          border-radius: 8px;
          padding: 12px;
          font-size: 0.9rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          margin-top: 10px;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
        }

        .btn-primary:hover:not(:disabled) {
          background: #4f46e5;
          transform: translateY(-1px);
        }

        .btn-primary:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        /* License Table Card */
        .list-card {
          min-height: 500px;
        }

        .table-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
          gap: 20px;
        }

        .search-box {
          position: relative;
          flex: 1;
          max-width: 400px;
        }

        .search-input {
          width: 100%;
          background: rgba(15, 23, 42, 0.8);
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 8px;
          padding: 10px 12px 10px 36px;
          color: white;
          font-size: 0.9rem;
          transition: all 0.2s;
        }

        .search-input:focus {
          outline: none;
          border-color: var(--accent-primary);
        }

        .search-icon {
          position: absolute;
          left: 12px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--text-muted);
          pointer-events: none;
        }

        /* Table Styles */
        .table-wrapper {
          overflow-x: auto;
        }

        table {
          width: 100%;
          border-collapse: collapse;
          text-align: left;
        }

        th {
          color: var(--text-secondary);
          font-size: 0.8rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          padding: 12px 16px;
          border-bottom: 1px solid var(--border);
        }

        td {
          padding: 16px;
          border-bottom: 1px solid var(--border);
          font-size: 0.9rem;
          vertical-align: middle;
        }

        tr:hover td {
          background: rgba(255, 255, 255, 0.01);
        }

        .badge {
          display: inline-flex;
          align-items: center;
          padding: 2px 8px;
          border-radius: 9999px;
          font-size: 0.75rem;
          font-weight: 600;
          text-transform: uppercase;
        }

        .badge-active { background: rgba(16, 185, 129, 0.1); color: var(--color-success); }
        .badge-expired { background: rgba(245, 158, 11, 0.1); color: var(--color-warning); }
        .badge-revoked { background: rgba(239, 68, 68, 0.1); color: var(--color-danger); }

        .plan-badge {
          font-weight: 700;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 0.75rem;
        }

        .product-badge {
          font-weight: 700;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 0.75rem;
          text-transform: uppercase;
        }

        .product-cfb { background: rgba(99, 102, 241, 0.15); color: #818cf8; border: 1px solid rgba(99, 102, 241, 0.2); }
        .product-media { background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.2); }
        .product-cut { background: rgba(74, 222, 128, 0.15); color: #4ade80; border: 1px solid rgba(74, 222, 128, 0.2); }
        .product-vch-creator { background: rgba(239, 68, 68, 0.15); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.2); }
        .product-veo3 { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.2); }

        .plan-pro { background: rgba(99, 102, 241, 0.15); color: #818cf8; border: 1px solid rgba(99, 102, 241, 0.2); }
        .plan-agency { background: rgba(245, 158, 11, 0.15); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.2); }

        .key-cell {
          font-family: monospace;
          background: rgba(0, 0, 0, 0.2);
          padding: 4px 8px;
          border-radius: 6px;
          font-size: 0.85rem;
          color: #a5b4fc;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          border: 1px solid rgba(255, 255, 255, 0.02);
        }

        .btn-copy {
          background: none;
          border: none;
          color: var(--text-muted);
          cursor: pointer;
          font-size: 0.9rem;
          padding: 2px;
          transition: color 0.1s;
        }

        .btn-copy:hover { color: white; }

        .btn-action {
          background: none;
          border: 1px solid var(--border);
          border-radius: 6px;
          padding: 6px 10px;
          font-size: 0.8rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.2s;
          display: inline-flex;
          align-items: center;
          gap: 4px;
        }

        .btn-action:hover {
          background: rgba(255, 255, 255, 0.05);
        }

        .btn-revoke {
          color: var(--color-danger);
          border-color: rgba(239, 68, 68, 0.2);
        }
        .btn-revoke:hover {
          background: rgba(239, 68, 68, 0.1);
        }

        .btn-restore {
          color: var(--color-success);
          border-color: rgba(16, 185, 129, 0.2);
        }
        .btn-restore:hover {
          background: rgba(16, 185, 129, 0.1);
        }

        /* Toast Alert */
        .toast {
          position: fixed;
          bottom: 24px;
          right: 24px;
          background: #1e293b;
          border: 1px solid rgba(255, 255, 255, 0.1);
          border-radius: 8px;
          padding: 12px 20px;
          display: flex;
          align-items: center;
          gap: 10px;
          box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.5);
          z-index: 9999;
          transform: translateY(100px);
          opacity: 0;
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .toast.show {
          transform: translateY(0);
          opacity: 1;
        }

        .toast.success { border-left: 4px solid var(--color-success); }
        .toast.error { border-left: 4px solid var(--color-danger); }
        .toast.info { border-left: 4px solid var(--accent-primary); }

        /* Device Modal */
        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.7);
          backdrop-filter: blur(4px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
        }

        .modal {
          background: #111827;
          border: 1px solid var(--border);
          border-radius: 12px;
          width: 100%;
          max-width: 600px;
          padding: 24px;
          box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.6);
        }

        .modal-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
          border-bottom: 1px solid var(--border);
          padding-bottom: 12px;
        }

        .modal-close {
          background: none;
          border: none;
          color: var(--text-secondary);
          font-size: 1.2rem;
          cursor: pointer;
        }
        .modal-close:hover { color: white; }

        .device-item {
          background: rgba(255, 255, 255, 0.02);
          border: 1px solid var(--border);
          border-radius: 8px;
          padding: 12px 16px;
          margin-bottom: 12px;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .no-data {
          text-align: center;
          color: var(--text-muted);
          padding: 40px 0;
        }
      `}</style>

      {/* Toast Notification */}
      <div className={`toast ${toast.show ? 'show' : ''} ${toast.type}`}>
        <span>
          {toast.type === 'success' && '✅'}
          {toast.type === 'error' && '❌'}
          {toast.type === 'info' && 'ℹ️'}
        </span>
        <div>{toast.message}</div>
      </div>

      {/* Header */}
      <header>
        <div className="header-title">
          <h1>Chí Hướng Media — Admin License Portal</h1>
          <p>Hệ thống cấp và quản lý bản quyền phần mềm đa sản phẩm</p>
        </div>
        <button onClick={handleLogout} className="btn-logout">
          🚪 Đăng xuất
        </button>
      </header>

      {/* Stats Board */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Tổng số Key đã phát</div>
          <div className="stat-value">{totalCount}</div>
        </div>
        <div className="stat-card active">
          <div className="stat-label">Đang hoạt động</div>
          <div className="stat-value" style={{ color: 'var(--color-success)' }}>{activeCount}</div>
        </div>
        <div className="stat-card expired">
          <div className="stat-label">Đã hết hạn</div>
          <div className="stat-value" style={{ color: 'var(--color-warning)' }}>{expiredCount}</div>
        </div>
        <div className="stat-card revoked">
          <div className="stat-label">Bị thu hồi (Khóa)</div>
          <div className="stat-value" style={{ color: 'var(--color-danger)' }}>{revokedCount}</div>
        </div>
      </div>

      <div className="main-layout">
        {/* Left Side: Create Key Form */}
        <div className="card">
          <h2 className="card-title">🔑 Cấp License Key Mới</h2>
          <form onSubmit={handleCreateLicense}>
            <div className="form-group">
              <label htmlFor="form-product">Sản Phẩm (Product)</label>
              <select
                id="form-product"
                className="select"
                value={product}
                onChange={(e) => setProduct(e.target.value)}
              >
                <option value="cfb">Channel Foundation Builder (CFB)</option>
                <option value="media">Chí Hướng Media Tool (AVA)</option>
                <option value="vch-creator">VCH CREATOR AI (VCH)</option>
                <option value="veo3">VEO3 Flow Automation (VEO3)</option>
                <option value="cut">VCH AUTO CUT (CUT)</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="form-email">Email Khách Hàng</label>
              <input
                id="form-email"
                type="email"
                className="input"
                placeholder="VD: customer@gmail.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="form-plan">Gói Sử Dụng (Plan)</label>
              <select
                id="form-plan"
                className="select"
                value={plan}
                onChange={(e) => setPlan(e.target.value)}
              >
                <option value="pro">Pro (Giá bán: 299k trọn đời)</option>
                <option value="agency">Agency (Giá bán: 799k/tháng | 1.8M trọn đời)</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="form-duration">Hạn Sử Dụng (Duration)</label>
              <select
                id="form-duration"
                className="select"
                value={durationType}
                onChange={(e) => setDurationType(e.target.value)}
              >
                <option value="1month">Mặc định 1 tháng (30 ngày)</option>
                <option value="3months">3 tháng (90 ngày)</option>
                <option value="6months">6 tháng (180 ngày)</option>
                <option value="1year">1 năm (365 ngày)</option>
                <option value="lifetime">Trọn đời (Lifetime / Không hết hạn)</option>
                <option value="custom_days">Tùy chỉnh số ngày (Custom Days)</option>
                <option value="custom_months">Tùy chỉnh số tháng (Custom Months)</option>
              </select>
            </div>

            {/* Ô nhập tùy chỉnh nếu chọn custom */}
            {(durationType === 'custom_days' || durationType === 'custom_months') && (
              <div className="form-group">
                <label htmlFor="form-custom-val">
                  {durationType === 'custom_days' ? 'Nhập số ngày:' : 'Nhập số tháng:'}
                </label>
                <div className="input-inline">
                  <input
                    id="form-custom-val"
                    type="number"
                    min="1"
                    className="input"
                    value={customValue}
                    onChange={(e) => setCustomValue(e.target.value)}
                  />
                  <span>{durationType === 'custom_days' ? 'ngày' : 'tháng'}</span>
                </div>
              </div>
            )}

            <div className="form-group">
              <label htmlFor="form-devices">Số máy tối đa (Max Devices)</label>
              <input
                id="form-devices"
                type="number"
                min="1"
                className="input"
                value={maxDevices}
                onChange={(e) => setMaxDevices(e.target.value)}
              />
            </div>

            <button type="submit" className="btn-primary" disabled={submitLoading}>
              {submitLoading ? '⏳ Đang cấp key...' : '✨ Tạo & Cấp Key'}
            </button>
          </form>
        </div>

        {/* Right Side: Key List Table */}
        <div className="card list-card">
          <div className="table-header">
            <h2 style={{ fontSize: '1.2rem', fontWeight: 700 }}>📋 Danh sách License đã phát</h2>
            <div style={{ display: 'flex', gap: '10px', width: '100%', maxWidth: '600px' }}>
              <select
                className="select"
                style={{ width: '220px', background: 'rgba(15, 23, 42, 0.8)' }}
                value={selectedProductFilter}
                onChange={(e) => setSelectedProductFilter(e.target.value)}
              >
                <option value="all">Tất cả sản phẩm</option>
                <option value="cfb">Channel Foundation Builder</option>
                <option value="media">Chí Hướng Media Tool (AVA)</option>
                <option value="vch-creator">VCH CREATOR AI</option>
                <option value="veo3">VEO3 Flow Automation</option>
                <option value="cut">VCH AUTO CUT</option>
              </select>
              <div className="search-box" style={{ flex: 1, maxWidth: 'none' }}>
                <span className="search-icon">🔍</span>
                <input
                  type="text"
                  className="search-input"
                  placeholder="Tìm theo email hoặc license key..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="no-data">
              <div className="spinner" style={{ margin: '0 auto 16px auto', borderTopColor: 'var(--accent-primary)' }}></div>
              Đang tải cơ sở dữ liệu...
            </div>
          ) : filteredLicenses.length === 0 ? (
            <div className="no-data">Không tìm thấy license nào phù hợp.</div>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Sản phẩm</th>
                    <th>License Key</th>
                    <th>Gói</th>
                    <th>Thiết bị</th>
                    <th>Ngày cấp</th>
                    <th>Hạn sử dụng</th>
                    <th>Trạng thái</th>
                    <th>Hành động</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredLicenses.map((lic) => {
                    const devicesCount = lic.license_devices ? lic.license_devices.length : 0;
                    const licProduct = lic.product_id || 'cfb';
                    
                    return (
                      <tr key={lic.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{lic.email}</div>
                        </td>
                        <td>
                          <span className={`product-badge product-${licProduct}`}>
                            {licProduct === 'media' ? 'Media Tool' : 
                             licProduct === 'cut' ? 'VCH Auto Cut' : 
                             licProduct === 'vch-creator' ? 'VCH Creator' : 
                             licProduct === 'veo3' ? 'VEO3 Flow' : 'Channel'}
                          </span>
                        </td>
                        <td>
                          <div className="key-cell">
                            {lic.license_key}
                            <button
                              onClick={() => copyToClipboard(lic.license_key)}
                              className="btn-copy"
                              title="Copy Key"
                            >
                              📋
                            </button>
                          </div>
                        </td>
                        <td>
                          <span className={`plan-badge plan-${lic.plan}`}>
                            {lic.plan.toUpperCase()}
                          </span>
                        </td>
                        <td>
                          <a
                            href="#"
                            onClick={(e) => {
                              e.preventDefault();
                              setActiveDeviceList(lic);
                            }}
                            style={{ color: 'var(--accent-primary)', textDecoration: 'underline', fontWeight: 600 }}
                          >
                            {devicesCount} / {lic.max_devices} máy
                          </a>
                        </td>
                        <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                          {new Date(lic.created_at).toLocaleDateString('vi-VN')}
                        </td>
                        <td style={{ fontSize: '0.85rem', fontWeight: 500 }}>
                          {lic.expires_at ? (
                            new Date(lic.expires_at).toLocaleDateString('vi-VN')
                          ) : (
                            <span style={{ color: 'var(--color-success)' }}>Trọn đời</span>
                          )}
                        </td>
                        <td>
                          <span className={`badge badge-${lic.status}`}>
                            {lic.status === 'active' && 'Đang chạy'}
                            {lic.status === 'expired' && 'Hết hạn'}
                            {lic.status === 'revoked' && 'Bị khóa'}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '8px' }}>
                            {lic.status === 'revoked' ? (
                              <button
                                onClick={() => handleRestore(lic.license_key)}
                                className="btn-action btn-restore"
                              >
                                🔓 Mở khóa
                              </button>
                            ) : (
                              <button
                                onClick={() => handleRevoke(lic.license_key)}
                                className="btn-action btn-revoke"
                              >
                                🔒 Khóa / Thu hồi
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Active Devices Detail Modal */}
      {activeDeviceList && (
        <div className="modal-overlay" onClick={() => setActiveDeviceList(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ fontWeight: 700 }}>💻 Thiết bị đã kích hoạt</h3>
              <button className="modal-close" onClick={() => setActiveDeviceList(null)}>
                ✕
              </button>
            </div>
            <div style={{ marginBottom: '16px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
              License Key: <strong style={{ color: 'var(--text-primary)' }}>{activeDeviceList.license_key}</strong>
              <br />
              Email khách: <strong>{activeDeviceList.email}</strong>
            </div>

            {!activeDeviceList.license_devices || activeDeviceList.license_devices.length === 0 ? (
              <div className="no-data" style={{ padding: '20px 0' }}>Chưa có thiết bị nào kích hoạt key này.</div>
            ) : (
              <div>
                {activeDeviceList.license_devices.map((dev) => (
                  <div className="device-item" key={dev.id}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{dev.device_name}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontFamily: 'monospace', marginTop: '2px' }}>
                        ID: {dev.device_id}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      <div>Kích hoạt: {new Date(dev.activated_at).toLocaleDateString('vi-VN')}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        Kết nối cuối: {new Date(dev.last_seen_at).toLocaleDateString('vi-VN')} {new Date(dev.last_seen_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
            
            <button
              className="btn-primary"
              style={{ background: 'var(--border)', color: 'white', marginTop: '20px' }}
              onClick={() => setActiveDeviceList(null)}
            >
              Đóng
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
