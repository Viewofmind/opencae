-- Add role column to users table if it doesn't exist
ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user';

-- Update existing users based on is_admin
UPDATE users SET role = 'admin' WHERE is_admin = 1;
