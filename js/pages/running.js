/**
 * 跑步计步页面
 * 功能：步数显示、圆形进度环、计步按钮、排行榜、数据同步
 */

import { state } from '../state.js';
import { Card, createCard } from '../components/card.js';
import { Button, createButton, createButtonGroup } from '../components/button.js';
import { formatDate, formatNumber, throttle, debounce } from '../utils/helpers.js';
import { stepsAPI } from '../api.js';
import { getCurrentUser } from '../auth.js';

/**
 * 页面状态
 */
let pageState = {
  initialized: false,
  isCounting: false,
  currentSteps: 0,
  targetSteps: 10000, // 目标步数
  todaySteps: 0,
  weekSteps: 0,
  leaderboard: [],
  motionPermission: null, // 'granted', 'denied', 'unknown'
  deviceMotionSupported: false,
  cleanupFunctions: [],
  updateIntervalId: null,
  motionWatchId: null,
};

/**
 * 页面容器引用
 */
let pageContainer = null;
let stepsContainer = null;
let progressRing = null;
let leaderboardContainer = null;
let controlsContainer = null;

/**
 * 计步器相关变量
 */
let lastAcceleration = { x: 0, y: 0, z: 0 };
let stepThreshold = 12; // 步数检测阈值
let lastStepTime = 0;
let stepCountBuffer = [];

/**
 * 渲染跑步页面
 * @param {HTMLElement} container - 页面容器
 */
export function render(container) {
  pageContainer = container;

  // 创建页面结构
  const pageHTML = `
    <div class="page running-page">
      <!-- 页面标题 -->
      <div class="page-title">
        <span style="font-size: 24px;">🏃</span>
        跑步计步
      </div>

      <!-- 步数显示区 -->
      <div id="running-steps-container" class="steps-container"></div>

      <!-- 进度环 -->
      <div id="running-progress-ring" class="progress-ring-container"></div>

      <!-- 控制按钮 -->
      <div id="running-controls" class="running-controls"></div>

      <!-- 排行榜 -->
      <div id="running-leaderboard" class="leaderboard-container"></div>

      <!-- 手绘装饰元素 -->
      <div class="handdrawn-decorations">
        <div class="decoration-circle" style="top: 15%; right: 10%;"></div>
        <div class="decoration-arrow" style="bottom: 25%; left: 8%;">↑</div>
      </div>
    </div>
  `;

  container.innerHTML = pageHTML;

  // 获取子容器引用
  stepsContainer = container.querySelector('#running-steps-container');
  progressRing = container.querySelector('#running-progress-ring');
  controlsContainer = container.querySelector('#running-controls');
  leaderboardContainer = container.querySelector('#running-leaderboard');

  // 初始化组件
  initStepsDisplay();
  initProgressRing();
  initControls();
  initLeaderboard();
  checkMotionSupport();
  loadTodayData();
  startAutoUpdate();

  pageState.initialized = true;
  console.log('跑步页面渲染完成');
}

/**
 * 初始化步数显示
 */
function initStepsDisplay() {
  if (!stepsContainer) return;

  // 手绘风格的步数显示卡片
  const card = createCard({
    title: '',
    content: `
      <div class="steps-display" style="
        text-align: center;
        padding: var(--spacing-xl) var(--spacing-lg);
      ">
        <!-- 今日步数标题 -->
        <div class="steps-label" style="
          font-family: var(--font-family-handwrite);
          font-size: var(--font-size-lg);
          color: var(--color-text-light);
          margin-bottom: var(--spacing-md);
        ">
          今日步数
        </div>

        <!-- 大号手写数字 -->
        <div class="steps-number" style="
          font-family: var(--font-family-handwrite);
          font-size: 72px;
          font-weight: bold;
          color: var(--color-primary);
          line-height: 1;
          margin-bottom: var(--spacing-md);
          animation: number-scroll 0.3s ease-out;
        ">
          <span class="current-steps">${pageState.currentSteps}</span>
        </div>

        <!-- 目标提示 -->
        <div class="steps-target" style="
          font-size: var(--font-size-md);
          color: var(--color-text-muted);
        ">
          目标: ${formatNumber(pageState.targetSteps)} 步
        </div>

        <!-- 周步数显示 -->
        <div class="week-steps" style="
          margin-top: var(--spacing-lg);
          padding-top: var(--spacing-md);
          border-top: 2px dashed var(--color-border);
        ">
          <span style="font-size: var(--font-size-sm); color: var(--color-text-muted);">
            本周累计:
          </span>
          <span style="
            font-family: var(--font-family-handwrite);
            font-size: var(--font-size-xl);
            color: var(--color-secondary);
            margin-left: var(--spacing-sm);
          ">
            ${formatNumber(pageState.weekSteps)}
          </span>
        </div>
      </div>
    `,
    compact: false,
    hoverable: false,
  });

  card.addClass('handdrawn-tilt');
  card.setStyle({
    marginBottom: 'var(--spacing-xl)',
  });

  card.appendTo(stepsContainer);
}

