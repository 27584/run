/**
 * Hash 路由系统
 * 基于浏览器 hashchange 事件实现的前端路由
 */

import { state } from './state.js';

/**
 * 路由配置
 */
const routes = new Map();

/**
 * 当前路由信息
 */
let currentRoute = {
  path: '',
  params: {},
  query: {},
};

/**
 * 注册路由
 * @param {string} path - 路由路径（如 '/home', '/activity/:id'）
 * @param {Function} handler - 路由处理函数
 */
export function registerRoute(path, handler) {
  routes.set(path, handler);
}

/**
 * 批量注册路由
 * @param {Object} routeConfig - 路由配置对象 { path: handler }
 */
export function registerRoutes(routeConfig) {
  Object.entries(routeConfig).forEach(([path, handler]) => {
    registerRoute(path, handler);
  });
}

/**
 * 解析 URL 路径
 * @param {string} hash - Hash 字符串
 * @returns {Object} 解析结果 { path, params, query }
 */
function parseHash(hash) {
  // 移除 # 号
  let path = hash.replace(/^#/, '') || '/';

  // 分离查询参数
  const queryIndex = path.indexOf('?');
  let query = {};

  if (queryIndex !== -1) {
    const queryString = path.substring(queryIndex + 1);
    path = path.substring(0, queryIndex);

    // 解析查询参数
    queryString.split('&').forEach(param => {
      const [key, value] = param.split('=');
      if (key) {
        query[decodeURIComponent(key)] = value ? decodeURIComponent(value) : '';
      }
    });
  }

  return { path, params: {}, query };
}

/**
 * 匹配路由
 * @param {string} path - 当前路径
 * @returns {Object|null} 匹配的路由 { handler, params }
 */
function matchRoute(path) {
  // 先尝试精确匹配
  if (routes.has(path)) {
    return { handler: routes.get(path), params: {} };
  }

  // 尝试参数匹配
  for (const [routePath, handler] of routes.entries()) {
    const params = matchParams(routePath, path);
    if (params) {
      return { handler, params };
    }
  }

  return null;
}

/**
 * 匹配动态路由参数
 * @param {string} routePath - 路由定义路径
 * @param {string} actualPath - 实际访问路径
 * @returns {Object|null} 参数对象
 */
function matchParams(routePath, actualPath) {
  const routeParts = routePath.split('/');
  const pathParts = actualPath.split('/');

  if (routeParts.length !== pathParts.length) {
    return null;
  }

  const params = {};

  for (let i = 0; i < routeParts.length; i++) {
    const routePart = routeParts[i];
    const pathPart = pathParts[i];

    if (routePart.startsWith(':')) {
      // 动态参数
      params[routePart.substring(1)] = pathPart;
    } else if (routePart !== pathPart) {
      // 不匹配
      return null;
    }
  }

  return params;
}

/**
 * 导航到指定路由
 * @param {string} path - 目标路径
 * @param {Object} options - 选项 { query: {} }
 */
export function navigate(path, options = {}) {
  let hash = path;

  // 添加查询参数
  if (options.query && Object.keys(options.query).length > 0) {
    const queryString = Object.entries(options.query)
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
      .join('&');
    hash = `${path}?${queryString}`;
  }

  // 更新 hash
  window.location.hash = hash;
}

/**
 * 返回上一页
 */
export function goBack() {
  window.history.back();
}

/**
 * 前进到下一页
 */
export function goForward() {
  window.history.forward();
}

/**
 * 处理路由变化
 */
function handleRouteChange() {
  const hash = window.location.hash || '#/';
  const parsed = parseHash(hash);

  // 匹配路由
  const matched = matchRoute(parsed.path);

  if (matched) {
    currentRoute = {
      path: parsed.path,
      params: matched.params,
      query: parsed.query,
    };

    // 执行路由处理函数
    try {
      matched.handler(currentRoute);
      state.set('currentRoute', currentRoute);
      state.emit('route:change', currentRoute);
    } catch (error) {
      console.error('路由处理错误:', error);
      state.emit('route:error', { route: currentRoute, error });
    }
  } else {
    // 404 处理
    console.warn('未找到路由:', parsed.path);
    state.emit('route:404', { path: parsed.path });

    // 默认跳转到首页
    if (parsed.path !== '/') {
      navigate('/');
    }
  }
}

/**
 * 初始化路由系统
 */
export function initRouter() {
  // 监听 hashchange 事件
  window.addEventListener('hashchange', handleRouteChange);

  // 处理初始路由
  handleRouteChange();

  console.log('路由系统初始化完成');
}

/**
 * 获取当前路由信息
 */
export function getCurrentRoute() {
  return { ...currentRoute };
}

/**
 * 获取当前路由参数
 */
export function getParams() {
  return { ...currentRoute.params };
}

/**
 * 获取当前查询参数
 */
export function getQuery() {
  return { ...currentRoute.query };
}

export default {
  registerRoute,
  registerRoutes,
  navigate,
  goBack,
  goForward,
  getCurrentRoute,
  getParams,
  getQuery,
  initRouter,
};