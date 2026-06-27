/**
 * 轨迹记录页面
 * 功能:轨迹列表展示、开始记录新轨迹、地图显示轨迹、轨迹详情查看、轨迹删除
 */

import mapManager from '../map.js';
import { state } from '../state.js';
import { tracksAPI } from '../api.js';
import { Card, createCard } from '../components/card.js';
import { Button, createButton, createButtonGroup } from '../components/button.js';
import { Modal, showModal, showConfirm, showAlert } from '../components/modal.js';
import { formatDate, formatRelativeTime, formatNumber, debounce, throttle } from '../utils/helpers.js';
import { getCurrentUser } from '../auth.js';

/**
 * 页面状态
 */
let pageState = {
  initialized: false,
  mapInitialized: false,
  isRecording: false,
  tracks: [],
  currentTrack: null,
  selectedTrack: null,
  cleanupFunctions: [],
  updateIntervalId: null,
};

/**
 * 页面容器引用
 */
let pageContainer = null;
let mapContainer = null;
let tracksListContainer = null;
let controlsContainer = null;

/**
 * 渲染轨迹页面
 * @param {HTMLElement} container - 页面容器
 */
export function render(container) {
  pageContainer = container;

  // 创建页面结构
  const pageHTML = `
    <div class="page tracks-page">
      <!-- 页面标题 -->
      <div class="page-title" style="
        padding: var(--spacing-lg, 20px);
        text-align: center;
        font-family: var(--font-family-handwrite, 'Comic Sans MS');
        font-size: var(--font-size-xl, 24px);
        color: var(--color-text, #333);
      ">
        <span style="font-size: 32px;">📍</span>
        <span>我的轨迹</span>
      </div>

      <!-- 地图容器 -->
      <div id="tracks-map-container" class="map-container" style="
        width: 100%;
        height: 300px;
        background: var(--color-bg, #FFF8E7);
        border: 2px solid var(--color-border-handdrawn, #5a5a5a);
        border-radius: var(--radius-lg, 16px);
        margin-bottom: var(--spacing-lg, 20px);
      "></div>

      <!-- 控制按钮 -->
      <div id="tracks-controls" class="tracks-controls"></div>

      <!-- 轨迹列表 -->
      <div id="tracks-list-container" class="tracks-list"></div>

      <!-- 手绘装饰元素 -->
      <div class="handdrawn-decorations">
        <div class="decoration-circle" style="top: 15%; right: 8%;"></div>
        <div class="decoration-arrow" style="bottom: 20%; left: 5%;">↗</div>
      </div>
    </div>
  `;

  container.innerHTML = pageHTML;

  // 获取子容器引用
  mapContainer = container.querySelector('#tracks-map-container');
  controlsContainer = container.querySelector('#tracks-controls');
  tracksListContainer = container.querySelector('#tracks-list-container');

  // 初始化组件
  initMap();
  initControls();
  loadTracks();
  initEventListeners();

  pageState.initialized = true;
  console.log('轨迹页面渲染完成');
}

/**
 * 初始化地图
 */
async function initMap() {
  if (!mapContainer) return;

  try {
    const success = await mapManager.init('tracks-map-container', {
      zoom: 15,
    });

    pageState.mapInitialized = success;

    if (success) {
      console.log('轨迹页面地图初始化成功');
    } else {
      showMapPlaceholder();
    }
  } catch (error) {
    console.error('地图初始化失败:', error);
    showMapPlaceholder();
  }
}

/**
 * 显示地图占位符
 */
function showMapPlaceholder() {
  if (mapContainer) {
    mapContainer.innerHTML = `
      <div style="
        width: 100%;
        height: 100%;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        font-family: var(--font-family-handwrite, 'Comic Sans MS');
      ">
        <div style="font-size: 48px;">🗺️</div>
        <div style="font-size: 18px; color: var(--color-text, #333); margin-top: 16px;">地图加载中...</div>
      </div>
    `;
  }
}