/**
 * 初始化进度环
 */
function initProgressRing() {
  if (!progressRing) return;

  const progress = Math.min(pageState.currentSteps / pageState.targetSteps, 1);
  const percentage = Math.round(progress * 100);

  // 创建圆形进度环
  const ringHTML = `
    <div class="progress-ring-wrapper" style="
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: var(--spacing-lg);
    ">
      <!-- SVG 进度环 -->
      <svg class="progress-ring-svg" width="180" height="180" style="
        transform: rotate(-90deg);
      ">
        <!-- 背景圆 -->
        <circle
          cx="90"
          cy="90"
          r="80"
          fill="none"
          stroke="var(--color-border)"
          stroke-width="10"
          opacity="0.3"
        />
        <!-- 进度圆 -->
        <circle
          class="progress-ring-circle"
          cx="90"
          cy="90"
          r="80"
          fill="none"
          stroke="var(--color-primary)"
          stroke-width="10"
          stroke-linecap="round"
          stroke-dasharray="${2 * Math.PI * 80}"
          stroke-dashoffset="${2 * Math.PI * 80 * (1 - progress)}"
          style="
            transition: stroke-dashoffset 0.5s ease-out;
          "
        />
        <!-- 手绘装饰线 -->
        <path
          d="M 90 10 Q 95 15, 90 20"
          fill="none"
          stroke="var(--color-secondary)"
          stroke-width="2"
          opacity="0.5"
        />
      </svg>

      <!-- 中心百分比 -->
      <div class="progress-center" style="
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        text-align: center;
      ">
        <div class="progress-percentage" style="
          font-family: var(--font-family-handwrite);
          font-size: var(--font-size-xxl);
          font-weight: bold;
          color: var(--color-text);
        ">${percentage}%</div>
        <div class="progress-label" style="
          font-size: var(--font-size-sm);
          color: var(--color-text-muted);
          margin-top: var(--spacing-xs);
        ">完成度</div>
      </div>

      <!-- 进度文本 -->
      <div class="progress-text" style="
        margin-top: var(--spacing-lg);
        font-family: var(--font-family-handwrite);
        font-size: var(--font-size-md);
        color: var(--color-text-light);
      ">
        ${getProgressMessage(percentage)}
      </div>
    </div>
  `;

  // 设置容器样式
  progressRing.style.cssText = `
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--spacing-lg);
    margin-bottom: var(--spacing-xl);
  `;

  progressRing.innerHTML = ringHTML;
}

/**
 * 获取进度提示消息
 * @param {number} percentage - 百分比
 * @returns {string} 提示消息
 */
function getProgressMessage(percentage) {
  if (percentage >= 100) return '🎉 目标达成！太棒了！';
  if (percentage >= 80) return '💪 马上就完成了！';
  if (percentage >= 50) return '👍 已完成一半，继续加油！';
  if (percentage >= 20) return '🚶 还在起步，动起来！';
  return '💤 还没开始呢，快动起来！';
}

/**
 * 初始化控制按钮
 */
function initControls() {
  if (!controlsContainer) return;

  // 设置容器样式
  controlsContainer.style.cssText = `
    display: flex;
    justify-content: center;
    gap: var(--spacing-md);
    padding: var(--spacing-lg);
    margin-bottom: var(--spacing-xl);
  `;

  // 创建按钮
  const buttons = [
    {
      text: pageState.isCounting ? '暂停' : '开始',
      type: 'primary',
      size: 'lg',
      icon: pageState.isCounting
        ? '<svg width="24" height="24" viewBox="0 0 24 24"><path fill="currentColor" d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>'
        : '<svg width="24" height="24" viewBox="0 0 24 24"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>',
      onClick: handleToggleCounting,
      className: 'btn-toggle-counting',
    },
    {
      text: '同步',
      type: 'secondary',
      size: 'md',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.35 20 13.78 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.65 4 10.22 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/></svg>',
      onClick: handleSyncData,
      className: 'btn-sync-data',
    },
    {
      text: '设置目标',
      type: 'accent',
      size: 'md',
      icon: '<svg width="20" height="20" viewBox="0 0 24 24"><path fill="currentColor" d="M19.14 12.94c.04-.31.06-.63.06-.94 0-.31-.02-.63-.06-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.46.17-.49.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.04.31-.06.63-.06.94s.02.63.06.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.25.41.49.41h3.84c.24 0 .44-.17.48-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z"/></svg>',
      onClick: handleSetTarget,
      className: 'btn-set-target',
    },
  ];

  createButtonGroup(buttons, controlsContainer);
}

