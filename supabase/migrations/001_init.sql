-- UCAS校园游戏 - 数据库初始化脚本
-- 每次更新后重新执行此脚本

-- 1. 创建用户表
DROP TABLE IF EXISTS users CASCADE;
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(64) NOT NULL,
  nickname VARCHAR(50),
  avatar_url VARCHAR(255),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_users_username ON users(username);

-- 2. 创建用户档案表
DROP TABLE IF EXISTS profiles CASCADE;
CREATE TABLE profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  total_steps INTEGER DEFAULT 0,
  total_tracks INTEGER DEFAULT 0,
  game_days INTEGER DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_profiles_user_id ON profiles(user_id);

-- 3. 创建在线状态表
DROP TABLE IF EXISTS online_status CASCADE;
CREATE TABLE online_status (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  is_online BOOLEAN DEFAULT false,
  longitude DOUBLE PRECISION,
  latitude DOUBLE PRECISION,
  nickname VARCHAR(50),
  total_steps INTEGER DEFAULT 0,
  avatar_url VARCHAR(255),
  last_active TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_online_status_is_online ON online_status(is_online);
CREATE INDEX idx_online_status_user_id ON online_status(user_id);

-- 4. 创建步数表
DROP TABLE IF EXISTS steps CASCADE;
CREATE TABLE steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  steps_count INTEGER DEFAULT 0,
  nickname VARCHAR(50),
  avatar_url VARCHAR(255),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, date)
);

CREATE INDEX idx_steps_user_id ON steps(user_id);
CREATE INDEX idx_steps_date ON steps(date);
CREATE INDEX idx_steps_date_user_id ON steps(date, user_id);

-- 5. 创建轨迹表
DROP TABLE IF EXISTS tracks CASCADE;
CREATE TABLE tracks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  distance DOUBLE PRECISION DEFAULT 0,
  duration INTEGER DEFAULT 0,
  points JSONB DEFAULT '[]'::jsonb,
  start_time TIMESTAMP WITH TIME ZONE,
  end_time TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_tracks_user_id ON tracks(user_id);
CREATE INDEX idx_tracks_created_at ON tracks(created_at);

-- 6. 启用 RLS (Row Level Security)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE online_status ENABLE ROW LEVEL SECURITY;
ALTER TABLE steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracks ENABLE ROW LEVEL SECURITY;

-- 7. 创建 RLS 策略

-- users 表：允许所有人读取（用于登录验证），允许所有人插入（注册）
CREATE POLICY "Allow read access to users for login" ON users
  FOR SELECT USING (true);

CREATE POLICY "Allow anonymous users to register" ON users
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow users to update their own profile" ON users
  FOR UPDATE USING (true);

-- profiles 表：允许读取所有，允许所有人插入
CREATE POLICY "Allow read access to profiles" ON profiles
  FOR SELECT USING (true);

CREATE POLICY "Allow users to insert profiles" ON profiles
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow users to update their own profiles" ON profiles
  FOR UPDATE USING (true);

-- online_status 表：允许读取所有，允许所有人操作
CREATE POLICY "Allow read access to online_status" ON online_status
  FOR SELECT USING (true);

CREATE POLICY "Allow users to update their own online status" ON online_status
  FOR ALL USING (true);

-- steps 表：允许读取所有（排行榜），允许所有人操作
CREATE POLICY "Allow read access to steps" ON steps
  FOR SELECT USING (true);

CREATE POLICY "Allow users to insert their own steps" ON steps
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow users to update their own steps" ON steps
  FOR UPDATE USING (true);

-- tracks 表：允许读取所有，允许所有人操作
CREATE POLICY "Allow read access to tracks" ON tracks
  FOR SELECT USING (true);

CREATE POLICY "Allow users to insert their own tracks" ON tracks
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Allow users to update their own tracks" ON tracks
  FOR UPDATE USING (true);

CREATE POLICY "Allow users to delete their own tracks" ON tracks
  FOR DELETE USING (true);

-- 8. 创建存储桶
INSERT INTO storage.buckets (id, name, public) VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

-- 9. 存储桶权限：允许所有人读取和上传
DROP POLICY IF EXISTS "Allow public access to avatars" ON storage.objects;
DROP POLICY IF EXISTS "Allow users to upload avatars" ON storage.objects;

CREATE POLICY "Allow public access to avatars" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');

CREATE POLICY "Allow users to upload avatars" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id = 'avatars');

-- 10. 创建触发器自动更新 updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_users_update_updated_at
BEFORE UPDATE ON users
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_profiles_update_updated_at
BEFORE UPDATE ON profiles
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_online_status_update_updated_at
BEFORE UPDATE ON online_status
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_steps_update_updated_at
BEFORE UPDATE ON steps
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trigger_tracks_update_updated_at
BEFORE UPDATE ON tracks
FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 11. 创建匿名用户角色（用于未登录访问）
-- 注意：Supabase默认的anon角色已有基本权限
-- 确保anon角色可以读取所有表
GRANT SELECT ON users TO anon;
GRANT SELECT ON profiles TO anon;
GRANT SELECT ON online_status TO anon;
GRANT SELECT ON steps TO anon;
GRANT SELECT ON tracks TO anon;

-- 12. 创建测试数据（可选，取消注释后执行）
/*
INSERT INTO users (username, password_hash, nickname) VALUES
('test1', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', '测试用户1'),
('test2', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855', '测试用户2');

INSERT INTO profiles (user_id, total_steps, total_tracks, game_days)
SELECT id, 10000, 5, 7 FROM users WHERE username = 'test1';

INSERT INTO profiles (user_id, total_steps, total_tracks, game_days)
SELECT id, 5000, 2, 3 FROM users WHERE username = 'test2';

INSERT INTO steps (user_id, date, steps_count, nickname)
SELECT id, CURRENT_DATE, 8520, '测试用户1' FROM users WHERE username = 'test1';

INSERT INTO steps (user_id, date, steps_count, nickname)
SELECT id, CURRENT_DATE, 3200, '测试用户2' FROM users WHERE username = 'test2';

INSERT INTO online_status (user_id, is_online, longitude, latitude, nickname, total_steps)
SELECT id, true, 116.397428, 39.90923, '测试用户1', 10000 FROM users WHERE username = 'test1';

INSERT INTO online_status (user_id, is_online, longitude, latitude, nickname, total_steps)
SELECT id, true, 116.397428 + 0.005, 39.90923 + 0.005, '测试用户2', 5000 FROM users WHERE username = 'test2';
*/

-- 完成
SELECT '✅ 数据库初始化完成' AS status;