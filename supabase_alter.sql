-- SQL Script to Alter Supabase Database to Multi-Product Architecture

-- 1. Thêm cột product_id vào bảng licenses (nếu chưa có)
-- Thiết lập mặc định là 'cfb' (Channel Foundation Builder) cho các license cũ
ALTER TABLE licenses 
ADD COLUMN IF NOT EXISTS product_id TEXT NOT NULL DEFAULT 'cfb';

-- 2. Thêm ràng buộc kiểm tra giá trị (Product ID Constraint)
-- Đảm bảo chỉ chấp nhận các sản phẩm hợp lệ là 'cfb', 'ava', 'vch-creator', 'veo3', hoặc 'cut'
ALTER TABLE licenses 
DROP CONSTRAINT IF EXISTS chk_licenses_product_id;

ALTER TABLE licenses 
ADD CONSTRAINT chk_licenses_product_id 
CHECK (product_id IN ('cfb', 'ava', 'vch-creator', 'veo3', 'cut'));

-- 3. Tạo chỉ mục tìm kiếm (Index) để tối ưu hóa hiệu năng truy vấn theo sản phẩm
CREATE INDEX IF NOT EXISTS idx_licenses_product ON licenses(product_id);

-- 4. Thêm một số Key mẫu cho sản phẩm mới Auto Video Assembler (AVA) để chạy thử nghiệm
-- Anh có thể dùng các key này để kích hoạt AVA ngay sau khi hoàn thành cài đặt
INSERT INTO licenses (license_key, email, plan, status, max_devices, product_id)
VALUES 
    ('AVA-PRO-TEST-KEY-1', 'test@chihuongmedia.com', 'pro', 'active', 1, 'ava'),
    ('AVA-AGENCY-TEST-KEY-2', 'agency@chihuongmedia.com', 'agency', 'active', 5, 'ava')
ON CONFLICT (license_key) DO NOTHING;

-- Xác nhận cập nhật thành công
SELECT 'DATABASE MULTI-PRODUCT UPGRADE SUCCESSFUL' as status;