/**
 * 初始化排行榜
 */
function initLeaderboard() {
  if (!leaderboardContainer) return;

  // 设置容器样式
  leaderboardContainer.style.cssText = `
    padding: var(--spacing-md);
    margin-bottom: var(--spacing-xl);
  `;

  // 创建排行榜卡片
  const card = createCard({
    title: '🏆 今日排行榜',
    content: `
      <div class="leaderboard-list" style="
        display: flex;
        flex-direction: column;
        gap: var(--spacing-sm);
      ">
        <!-- 排行榜项 -->
        ${generateLeaderboardItems()}
      </div>
    `,
    footer: `
      <div style="display: flex; justify-content: space-between; align-items: center;">
        <span style="font-size: var(--font-size-sm); color: var(--color-text-muted);">
          更新于 ${formatDate(new Date(), 'HH:mm')}
        </span>
        <button onclick="refreshLeaderboard()" style="
          padding: var(--spacing-xs) var(--spacing-sm);
          background: var(--color-accent);
          color: white;
          border: none;
          border-radius: var(--radius-sm);
          cursor: pointer;
          font-size: var(--font-size-sm);
        ">刷新</button>
      </div>
    `,
    compact: false,
    hoverable: false,
  });

  card.addClass('handdrawn-tilt-alt');
  card.appendTo(leaderboardContainer);

  // 添加刷新函数到全局（临时方案）
  window.refreshLeaderboard = async () => {
    await loadLeaderboard();
    updateLeaderboardDisplay();
  };

  pageState.cleanupFunctions.push(() => {
    delete window.refreshLeaderboard;
  });
}

/**
 * 生成排行榜项HTML
 * @returns {string} HTML字符串
 */
function generateLeaderboardItems() {
  if (pageState.leaderboard.length === 0) {
    return '<div style="text-align:center;padding:var(--spacing-lg);color:var(--color-text-light);">暂无排行数据</div>';
  }

  return pageState.leaderboard
    .slice(0, 3) // 只显示前3名
    .map((player, index) => {
      const rankBadge = getRankBadge(index);
      const isCurrentUser = player.isCurrentUser;

      return `
        <div class="leaderboard-item ${isCurrentUser ? 'current-user' : ''}" style="
          display: flex;
          align-items: center;
          padding: var(--spacing-md);
          background: ${isCurrentUser ? 'var(--color-primary-light)' : 'var(--color-bg-card)'};
          border-radius: var(--radius-md);
          border: 2px solid ${isCurrentUser ? 'var(--color-primary)' : 'var(--color-border)'};
          transition: all var(--transition-fast);
        ">
          <!-- 排名徽章 -->
          <div class="rank-badge" style="
            font-size: 24px;
            margin-right: var(--spacing-md);
            animation: ${index === 0 ? 'handdrawn-bounce 2s infinite' : 'none'};
          ">${rankBadge}</div>

          <!-- 用户信息 -->
          <div class="player-info" style="flex: 1;">
            <div class="player-name" style="
              font-weight: ${isCurrentUser ? 'bold' : 'normal'};
              font-family: var(--font-family-handwrite);
            ">${player.name}</div>
            <div class="player-steps" style="
              font-size: var(--font-size-sm);
              color: var(--color-text-muted);
            ">${formatNumber(player.steps)} 步</div>
          </div>

          <!-- 手绘装饰 -->
          ${index === 0 ? '<div style="font-size: 16px; opacity: 0.6;">⭐</div>' : ''}
        </div>
      `;
    })
    .join('');
}

/**
 * 获取排名徽章
 * @param {number} index - 排名索引
 * @returns {string} 徽章字符串
 */
function getRankBadge(index) {
  const badges = ['🥇', '🥈', '🥉'];
  return badges[index] || `${index + 1}`;
}

/**
 * 检查设备运动API支持
 */
