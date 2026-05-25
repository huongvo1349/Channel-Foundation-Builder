/**
 * Kiểm tra xem request có token admin hợp lệ không.
 * Đọc từ header Authorization: Bearer <token>
 * @param {Request} req Next.js Request object
 * @returns {boolean} isValid
 */
export function validateAdminToken(req) {
  try {
    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return false;
    }
    const token = authHeader.split(' ')[1];
    const serverToken = process.env.ADMIN_TOKEN || 'admin123';
    return token === serverToken;
  } catch (error) {
    return false;
  }
}
