/**
 * 应用配置文件
 * 包含 Supabase、高德地图等第三方服务的配置
 */

// Supabase 配置
export const SUPABASE_CONFIG = {
  // Supabase 项目 URL（需要替换为实际值）
  url: 'https://zheipaknptnhwfwhmiod.supabase.co',
  // Supabase 匿名密钥（需要替换为实际值）
  anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpoZWlwYWtucHRuaHdmd2htaW9kIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI0NzQ2NDgsImV4cCI6MjA5ODA1MDY0OH0.Ue9xV_GS3sNsrZyaSEv1wAgI8xdPnzoOuBaQJuDYbwk',
};

// 高德地图配置
export const AMAP_CONFIG = {
  // 高德地图 API Key（需要替换为实际值）
  key: 'YOUR_AMAP_KEY',
  // 默认地图中心点（北京）
  center: [116.397428, 39.90923],
  // 默认缩放级别
  zoom: 14,
  // 地图样式
  mapStyle: 'amap://styles/normal',
};

// 探索点配置
export const EXPLORATION_CONFIG = {
  // 默认探索半径（米）
  defaultRadius: 50,
  // 每日探索上限
  dailyLimit: 3,
  // 默认奖励果壳币
  defaultRewardShells: 100,
};

// 应用配置
export const APP_CONFIG = {
  // 应用名称
  name: '果壳大舞台',
  // 版本
  version: '1.0.0',
  // 本地存储键名前缀
  storagePrefix: 'guoket_',
  // 认证相关
  auth: {
    // Token 存储 key
    tokenKey: 'auth_token',
    // 用户信息存储 key
    userKey: 'user_info',
    // Token 过期时间（毫秒），默认7天
    tokenExpiry: 7 * 24 * 60 * 60 * 1000,
  },
  // API 相关
  api: {
    // 请求超时时间（毫秒）
    timeout: 10000,
    // 重试次数
    retryCount: 3,
    // 重试延迟（毫秒）
    retryDelay: 1000,
  },
};

// 数据库表名配置
export const TABLES = {
  USERS: 'users',
  PROFILES: 'profiles',
  ONLINE_STATUS: 'online_status',
  STEPS: 'steps',
  TRACKS: 'tracks',
};

// Storage 存储桶配置
export const STORAGE = {
  AVATARS: 'avatars',
};

export default {
  SUPABASE_CONFIG,
  AMAP_CONFIG,
  APP_CONFIG,
  TABLES,
};