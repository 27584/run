/**
 * 主页（地图页面）
 * 功能：高德地图、实时定位、开盒功能、玩家标记、快速入口
 */

import mapManager from '../map.js';
import { state } from '../state.js';
import { navigate } from '../router.js';
import { getCurrentUser } from '../auth.js';
import { onlineStatusAPI, profileAPI } from '../api.js';

let pageState = {
  initialized: false,
  mapInitialized: false,
  isBoxOpen: false,
  onlinePlayers: [],
  currentUser: null,
  updateIntervalId: null,
  cleanupFunctions: [],
};

let pageContainer = null;
let mapContainer = null;
let controlsContainer = null;
let playersPanel = null;

export function render(container) {
  pageContainer = container;

  const pageHTML = `
    <div class="page home-page">
      <div id="home-map-container" class="map-container"></div>

      <div class="home-header">
        <div class="location-status">
          <span class="location-icon"><i data-lucide="map-pin"></i></span>
          <span class="location-text">正在定位...</span>
        </div>
      </div>

      <div id="home-controls" class="home-controls"></div>

      <div id="home-players-panel" class="players-panel hidden"></div>
    </div>
  `;

  container.innerHTML = pageHTML;

  mapContainer = container.querySelector('#home-map-container');
  controlsContainer = container.querySelector('#home-controls');
  playersPanel = container.querySelector('#home-players-panel');

  // 获取当前用户
  pageState.currentUser = getCurrentUser();

  initMap();
  initControls();
  initLocationStatus();
  initEventListeners();
  startRealtimeUpdates();

  pageState.initialized = true;
  console.log('主页渲染完成');
}

async function initMap() {
  if (!mapContainer) return;

  try {
    const success = await mapManager.init('home-map-container', {
      zoom: 15,
    });

    pageState.mapInitialized = success;

    if (success) {
      // 设置用户头像
      if (pageState.currentUser?.avatar_url) {
        mapManager.setUserAvatar(pageState.currentUser.avatar_url);
      }

      mapManager.startLocationTracking();
      mapManager.on('click', handleMapClick);
      mapManager.on('location:update', handleLocationUpdate);
      mapManager.on('player:click', handlePlayerClick);
      console.log('地图初始化成功（高德瓦片）');
    } else {
      showMapPlaceholder();
    }
  } catch (error) {
    console.error('地图初始化失败:', error);
    showMapPlaceholder();
  }
}

function showMapPlaceholder() {
  if (mapContainer) {
    const placeholderHTML = `
      <div class="map-placeholder">
        <div class="map-placeholder-icon">🗺️</div>
        <div class="map-placeholder-text">地图加载中...</div>
        <div class="map-placeholder-hint">请检查网络连接</div>
      </div>
    `;
    mapContainer.innerHTML = placeholderHTML;
  }
}

function initControls() {
  if (!controlsContainer) return;

  controlsContainer.innerHTML = `
    <button class="nav-btn btn-open-box" onclick="handleOpenBox()">
      <i data-lucide="box"></i>
      <span>开盒</span>
    </button>
    <button class="nav-btn btn-running" onclick="navigate('/running')">
      <i data-lucide="footprints"></i>
      <span>跑步</span>
    </button>
    <button class="nav-btn btn-tracks" onclick="navigate('/tracks')">
      <i data-lucide="route"></i>
      <span>轨迹</span>
    </button>
  `;
}

function initLocationStatus() {
  const locationStatus = pageContainer?.querySelector('.location-status');
  const locationText = pageContainer?.querySelector('.location-text');
  if (!locationStatus || !locationText) return;

  const unsubscribe = state.subscribe('location:update', (position) => {
    if (position) {
      if (position.isFallback) {
        locationText.textContent = `使用默认位置`;
        locationStatus.classList.remove('location-found', 'location-error');
        locationStatus.classList.add('location-fallback');
      } else {
        locationText.textContent = `已定位`;
        locationStatus.classList.remove('location-error', 'location-fallback');
        locationStatus.classList.add('location-found');
      }
    }
  });
  pageState.cleanupFunctions.push(unsubscribe);
}

function initEventListeners() {
  const unsubscribePlayerClick = state.subscribe('player:click', handlePlayerClick);
  pageState.cleanupFunctions.push(unsubscribePlayerClick);

  window.addEventListener('resize', () => {
    if (pageState.mapInitialized) {
      mapManager.map?.invalidateSize();
    }
  });
  pageState.cleanupFunctions.push(() => window.removeEventListener('resize', () => {}));
}

function startRealtimeUpdates() {
  // 每10秒更新一次在线状态（位置）
  pageState.updateIntervalId = setInterval(async () => {
    const position = state.get('userPosition');
    if (position) {
      await updateUserPosition(position);
    }

    if (pageState.isBoxOpen) {
      await updateOnlinePlayers();
    }
  }, 10000);
}

async function updateUserPosition(position) {
  if (!pageState.currentUser) return;

  try {
    await onlineStatusAPI.upsert(pageState.currentUser.id, {
      is_online: true,
      latitude: position.lat,
      longitude: position.lng,
      last_active: new Date().toISOString(),
    });
    console.log('位置已更新到数据库');
  } catch (error) {
    console.error('更新位置失败:', error);
  }
}