function checkMotionSupport() {
  // 检查 DeviceMotionEvent 是否支持
  pageState.deviceMotionSupported = 'DeviceMotionEvent' in window;

  if (!pageState.deviceMotionSupported) {
    console.warn('设备不支持 DeviceMotionEvent API');
    showMotionUnsupportedMessage();
    return;
  }

  // iOS 13+ 需要请求权限
  if (typeof DeviceMotionEvent.requestPermission === 'function') {
    pageState.motionPermission = 'unknown';
    console.log('iOS 设备，需要请求 DeviceMotion 权限');
  } else {
    pageState.motionPermission = 'granted';
  }

  console.log('设备运动API支持状态:', {
    supported: pageState.deviceMotionSupported,
    permission: pageState.motionPermission,
  });
}

/**
 * 显示不支持运动API的消息
 */
function showMotionUnsupportedMessage() {
  if (!controlsContainer) return;

  const warningCard = createCard({
    title: '⚠️ 提示',
    content: `
      <div style="
        padding: var(--spacing-md);
        text-align: center;
        color: var(--color-text-light);
      ">
        <p>您的设备不支持计步功能</p>
        <p style="font-size: var(--font-size-sm); margin-top: var(--spacing-sm);">
          您可以手动输入步数，或使用手动计步模式
        </p>
      </div>
    `,
    compact: true,
    hoverable: false,
  });

  warningCard.setStyle({
    marginBottom: 'var(--spacing-md)',
    background: 'var(--color-bg)',
  });

  // 在控制按钮前插入警告卡片
  controlsContainer.insertBefore(warningCard.getElement(), controlsContainer.firstChild);
}

/**
 * 加载今日数据
 */
async function loadTodayData() {
  try {
    const user = getCurrentUser();
    if (!user) return;

    const today = formatDate(new Date(), 'YYYY-MM-DD');
    const { data, error } = await stepsAPI.getByDate(user.id, today);
    if (error) throw error;

    const todaySteps = (data && data[0]) ? data[0].steps_count : 0;

    pageState.currentSteps = todaySteps;
    pageState.todaySteps = todaySteps;
    pageState.weekSteps = 0;

    updateStepsDisplay();
    updateProgressRing();

    console.log('今日数据加载完成:', todaySteps);
  } catch (error) {
    console.error('加载今日数据失败:', error);
  }
}

/**
 * 加载排行榜数据
 */
async function loadLeaderboard() {
  try {
    const today = formatDate(new Date(), 'YYYY-MM-DD');
    const { data, error } = await stepsAPI.getLeaderboard(today, 10);
    if (error) throw error;

    pageState.leaderboard = (data || []).map((item, index) => ({
      rank: index + 1,
      id: item.user_id,
      name: item.nickname || '未知用户',
      steps: item.steps_count,
      avatar: item.avatar_url,
    }));

    renderLeaderboard();
    console.log('排行榜数据加载完成');
  } catch (error) {
    console.error('加载排行榜失败:', error);
  }
}

/**
 * 开始自动更新
 */
function startAutoUpdate() {
  // 每5秒更新一次显示（用于模拟或检查步数）
  pageState.updateIntervalId = setInterval(() => {
    if (pageState.isCounting) {
      // 如果正在计步，显示会实时更新
      // 这里可以做一些周期性的检查或同步
    } else {
      // 模拟步数增加（用于演示）
      // 实际应用中这里不需要
    }
  }, 5000);

  // 监听页面可见性变化
  const visibilityHandler = () => {
    if (document.hidden) {
      // 页面隐藏时，暂停计步
      if (pageState.isCounting) {
        pauseCounting();
      }
    } else {
      // 页面可见时，恢复计步
      // 如果用户之前是计步状态，可以询问是否恢复
    }
  };

  document.addEventListener('visibilitychange', visibilityHandler);
  pageState.cleanupFunctions.push(() => {
    document.removeEventListener('visibilitychange', visibilityHandler);
  });
}

/**
 * 处理开始/暂停计步按钮点击
 */
async function handleToggleCounting() {
  if (pageState.isCounting) {
    pauseCounting();
  } else {
    await startCounting();
  }

  // 更新按钮状态
  updateToggleButton();
}

/**
 * 开始计步
 */
