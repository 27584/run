/**
 * 排行榜页面
 * 功能：综合排行榜展示、多类型切换、时间段选择、手绘风格、实时更新
 */

import { state } from '../state.js';
import { stepsAPI } from '../api.js';
import { getCurrentUser, isAuthenticated } from '../auth.js';
import { Card, createCard } from '../components/card.js';
import { Button, createButton, createButtonGroup } from '../components/button.js';
import { formatNumber, formatDate, generateId } from '../utils/helpers.js';

/**
 * 排行榜类型配置
 */
const LEADERBOARD_TYPES = {
  steps: {
    key: 'steps',
    label: '步数',
    icon: '🚶',
    unit: '步',
    field: 'steps',
    defaultRange: 'day',
  },
  distance: {
    key: 'distance',
    label: '轨迹距离',
    icon: '🏃',
    unit: 'km',
    field: 'distance',
    defaultRange: 'week',
  },
  activity: {
    key: 'activity',
    label: '活跃度',
    icon: '⏱️',
    unit: '分钟',
    field: 'active_time',
    defaultRange: 'day',
  },
};

/**
 * 时间范围配置
 */
const TIME_RANGES = {
  day: {
    key: 'day',
    label: '今日',
    icon: '📅',
  },
  week: {
    key: 'week',
    label: '本周',
    icon: '📆',
  },
  month: {
    key: 'month',
    label: '本月',
    icon: '🗓️',
  },
};

/**
 * 页面状态
 */
let pageState = {
  initialized: false,
  currentType: 'steps',
  currentRange: 'day',
  leaderboardData: [],
  myRank: null,
  isLoading: false,
  error: null,
  realtimeSubscription: null,
  cleanupFunctions: [],
};

/**
 * 页面容器引用
 */
let pageContainer = null;
let headerContainer = null;
let typeTabsContainer = null;
let rangeTabsContainer = null;
let leaderboardContainer = null;
let myRankContainer = null;

/**
 * 渲染排行榜页面
 * @param {HTMLElement} container - 页面容器
 */
export function render(container) {
  pageContainer = container;

  // 创建页面结构
  const pageHTML = `
    <div class="page leaderboard-page">
      <!-- 页面标题 -->
      <div class="leaderboard-header">
        <h1 class="page-title">🏆 排行榜</h1>
        <p class="page-subtitle">看看大家的表现吧！</p>
      </div>

      <!-- 排行榜类型切换 -->
      <div id="leaderboard-type-tabs" class="leaderboard-tabs"></div>

      <!-- 时间范围切换 -->
      <div id="leaderboard-range-tabs" class="leaderboard-tabs-secondary"></div>

      <!-- 我的排名卡片 -->
      <div id="leaderboard-my-rank" class="leaderboard-my-rank"></div>

      <!-- 排行榜列表 -->
      <div id="leaderboard-list" class="leaderboard-list"></div>

      <!-- 加载状态 -->
      <div id="leaderboard-loading" class="leaderboard-loading hidden">
        <div class="loading-spinner"></div>
        <span class="loading-text">加载中...</span>
      </div>

      <!-- 错误状态 -->
      <div id="leaderboard-error" class="leaderboard-error hidden">
        <span class="error-icon">❌</span>
        <span class="error-text">加载失败</span>
        <button class="retry-btn">重新加载</button>
      </div>

      <!-- 空状态 -->
      <div id="leaderboard-empty" class="leaderboard-empty hidden">
        <div class="empty-state">
          <div class="empty-state-icon">📭</div>
          <div class="empty-state-text">暂无数据</div>
        </div>
      </div>

      <!-- 手绘装饰 -->
      <div class="handdrawn-decorations">
        <div class="decoration-circle" style="top: 15%; right: 5%;"></div>
        <div class="decoration-arrow" style="bottom: 20%; left: 10%;">↑</div>
      </div>
    </div>
  `;

  container.innerHTML = pageHTML;

  // 获取子容器引用
  headerContainer = container.querySelector('.leaderboard-header');
  typeTabsContainer = container.querySelector('#leaderboard-type-tabs');
  rangeTabsContainer = container.querySelector('#leaderboard-range-tabs');
  leaderboardContainer = container.querySelector('#leaderboard-list');
  myRankContainer = container.querySelector('#leaderboard-my-rank');

  // 初始化组件
  initTypeTabs();
  initRangeTabs();
  initEventListeners();

  // 加载初始数据
  loadLeaderboardData();

  // 启动实时更新
  startRealtimeUpdates();

  pageState.initialized = true;
  console.log('排行榜页面渲染完成');
}

