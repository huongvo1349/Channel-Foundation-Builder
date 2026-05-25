import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/db.js';
import { validateAdminToken } from '../../../../lib/auth.js';
import { generateLicenseKey, logLicenseEvent } from '../../../../lib/license.js';

export async function POST(req) {
  try {
    // 1. Authenticate Admin
    if (!validateAdminToken(req)) {
      return NextResponse.json({ error: 'Không có quyền truy cập (Unauthorized)' }, { status: 401 });
    }

    // 2. Parse Body
    const body = await req.json();
    const { email, plan, durationType, customMonths, customDays, maxDevices } = body;

    if (!email || !plan) {
      return NextResponse.json({ error: 'Thiếu email hoặc gói (plan)' }, { status: 400 });
    }

    if (plan !== 'pro' && plan !== 'agency') {
      return NextResponse.json({ error: 'Gói không hợp lệ. Phải là pro hoặc agency.' }, { status: 400 });
    }

    // 3. Tính toán thời hạn hết hạn (expires_at)
    let expiresAt = null; // null đại diện cho Trọn đời (lifetime)
    const now = new Date();

    if (durationType === '1month') {
      expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    } else if (durationType === '3months') {
      expiresAt = new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);
    } else if (durationType === '6months') {
      expiresAt = new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000);
    } else if (durationType === '1year') {
      expiresAt = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000);
    } else if (durationType === 'custom') {
      if (customDays) {
        expiresAt = new Date(now.getTime() + parseInt(customDays) * 24 * 60 * 60 * 1000);
      } else if (customMonths) {
        expiresAt = new Date(now.getTime() + parseInt(customMonths) * 30 * 24 * 60 * 60 * 1000);
      } else {
        // Mặc định nếu không truyền là 30 ngày
        expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      }
    } else if (durationType === 'lifetime') {
      expiresAt = null;
    } else {
      // Mặc định là 1 tháng (30 ngày)
      expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
    }

    // 4. Tạo License Key
    const licenseKey = generateLicenseKey(plan);
    const devicesLimit = parseInt(maxDevices) || (plan === 'pro' ? 1 : 5);

    // 5. Lưu vào Database
    const { data, error } = await supabase
      .from('licenses')
      .insert({
        license_key: licenseKey,
        email: email.trim().toLowerCase(),
        plan: plan,
        status: 'active',
        max_devices: devicesLimit,
        expires_at: expiresAt ? expiresAt.toISOString() : null,
      })
      .select()
      .single();

    if (error) {
      console.error('❌ Lỗi database khi tạo license:', error);
      return NextResponse.json({ error: 'Lỗi lưu dữ liệu: ' + error.message }, { status: 500 });
    }

    // 6. Ghi log hoạt động
    await logLicenseEvent(licenseKey, 'created', {
      email: email,
      plan: plan,
      max_devices: devicesLimit,
      expires_at: expiresAt,
      created_by: 'admin_dashboard',
    });

    return NextResponse.json({
      success: true,
      license: data,
    });
  } catch (error) {
    console.error('❌ Lỗi API /api/license/create:', error);
    return NextResponse.json({ error: 'Lỗi máy chủ nội bộ: ' + error.message }, { status: 500 });
  }
}
