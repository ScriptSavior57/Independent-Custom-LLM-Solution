-- Migration: Admin auth & activity logging (Milestone 4)
-- Adds admin email/password login, roles, and activity_logs table.

-- Admin fields on users (nullable; only admins using email login have these)
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS admin_email VARCHAR(255) UNIQUE,
  ADD COLUMN IF NOT EXISTS admin_password_hash VARCHAR(255),
  ADD COLUMN IF NOT EXISTS admin_role VARCHAR(20) CHECK (admin_role IN ('super_admin', 'support', 'finance'));

CREATE INDEX IF NOT EXISTS idx_users_admin_email ON users(admin_email);
CREATE INDEX IF NOT EXISTS idx_users_admin_role ON users(admin_role);

-- Activity log for admin actions
CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action VARCHAR(100) NOT NULL,
  resource VARCHAR(100),
  resource_id VARCHAR(255),
  details JSONB,
  ip_address VARCHAR(45),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_user_id ON activity_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_action ON activity_logs(action);
CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON activity_logs(created_at);