/**
 * 初始化排行榜类型切换标签
 */
function initTypeTabs() {
  if (!typeTabsContainer) return;

  const tabs = Object.values(LEADERBOARD_TYPES).map(type => ({
    text: `${type.icon} ${type.label}`,
    type: pageState.currentType === type.key ? 'primary' : 'secondary',
    size: 'sm',
    onClick: () => handleTypeChange(type.key),
    className: `tab-type-${type.key}`,
  }));

  // 创建标签容器样式
  typeTabsContainer.style.cssText = `
    display: flex;
    gap: var(--spacing-sm);
    padding: var(--spacing-md);
    justify-content: center;
    flex-wrap: wrap;
  `;

  createButtonGroup(tabs, typeTabsContainer);
}

/**
 * 初始化时间范围切换标签
 */
function initRangeTabs() {
  if (!rangeTabsContainer) return;

  const tabs = Object.values(TIME_RANGES).map(range => ({
    text: `${range.icon} ${range.label}`,
    type: pageState.currentRange === range.key ? 'accent' : 'secondary',
    size: 'sm',
    onClick: () => handleRangeChange(range.key),
    className: `tab-range-${range.key}`,
  }));

  // 创建标签容器样式
  rangeTabsContainer.style.cssText = `
    display: flex;
    gap: var(--spacing-sm);
    padding: var(--spacing-sm) var(--spacing-md);
    justify-content: center;
    flex-wrap: wrap;
    margin-bottom: var(--spacing-md);
  `;

  createButtonGroup(tabs, rangeTabsContainer);
}

/**
 * 初始化事件监听
 */
function initEventListeners() {
  // 监听用户登录状态变化
  const unsubscribeAuth = state.subscribe('auth:login', () => {
    loadLeaderboardData();
  });
  pageState.cleanupFunctions.push(unsubscribeAuth);

  const unsubscribeLogout = state.subscribe('auth:logout', () => {
    pageState.myRank = null;
    renderMyRankCard();
  });
  pageState.cleanupFunctions.push(unsubscribeLogout);

  // 监听窗口大小变化
  const resizeHandler = () => {
    // 重新渲染时保持响应式
  };
  window.addEventListener('resize', resizeHandler);
  pageState.cleanupFunctions.push(() => window.removeEventListener('resize', resizeHandler));
}

/**
 * 处理排行榜类型切换
 * @param {string} typeKey - 新的排行榜类型
 */
function handleTypeChange(typeKey) {
  if (pageState.currentType === typeKey) return;

  pageState.currentType = typeKey;
  pageState.currentRange = LEADERBOARD_TYPES[typeKey].defaultRange;

  // 更新标签显示
  updateTypeTabs();
  updateRangeTabs();

  // 重新加载数据
  loadLeaderboardData();
}

/**
 * 处理时间范围切换
 * @param {string} rangeKey - 新的时间范围
 */
function handleRangeChange(rangeKey) {
  if (pageState.currentRange === rangeKey) return;

  pageState.currentRange = rangeKey;

  // 更新标签显示
  updateRangeTabs();

  // 重新加载数据
  loadLeaderboardData();
}

/**
 * 更新排行榜类型标签
 */
