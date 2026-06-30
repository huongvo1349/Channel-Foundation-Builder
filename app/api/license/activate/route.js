// v2.1 - MEDIA product support, email optional for MEDIA keys
import { NextResponse } from 'next/server';
import { supabase } from '../../../../lib/db.js';
import { logLicenseEvent } from '../../../../lib/license.js';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const body = await req.json();
    const { email, licenseKey, deviceId, deviceName } = body;

    if (!licenseKey || !deviceId) {
      return NextResponse.json({ error: 'Thiếu license key hoặc device ID' }, { status: 400 });
    }

    const cleanEmail = email ? email.trim().toLowerCase() : null;
    const cleanKey = licenseKey.trim();

    // Xác định các sản phẩm bỏ qua kiểm tra email (AVA/Media, Auto Cut, Creator, Veo3)
    const isAVA = cleanKey.startsWith('MEDIA-') || 
                  cleanKey.startsWith('CUT-') || 
                  cleanKey.startsWith('VCH-') || 
                  cleanKey.startsWith('VEO3-');

    // 1. Tìm license key
    const { data: license, error: dbError } = await supabase
      .from('licenses')
      .select('*')
      .eq('license_key', cleanKey)
      .maybeSingle();

    if (dbError) {
      console.error('❌ Lỗi database khi tìm license:', dbError);
      return NextResponse.json({ error: 'Lỗi truy vấn cơ sở dữ liệu' }, { status: 500 });
    }

    if (!license) {
      return NextResponse.json({ error: 'License key không tồn tại trong hệ thống' }, { status: 404 });
    }

    // 2. Kiểm tra email liên kết (chỉ áp dụng cho CFB, bỏ qua cho AVA)
    if (!isAVA && cleanEmail && license.email !== cleanEmail) {
      return NextResponse.json({ error: 'Email không khớp với thông tin đăng ký license này' }, { status: 400 });
    }

    // 3. Kiểm tra trạng thái license
    if (license.status === 'revoked') {
      return NextResponse.json({ error: 'License này đã bị thu hồi bởi quản trị viên' }, { status: 403 });
    }

    // 4. Kiểm tra hết hạn sử dụng
    if (license.expires_at) {
      const now = new Date();
      const expires = new Date(license.expires_at);
      if (now > expires) {
        // Cập nhật trạng thái thành expired trong DB
        await supabase
          .from('licenses')
          .update({ status: 'expired', updated_at: now.toISOString() })
          .eq('id', license.id);

        await logLicenseEvent(cleanKey, 'expired', { email: cleanEmail, deviceId });

        return NextResponse.json({ error: 'License đã hết hạn sử dụng' }, { status: 403 });
      }
    }

    // 5. Quản lý thiết bị kích hoạt
    // Kiểm tra xem thiết bị này đã kích hoạt key này chưa
    const { data: existingDevice, error: devError } = await supabase
      .from('license_devices')
      .select('*')
      .eq('license_key', cleanKey)
      .eq('device_id', deviceId)
      .maybeSingle();

    if (devError) {
      console.error('❌ Lỗi tìm thiết bị:', devError);
      return NextResponse.json({ error: 'Lỗi truy vấn thiết bị' }, { status: 500 });
    }

    const nowStr = new Date().toISOString();

    if (existingDevice) {
      // Thiết bị đã được kích hoạt trước đó, cập nhật lần check gần nhất
      await supabase
        .from('license_devices')
        .update({ last_seen_at: nowStr, device_name: deviceName || existingDevice.device_name })
        .eq('id', existingDevice.id);

      await logLicenseEvent(cleanKey, 'checked', {
        email: cleanEmail,
        deviceId,
        deviceName: deviceName || existingDevice.device_name,
        message: 'Thiết bị kích hoạt lại thành công',
      });
    } else {
      // Thiết bị mới, kiểm tra giới hạn số máy
      const { data: devices, error: countError } = await supabase
        .from('license_devices')
        .select('id')
        .eq('license_key', cleanKey);

      if (countError) {
        console.error('❌ Lỗi đếm thiết bị:', countError);
        return NextResponse.json({ error: 'Lỗi kiểm tra số lượng thiết bị' }, { status: 500 });
      }

      const activeDevicesCount = devices ? devices.length : 0;
      if (activeDevicesCount >= license.max_devices) {
        return NextResponse.json({
          error: `Đã vượt quá số lượng thiết bị cho phép. Gói của bạn cho phép tối đa ${license.max_devices} máy. Vui lòng liên hệ Admin để nâng cấp hoặc đổi máy.`
        }, { status: 403 });
      }

      // Đăng ký thiết bị mới
      const { error: insertDevError } = await supabase
        .from('license_devices')
        .insert({
          license_key: cleanKey,
          device_id: deviceId,
          device_name: deviceName || 'Thiết bị không tên',
          activated_at: nowStr,
          last_seen_at: nowStr,
        });

      if (insertDevError) {
        console.error('❌ Lỗi đăng ký thiết bị:', insertDevError);
        return NextResponse.json({ error: 'Lỗi đăng ký thiết bị mới' }, { status: 500 });
      }

      await logLicenseEvent(cleanKey, 'activated', {
        email: cleanEmail,
        deviceId,
        deviceName: deviceName || 'Thiết bị không tên',
      });
    }

    return NextResponse.json({
      success: true,
      plan: license.plan,
      expiresAt: license.expires_at ? new Date(license.expires_at).toLocaleDateString('vi-VN') : 'Không giới hạn',
      maxDevices: license.max_devices,
    });
  } catch (error) {
    console.error('❌ Lỗi API /api/license/activate:', error);
    return NextResponse.json({ error: 'Lỗi hệ thống: ' + error.message }, { status: 500 });
  }
}
