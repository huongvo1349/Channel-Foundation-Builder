import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/db.js';
import { validateAdminToken } from '../../../../lib/auth.js';
import { logLicenseEvent } from '../../../../lib/license.js';

export async function POST(req) {
  try {
    // 1. Authenticate Admin
    if (!validateAdminToken(req)) {
      return NextResponse.json({ error: 'Không có quyền truy cập (Unauthorized)' }, { status: 401 });
    }

    const body = await req.json();
    const { licenseKey } = body;

    if (!licenseKey) {
      return NextResponse.json({ error: 'Thiếu license key' }, { status: 400 });
    }

    const cleanKey = licenseKey.trim();

    // 2. Kiểm tra xem license có tồn tại không
    const { data: license, error: findError } = await supabase
      .from('licenses')
      .select('*')
      .eq('license_key', cleanKey)
      .maybeSingle();

    if (findError || !license) {
      return NextResponse.json({ error: 'License key không tồn tại' }, { status: 404 });
    }

    // 3. Cập nhật status thành 'revoked'
    const { error: updateError } = await supabase
      .from('licenses')
      .update({ status: 'revoked', updated_at: new Date().toISOString() })
      .eq('license_key', cleanKey);

    if (updateError) {
      console.error('❌ Lỗi database khi thu hồi license:', updateError);
      return NextResponse.json({ error: 'Lỗi cập nhật trạng thái cơ sở dữ liệu' }, { status: 500 });
    }

    // 4. Xóa tất cả thiết bị đã liên kết để hủy kích hoạt tức thì trên app
    await supabase
      .from('license_devices')
      .delete()
      .eq('license_key', cleanKey);

    // 5. Ghi log hoạt động
    await logLicenseEvent(cleanKey, 'revoked', {
      revoked_by: 'admin_dashboard',
      timestamp: new Date().toISOString(),
    });

    return NextResponse.json({
      success: true,
      message: 'Đã thu hồi license và ngắt kết nối các thiết bị thành công.',
    });
  } catch (error) {
    console.error('❌ Lỗi API /api/license/revoke:', error);
    return NextResponse.json({ error: 'Lỗi hệ thống: ' + error.message }, { status: 500 });
  }
}
export async function PUT(req) {
  // Thêm method PUT để KHÔI PHỤC (Restore) license key từ revoked thành active
  try {
    if (!validateAdminToken(req)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { licenseKey } = body;

    if (!licenseKey) {
      return NextResponse.json({ error: 'Thiếu license key' }, { status: 400 });
    }

    const cleanKey = licenseKey.trim();

    const { error: updateError } = await supabase
      .from('licenses')
      .update({ status: 'active', updated_at: new Date().toISOString() })
      .eq('license_key', cleanKey);

    if (updateError) {
      return NextResponse.json({ error: 'Lỗi cơ sở dữ liệu' }, { status: 500 });
    }

    await logLicenseEvent(cleanKey, 'created', {
      action: 'restored',
      restored_by: 'admin_dashboard',
    });

    return NextResponse.json({ success: true, message: 'Đã khôi phục trạng thái License thành hoạt động.' });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