function updateTypeTabs() {
  if (!typeTabsContainer) return;

  // 清空并重新创建
  typeTabsContainer.innerHTML = '';
  initTypeTabs();
}

/**
 * 更新时间范围标签
 */
function updateRangeTabs() {
  if (!rangeTabsContainer) return;

  // 清空并重新创建
  rangeTabsContainer.innerHTML = '';
  initRangeTabs();
}

/**
 * 加载排行榜数据
 */
async function loadLeaderboardData() {
  showLoading();
  hideError();
  hideEmpty();

  try {
    // 模拟数据（实际应用中应从API获取）
    const data = await fetchLeaderboardData(pageState.currentType, pageState.currentRange);

    pageState.leaderboardData = data.leaderboard;
    pageState.myRank = data.myRank;

    // 渲染数据
    renderMyRankCard();
    renderLeaderboardList();

    hideLoading();

    // 检查空状态
    if (pageState.leaderboardData.length === 0) {
      showEmpty();
    }
  } catch (error) {
    console.error('加载排行榜数据失败:', error);
    hideLoading();
    showError(error.message || '加载失败');
  }
}

/**
 * 获取排行榜数据
 * @param {string} typeKey - 排行榜类型
 * @param {string} rangeKey - 时间范围
 * @returns {Promise<Object>} 排行榜数据
 */
async function fetchLeaderboardData(typeKey, rangeKey) {
  const currentUser = getCurrentUser();

  if (typeKey !== 'steps') {
    return {
      leaderboard: [],
      myRank: null,
    };
  }

  const today = formatDate(new Date(), 'YYYY-MM-DD');
  const { data, error } = await stepsAPI.getLeaderboard(today, 50);
  if (error) throw error;

  const leaderboard = (data || []).map((item, index) => ({
    id: item.user_id,
    name: item.nickname || '未知用户',
    avatar: item.avatar_url,
    value: item.steps_count,
    rank: index + 1,
    isCurrentUser: currentUser && item.user_id === currentUser.id,
  }));

  let myRank = null;
  if (currentUser) {
    const myIndex = leaderboard.findIndex(u => u.id === currentUser.id);
    if (myIndex !== -1) {
      myRank = { rank: myIndex + 1, data: leaderboard[myIndex] };
    } else {
      const { data: myData } = await stepsAPI.getByDate(currentUser.id, today);
      const mySteps = (myData && myData[0]) ? myData[0].steps_count : 0;
      myRank = {
        rank: leaderboard.length + 1,
        data: {
          id: currentUser.id,
          name: currentUser.nickname || currentUser.username,
          avatar: currentUser.avatar_url,
          value: mySteps,
          rank: leaderboard.length + 1,
          isCurrentUser: true,
        },
      };
    }
  }

  return { leaderboard, myRank };
}

/**
 * 渲染我的排名卡片
 */
