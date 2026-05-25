import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/db.js';
import { validateAdminToken } from '../../../../lib/auth.js';

export async function GET(req) {
  try {
    // 1. Authenticate Admin
    if (!validateAdminToken(req)) {
      return NextResponse.json({ error: 'Không có quyền truy cập (Unauthorized)' }, { status: 401 });
    }

    // 2. Fetch licenses with their active devices
    // Vì license_key là foreign key, Supabase sẽ tự động map thành list `license_devices`
    const { data: licenses, error } = await supabase
      .from('licenses')
      .select('*, license_devices(*)')
      .order('created_at', { ascending: false });

    if (error) {
      console.error('❌ Lỗi database khi lấy danh sách license:', error);
      return NextResponse.json({ error: 'Lỗi truy vấn cơ sở dữ liệu: ' + error.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      licenses: licenses || [],
    });
  } catch (error) {
    console.error('❌ Lỗi API /api/license/list:', error);
    return NextResponse.json({ error: 'Lỗi hệ thống: ' + error.message }, { status: 500 });
  }
}
