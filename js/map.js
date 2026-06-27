/**
 * 地图模块 - Leaflet + 高德瓦片 + 坐标系转换
 * 定位：浏览器原生 Geolocation API
 * 瓦片：高德地图（免费，不需要key）
 * 坐标系：WGS84 ↔ GCJ02 转换
 */

import { state } from './state.js';
import { AMAP_CONFIG } from './config.js';

function transformLat(x, y) {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  ret += (20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0 / 3.0;
  ret += (20.0 * Math.sin(y * Math.PI) + 40.0 * Math.sin(y / 3.0 * Math.PI)) * 2.0 / 3.0;
  ret += (160.0 * Math.sin(y / 12.0 * Math.PI) + 320 * Math.sin(y * Math.PI / 30.0)) * 2.0 / 3.0;
  return ret;
}

function transformLng(x, y) {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  ret += (20.0 * Math.sin(6.0 * x * Math.PI) + 20.0 * Math.sin(2.0 * x * Math.PI)) * 2.0 / 3.0;
  ret += (20.0 * Math.sin(x * Math.PI) + 40.0 * Math.sin(x / 3.0 * Math.PI)) * 2.0 / 3.0;
  ret += (150.0 * Math.sin(x / 12.0 * Math.PI) + 300.0 * Math.sin(x / 30.0 * Math.PI)) * 2.0 / 3.0;
  return ret;
}

function outOfChina(lat, lng) {
  return !(lng > 73.66 && lng < 135.05 && lat > 3.86 && lat < 53.55);
}

export function wgs84ToGcj02(wgsLat, wgsLng) {
  const a = 6378245.0;
  const ee = 0.00669342162296594323;

  if (outOfChina(wgsLat, wgsLng)) {
    return { lat: wgsLat, lng: wgsLng };
  }

  let dLat = transformLat(wgsLng - 105.0, wgsLat - 35.0);
  let dLng = transformLng(wgsLng - 105.0, wgsLat - 35.0);

  const radLat = wgsLat / 180.0 * Math.PI;
  let magic = Math.sin(radLat);
  magic = 1 - ee * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / ((a * (1 - ee)) / (magic * sqrtMagic) * Math.PI);
  dLng = (dLng * 180.0) / (a / sqrtMagic * Math.cos(radLat) * Math.PI);

  return {
    lat: wgsLat + dLat,
    lng: wgsLng + dLng
  };
}

export function gcj02ToWgs84(gcjLat, gcjLng) {
  if (outOfChina(gcjLat, gcjLng)) {
    return { lat: gcjLat, lng: gcjLng };
  }

  let dLat = transformLat(gcjLng - 105.0, gcjLat - 35.0);
  let dLng = transformLng(gcjLng - 105.0, gcjLat - 35.0);

  const radLat = gcjLat / 180.0 * Math.PI;
  let magic = Math.sin(radLat);
  magic = 1 - 0.00669342162296594323 * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / ((6378245.0 * (1 - 0.00669342162296594323)) / (magic * sqrtMagic) * Math.PI);
  dLng = (dLng * 180.0) / (6378245.0 / sqrtMagic * Math.cos(radLat) * Math.PI);

  return {
    lat: gcjLat - dLat,
    lng: gcjLng - dLng
  };
}

export function calculateDistance(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLng = (lng2 - lng1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

class MapManager {
  constructor() {
    this.map = null;
    this.userMarker = null;
    this.userAvatar = null;
    this.playerMarkers = new Map();
    this.pointMarkers = [];
    this.circleLayers = [];
    this.poiMarkers = [];
    this.polyline = null;
    this.trackPoints = [];
    this.locationWatchId = null;
    this.initialized = false;
    this.isMapAvailable = false;
    this.currentPosition = null;
    this.eventListeners = new Map();
  }

  setUserAvatar(avatarUrl) {
    this.userAvatar = avatarUrl;
  }

  async init(containerId, options = {}) {
    try {
      if (typeof L === 'undefined') {
        console.warn('⚠️ Leaflet 未加载，正在加载...');
        await this.loadLeaflet();
      }

      const container = document.getElementById(containerId);
      if (!container) {
        throw new Error(`容器 #${containerId} 不存在`);
      }

      this.map = L.map(container, {
        center: options.center || [39.9042, 116.4074],
        zoom: options.zoom || 14,
        zoomControl: false,
        attributionControl: false,
      });

      L.tileLayer('https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}', {
        subdomains: '1234',
        attribution: '© 高德地图',
        maxZoom: 20,
      }).addTo(this.map);

      L.control.zoom({ position: 'bottomright' }).addTo(this.map);

      this.setupMapEvents();

      setTimeout(() => {
        if (this.map) {
          this.map.invalidateSize();
        }
      }, 100);

      this.initialized = true;
      this.isMapAvailable = true;
      console.log('✅ 地图初始化成功（高德瓦片）');
      state.emit('map:initialized', { success: true });

      return true;
    } catch (error) {
      console.error('❌ 地图初始化失败:', error);
      state.emit('map:error', { error, phase: 'init' });
      this.createPlaceholder(containerId);
      return false;
    }
  }

  loadLeaflet() {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.onload = () => {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
        resolve();
      };
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }

  createPlaceholder(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    container.innerHTML = `
      <div style="
        width: 100%;
        height: 100%;
        background: linear-gradient(135deg, #FFF8E7 0%, #E8E0D0 100%);
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        font-family: 'Noto Sans SC', sans-serif;
        color: #666;
      ">
        <div style="font-size: 48px; margin-bottom: 16px; opacity: 0.6;">🗺️</div>
        <div style="font-size: 16px; margin-bottom: 8px; font-weight: 500;">地图加载中...</div>
        <div style="font-size: 14px; opacity: 0.7;">请检查网络连接</div>
      </div>
    `;

    this.initialized = true;
  }

  setupMapEvents() {
    if (!this.map) return;

    this.map.on('click', (e) => {
      state.emit('map:click', { lng: e.latlng.lng, lat: e.latlng.lat });
    });

    this.map.on('moveend', () => {
      const center = this.map.getCenter();
      state.emit('map:moveend', { center: [center.lng, center.lat] });
    });

    this.map.on('zoomend', () => {
      state.emit('map:zoom', { zoom: this.map.getZoom() });
    });
  }

  getCurrentPosition() {
    return new Promise((resolve) => {
      if (!('geolocation' in navigator)) {
        console.error('浏览器不支持地理定位，使用默认位置');
        const fallbackPos = {
          lng: AMAP_CONFIG.center[0],
          lat: AMAP_CONFIG.center[1],
          accuracy: null,
          timestamp: Date.now(),
          isFallback: true,
        };
        this.currentPosition = fallbackPos;
        resolve(fallbackPos);
        return;
      }

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const pos = {
            lng: position.coords.longitude,
            lat: position.coords.latitude,
            accuracy: position.coords.accuracy,
            timestamp: position.timestamp,
            isFallback: false,
          };
          this.currentPosition = pos;
          resolve(pos);
        },
        (error) => {
          console.error('浏览器定位失败:', error);
          const errorMessages = {
            1: '定位权限被拒绝',
            2: '位置不可用',
            3: '定位超时',
          };
          console.warn(`${errorMessages[error.code] || '未知错误'}，使用默认位置`);
          const fallbackPos = {
            lng: AMAP_CONFIG.center[0],
            lat: AMAP_CONFIG.center[1],
            accuracy: null,
            timestamp: Date.now(),
            isFallback: true,
            error: errorMessages[error.code] || '定位失败',
          };
          this.currentPosition = fallbackPos;
          resolve(fallbackPos);
        },
        { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 }
      );
    });
  }

  startLocationTracking() {
    this.getCurrentPosition()
      .then((position) => {
        if (position.isFallback) {
          console.log('⚠️ 使用默认位置:', position);
        } else {
          console.log('✅ 初始位置获取成功:', position);
        }
        this.showUserPosition(position);
        state.set('userPosition', position);
        state.emit('location:update', position);
      });

    if (this.locationWatchId) {
      navigator.geolocation.clearWatch(this.locationWatchId);
    }

    if (!('geolocation' in navigator)) {
      console.log('⏭️ 浏览器不支持地理定位，跳过watchPosition');
      return;
    }

    this.locationWatchId = navigator.geolocation.watchPosition(
      (position) => {
        const pos = {
          lng: position.coords.longitude,
          lat: position.coords.latitude,
          accuracy: position.coords.accuracy,
          timestamp: position.timestamp,
          isFallback: false,
        };
        this.showUserPosition(pos);
        state.set('userPosition', pos);
        state.emit('location:update', pos);

        if (state.get('isTracking')) {
          this.addTrackPoint(pos);
        }
      },
      (error) => {
        console.error('位置更新失败:', error);
        const fallbackPos = {
          lng: AMAP_CONFIG.center[0],
          lat: AMAP_CONFIG.center[1],
          accuracy: null,
          timestamp: Date.now(),
          isFallback: true,
        };
        this.showUserPosition(fallbackPos);
        state.set('userPosition', fallbackPos);
        state.emit('location:update', fallbackPos);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 }
    );

    console.log('✅ 开始实时位置追踪');
  }

  stopLocationTracking() {
    if (this.locationWatchId) {
      navigator.geolocation.clearWatch(this.locationWatchId);
      this.locationWatchId = null;
      console.log('⏹️ 停止实时位置追踪');
    }
  }

  showUserPosition(position) {
    if (!this.isMapAvailable || !this.map) {
      console.log('占位符模式 - 用户位置:', position);
      return;
    }

    const gcj = wgs84ToGcj02(position.lat, position.lng);

    let markerHtml;
    if (this.userAvatar) {
      markerHtml = `
        <div class="user-marker-avatar">
          <img src="${this.userAvatar}" alt="头像" onerror="this.parentElement.innerHTML='<div class=user-marker-inner><i data-lucide=user></i></div>'">
        </div>
      `;
    } else {
      markerHtml = '<div class="user-marker-inner"><i data-lucide="user"></i></div>';
    }

    const icon = L.divIcon({
      className: 'custom-user-marker',
      html: markerHtml,
      iconSize: [48, 48],
      iconAnchor: [24, 24]
    });

    if (this.userMarker) {
      this.userMarker.setLatLng([gcj.lat, gcj.lng]);
      this.userMarker.setIcon(icon);
    } else {
      this.userMarker = L.marker([gcj.lat, gcj.lng], { icon }).addTo(this.map);
    }

    this.map.setView([gcj.lat, gcj.lng], this.map.getZoom());
  }

  showPlayerMarkers(players) {
    if (!this.isMapAvailable || !this.map) {
      console.log('占位符模式 - 玩家列表:', players);
      return;
    }

    this.clearPlayerMarkers();

    players.forEach((player) => {
      this.addPlayerMarker(player);
    });
  }

  addPlayerMarker(player) {
    if (!this.isMapAvailable || !this.map) return;

    const { id, lng, lat, name, avatar } = player;
    const gcj = wgs84ToGcj02(lat, lng);

    let markerContent;
    if (avatar) {
      markerContent = `
        <div class="player-marker-avatar">
          <img src="${avatar}" alt="${name}" onerror="this.parentElement.innerHTML='<div class=player-marker-icon><i data-lucide=map-pin></i></div><div class=player-marker-name>${name}</div>'">
        </div>
      `;
    } else {
      markerContent = `
        <div class="player-marker-icon">
          <i data-lucide="map-pin"></i>
        </div>
        <div class="player-marker-name">${name}</div>
      `;
    }

    const icon = L.divIcon({
      className: 'custom-player-marker',
      html: markerContent,
      iconSize: [40, 56],
      iconAnchor: [20, 56],
    });

    const marker = L.marker([gcj.lat, gcj.lng], { icon }).addTo(this.map);
    marker.on('click', () => state.emit('player:click', player));
    this.playerMarkers.set(id, marker);
  }

  clearPlayerMarkers() {
    this.playerMarkers.forEach((marker) => {
      if (this.map) this.map.removeLayer(marker);
    });
    this.playerMarkers.clear();
  }

  addPointMarkers(points) {
    if (!this.isMapAvailable || !this.map) return;

    this.pointMarkers.forEach(m => this.map.removeLayer(m));
    this.pointMarkers = [];

    this.circleLayers.forEach(c => this.map.removeLayer(c));
    this.circleLayers = [];

    points.forEach(point => {
      const isNearby = this.isNearby(point);
      const gcj = wgs84ToGcj02(point.latitude, point.longitude);

      const iconColor = isNearby ? '#4CAF50' : '#FF5722';
      const icon = L.divIcon({
        className: 'custom-point-marker',
        html: `<div class="point-marker-inner ${isNearby ? 'nearby' : ''}" style="background:${iconColor}">
                <i data-lucide="map-pin"></i>
              </div>`,
        iconSize: [36, 36],
        iconAnchor: [18, 18]
      });

      const marker = L.marker([gcj.lat, gcj.lng], { icon }).addTo(this.map);

      marker.on('click', () => {
        state.emit('point:click', point);
      });

      this.pointMarkers.push(marker);

      const circle = L.circle([gcj.lat, gcj.lng], {
        radius: point.radius_meters,
        color: isNearby ? '#4CAF50' : '#FF5722',
        fillColor: isNearby ? 'rgba(76, 175, 80, 0.1)' : 'rgba(255, 87, 34, 0.1)',
        fillOpacity: 0.1,
        weight: 2,
        dashArray: '5, 5'
      }).addTo(this.map);

      this.circleLayers.push(circle);
    });
  }

  isNearby(point) {
    if (!this.currentPosition) return false;

    const distance = calculateDistance(
      this.currentPosition.lat,
      this.currentPosition.lng,
      point.latitude,
      point.longitude
    );

    return distance <= (point.radius_meters || 50);
  }

  clearPointMarkers() {
    this.pointMarkers.forEach(m => {
      if (this.map) this.map.removeLayer(m);
    });
    this.pointMarkers = [];

    this.circleLayers.forEach(c => {
      if (this.map) this.map.removeLayer(c);
    });
    this.circleLayers = [];
  }

  async fetchPOIs() {
    if (!this.isMapAvailable || !this.map) return;

    this.poiMarkers.forEach(m => this.map.removeLayer(m));
    this.poiMarkers = [];

    const bounds = this.map.getBounds();
    const southWest = bounds.getSouthWest();
    const northEast = bounds.getNorthEast();

    const swWgs = gcj02ToWgs84(southWest.lat, southWest.lng);
    const neWgs = gcj02ToWgs84(northEast.lat, northEast.lng);

    const overpassUrl = 'https://overpass-api.de/api/interpreter';
    const query = `
      [out:json][timeout:10];
      (
        node["amenity"]([${swWgs.lat},${swWgs.lng}],[${neWgs.lat},${neWgs.lng}]);
        node["tourism"]([${swWgs.lat},${swWgs.lng}],[${neWgs.lat},${neWgs.lng}]);
        node["historic"]([${swWgs.lat},${swWgs.lng}],[${neWgs.lat},${neWgs.lng}]);
        node["leisure"]([${swWgs.lat},${swWgs.lng}],[${neWgs.lat},${neWgs.lng}]);
        node["natural"="peak"]([${swWgs.lat},${swWgs.lng}],[${neWgs.lat},${neWgs.lng}]);
        node["name"]([${swWgs.lat},${swWgs.lng}],[${neWgs.lat},${neWgs.lng}])["place"];
      );
      out center;
    `;

    try {
      const response = await fetch(overpassUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: query
      });

      if (!response.ok) return;

      const data = await response.json();

      data.elements.forEach(element => {
        if (element.type === 'node' && element.tags && element.tags.name) {
          const iconType = this.getPOIIconType(element.tags);
          const gcj = wgs84ToGcj02(element.lat, element.lon);
          const icon = L.divIcon({
            className: 'poi-marker',
            html: `<div class="poi-marker-inner ${iconType}">
                <i data-lucide="${this.getPOIIconName(element.tags)}"></i>
              </div>`,
            iconSize: [28, 28],
            iconAnchor: [14, 14]
          });

          const marker = L.marker([gcj.lat, gcj.lng], { icon })
            .addTo(this.map)
            .bindPopup(`<b>${element.tags.name}</b>`);

          this.poiMarkers.push(marker);
        }
      });
    } catch (e) {
      console.warn('获取POI失败:', e);
    }
  }

  getPOIIconType(tags) {
    if (tags.amenity === 'restaurant' || tags.amenity === 'cafe') return 'poi-food';
    if (tags.amenity === 'shop') return 'poi-shop';
    if (tags.tourism === 'attraction' || tags.tourism === 'museum') return 'poi-tourism';
    if (tags.historic) return 'poi-historic';
    if (tags.leisure === 'park') return 'poi-park';
    if (tags.natural === 'peak') return 'poi-peak';
    if (tags.place === 'city' || tags.place === 'town') return 'poi-city';
    return 'poi-default';
  }

  getPOIIconName(tags) {
    if (tags.amenity === 'restaurant' || tags.amenity === 'cafe') return 'utensils';
    if (tags.amenity === 'shop') return 'shopping-bag';
    if (tags.tourism === 'attraction') return 'camera';
    if (tags.tourism === 'museum') return 'landmark';
    if (tags.historic) return 'castle';
    if (tags.leisure === 'park') return 'trees';
    if (tags.natural === 'peak') return 'mountain';
    if (tags.place === 'city' || tags.place === 'town') return 'map-pin';
    return 'info';
  }

  startTrackRecording() {
    this.trackPoints = [];
    state.set('isTracking', true);
    console.log('✅ 开始轨迹记录');
  }

  stopTrackRecording() {
    state.set('isTracking', false);
    console.log('⏹️ 停止轨迹记录');
    return this.trackPoints;
  }

  addTrackPoint(position) {
    const gcj = wgs84ToGcj02(position.lat, position.lng);
    const point = { ...position, lat: gcj.lat, lng: gcj.lng, timestamp: Date.now() };
    this.trackPoints.push(point);
    this.updatePolyline();
    state.emit('track:point', point);
  }

  updatePolyline() {
    if (!this.isMapAvailable || !this.map || this.trackPoints.length < 2) return;

    const path = this.trackPoints.map((p) => [p.lat, p.lng]);

    if (!this.polyline) {
      this.polyline = L.polyline(path, {
        color: '#FF9800',
        weight: 6,
        opacity: 0.8,
        lineCap: 'round',
        lineJoin: 'round',
      }).addTo(this.map);
    } else {
      this.polyline.setLatLngs(path);
    }
  }

  showTrack(trackData, options = {}) {
    if (!this.isMapAvailable || !this.map) {
      console.log('占位符模式 - 轨迹数据:', trackData);
      return;
    }

    this.clearTrack();

    const path = trackData.map((p) => {
      const gcj = wgs84ToGcj02(p.lat, p.lng);
      return [gcj.lat, gcj.lng];
    });

    this.polyline = L.polyline(path, {
      color: options.strokeColor || '#4CAF50',
      weight: options.strokeWeight || 6,
      opacity: options.strokeOpacity || 0.8,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(this.map);

    this.map.fitBounds(this.polyline.getBounds());
    console.log(`✅ 显示轨迹：${trackData.length} 个点`);
  }

  clearTrack() {
    if (this.polyline && this.map) {
      this.map.removeLayer(this.polyline);
      this.polyline = null;
    }
    this.trackPoints = [];
  }

  setCenter(center, animate = true) {
    if (!this.isMapAvailable || !this.map) return;
    const gcj = wgs84ToGcj02(center[1], center[0]);
    this.map.setView([gcj.lat, gcj.lng], this.map.getZoom(), { animate });
  }

  setZoom(zoom) {
    if (!this.isMapAvailable || !this.map) return;
    this.map.setZoom(zoom);
  }

  getBounds() {
    if (!this.isMapAvailable || !this.map) return null;
    const bounds = this.map.getBounds();
    return {
      southwest: [bounds.getSouthWest().lng, bounds.getSouthWest().lat],
      northeast: [bounds.getNorthEast().lng, bounds.getNorthEast().lat],
    };
  }

  on(event, callback) {
    if (this.eventListeners.has(event)) {
      this.eventListeners.get(event).push(callback);
    } else {
      this.eventListeners.set(event, [callback]);
    }
    state.subscribe(`map:${event}`, callback);
  }

  off(event, callback) {
    if (callback) {
      const listeners = this.eventListeners.get(event);
      if (listeners) {
        const index = listeners.indexOf(callback);
        if (index > -1) listeners.splice(index, 1);
      }
      state.unsubscribe(`map:${event}`, callback);
    } else {
      this.eventListeners.delete(event);
      state.unsubscribe(`map:${event}`);
    }
  }

  destroy() {
    this.stopLocationTracking();
    this.clearPlayerMarkers();
    this.clearPointMarkers();
    this.clearTrack();
    this.poiMarkers.forEach(m => {
      if (this.map) this.map.removeLayer(m);
    });
    this.poiMarkers = [];
    if (this.userMarker && this.map) {
      this.map.removeLayer(this.userMarker);
      this.userMarker = null;
    }
    if (this.map) {
      this.map.remove();
      this.map = null;
    }
    this.eventListeners.clear();
    this.initialized = false;
    this.isMapAvailable = false;
    console.log('🗑️ 地图实例已销毁');
  }

  getStatus() {
    return {
      initialized: this.initialized,
      isMapAvailable: this.isMapAvailable,
      hasUserMarker: !!this.userMarker,
      playerMarkerCount: this.playerMarkers.size,
      pointMarkerCount: this.pointMarkers.length,
      poiMarkerCount: this.poiMarkers.length,
      trackPointCount: this.trackPoints.length,
      isTracking: state.get('isTracking') || false,
      currentPosition: this.currentPosition,
    };
  }
}

const mapManager = new MapManager();

export default mapManager;
export { MapManager };