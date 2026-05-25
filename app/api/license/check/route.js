import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/db.js';
import { logLicenseEvent } from '../../../../lib/license.js';

export async function POST(req) {
  try {
    const body = await req.json();
    const { licenseKey, deviceId } = body;

    if (!licenseKey || !deviceId) {
      return NextResponse.json({ error: 'Thiếu license key hoặc device ID' }, { status: 400 });
    }

    const cleanKey = licenseKey.trim();

    // 1. Tìm license key
    const { data: license, error: dbError } = await supabase
      .from('licenses')
      .select('*')
      .eq('license_key', cleanKey)
      .maybeSingle();

    if (dbError) {
      console.error('❌ Lỗi database khi check license:', dbError);
      return NextResponse.json({ error: 'Lỗi truy vấn cơ sở dữ liệu' }, { status: 500 });
    }

    if (!license) {
      return NextResponse.json({ success: false, error: 'License key không tồn tại trong hệ thống' }, { status: 404 });
    }

    // 2. Kiểm tra trạng thái
    if (license.status === 'revoked') {
      return NextResponse.json({ success: false, error: 'License này đã bị thu hồi' }, { status: 403 });
    }

    // 3. Kiểm tra hạn dùng
    if (license.expires_at) {
      const now = new Date();
      const expires = new Date(license.expires_at);
      if (now > expires) {
        // Cập nhật trạng thái expired
        await supabase
          .from('licenses')
          .update({ status: 'expired', updated_at: now.toISOString() })
          .eq('id', license.id);

        await logLicenseEvent(cleanKey, 'expired', { deviceId });

        return NextResponse.json({ success: false, error: 'License đã hết hạn sử dụng' }, { status: 403 });
      }
    }

    // 4. Kiểm tra thiết bị có thuộc license này không
    const { data: device, error: devError } = await supabase
      .from('license_devices')
      .select('*')
      .eq('license_key', cleanKey)
      .eq('device_id', deviceId)
      .maybeSingle();

    if (devError) {
      return NextResponse.json({ error: 'Lỗi truy vấn thiết bị' }, { status: 500 });
    }

    if (!device) {
      return NextResponse.json({
        success: false,
        error: 'Thiết bị này chưa kích hoạt key này. Vui lòng kích hoạt lại.'
      }, { status: 403 });
    }

    // Cập nhật last_seen_at cho thiết bị
    const nowStr = new Date().toISOString();
    await supabase
      .from('license_devices')
      .update({ last_seen_at: nowStr })
      .eq('id', device.id);

    return NextResponse.json({
      success: true,
      plan: license.plan,
      expiresAt: license.expires_at ? new Date(license.expires_at).toLocaleDateString('vi-VN') : 'Không giới hạn',
      maxDevices: license.max_devices,
    });
  } catch (error) {
    console.error('❌ Lỗi API /api/license/check:', error);
    return NextResponse.json({ error: 'Lỗi hệ thống: ' + error.message }, { status: 500 });
  }
}