async function handleOpenBox() {
  const panel = playersPanel;
  if (!panel) return;

  if (pageState.isBoxOpen) {
    closeBox(panel);
  } else {
    await openBox(panel);
  }
}

async function openBox(panel) {
  pageState.isBoxOpen = true;

  panel.classList.remove('hidden');

  const openBoxBtn = controlsContainer?.querySelector('.btn-open-box');
  if (openBoxBtn) {
    openBoxBtn.innerHTML = '<i data-lucide="x"></i><span>关盒</span>';
  }

  await updateOnlinePlayers();
}

function closeBox(panel) {
  pageState.isBoxOpen = false;

  panel.classList.add('hidden');

  const openBoxBtn = controlsContainer?.querySelector('.btn-open-box');
  if (openBoxBtn) {
    openBoxBtn.innerHTML = '<i data-lucide="box"></i><span>开盒</span>';
  }

  if (pageState.mapInitialized) {
    mapManager.clearPlayerMarkers();
  }
}

async function updateOnlinePlayers() {
  try {
    const { data, error } = await onlineStatusAPI.getOnlineUsers();
    if (error) throw error;

    const players = (data || []).map(item => ({
      id: item.user_id,
      name: item.nickname || '未知用户',
      lng: item.longitude,
      lat: item.latitude,
      score: item.total_steps || 0,
      avatar: item.avatar_url,
    }));

    // 过滤掉当前用户
    pageState.onlinePlayers = players.filter(p => p.id !== pageState.currentUser?.id);
    renderPlayersPanel(pageState.onlinePlayers);

    if (pageState.mapInitialized) {
      const playerMarkers = pageState.onlinePlayers.map(player => ({
        id: player.id,
        name: player.name,
        lng: player.lng,
        lat: player.lat,
        score: player.score,
        avatar: player.avatar,
      }));
      mapManager.showPlayerMarkers(playerMarkers);
    }
  } catch (error) {
    console.error('更新玩家列表失败:', error);
  }
}

function renderPlayersPanel(players) {
  if (!playersPanel) return;

  const headerHTML = `
    <div class="players-panel-header">
      <span class="players-panel-icon">🎁</span>
      <span class="players-panel-title">在线玩家 (${players.length})</span>
    </div>
  `;

  const listHTML = players.map((player) => `
    <div class="player-item" data-player-id="${player.id}" onclick="handlePlayerItemClick('${player.id}')">
      <div class="player-avatar">${player.avatar ? `<img src="${player.avatar}" alt="头像">` : '👤'}</div>
      <div class="player-info">
        <div class="player-name">${player.name}</div>
        <div class="player-score">积分: ${player.score}</div>
      </div>
    </div>
  `).join('');

  playersPanel.innerHTML = `
    ${headerHTML}
    <div class="players-list">
      ${listHTML || '<div class="players-empty">暂无其他在线玩家</div>'}
    </div>
  `;
}

function handlePlayerItemClick(playerId) {
  const player = pageState.onlinePlayers.find(p => p.id === playerId);
  if (player && pageState.mapInitialized) {
    mapManager.setCenter([player.lng, player.lat]);
    state.emit('player:click', player);
  }
}

function handleMapClick(position) {
  console.log('地图点击位置:', position);
}

function handleLocationUpdate(position) {
  console.log('位置更新:', position);

  // 立即更新位置到数据库
  updateUserPosition(position);
}

function handlePlayerClick(player) {
  console.log('玩家点击:', player);
  showPlayerDetailCard(player);
}

function showPlayerDetailCard(player) {
  // 先移除已有的卡片
  const existingCard = document.querySelector('.player-detail-card');
  if (existingCard) existingCard.remove();

  const card = document.createElement('div');
  card.className = 'player-detail-card';
  card.innerHTML = `
    <div class="player-detail-avatar">${player.avatar ? `<img src="${player.avatar}" alt="头像">` : '👤'}</div>
    <div class="player-detail-name">${player.name}</div>
    <div class="player-detail-score">积分: ${player.score}</div>
    <button class="player-detail-close" onclick="this.closest('.player-detail-card').remove()">关闭</button>
  `;
  document.body.appendChild(card);
}

export function cleanup() {
  if (pageState.updateIntervalId) {
    clearInterval(pageState.updateIntervalId);
    pageState.updateIntervalId = null;
  }

  if (pageState.mapInitialized) {
    mapManager.stopLocationTracking();
  }

  pageState.cleanupFunctions.forEach(fn => {
    if (typeof fn === 'function') {
      try { fn(); } catch (e) {}
    }
  });
  pageState.cleanupFunctions = [];

  if (pageState.isBoxOpen && playersPanel) {
    playersPanel.classList.add('hidden');
  }

  pageState.initialized = false;
  pageState.isBoxOpen = false;
  pageState.onlinePlayers = [];

  if (pageContainer) {
    pageContainer.innerHTML = '';
  }

  console.log('主页已清理');
}

export function getStatus() {
  return {
    ...pageState,
    mapStatus: mapManager.getStatus(),
  };
}

export default {
  render,
  cleanup,
  getStatus,
};