function renderMyRankCard() {
  if (!myRankContainer) return;

  // 如果用户未登录或没有排名数据
  if (!isAuthenticated() || !pageState.myRank) {
    const notLoggedInHTML = `
      <div class="my-rank-card" style="
        background: var(--color-bg-card);
        padding: var(--spacing-lg);
        border-radius: var(--radius-lg);
        margin: var(--spacing-md);
        text-align: center;
        border: 2px solid var(--color-border-handdrawn);
      ">
        <div style="font-size: var(--font-size-lg); color: var(--color-text-muted);">
          登录后查看你的排名
        </div>
      </div>
    `;
    myRankContainer.innerHTML = notLoggedInHTML;
    return;
  }

  const typeConfig = LEADERBOARD_TYPES[pageState.currentType];
  const myData = pageState.myRank.data;

  // 创建排名徽章
  const rankBadge = createRankBadge(myData.rank, true);

  const cardHTML = `
    <div class="my-rank-card animate-fadeInUp" style="
      background: linear-gradient(135deg, var(--color-primary-light), var(--color-primary));
      padding: var(--spacing-lg);
      border-radius: var(--radius-lg);
      margin: var(--spacing-md);
      display: flex;
      align-items: center;
      gap: var(--spacing-md);
      color: white;
      box-shadow: var(--shadow-medium);
      position: relative;
      border: 2px solid var(--color-border-handdrawn);
      transform: rotate(-1deg);
    ">
      <!-- 手绘装饰角 -->
      <div style="
        position: absolute;
        top: -5px;
        left: -5px;
        width: 30px;
        height: 30px;
        border: 3px solid white;
        border-radius: var(--radius-lg);
        opacity: 0.3;
        transform: rotate(5deg);
      "></div>

      <!-- 排名 -->
      <div style="
        flex-shrink: 0;
      ">${rankBadge}</div>

      <!-- 头像 -->
      <div style="
        width: 50px;
        height: 50px;
        border-radius: var(--radius-full);
        border: 2px solid white;
        overflow: hidden;
        flex-shrink: 0;
      ">
        <img src="${myData.avatar}" alt="${myData.name}" style="width: 100%; height: 100%; object-fit: cover;">
      </div>

      <!-- 信息 -->
      <div style="flex: 1;">
        <div style="
          font-size: var(--font-size-lg);
          font-family: var(--font-family-handwrite);
          font-weight: 700;
        ">${myData.name}</div>
        <div style="
          font-size: var(--font-size-sm);
          opacity: 0.9;
        ">第 ${myData.rank} 名</div>
      </div>

      <!-- 数据 -->
      <div style="
        text-align: right;
        flex-shrink: 0;
      ">
        <div style="
          font-size: var(--font-size-xl);
          font-family: var(--font-family-handwrite);
          font-weight: 700;
        ">${formatValue(myData.value, typeConfig)}</div>
        <div style="
          font-size: var(--font-size-xs);
          opacity: 0.8;
        ">${typeConfig.unit}</div>
      </div>
    </div>
  `;

  myRankContainer.innerHTML = cardHTML;
}

/**
 * 渲染排行榜列表
 */
function renderLeaderboardList() {
  if (!leaderboardContainer) return;

  // 清空列表
  leaderboardContainer.innerHTML = '';

  if (pageState.leaderboardData.length === 0) {
    return;
  }

  const typeConfig = LEADERBOARD_TYPES[pageState.currentType];
  const currentUser = getCurrentUser();

  // 创建列表容器样式
  leaderboardContainer.style.cssText = `
    padding: var(--spacing-md);
    display: flex;
    flex-direction: column;
    gap: var(--spacing-sm);
  `;

  // 依次渲染每个排名项（带动画延迟）
  pageState.leaderboardData.forEach((user, index) => {
    const isCurrentUser = currentUser && user.id === currentUser.id;

    // 创建排名项
    const itemElement = createLeaderboardItem(user, typeConfig, index, isCurrentUser);

    // 添加动画延迟（依次出现）
    itemElement.style.animationDelay = `${index * 0.05}s`;
    itemElement.classList.add('animate-fadeInUp');

    leaderboardContainer.appendChild(itemElement);
  });
}

/**
 * 创建排行榜项
 * @param {Object} user - 用户数据
 * @param {Object} typeConfig - 类型配置
 * @param {number} index - 索引
 * @param {boolean} isCurrentUser - 是否为当前用户
 * @returns {HTMLElement} 排名项元素
 */
