import { supabase } from './db.js';

/**
 * Tạo License Key ngẫu nhiên theo định dạng [PREFIX]-PLAN-XXXX-XXXX-XXXX
 * @param {string} plan - 'pro' | 'agency'
 * @param {string} productId - 'cfb' | 'media'
 * @returns {string} licenseKey
 */
export function generateLicenseKey(plan, productId = 'cfb') {
  let prefix;
  if (productId === 'media' || productId === 'ava') {
    prefix = `MEDIA-${plan.toUpperCase()}`;
  } else if (productId === 'cut') {
    prefix = `CUT-${plan.toUpperCase()}`;
  } else if (productId === 'vch-creator') {
    prefix = `VCH-${plan.toUpperCase()}`;
  } else if (productId === 'veo3') {
    prefix = `VEO3-${plan.toUpperCase()}`;
  } else {
    prefix = `CFB-${plan.toUpperCase()}`;
  }
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const segment = () => {
    let str = '';
    for (let i = 0; i < 4; i++) {
      str += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return str;
  };
  return `${prefix}-${segment()}-${segment()}-${segment()}`;
}

/**
 * Ghi log lịch sử hoạt động của License vào table license_events
 * @param {string} licenseKey
 * @param {string} eventType - 'created' | 'activated' | 'checked' | 'revoked' | 'expired'
 * @param {object} metadata - Thông tin bổ sung (ví dụ: deviceId, IP, email...)
 */
export async function logLicenseEvent(licenseKey, eventType, metadata = {}) {
  try {
    await supabase.from('license_events').insert({
      license_key: licenseKey,
      event_type: eventType,
      metadata: metadata,
    });
  } catch (error) {
    console.error('❌ Lỗi ghi log license event:', error);
  }
}
