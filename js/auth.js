/**
 * 用户认证模块
 * 直接用Supabase数据库，不要搞什么降级
 */

import { state } from './state.js';
import { APP_CONFIG } from './config.js';
import { userAPI, profileAPI } from './api.js';

const { storagePrefix, auth } = APP_CONFIG;
const TOKEN_KEY = storagePrefix + auth.tokenKey;
const USER_KEY = storagePrefix + auth.userKey;

let authState = {
  isAuthenticated: false,
  user: null,
  token: null,
};

async function hashPassword(password) {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + 'ucas_campus_game_salt');
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function initAuth() {
  const token = localStorage.getItem(TOKEN_KEY);
  const userStr = localStorage.getItem(USER_KEY);

  if (token && userStr) {
    try {
      const user = JSON.parse(userStr);
      if (isTokenValid(token)) {
        authState.isAuthenticated = true;
        authState.user = user;
        authState.token = token;
        state.set('user', user);
        state.set('isAuthenticated', true);
      } else {
        clearAuth();
      }
    } catch (error) {
      console.error('恢复认证状态失败:', error);
      clearAuth();
    }
  }

  state.set('auth', authState);
  console.log('✅ 认证模块初始化完成，' + (authState.isAuthenticated ? '已登录' : '未登录'));
}

function isTokenValid(token) {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return false;
    const timestamp = parseInt(parts[0], 10);
    return Date.now() < timestamp + auth.tokenExpiry;
  } catch {
    return false;
  }
}

function generateToken() {
  return `${Date.now()}.${Math.random().toString(36).substring(2, 15)}`;
}

export async function login(username, password) {
  if (!username || !password) {
    throw new Error('用户名和密码不能为空');
  }

  const passwordHash = await hashPassword(password);

  const { data, error } = await userAPI.getByUsername(username);

  if (error) {
    throw new Error(error.message || '登录失败');
  }

  if (!data || data.length === 0) {
    throw new Error('用户名或密码错误');
  }

  const userRecord = data[0];

  if (userRecord.password_hash !== passwordHash) {
    throw new Error('用户名或密码错误');
  }

  const token = generateToken();
  const user = {
    id: userRecord.id,
    username: userRecord.username,
    nickname: userRecord.nickname || userRecord.username,
    avatar_url: userRecord.avatar_url,
    createdAt: userRecord.created_at,
  };

  setAuthState(user, token);
  return { success: true, user };
}

export async function register(userData) {
  const { username, password, nickname } = userData;

  if (!username || !password) {
    throw new Error('用户名和密码不能为空');
  }

  if (username.length < 3) {
    throw new Error('用户名至少3个字符');
  }

  if (password.length < 6) {
    throw new Error('密码至少6个字符');
  }

  const passwordHash = await hashPassword(password);

  const { data: existingUsers } = await userAPI.getByUsername(username);
  if (existingUsers && existingUsers.length > 0) {
    throw new Error('用户名已存在');
  }

  const { data: newUsers, error: createError } = await userAPI.create({
    username,
    password_hash: passwordHash,
    nickname: nickname || username,
  });

  if (createError) {
    throw new Error(createError.message || '注册失败');
  }

  const userRecord = newUsers[0];

  await profileAPI.create({
    user_id: userRecord.id,
    total_steps: 0,
    total_tracks: 0,
    game_days: 1,
  });

  const token = generateToken();
  const user = {
    id: userRecord.id,
    username: userRecord.username,
    nickname: userRecord.nickname || userRecord.username,
    avatar_url: userRecord.avatar_url,
    createdAt: userRecord.created_at,
  };

  setAuthState(user, token);
  return { success: true, user };
}

function setAuthState(user, token) {
  authState = {
    isAuthenticated: true,
    user,
    token,
  };

  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));

  state.set('user', user);
  state.set('isAuthenticated', true);
  state.set('auth', authState);
  state.emit('auth:login', user);
}

export function logout() {
  clearAuth();
  state.set('user', null);
  state.set('isAuthenticated', false);
  state.set('auth', authState);
  state.emit('auth:logout');
}

function clearAuth() {
  authState = {
    isAuthenticated: false,
    user: null,
    token: null,
  };
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getCurrentUser() {
  return authState.user;
}

export function isAuthenticated() {
  return authState.isAuthenticated;
}

export function getToken() {
  return authState.token;
}

export function updateUser(updates) {
  if (!authState.user) {
    throw new Error('用户未登录');
  }
  authState.user = { ...authState.user, ...updates };
  localStorage.setItem(USER_KEY, JSON.stringify(authState.user));
  state.set('user', authState.user);
  state.emit('auth:update', authState.user);
}

export default {
  initAuth,
  login,
  register,
  logout,
  getCurrentUser,
  isAuthenticated,
  getToken,
  updateUser,
};