function createLeaderboardItem(user, typeConfig, index, isCurrentUser) {
  const item = document.createElement('div');
  item.className = 'leaderboard-item';
  item.setAttribute('data-user-id', user.id);

  // 基础样式
  let baseStyle = `
    display: flex;
    align-items: center;
    gap: var(--spacing-md);
    padding: var(--spacing-md);
    background: var(--color-bg-card);
    border-radius: var(--radius-md);
    transition: all var(--transition-fast);
    position: relative;
    border: 2px solid var(--color-border-handdrawn);
  `;

  // 如果是当前用户，添加特殊样式
  if (isCurrentUser) {
    baseStyle += `
      background: linear-gradient(135deg, rgba(255, 184, 77, 0.1), rgba(255, 184, 77, 0.05));
      border-color: var(--color-primary);
      transform: rotate(0.5deg);
    `;
  }

  // 如果是前三名，添加特殊样式
  if (user.rank <= 3) {
    baseStyle += `
      box-shadow: var(--shadow-medium);
    `;
  }

  item.style.cssText = baseStyle;

  // 创建排名徽章
  const rankBadge = createRankBadge(user.rank);

  // 构建内容
  item.innerHTML = `
    <!-- 排名徽章 -->
    <div style="flex-shrink: 0; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center;">
      ${rankBadge}
    </div>

    <!-- 头像 -->
    <div class="avatar-wrapper" style="
      width: 40px;
      height: 40px;
      border-radius: var(--radius-full);
      border: 2px solid ${user.rank <= 3 ? 'var(--color-primary)' : 'var(--color-border)'};
      overflow: hidden;
      flex-shrink: 0;
      ${user.rank <= 3 ? 'box-shadow: var(--shadow-soft);' : ''}
    ">
      <img src="${user.avatar}" alt="${user.name}" style="width: 100%; height: 100%; object-fit: cover;">
    </div>

    <!-- 用户信息 -->
    <div style="flex: 1; min-width: 0;">
      <div class="user-name" style="
        font-size: var(--font-size-md);
        font-family: var(--font-family-handwrite);
        font-weight: ${user.rank <= 3 || isCurrentUser ? '700' : '500'};
        color: var(--color-text);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      ">
        ${user.name}
        ${isCurrentUser ? '<span style="color: var(--color-primary); font-size: var(--font-size-xs);">(你)</span>' : ''}
      </div>
      <div style="
        font-size: var(--font-size-xs);
        color: var(--color-text-muted);
      ">
        第 ${user.rank} 名
      </div>
    </div>

    <!-- 数据值 -->
    <div style="
      text-align: right;
      flex-shrink: 0;
    ">
      <div class="user-value" style="
        font-size: ${user.rank <= 3 ? 'var(--font-size-lg)' : 'var(--font-size-md)'};
        font-family: var(--font-family-handwrite);
        font-weight: 700;
        color: ${user.rank <= 3 ? 'var(--color-primary)' : 'var(--color-text)'};
      ">${formatValue(user.value, typeConfig)}</div>
      <div style="
        font-size: var(--font-size-xs);
        color: var(--color-text-muted);
      ">${typeConfig.unit}</div>
    </div>
  `;

  // 添加悬停效果
  item.addEventListener('mouseenter', () => {
    if (!isCurrentUser) {
      item.style.transform = 'translateX(5px) rotate(1deg)';
      item.style.boxShadow = 'var(--shadow-medium)';
    }
  });

  item.addEventListener('mouseleave', () => {
    if (!isCurrentUser) {
      item.style.transform = isCurrentUser ? 'rotate(0.5deg)' : '';
      item.style.boxShadow = user.rank <= 3 ? 'var(--shadow-medium)' : '';
    }
  });

  return item;
}

/**
 * 创建排名徽章
 * @param {number} rank - 排名
 * @param {boolean} large - 是否为大尺寸
 * @returns {string} 徽章HTML
 */
