-- Migration: Add password reset tokens table
-- Description: Create table to store password reset tokens with expiration

-- Create password reset tokens table
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMP NOT NULL,
    used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user_id ON password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_token ON password_reset_tokens(token);
CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_expires_at ON password_reset_tokens(expires_at);

-- Create unique constraint to ensure one active token per user
CREATE UNIQUE INDEX IF NOT EXISTS idx_password_reset_tokens_user_active 
ON password_reset_tokens(user_id) 
WHERE used = FALSE AND expires_at > NOW();

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_password_reset_tokens_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_password_reset_tokens_updated_at
    BEFORE UPDATE ON password_reset_tokens
    FOR EACH ROW
    EXECUTE FUNCTION update_password_reset_tokens_updated_at();

-- Add comment to table
COMMENT ON TABLE password_reset_tokens IS 'Stores password reset tokens with expiration for secure password recovery';
COMMENT ON COLUMN password_reset_tokens.token IS 'Secure random token for password reset verification';
COMMENT ON COLUMN password_reset_tokens.expires_at IS 'Token expiration timestamp for security';
COMMENT ON COLUMN password_reset_tokens.used IS 'Flag to track if token has been consumed';