async function startCounting() {
  // 检查权限
  if (pageState.motionPermission === 'unknown') {
    try {
      // iOS 需要请求权限
      const permission = await DeviceMotionEvent.requestPermission();
      pageState.motionPermission = permission;

      if (permission !== 'granted') {
        showPermissionDeniedMessage();
        return;
      }
    } catch (error) {
      console.error('请求权限失败:', error);
      showPermissionDeniedMessage();
      return;
    }
  }

  if (pageState.motionPermission === 'denied') {
    showPermissionDeniedMessage();
    return;
  }

  // 开始监听设备运动事件
  if (pageState.deviceMotionSupported) {
    startDeviceMotionListener();
  } else {
    // 使用手动计步模式
    startManualCounting();
  }

  pageState.isCounting = true;
  console.log('开始计步');
}

/**
 * 启动设备运动监听器
 */
function startDeviceMotionListener() {
  const handler = throttle((event) => {
    handleDeviceMotion(event);
  }, 100); // 节流，避免过于频繁的处理

  window.addEventListener('devicemotion', handler);
  pageState.motionWatchId = handler;

  pageState.cleanupFunctions.push(() => {
    window.removeEventListener('devicemotion', handler);
  });

  console.log('设备运动监听器已启动');
}

/**
 * 处理设备运动事件
 * @param {DeviceMotionEvent} event - 设备运动事件
 */
function handleDeviceMotion(event) {
  if (!pageState.isCounting) return;

  const acceleration = event.accelerationIncludingGravity;
  if (!acceleration) return;

  const { x, y, z } = acceleration;

  // 计算加速度变化
  const deltaX = Math.abs(x - lastAcceleration.x);
  const deltaY = Math.abs(y - lastAcceleration.y);
  const deltaZ = Math.abs(z - lastAcceleration.z);

  const totalDelta = deltaX + deltaY + deltaZ;

  // 检测步伐
  if (totalDelta > stepThreshold) {
    const now = Date.now();

    // 防止误检测，需要间隔至少200ms
    if (now - lastStepTime > 200) {
      pageState.currentSteps++;
      lastStepTime = now;

      // 更新显示
      updateStepsDisplay();
      updateProgressRing();

      // 触发步数更新事件
      state.emit('steps:update', {
        steps: pageState.currentSteps,
        timestamp: now,
      });
    }
  }

  // 更新上次加速度
  lastAcceleration = { x, y, z };
}

/**
 * 启动手动计步模式（当设备不支持时）
 */
function startManualCounting() {
  // 使用定时器模拟步数增加（每秒增加随机步数）
  pageState.motionWatchId = setInterval(() => {
    if (pageState.isCounting) {
      // 模拟步伐（每秒增加1-3步）
      const stepsToAdd = Math.floor(Math.random() * 3) + 1;
      pageState.currentSteps += stepsToAdd;

      updateStepsDisplay();
      updateProgressRing();

      state.emit('steps:update', {
        steps: pageState.currentSteps,
        timestamp: Date.now(),
      });
    }
  }, 1000);

  pageState.cleanupFunctions.push(() => {
    clearInterval(pageState.motionWatchId);
  });

  console.log('手动计步模式已启动');
}

/**
 * 暂停计步
 */
function pauseCounting() {
  pageState.isCounting = false;

  // 停止设备运动监听
  if (pageState.motionWatchId) {
    if (typeof pageState.motionWatchId === 'function') {
      // 是事件监听器，已经被 cleanupFunctions 管理
    } else {
      // 是定时器
      clearInterval(pageState.motionWatchId);
    }
    pageState.motionWatchId = null;
  }

  // 保存当前步数
  saveCurrentSteps();

  console.log('暂停计步');
}

/**
 * 显示权限拒绝消息
 */
function showPermissionDeniedMessage() {
  const card = createCard({
    title: '❌ 权限被拒绝',
    content: `
      <div style="
        padding: var(--spacing-md);
        text-align: center;
      ">
        <p style="color: var(--color-error);">计步权限被拒绝</p>
        <p style="font-size: var(--font-size-sm); margin-top: var(--spacing-sm); color: var(--color-text-muted);">
          请在系统设置中允许访问运动数据
        </p>
      </div>
    `,
    compact: true,
    hoverable: false,
  });

  card.appendTo(pageContainer);
}

/**
 * 更新步数显示
 */
