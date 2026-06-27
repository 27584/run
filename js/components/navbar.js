/**
 * 导航栏组件
 * 初始化底部导航栏,处理页面切换,当前页面高亮,图标动画效果
 */

import { state } from '../state.js';
import { navigate } from '../router.js';

/**
 * 导航栏类
 */
export class Navbar {
  /**
   * 构造函数
   * @param {Object} options - 配置选项
   * @param {HTMLElement|string} options.container - 导航栏容器
   * @param {Array} options.pages - 页面配置数组
   * @param {Function} options.onPageChange - 页面切换回调
   * @param {boolean} options.autoInit - 是否自动初始化
   */
  constructor(options = {}) {
    this.options = {
      container: '#navbar',
      pages: [
        { id: 'home', icon: 'home.svg', label: '主页' },
        { id: 'running', icon: 'running.svg', label: '跑步' },
        { id: 'tracks', icon: 'tracks.svg', label: '轨迹' },
        { id: 'leaderboard', icon: 'leaderboard.svg', label: '排行' },
        { id: 'profile', icon: 'profile.svg', label: '我的' },
      ],
      onPageChange: null,
      autoInit: true,
      ...options,
    };

    this.element = null;
    this.items = [];
    this.currentPage = null;
    this.isInitialized = false;

    if (this.options.autoInit) {
      this.init();
    }
  }

  /**
   * 初始化导航栏
   */
  init() {
    // 获取导航栏容器
    this.element = typeof this.options.container === 'string'
      ? document.querySelector(this.options.container)
      : this.options.container;

    if (!this.element) {
      console.warn('导航栏容器不存在:', this.options.container);
      return;
    }

    // 如果容器已有导航项,使用现有的;否则创建新的
    const existingItems = this.element.querySelectorAll('.navbar-item');
    if (existingItems.length > 0) {
      this._useExistingItems(existingItems);
    } else {
      this._createNavbarItems();
    }

    // 监听路由变化
    this._listenRouteChanges();

    // 监听状态变化
    this._listenStateChanges();

    // 显示导航栏
    this.show();

    this.isInitialized = true;
  }

  /**
   * 使用现有的导航项
   * @private
   * @param {NodeList} existingItems - 现有的导航项元素
   */
  _useExistingItems(existingItems) {
    existingItems.forEach(item => {
      const pageId = item.getAttribute('data-page');
      if (pageId) {
        this.items.push({
          element: item,
          pageId: pageId,
        });

        // 绑定点击事件
        this._bindItemClick(item, pageId);
      }
    });
  }

  /**
   * 创建新的导航项
   * @private
   */
  _createNavbarItems() {
    this.options.pages.forEach(page => {
      const item = document.createElement('div');
      item.className = 'navbar-item';
      item.setAttribute('data-page', page.id);

      // 创建图标
      const iconWrapper = document.createElement('div');
      iconWrapper.className = 'navbar-icon';

      const icon = document.createElement('img');
      icon.className = 'icon-svg';
      icon.src = `assets/icons/${page.icon}`;
      icon.alt = page.label;
      iconWrapper.appendChild(icon);

      // 创建标签
      const label = document.createElement('div');
      label.className = 'navbar-label';
      label.textContent = page.label;

      item.appendChild(iconWrapper);
      item.appendChild(label);

      this.element.appendChild(item);

      this.items.push({
        element: item,
        pageId: page.id,
      });

      // 绑定点击事件
      this._bindItemClick(item, page.id);
    });
  }

  /**
   * 绑定导航项点击事件
   * @private
   * @param {HTMLElement} item - 导航项元素
   * @param {string} pageId - 页面ID
   */
  _bindItemClick(item, pageId) {
    item.addEventListener('click', () => {
      // 如果点击当前页面,不做处理
      if (this.currentPage === pageId) return;

      // 导航到对应页面
      this.navigateTo(pageId);
    });

    // 添加悬停动画
    item.addEventListener('mouseenter', () => {
      if (!item.classList.contains('active')) {
        const icon = item.querySelector('.navbar-icon');
        if (icon) {
          icon.style.transform = 'scale(1.1) rotate(-5deg)';
        }
      }
    });

    item.addEventListener('mouseleave', () => {
      if (!item.classList.contains('active')) {
        const icon = item.querySelector('.navbar-icon');
        if (icon) {
          icon.style.transform = '';
        }
      }
    });
  }

  /**
   * 监听路由变化
   * @private
   */
  _listenRouteChanges() {
    state.subscribe('route:change', (route) => {
      // 从路由路径中提取页面ID
      const pageId = this._extractPageId(route.path);
      if (pageId) {
        this.setActivePage(pageId);
      }
    });
  }

  /**
   * 监听状态变化
   * @private
   */
  _listenStateChanges() {
    state.subscribe('currentRoute:change', (data) => {
      if (data && data.newValue) {
        const pageId = this._extractPageId(data.newValue.path);
        if (pageId) {
          this.setActivePage(pageId);
        }
      }
    });
  }