/**
 * 初始化控制按钮
 */
function initControls() {
  if (!controlsContainer) return;

  controlsContainer.style.cssText = `
    display: flex;
    justify-content: center;
    gap: var(--spacing-md, 16px);
    padding: var(--spacing-md, 16px);
    margin-bottom: var(--spacing-lg, 20px);
  `;

  const buttons = [
    {
      text: pageState.isRecording ? '停止记录' : '开始记录',
      type: pageState.isRecording ? 'secondary' : 'primary',
      size: 'lg',
      icon: pageState.isRecording
        ? '<svg width="24" height="24" viewBox="0 0 24 24"><path fill="currentColor" d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>'
        : '<svg width="24" height="24" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm0 18c-4.4 0-8-3.6-8-8s3.6-8 8-8 8 3.6 8 8-3.6 8-8 8z"/></svg>',
      onClick: handleToggleRecording,
      className: 'btn-toggle-recording',
    },
  ];

  createButtonGroup(buttons, controlsContainer);
}

/**
 * 加载轨迹列表
 */
async function loadTracks() {
  try {
    const currentUser = getCurrentUser();
    if (!currentUser) {
      console.warn('用户未登录,无法加载轨迹');
      showEmptyState();
      return;
    }

    const { data, error } = await tracksAPI.getByUserId(currentUser.id, 20);
    if (error) throw error;

    const tracks = (data || []).map(item => ({
      id: item.id,
      name: item.name,
      description: item.description,
      distance: item.distance,
      duration: item.duration,
      points: item.points || [],
      startTime: new Date(item.start_time),
      endTime: new Date(item.end_time),
      createdAt: new Date(item.created_at),
    }));

    pageState.tracks = tracks;
    renderTracksList(tracks);
  } catch (error) {
    console.error('加载轨迹失败:', error);
    showEmptyState();
  }
}

/**
 * 渲染轨迹列表
 */
function renderTracksList(tracks) {
  if (!tracksListContainer) return;

  if (tracks.length === 0) {
    showEmptyState();
    return;
  }

  tracksListContainer.innerHTML = '';

  tracks.forEach((track, index) => {
    const card = createTrackCard(track, index);
    card.appendTo(tracksListContainer);
  });
}

/**
 * 创建轨迹卡片
 */