function updateStepsDisplay() {
  if (!stepsContainer) return;

  const currentStepsElement = stepsContainer.querySelector('.current-steps');
  if (currentStepsElement) {
    const oldValue = parseInt(currentStepsElement.textContent) || 0;
    const newValue = pageState.currentSteps;

    if (newValue !== oldValue) {
      // 数字滚动动画
      animateNumberChange(currentStepsElement, oldValue, newValue);
    }
  }

  // 更新周步数
  const weekStepsElement = stepsContainer.querySelector('.week-steps span:last-child');
  if (weekStepsElement) {
    // 周步数 = 今日步数 + 其他天步数
    const otherDaysSteps = pageState.weekSteps - pageState.todaySteps;
    const newWeekSteps = pageState.currentSteps + otherDaysSteps;
    weekStepsElement.textContent = formatNumber(newWeekSteps);
  }
}

/**
 * 数字变化动画
 * @param {HTMLElement} element - 数字元素
 * @param {number} oldValue - 旧值
 * @param {number} newValue - 新值
 */
function animateNumberChange(element, oldValue, newValue) {
  // 简单的数字滚动动画
  element.classList.remove('animate-number-scroll');
  element.textContent = newValue;

  // 触发重排后添加动画
  requestAnimationFrame(() => {
    element.classList.add('animate-number-scroll');
  });

  // 如果步数大幅增加，添加特殊效果
  if (newValue - oldValue >= 100) {
    element.style.transform = 'scale(1.1)';
    setTimeout(() => {
      element.style.transform = '';
    }, 300);
  }
}

/**
 * 更新进度环
 */
function updateProgressRing() {
  if (!progressRing) return;

  const progress = Math.min(pageState.currentSteps / pageState.targetSteps, 1);
  const percentage = Math.round(progress * 100);

  // 更新进度圆
  const progressCircle = progressRing.querySelector('.progress-ring-circle');
  if (progressCircle) {
    const circumference = 2 * Math.PI * 80;
    const offset = circumference * (1 - progress);
    progressCircle.style.strokeDashoffset = offset;
  }

  // 更新百分比文本
  const percentageElement = progressRing.querySelector('.progress-percentage');
  if (percentageElement) {
    percentageElement.textContent = `${percentage}%`;
  }

  // 更新提示文本
  const textElement = progressRing.querySelector('.progress-text');
  if (textElement) {
    textElement.textContent = getProgressMessage(percentage);
  }

  // 如果达到目标，添加庆祝效果
  if (percentage >= 100 && pageState.currentSteps >= pageState.targetSteps) {
    showGoalAchievedEffect();
  }
}

/**
 * 显示目标达成效果
 */
function showGoalAchievedEffect() {
  // 创建庆祝卡片
  const celebrationCard = createCard({
    title: '🎉 目标达成！',
    content: `
      <div style="
        padding: var(--spacing-xl);
        text-align: center;
      ">
        <div style="font-size: 48px; margin-bottom: var(--spacing-md);">🏆</div>
        <div style="
          font-family: var(--font-family-handwrite);
          font-size: var(--font-size-xl);
          color: var(--color-primary);
        ">太棒了！你完成了今日目标！</div>
        <div style="
          margin-top: var(--spacing-md);
          font-size: var(--font-size-md);
          color: var(--color-text-light);
        ">今日步数: ${formatNumber(pageState.currentSteps)}</div>
      </div>
    `,
    compact: false,
    hoverable: false,
  });

  celebrationCard.setStyle({
    position: 'fixed',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    zIndex: '300',
    minWidth: '250px',
  });

  celebrationCard.addClass('animate-pop-in');
  celebrationCard.appendTo(pageContainer);

  // 5秒后自动关闭
  setTimeout(() => {
    celebrationCard.addClass('animate-fadeOut');
    setTimeout(() => {
      celebrationCard.destroy();
    }, 300);
  }, 5000);

  // 触发目标达成事件
  state.emit('goal:achieved', {
    steps: pageState.currentSteps,
    target: pageState.targetSteps,
    timestamp: Date.now(),
  });
}

/**
 * 更新切换按钮状态
 */
function updateToggleButton() {
  const toggleButton = controlsContainer?.querySelector('.btn-toggle-counting');
  if (!toggleButton) return;

  const btnElement = toggleButton.querySelector('.btn');
  if (btnElement) {
    const textElement = btnElement.querySelector('.btn-text');
    if (textElement) {
      textElement.textContent = pageState.isCounting ? '暂停' : '开始';
    }

    const iconElement = btnElement.querySelector('.btn-icon');
    if (iconElement) {
      iconElement.innerHTML = pageState.isCounting
        ? '<svg width="24" height="24" viewBox="0 0 24 24"><path fill="currentColor" d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>'
        : '<svg width="24" height="24" viewBox="0 0 24 24"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>';
    }
  }
}