  /**
   * 从路由路径提取页面ID
   * @private
   * @param {string} path - 路由路径
   * @returns {string} 页面ID
   */
  _extractPageId(path) {
    // 移除斜杠,获取页面ID
    const pageId = path.replace(/^\/+|\/+$/g, '') || 'home';
    return pageId;
  }

  /**
   * 导航到指定页面
   * @param {string} pageId - 页面ID
   */
  navigateTo(pageId) {
    // 更新路由
    navigate(`/${pageId}`);

    // 设置当前页面
    this.setActivePage(pageId);

    // 触发页面切换回调
    if (this.options.onPageChange) {
      this.options.onPageChange(pageId);
    }
  }

  /**
   * 设置当前活跃页面
   * @param {string} pageId - 页面ID
   */
  setActivePage(pageId) {
    // 如果已经是当前页面,不做处理
    if (this.currentPage === pageId) return;

    // 移除之前的活跃状态
    const previousItem = this._findItem(this.currentPage);
    if (previousItem) {
      previousItem.element.classList.remove('active');

      // 重置图标动画
      const icon = previousItem.element.querySelector('.navbar-icon');
      if (icon) {
        icon.style.transform = '';
      }
    }

    // 设置新的活跃状态
    const newItem = this._findItem(pageId);
    if (newItem) {
      newItem.element.classList.add('active');

      // 添加图标动画
      const icon = newItem.element.querySelector('.navbar-icon');
      if (icon) {
        icon.style.transform = 'scale(1.2) rotate(5deg)';

        // 添加弹跳动画
        newItem.element.classList.add('animate-handdrawn-bounce');
        setTimeout(() => {
          newItem.element.classList.remove('animate-handdrawn-bounce');
        }, 1000);
      }
    }

    this.currentPage = pageId;

    // 更新状态
    state.set('currentPage', pageId);
  }

  /**
   * 查找导航项
   * @private
   * @param {string} pageId - 页面ID
   * @returns {Object|null} 导航项对象
   */
  _findItem(pageId) {
    return this.items.find(item => item.pageId === pageId);
  }

  /**
   * 显示导航栏
   */
  show() {
    if (this.element) {
      this.element.classList.remove('hidden');

      // 添加滑入动画
      requestAnimationFrame(() => {
        this.element.classList.add('animate-slideInUp');
      });
    }
  }

  /**
   * 隐藏导航栏
   */
  hide() {
    if (this.element) {
      this.element.classList.add('animate-fadeOut');
      setTimeout(() => {
        this.element.classList.add('hidden');
        this.element.classList.remove('animate-fadeOut');
      }, 300);
    }
  }

  /**
   * 更新导航项标签
   * @param {string} pageId - 页面ID
   * @param {string} label - 新标签
   */
  updateLabel(pageId, label) {
    const item = this._findItem(pageId);
    if (item) {
      const labelElement = item.element.querySelector('.navbar-label');
      if (labelElement) {
        labelElement.textContent = label;
      }
    }
  }

  /**
   * 更新导航项图标
   * @param {string} pageId - 页面ID
   * @param {string} iconSrc - 图标路径
   */
  updateIcon(pageId, iconSrc) {
    const item = this._findItem(pageId);
    if (item) {
      const iconElement = item.element.querySelector('.navbar-icon img');
      if (iconElement) {
        iconElement.src = iconSrc;
      }
    }
  }

  /**
   * 添加自定义样式类
   * @param {string} className - 样式类名
   */
  addClass(className) {
    if (this.element) {
      this.element.classList.add(className);
    }
  }

  /**
   * 移除自定义样式类
   * @param {string} className - 样式类名
   */
  removeClass(className) {
    if (this.element) {
      this.element.classList.remove(className);
    }
  }

  /**
   * 获取当前页面
   * @returns {string} 当前页面ID
   */
  getCurrentPage() {
    return this.currentPage;
  }

  /**
   * 销毁导航栏
   */
  destroy() {
    // 取消状态订阅
    state.unsubscribe('route:change');
    state.unsubscribe('currentRoute:change');

    // 移除事件监听器
    this.items.forEach(item => {
      const newElement = item.element.cloneNode(true);
      item.element.parentNode.replaceChild(newElement, item.element);
      item.element = newElement;
    });

    this.isInitialized = false;
  }
}

/**
 * 初始化默认导航栏
 * @param {Object} options - 配置选项
 * @returns {Navbar} 导航栏实例
 */
export function initNavbar(options = {}) {
  const navbar = new Navbar(options);
  return navbar;
}

/**
 * 快捷创建导航栏
 * @param {Object} options - 配置选项
 * @returns {Navbar} 导航栏实例
 */
export function createNavbar(options) {
  return new Navbar({ ...options, autoInit: false });
}

// 默认导出
export default Navbar;