function createTrackCard(track, index) {
  const durationMinutes = Math.floor(track.duration / 60);
  const avgSpeed = (track.distance / (track.duration / 3600)).toFixed(1);

  const card = createCard({
    title: `
      <div style="display: flex; align-items: center; gap: 8px;">
        <span style="font-size: 24px;">🛤️</span>
        <span style="font-family: var(--font-family-handwrite);">${track.name}</span>
      </div>
    `,
    content: `
      <div style="padding: var(--spacing-md);">
        <!-- 描述 -->
        <div style="
          font-size: var(--font-size-sm, 14px);
          color: var(--color-text-muted, #888);
          margin-bottom: var(--spacing-md, 16px);
        ">${track.description || '暂无描述'}</div>

        <!-- 统计数据 -->
        <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;">
          <div style="text-align: center;">
            <div style="font-size: 12px; color: var(--color-text-muted);">距离</div>
            <div style="font-family: var(--font-family-handwrite); font-size: 18px; color: var(--color-primary);">
              ${formatNumber(track.distance)}km
            </div>
          </div>
          <div style="text-align: center;">
            <div style="font-size: 12px; color: var(--color-text-muted);">时长</div>
            <div style="font-family: var(--font-family-handwrite); font-size: 18px; color: var(--color-secondary);">
              ${durationMinutes}min
            </div>
          </div>
          <div style="text-align: center;">
            <div style="font-size: 12px; color: var(--color-text-muted);">平均速度</div>
            <div style="font-family: var(--font-family-handwrite); font-size: 18px; color: var(--color-accent);">
              ${avgSpeed}km/h
            </div>
          </div>
        </div>

        <!-- 时间信息 -->
        <div style="
          margin-top: var(--spacing-md, 16px);
          padding-top: var(--spacing-sm, 8px);
          border-top: 1px dashed var(--color-border, #ddd);
          font-size: 12px;
          color: var(--color-text-muted);
        ">
          <span>${formatRelativeTime(track.createdAt)}</span>
          <span style="margin-left: 8px;">${formatDate(track.startTime, 'HH:mm')}-${formatDate(track.endTime, 'HH:mm')}</span>
        </div>
      </div>
    `,
    footer: `
      <div style="display: flex; gap: var(--spacing-sm, 8px);">
        <button class="btn-view-track" data-track-id="${track.id}" style="
          padding: var(--spacing-sm, 8px) var(--spacing-md, 16px);
          background: var(--color-primary, #FFB84D);
          color: white;
          border: none;
          border-radius: var(--radius-sm, 8px);
          cursor: pointer;
          font-family: var(--font-family-handwrite);
        ">查看详情</button>
        <button class="btn-edit-track" data-track-id="${track.id}" style="
          padding: var(--spacing-sm, 8px) var(--spacing-md, 16px);
          background: var(--color-secondary, #FF9800);
          color: white;
          border: none;
          border-radius: var(--radius-sm, 8px);
          cursor: pointer;
          font-family: var(--font-family-handwrite);
        ">编辑</button>
        <button class="btn-delete-track" data-track-id="${track.id}" style="
          padding: var(--spacing-sm, 8px) var(--spacing-md, 16px);
          background: var(--color-error, #f44336);
          color: white;
          border: none;
          border-radius: var(--radius-sm, 8px);
          cursor: pointer;
          font-family: var(--font-family-handwrite);
        ">删除</button>
      </div>
    `,
    compact: false,
    hoverable: true,
    data: track,
    onClick: (e) => {
      // 如果点击的不是按钮,显示轨迹详情
      if (!e.target.closest('button')) {
        showTrackDetail(track);
      }
    },
  });

  // 手绘风格倾斜效果
  card.addClass('handdrawn-tilt');
  card.setStyle({
    marginBottom: 'var(--spacing-md, 16px)',
    transform: `rotate(${(index % 2 === 0 ? -1 : 1) * 1.5}deg)`,
  });

  // 绑定按钮事件
  const cardElement = card.getElement();
  const viewBtn = cardElement.querySelector('.btn-view-track');
  const editBtn = cardElement.querySelector('.btn-edit-track');
  const deleteBtn = cardElement.querySelector('.btn-delete-track');

  if (viewBtn) {
    viewBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      showTrackDetail(track);
    });
  }

  if (editBtn) {
    editBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      editTrack(track);
    });
  }

  if (deleteBtn) {
    deleteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteTrack(track);
    });
  }

  return card;
}

/**
 * 显示空状态
 */
function showEmptyState() {
  if (!tracksListContainer) return;

  const emptyCard = createCard({
    title: '',
    content: `
      <div style="
        text-align: center;
        padding: var(--spacing-xl, 40px) var(--spacing-lg, 20px);
      ">
        <div style="font-size: 48px; margin-bottom: var(--spacing-md, 16px);">📭</div>
        <div style="
          font-family: var(--font-family-handwrite, 'Comic Sans MS');
          font-size: var(--font-size-lg, 18px);
          color: var(--color-text-muted, #888);
          margin-bottom: var(--spacing-sm, 8px);
        ">暂无轨迹记录</div>
        <div style="
          font-size: var(--font-size-sm, 14px);
          color: var(--color-text-light, #aaa);
        ">点击"开始记录"按钮,记录你的第一条轨迹吧!</div>
      </div>
    `,
    compact: true,
    hoverable: false,
  });

  emptyCard.appendTo(tracksListContainer);
}