function createRankBadge(rank, large = false) {
  const size = large ? 50 : 36;
  const fontSize = large ? 'var(--font-size-lg)' : 'var(--font-size-sm)';

  if (rank === 1) {
    // 金牌 - 手绘风格
    return `
      <div style="
        width: ${size}px;
        height: ${size}px;
        border-radius: var(--radius-full);
        background: linear-gradient(135deg, #FFD700, #FFA500);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: ${fontSize};
        font-weight: 700;
        color: white;
        border: 3px solid #FFD700;
        box-shadow: 0 2px 8px rgba(255, 215, 0, 0.4);
        position: relative;
        transform: rotate(-5deg);
      ">
        <span style="position: relative; z-index: 1;">🥇</span>
        <!-- 手绘装饰 -->
        <div style="
          position: absolute;
          top: -3px;
          left: -3px;
          width: 100%;
          height: 100%;
          border: 2px solid rgba(255, 255, 255, 0.5);
          border-radius: var(--radius-full);
          transform: rotate(5deg);
        "></div>
      </div>
    `;
  } else if (rank === 2) {
    // 银牌
    return `
      <div style="
        width: ${size}px;
        height: ${size}px;
        border-radius: var(--radius-full);
        background: linear-gradient(135deg, #C0C0C0, #A8A8A8);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: ${fontSize};
        font-weight: 700;
        color: white;
        border: 3px solid #C0C0C0;
        box-shadow: 0 2px 8px rgba(192, 192, 192, 0.4);
        transform: rotate(3deg);
      ">🥈</div>
    `;
  } else if (rank === 3) {
    // 铜牌
    return `
      <div style="
        width: ${size}px;
        height: ${size}px;
        border-radius: var(--radius-full);
        background: linear-gradient(135deg, #CD7F32, #A0522D);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: ${fontSize};
        font-weight: 700;
        color: white;
        border: 3px solid #CD7F32;
        box-shadow: 0 2px 8px rgba(205, 127, 50, 0.4);
        transform: rotate(-2deg);
      ">🥉</div>
    `;
  } else {
    // 普通排名
    return `
      <div style="
        width: ${size}px;
        height: ${size}px;
        border-radius: var(--radius-sm);
        background: var(--color-bg);
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: ${fontSize};
        font-weight: 700;
        color: var(--color-text-light);
        border: 2px solid var(--color-border-handdrawn);
        opacity: 0.8;
      ">${rank}</div>
    `;
  }
}

/**
 * 格式化数值显示
 * @param {number} value - 原始值
 * @param {Object} typeConfig - 类型配置
 * @returns {string} 格式化后的值
 */
function formatValue(value, typeConfig) {
  if (typeConfig.key === 'distance') {
    // 距离显示为 km，保留2位小数
    return (value / 1000).toFixed(2);
  } else if (typeConfig.key === 'steps') {
    // 步数使用千位分隔符
    return formatNumber(value);
  } else {
    // 其他数值
    return formatNumber(value);
  }
}

/**
 * 显示加载状态
 */
function showLoading() {
  pageState.isLoading = true;
  const loadingEl = pageContainer?.querySelector('#leaderboard-loading');
  if (loadingEl) {
    loadingEl.classList.remove('hidden');
  }

  // 隐藏列表和我的排名
  if (leaderboardContainer) {
    leaderboardContainer.innerHTML = `
      <div style="text-align: center; padding: var(--spacing-xl);">
        <div class="handdrawn-circle" style="
          width: 60px;
          height: 60px;
          border: 4px solid var(--color-primary);
          border-radius: var(--radius-full);
          margin: 0 auto var(--spacing-md);
          animation: handdrawn-spin 1.5s ease-in-out infinite;
        "></div>
        <div style="font-family: var(--font-family-handwrite); color: var(--color-text);">加载中...</div>
      </div>
    `;
  }
}

/**
 * 隐藏加载状态
 */
function hideLoading() {
  pageState.isLoading = false;
  const loadingEl = pageContainer?.querySelector('#leaderboard-loading');
  if (loadingEl) {
    loadingEl.classList.add('hidden');
  }
}

/**
 * 显示错误状态
 * @param {string} message - 错误信息
 */