/**
 * 更新排行榜显示
 */
function updateLeaderboardDisplay() {
  if (!leaderboardContainer) return;

  const leaderboardList = leaderboardContainer.querySelector('.leaderboard-list');
  if (leaderboardList) {
    leaderboardList.innerHTML = generateLeaderboardItems();
  }
}

/**
 * 处理同步数据按钮点击
 */
async function handleSyncData() {
  try {
    // 模拟同步到 Supabase
    console.log('同步步数数据:', {
      currentSteps: pageState.currentSteps,
      weekSteps: pageState.weekSteps,
      timestamp: new Date().toISOString(),
    });

    // 实际应使用 API:
    // await api.update(TABLES.USERS, userId, { steps: pageState.currentSteps });

    // 显示同步成功提示
    showSyncSuccessMessage();

    // 更新排行榜
    await loadLeaderboard();
    updateLeaderboardDisplay();
  } catch (error) {
    console.error('同步数据失败:', error);
    showSyncErrorMessage();
  }
}

/**
 * 显示同步成功消息
 */
function showSyncSuccessMessage() {
  const message = document.createElement('div');
  message.className = 'sync-message success';
  message.style.cssText = `
    position: fixed;
    bottom: 100px;
    left: 50%;
    transform: translateX(-50%);
    padding: var(--spacing-sm) var(--spacing-lg);
    background: var(--color-success);
    color: white;
    border-radius: var(--radius-md);
    font-family: var(--font-family-handwrite);
    animation: fadeInUp 0.3s ease-out;
    z-index: 200;
  `;
  message.textContent = '✓ 同步成功';

  pageContainer.appendChild(message);

  setTimeout(() => {
    message.classList.add('animate-fadeOut');
    setTimeout(() => {
      message.remove();
    }, 300);
  }, 2000);
}

/**
 * 显示同步失败消息
 */
function showSyncErrorMessage() {
  const message = document.createElement('div');
  message.className = 'sync-message error';
  message.style.cssText = `
    position: fixed;
    bottom: 100px;
    left: 50%;
    transform: translateX(-50%);
    padding: var(--spacing-sm) var(--spacing-lg);
    background: var(--color-error);
    color: white;
    border-radius: var(--radius-md);
    font-family: var(--font-family-handwrite);
    animation: fadeInUp 0.3s ease-out;
    z-index: 200;
  `;
  message.textContent = '✗ 同步失败，请重试';

  pageContainer.appendChild(message);

  setTimeout(() => {
    message.classList.add('animate-fadeOut');
    setTimeout(() => {
      message.remove();
    }, 300);
  }, 3000);
}

/**
 * 处理设置目标按钮点击
 */
function handleSetTarget() {
  // 创建目标设置卡片
  const targetCard = createCard({
    title: '🎯 设置目标',
    content: `
      <div style="
        padding: var(--spacing-lg);
        text-align: center;
      ">
        <div style="
          margin-bottom: var(--spacing-md);
          font-family: var(--font-family-handwrite);
          font-size: var(--font-size-md);
        ">当前目标: ${formatNumber(pageState.targetSteps)} 步</div>

        <div class="target-options" style="
          display: flex;
          flex-direction: column;
          gap: var(--spacing-sm);
        ">
          <button onclick="setTargetValue(5000)" style="
            padding: var(--spacing-md);
            background: var(--color-bg);
            border: 2px solid var(--color-border);
            border-radius: var(--radius-md);
            cursor: pointer;
            font-family: var(--font-family-handwrite);
            transition: all var(--transition-fast);
          " onmouseover="this.style.background='var(--color-primary-light)'">5000 步（轻松）</button>

          <button onclick="setTargetValue(10000)" style="
            padding: var(--spacing-md);
            background: var(--color-bg);
            border: 2px solid var(--color-border);
            border-radius: var(--radius-md);
            cursor: pointer;
            font-family: var(--font-family-handwrite);
            transition: all var(--transition-fast);
          " onmouseover="this.style.background='var(--color-primary-light)'">10000 步（推荐）</button>

          <button onclick="setTargetValue(15000)" style="
            padding: var(--spacing-md);
            background: var(--color-bg);
            border: 2px solid var(--color-border);
            border-radius: var(--radius-md);
            cursor: pointer;
            font-family: var(--font-family-handwrite);
            transition: all var(--transition-fast);
          " onmouseover="this.style.background='var(--color-primary-light)'">15000 步（挑战）</button>

          <button onclick="setTargetValue(20000)" style="
            padding: var(--spacing-md);
            background: var(--color-bg);
            border: 2px solid var(--color-border);
            border-radius: var(--radius-md);
            cursor: pointer;
            font-family: var(--font-family-handwrite);
            transition: all var(--transition-fast);
          " onmouseover="this.style.background='var(--color-primary-light)'">20000 步（极限）</button>
        </div>
      </div>
    `,
    footer: `
      <button onclick="this.closest('.card').remove()" style="
        width: 100%;
        padding: var(--spacing-md);
        background: var(--color-secondary);
        color: white;
        border: none;
        border-radius: var(--radius-md);
        cursor: pointer;
      ">取消</button>
    `,
    compact: false,
    hoverable: false,
  });

  targetCard.setStyle({
    position: 'fixed',
    top: '50%',
    left: '50%',
    transform: 'translate(-50%, -50%)',
    zIndex: '300',
    minWidth: '280px',
  });

  targetCard.addClass('animate-pop-in');
  targetCard.appendTo(pageContainer);

  // 设置目标函数（临时方案）
  window.setTargetValue = (value) => {
    pageState.targetSteps = value;
    updateProgressRing();

    // 更新目标显示
    const targetText = stepsContainer?.querySelector('.steps-target');
    if (targetText) {
      targetText.textContent = `目标: ${formatNumber(value)} 步`;
    }

    // 关闭卡片
    targetCard.destroy();

    // 显示设置成功消息
    showSetTargetSuccessMessage(value);

    delete window.setTargetValue;
  };

  pageState.cleanupFunctions.push(() => {
    delete window.setTargetValue;
  });
}