/**
 * 处理开始/停止记录
 */
async function handleToggleRecording() {
  if (pageState.isRecording) {
    stopRecording();
  } else {
    startRecording();
  }

  // 更新按钮状态
  updateRecordingButton();
}

/**
 * 开始记录轨迹
 */
function startRecording() {
  pageState.isRecording = true;

  // 开始地图轨迹记录
  if (pageState.mapInitialized) {
    mapManager.startTrackRecording();
    mapManager.startLocationTracking();
  }

  // 创建当前轨迹对象
  pageState.currentTrack = {
    id: `track_${Date.now()}`,
    name: '新轨迹',
    description: '',
    distance: 0,
    duration: 0,
    points: [],
    startTime: new Date(),
    endTime: null,
    createdAt: new Date(),
  };

  // 监听轨迹点更新
  const unsubscribe = state.subscribe('track:point', (point) => {
    if (pageState.currentTrack && pageState.isRecording) {
      pageState.currentTrack.points.push(point);
      calculateTrackStats();
    }
  });

  pageState.cleanupFunctions.push(unsubscribe);

  // 显示提示
  showAlert('开始记录', '轨迹记录已开始,请开始移动以记录轨迹点', () => {
    console.log('用户已知晓开始记录');
  });

  console.log('开始轨迹记录');
}

/**
 * 停止记录轨迹
 */
function stopRecording() {
  pageState.isRecording = false;

  // 停止地图轨迹记录
  if (pageState.mapInitialized) {
    const trackPoints = mapManager.stopTrackRecording();
    mapManager.stopLocationTracking();

    if (pageState.currentTrack) {
      pageState.currentTrack.points = trackPoints || pageState.currentTrack.points;
      pageState.currentTrack.endTime = new Date();
      pageState.currentTrack.duration = (pageState.currentTrack.endTime - pageState.currentTrack.startTime) / 1000;
    }
  }

  // 如果有轨迹点,保存轨迹
  if (pageState.currentTrack && pageState.currentTrack.points.length > 0) {
    saveCurrentTrack();
  } else {
    showAlert('提示', '轨迹点数量不足,未保存轨迹', () => {
      pageState.currentTrack = null;
    });
  }

  console.log('停止轨迹记录');
}

/**
 * 计算轨迹统计数据
 */
function calculateTrackStats() {
  if (!pageState.currentTrack) return;

  const points = pageState.currentTrack.points;
  if (points.length < 2) return;

  // 计算总距离(简化计算)
  let totalDistance = 0;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const distance = calculateDistance(prev.lng, prev.lat, curr.lng, curr.lat);
    totalDistance += distance;
  }

  pageState.currentTrack.distance = totalDistance;
  pageState.currentTrack.duration = (Date.now() - pageState.currentTrack.startTime.getTime()) / 1000;
}

/**
 * 计算两点之间的距离(km)
 */