function showError(message) {
  pageState.error = message;
  const errorEl = pageContainer?.querySelector('#leaderboard-error');
  if (errorEl) {
    errorEl.classList.remove('hidden');
    errorEl.querySelector('.error-text').textContent = message;

    // 绑定重试按钮
    const retryBtn = errorEl.querySelector('.retry-btn');
    if (retryBtn) {
      retryBtn.onclick = () => loadLeaderboardData();
    }
  }
}

/**
 * 隐藏错误状态
 */
function hideError() {
  pageState.error = null;
  const errorEl = pageContainer?.querySelector('#leaderboard-error');
  if (errorEl) {
    errorEl.classList.add('hidden');
  }
}

/**
 * 显示空状态
 */
function showEmpty() {
  const emptyEl = pageContainer?.querySelector('#leaderboard-empty');
  if (emptyEl) {
    emptyEl.classList.remove('hidden');
  }
}

/**
 * 隐藏空状态
 */
function hideEmpty() {
  const emptyEl = pageContainer?.querySelector('#leaderboard-empty');
  if (emptyEl) {
    emptyEl.classList.add('hidden');
  }
}

/**
 * 启动实时更新
 */
function startRealtimeUpdates() {
  // 使用 api.subscribe 实现实时订阅
  // 注意：模拟模式不支持实时订阅
  try {
    pageState.realtimeSubscription = api.subscribe('activities', (payload) => {
      console.log('排行榜数据更新:', payload);

      // 数据变化时重新加载
      if (!pageState.isLoading) {
        loadLeaderboardData();
      }
    });
  } catch (error) {
    console.warn('实时订阅启动失败:', error);
  }

  // 定期更新（每60秒）
  const updateInterval = setInterval(() => {
    if (!pageState.isLoading && pageState.initialized) {
      loadLeaderboardData();
    }
  }, 60000);

  pageState.cleanupFunctions.push(() => clearInterval(updateInterval));
}

/**
 * 清理页面
 */
export function cleanup() {
  // 取消实时订阅
  if (pageState.realtimeSubscription) {
    try {
      pageState.realtimeSubscription.unsubscribe();
    } catch (error) {
      console.warn('取消订阅失败:', error);
    }
    pageState.realtimeSubscription = null;
  }

  // 执行清理函数
  pageState.cleanupFunctions.forEach(fn => {
    if (typeof fn === 'function') {
      try {
        fn();
      } catch (error) {
        console.error('清理函数执行错误:', error);
      }
    }
  });
  pageState.cleanupFunctions = [];

  // 重置状态
  pageState.initialized = false;
  pageState.leaderboardData = [];
  pageState.myRank = null;
  pageState.isLoading = false;
  pageState.error = null;

  // 清空容器
  if (pageContainer) {
    pageContainer.innerHTML = '';
  }

  // 清空引用
  pageContainer = null;
  headerContainer = null;
  typeTabsContainer = null;
  rangeTabsContainer = null;
  leaderboardContainer = null;
  myRankContainer = null;

  console.log('排行榜页面已清理');
}

/**
 * 获取页面状态
 * @returns {Object} 页面状态信息
 */
export function getStatus() {
  return {
    ...pageState,
  };
}

/**
 * 刷新排行榜数据
 */
export function refresh() {
  if (pageState.initialized) {
    loadLeaderboardData();
  }
}

/**
 * 切换排行榜类型
 * @param {string} typeKey - 排行榜类型
 */
export function switchType(typeKey) {
  if (pageState.initialized && LEADERBOARD_TYPES[typeKey]) {
    handleTypeChange(typeKey);
  }
}

/**
 * 切换时间范围
 * @param {string} rangeKey - 时间范围
 */
export function switchRange(rangeKey) {
  if (pageState.initialized && TIME_RANGES[rangeKey]) {
    handleRangeChange(rangeKey);
  }
}

// 默认导出
export default {
  render,
  cleanup,
  getStatus,
  refresh,
  switchType,
  switchRange,
};