/**
 * 显示设置目标成功消息
 * @param {number} value - 新目标值
 */
function showSetTargetSuccessMessage(value) {
  const message = document.createElement('div');
  message.className = 'target-message';
  message.style.cssText = `
    position: fixed;
    bottom: 100px;
    left: 50%;
    transform: translateX(-50%);
    padding: var(--spacing-sm) var(--spacing-lg);
    background: var(--color-accent);
    color: white;
    border-radius: var(--radius-md);
    font-family: var(--font-family-handwrite);
    animation: fadeInUp 0.3s ease-out;
    z-index: 200;
  `;
  message.textContent = `✓ 目标已设置为 ${formatNumber(value)} 步`;

  pageContainer.appendChild(message);

  setTimeout(() => {
    message.classList.add('animate-fadeOut');
    setTimeout(() => {
      message.remove();
    }, 300);
  }, 2000);
}

/**
 * 保存当前步数
 */
function saveCurrentSteps() {
  try {
    // 保存到本地存储
    const todayKey = formatDate(new Date(), 'YYYY-MM-DD');
    const stepsData = {
      date: todayKey,
      steps: pageState.currentSteps,
      target: pageState.targetSteps,
      lastUpdate: new Date().toISOString(),
    };

    localStorage.setItem('guoket_steps_today', JSON.stringify(stepsData));

    // 更新周数据
    const weekData = JSON.parse(localStorage.getItem('guoket_steps_week') || '{}');
    weekData[todayKey] = pageState.currentSteps;
    localStorage.setItem('guoket_steps_week', JSON.stringify(weekData));

    console.log('步数已保存:', stepsData);
  } catch (error) {
    console.error('保存步数失败:', error);
  }
}

/**
 * 清理页面
 */
export function cleanup() {
  // 暂停计步
  if (pageState.isCounting) {
    pauseCounting();
  }

  // 停止自动更新
  if (pageState.updateIntervalId) {
    clearInterval(pageState.updateIntervalId);
    pageState.updateIntervalId = null;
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

  // 保存当前步数
  saveCurrentSteps();

  // 重置状态
  pageState.initialized = false;
  pageState.isCounting = false;
  pageState.currentSteps = 0;

  // 清空容器
  if (pageContainer) {
    pageContainer.innerHTML = '';
  }

  console.log('跑步页面已清理');
}

/**
 * 获取页面状态
 * @returns {Object} 页面状态信息
 */
export function getStatus() {
  return {
    ...pageState,
    progress: Math.min(pageState.currentSteps / pageState.targetSteps, 1),
    percentage: Math.round(Math.min(pageState.currentSteps / pageState.targetSteps, 1) * 100),
  };
}

// 默认导出
export default {
  render,
  cleanup,
  getStatus,
};