function calculateDistance(lng1, lat1, lng2, lat2) {
  const R = 6371; // 地球半径(km)
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * 保存当前轨迹
 */
async function saveCurrentTrack() {
  try {
    const currentUser = getCurrentUser();
    if (!currentUser) {
      showAlert('错误', '用户未登录,无法保存轨迹');
      return;
    }

    // 询问轨迹名称和描述
    showEditTrackModal(pageState.currentTrack, true);
  } catch (error) {
    console.error('保存轨迹失败:', error);
    showAlert('错误', '保存轨迹失败,请重试');
  }
}

/**
 * 显示轨迹详情
 */
function showTrackDetail(track) {
  pageState.selectedTrack = track;

  const durationMinutes = Math.floor(track.duration / 60);
  const avgSpeed = (track.distance / (track.duration / 3600)).toFixed(1);

  const modal = showModal({
    title: `🛤️ ${track.name}`,
    content: `
      <div style="padding: var(--spacing-lg, 20px);">
        <!-- 描述 -->
        <div style="
          font-size: var(--font-size-md, 16px);
          color: var(--color-text-light, #666);
          margin-bottom: var(--spacing-lg, 20px);
        ">${track.description || '暂无描述'}</div>

        <!-- 统计数据 -->
        <div style="
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: var(--spacing-md, 16px);
          margin-bottom: var(--spacing-lg, 20px);
        ">
          <div style="
            padding: var(--spacing-md, 16px);
            background: var(--color-bg, #FFF8E7);
            border-radius: var(--radius-md, 12px);
            text-align: center;
          ">
            <div style="font-size: 14px; color: var(--color-text-muted);">总距离</div>
            <div style="font-family: var(--font-family-handwrite); font-size: 24px; color: var(--color-primary); margin-top: 8px;">
              ${formatNumber(track.distance)} km
            </div>
          </div>
          <div style="
            padding: var(--spacing-md, 16px);
            background: var(--color-bg, #FFF8E7);
            border-radius: var(--radius-md, 12px);
            text-align: center;
          ">
            <div style="font-size: 14px; color: var(--color-text-muted);">总时长</div>
            <div style="font-family: var(--font-family-handwrite); font-size: 24px; color: var(--color-secondary); margin-top: 8px;">
              ${durationMinutes} min
            </div>
          </div>
        </div>

        <!-- 时间信息 -->
        <div style="
          padding: var(--spacing-md, 16px);
          background: var(--color-bg-card, #fff);
          border-radius: var(--radius-md, 12px);
          border: 2px solid var(--color-border, #ddd);
        ">
          <div style="font-size: 14px; color: var(--color-text-muted); margin-bottom: 8px;">时间信息</div>
          <div style="font-size: 16px; color: var(--color-text);">
            开始: ${formatDate(track.startTime, 'YYYY-MM-DD HH:mm')}
          </div>
          <div style="font-size: 16px; color: var(--color-text); margin-top: 8px;">
            结束: ${formatDate(track.endTime, 'YYYY-MM-DD HH:mm')}
          </div>
        </div>

        <!-- 轨迹点数量 -->
        <div style="
          margin-top: var(--spacing-md, 16px);
          font-size: 14px;
          color: var(--color-text-muted);
        ">轨迹点数量: ${track.points.length}</div>
      </div>
    `,
    size: 'lg',
    footer: `
      <button onclick="window.showTrackOnMap('${track.id}')" style="
        padding: var(--spacing-md, 16px) var(--spacing-lg, 20px);
        background: var(--color-primary, #FFB84D);
        color: white;
        border: none;
        border-radius: var(--radius-md, 12px);
        cursor: pointer;
        font-family: var(--font-family-handwrite);
        width: 100%;
      ">在地图上显示轨迹</button>
    `,
  });

  // 临时全局函数用于显示轨迹
  window.showTrackOnMap = (trackId) => {
    const selectedTrack = pageState.tracks.find(t => t.id === trackId);
    if (selectedTrack && pageState.mapInitialized) {
      mapManager.showTrack(selectedTrack.points, {
        strokeColor: '#4CAF50',
        animate: true,
      });
      modal.close();
    }
  };

  pageState.cleanupFunctions.push(() => {
    delete window.showTrackOnMap;
  });
}

/**
 * 编辑轨迹
 */
function editTrack(track) {
  showEditTrackModal(track, false);
}

/**
 * 显示编辑轨迹模态框
 */
function showEditTrackModal(track, isNewTrack) {
  const modal = showModal({
    title: isNewTrack ? '✏️ 新轨迹信息' : '✏️ 编辑轨迹',
    content: `
      <div style="padding: var(--spacing-lg, 20px);">
        <div style="margin-bottom: var(--spacing-md, 16px);">
          <label style="
            display: block;
            font-family: var(--font-family-handwrite);
            font-size: var(--font-size-md, 16px);
            color: var(--color-text);
            margin-bottom: var(--spacing-sm, 8px);
          ">轨迹名称</label>
          <input type="text" id="track-name-input" value="${track.name}" style="
            width: 100%;
            padding: var(--spacing-md, 16px);
            border: 2px solid var(--color-border, #ddd);
            border-radius: var(--radius-md, 12px);
            font-family: var(--font-family-handwrite);
            font-size: var(--font-size-md, 16px);
          " placeholder="请输入轨迹名称">
        </div>

        <div style="margin-bottom: var(--spacing-md, 16px);">
          <label style="
            display: block;
            font-family: var(--font-family-handwrite);
            font-size: var(--font-size-md, 16px);
            color: var(--color-text);
            margin-bottom: var(--spacing-sm, 8px);
          ">轨迹描述</label>
          <textarea id="track-description-input" style="
            width: 100%;
            padding: var(--spacing-md, 16px);
            border: 2px solid var(--color-border, #ddd);
            border-radius: var(--radius-md, 12px);
            font-family: var(--font-family-handwrite);
            font-size: var(--font-size-md, 16px);
            resize: vertical;
            min-height: 100px;
          " placeholder="请输入轨迹描述">${track.description || ''}</textarea>
        </div>

        <!-- 统计信息(如果已有) -->
        ${!isNewTrack ? `
          <div style="
            padding: var(--spacing-md, 16px);
            background: var(--color-bg, #FFF8E7);
            border-radius: var(--radius-md, 12px);
            margin-top: var(--spacing-md, 16px);
          ">
            <div style="font-size: 14px; color: var(--color-text-muted);">
              统计信息(不可修改):
            </div>
            <div style="font-size: 16px; color: var(--color-text); margin-top: 8px;">
              距离: ${formatNumber(track.distance)} km | 时长: ${Math.floor(track.duration / 60)} min
            </div>
          </div>
        ` : ''}
      </div>
    `,
    size: 'md',
    onConfirm: async () => {
      const nameInput = document.getElementById('track-name-input');
      const descInput = document.getElementById('track-description-input');

      const name = nameInput?.value?.trim() || '未命名轨迹';
      const description = descInput?.value?.trim() || '';

      track.name = name;
      track.description = description;

      if (isNewTrack) {
        // 保存新轨迹
        await saveTrackToDatabase(track);
        pageState.tracks.push(track);
        renderTracksList(pageState.tracks);
        showAlert('成功', '轨迹已保存!', () => {
          console.log('轨迹保存成功');
        });
      } else {
        // 更新现有轨迹
        await updateTrackInDatabase(track);
        renderTracksList(pageState.tracks);
        showAlert('成功', '轨迹已更新!', () => {
          console.log('轨迹更新成功');
        });
      }

      pageState.currentTrack = null;
    },
    onCancel: () => {
      if (isNewTrack) {
        pageState.currentTrack = null;
      }
    },
  });
}

/**
 * 删除轨迹
 */
function deleteTrack(track) {
  showConfirm(
    '删除轨迹',
    `确定要删除轨迹"${track.name}"吗?此操作无法撤销。`,
    async () => {
      try {
        // 从数据库删除
        await deleteTrackFromDatabase(track.id);

        // 从本地列表移除
        const index = pageState.tracks.findIndex(t => t.id === track.id);
        if (index > -1) {
          pageState.tracks.splice(index, 1);
        }

        // 更新显示
        renderTracksList(pageState.tracks);

        showAlert('成功', '轨迹已删除', () => {
          console.log('轨迹删除成功');
        });
      } catch (error) {
        console.error('删除轨迹失败:', error);
        showAlert('错误', '删除失败,请重试');
      }
    },
    () => {
      console.log('取消删除');
    }
  );
}

/**
 * 保存轨迹到数据库
 */
async function saveTrackToDatabase(track) {
  try {
    const currentUser = getCurrentUser();
    if (!currentUser) return;

    // 模拟保存(实际应使用API)
    console.log('保存轨迹到数据库:', track);

    // 实际API调用:
    // const result = await api.insert(TABLES.TRACKS, {
    //   user_id: currentUser.id,
    //   name: track.name,
    //   description: track.description,
    //   distance: track.distance,
    //   duration: track.duration,
    //   points: JSON.stringify(track.points),
    //   start_time: track.startTime.toISOString(),
    //   end_time: track.endTime.toISOString(),
    // });
  } catch (error) {
    console.error('保存轨迹失败:', error);
    throw error;
  }
}

/**
 * 更新轨迹到数据库
 */
async function updateTrackInDatabase(track) {
  try {
    console.log('更新轨迹到数据库:', track);

    // 实际API调用:
    // await api.update(TABLES.TRACKS, track.id, {
    //   name: track.name,
    //   description: track.description,
    // });
  } catch (error) {
    console.error('更新轨迹失败:', error);
    throw error;
  }
}

/**
 * 从数据库删除轨迹
 */
async function deleteTrackFromDatabase(trackId) {
  try {
    console.log('从数据库删除轨迹:', trackId);

    // 实际API调用:
    // await api.delete(TABLES.TRACKS, trackId);
  } catch (error) {
    console.error('删除轨迹失败:', error);
    throw error;
  }
}

/**
 * 更新记录按钮状态
 */
function updateRecordingButton() {
  const toggleBtn = controlsContainer?.querySelector('.btn-toggle-recording');
  if (!toggleBtn) return;

  const btnElement = toggleBtn.querySelector('.btn');
  if (btnElement) {
    const textElement = btnElement.querySelector('.btn-text');
    if (textElement) {
      textElement.textContent = pageState.isRecording ? '停止记录' : '开始记录';
    }

    const iconElement = btnElement.querySelector('.btn-icon');
    if (iconElement) {
      iconElement.innerHTML = pageState.isRecording
        ? '<svg width="24" height="24" viewBox="0 0 24 24"><path fill="currentColor" d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>'
        : '<svg width="24" height="24" viewBox="0 0 24 24"><path fill="currentColor" d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm0 18c-4.4 0-8-3.6-8-8s3.6-8 8-8 8 3.6 8 8-3.6 8-8 8z"/></svg>';
    }

    // 更新按钮类型样式
    if (pageState.isRecording) {
      btnElement.classList.remove('btn-primary');
      btnElement.classList.add('btn-secondary');
    } else {
      btnElement.classList.remove('btn-secondary');
      btnElement.classList.add('btn-primary');
    }
  }
}

/**
 * 初始化事件监听
 */
function initEventListeners() {
  // 监听页面可见性变化
  const visibilityHandler = () => {
    if (document.hidden && pageState.isRecording) {
      // 页面隐藏时,暂停记录(可选)
      console.log('页面隐藏,轨迹记录继续(后台)');
    }
  };

  document.addEventListener('visibilitychange', visibilityHandler);
  pageState.cleanupFunctions.push(() => {
    document.removeEventListener('visibilitychange', visibilityHandler);
  });
}

/**
 * 清理页面
 */
export function cleanup() {
  // 停止记录
  if (pageState.isRecording) {
    stopRecording();
  }

  // 停止地图追踪
  if (pageState.mapInitialized) {
    mapManager.stopLocationTracking();
    mapManager.clearTrack();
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
  pageState.isRecording = false;
  pageState.tracks = [];
  pageState.currentTrack = null;
  pageState.selectedTrack = null;

  // 清空容器
  if (pageContainer) {
    pageContainer.innerHTML = '';
  }

  console.log('轨迹页面已清理');
}

/**
 * 获取页面状态
 */
export function getStatus() {
  return {
    ...pageState,
    trackCount: pageState.tracks.length,
  };
}

// 默认导出
export default {
  render,
  cleanup,
  getStatus,
};