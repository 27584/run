/**
 * 卡片组件
 * 支持标题、内容、footer,手绘风格装饰,点击事件处理
 */

import { generateId } from '../utils/helpers.js';

/**
 * 卡片类
 */
export class Card {
  /**
   * 构造函数
   * @param {Object} options - 配置选项
   * @param {string} options.title - 卡片标题
   * @param {string|HTMLElement} options.content - 卡片内容
   * @param {string|HTMLElement} options.footer - 卡片底部内容
   * @param {boolean} options.compact - 是否为紧凑卡片
   * @param {boolean} options.hoverable - 是否可悬停
   * @param {Function} options.onClick - 点击回调
   * @param {Object} options.data - 自定义数据
   */
  constructor(options = {}) {
    this.id = generateId('card');
    this.options = {
      title: '',
      content: '',
      footer: '',
      compact: false,
      hoverable: true,
      onClick: null,
      data: {},
      ...options,
    };

    this.element = null;
    this.titleElement = null;
    this.contentElement = null;
    this.footerElement = null;

    this._create();
  }

  /**
   * 创建卡片DOM结构
   * @private
   */
  _create() {
    // 创建卡片容器
    this.element = document.createElement('div');
    this.element.className = 'card';
    this.element.setAttribute('data-card-id', this.id);

    // 如果是紧凑卡片
    if (this.options.compact) {
      this.element.classList.add('card-compact');
    }

    // 如果可悬停
    if (this.options.hoverable && this.options.onClick) {
      this.element.style.cursor = 'pointer';
      this.element.setAttribute('role', 'button');
      this.element.setAttribute('tabindex', '0');
    }

    // 手绘风格边框伪元素已在CSS中定义,这里添加额外的手绘装饰
    const handdrawnCorner = document.createElement('div');
    handdrawnCorner.className = 'card-handdrawn-corner';
    handdrawnCorner.style.cssText = `
      position: absolute;
      top: -2px;
      right: -2px;
      width: 20px;
      height: 20px;
      border-top: 2px solid var(--color-primary, #FFB84D);
      border-right: 2px solid var(--color-primary, #FFB84D);
      border-top-right-radius: var(--radius-lg, 16px);
      opacity: 0.5;
      transform: rotate(3deg);
      pointer-events: none;
    `;
    this.element.appendChild(handdrawnCorner);

    // 创建标题
    if (this.options.title) {
      this.titleElement = document.createElement('div');
      this.titleElement.className = 'card-title';

      if (typeof this.options.title === 'string') {
        this.titleElement.textContent = this.options.title;
      } else if (this.options.title instanceof HTMLElement) {
        this.titleElement.appendChild(this.options.title);
      }

      this.element.appendChild(this.titleElement);
    }

    // 创建内容区域
    this.contentElement = document.createElement('div');
    this.contentElement.className = 'card-content';

    if (typeof this.options.content === 'string') {
      this.contentElement.innerHTML = this.options.content;
    } else if (this.options.content instanceof HTMLElement) {
      this.contentElement.appendChild(this.options.content);
    }

    this.element.appendChild(this.contentElement);

    // 创建footer
    if (this.options.footer) {
      this.footerElement = document.createElement('div');
      this.footerElement.className = 'card-footer';
      this.footerElement.style.cssText = `
        margin-top: var(--spacing-lg, 20px);
        padding-top: var(--spacing-md, 16px);
        border-top: 2px solid var(--color-border-handdrawn, rgba(90, 90, 90, 0.2));
        display: flex;
        justify-content: space-between;
        align-items: center;
      `;

      if (typeof this.options.footer === 'string') {
        this.footerElement.innerHTML = this.options.footer;
      } else if (this.options.footer instanceof HTMLElement) {
        this.footerElement.appendChild(this.options.footer);
      }

      this.element.appendChild(this.footerElement);
    }

    // 存储自定义数据
    if (this.options.data) {
      this.element.data = this.options.data;
    }

    // 绑定点击事件
    this._bindEvents();
  }

  /**
   * 绑定事件
   * @private
   */
  _bindEvents() {
    if (this.options.onClick) {
      // 点击事件
      this.element.addEventListener('click', (e) => {
        this.options.onClick(e, this.options.data);
      });

      // 键盘支持(Enter和Space)
      this.element.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.options.onClick(e, this.options.data);
        }
      });

      // 点击动画效果
      this.element.addEventListener('mousedown', () => {
        this.element.style.transform = 'scale(0.98)';
      });

      this.element.addEventListener('mouseup', () => {
        this.element.style.transform = '';
      });

      this.element.addEventListener('mouseleave', () => {
        this.element.style.transform = '';
      });
    }
  }

  /**
   * 添加到指定容器
   * @param {HTMLElement|string} container - 容器元素或选择器
   * @returns {Card} 卡片实例
   */
  appendTo(container) {
    const target = typeof container === 'string'
      ? document.querySelector(container)
      : container;

    if (target) {
      target.appendChild(this.element);
    } else {
      console.warn('容器不存在:', container);
    }

    return this;
  }

  /**
   * 更新标题
   * @param {string|HTMLElement} title - 新标题
   */
  setTitle(title) {
    if (!this.titleElement) {
      this.titleElement = document.createElement('div');
      this.titleElement.className = 'card-title';
      this.element.insertBefore(this.titleElement, this.contentElement);
    }

    if (typeof title === 'string') {
      this.titleElement.textContent = title;
    } else if (title instanceof HTMLElement) {
      this.titleElement.innerHTML = '';
      this.titleElement.appendChild(title);
    }
  }

  /**
   * 更新内容
   * @param {string|HTMLElement} content - 新内容
   */
  setContent(content) {
    if (typeof content === 'string') {
      this.contentElement.innerHTML = content;
    } else if (content instanceof HTMLElement) {
      this.contentElement.innerHTML = '';
      this.contentElement.appendChild(content);
    }
  }

  /**
   * 更新footer
   * @param {string|HTMLElement} footer - 新footer
   */
  setFooter(footer) {
    if (!this.footerElement) {
      this.footerElement = document.createElement('div');
      this.footerElement.className = 'card-footer';
      this.footerElement.style.cssText = `
        margin-top: var(--spacing-lg, 20px);
        padding-top: var(--spacing-md, 16px);
        border-top: 2px solid var(--color-border-handdrawn, rgba(90, 90, 90, 0.2));
        display: flex;
        justify-content: space-between;
        align-items: center;
      `;
      this.element.appendChild(this.footerElement);
    }

    if (typeof footer === 'string') {
      this.footerElement.innerHTML = footer;
    } else if (footer instanceof HTMLElement) {
      this.footerElement.innerHTML = '';
      this.footerElement.appendChild(footer);
    }
  }

  /**
   * 添加子元素到内容区域
   * @param {HTMLElement} child - 子元素
   */
  addChild(child) {
    this.contentElement.appendChild(child);
  }

  /**
   * 清空内容
   */
  clearContent() {
    this.contentElement.innerHTML = '';
  }

  /**
   * 添加样式类
   * @param {string} className - 样式类名
   */
  addClass(className) {
    this.element.classList.add(className);
  }

  /**
   * 移除样式类
   * @param {string} className - 样式类名
   */
  removeClass(className) {
    this.element.classList.remove(className);
  }

  /**
   * 设置样式
   * @param {Object} styles - 样式对象
   */
  setStyle(styles) {
    Object.entries(styles).forEach(([key, value]) => {
      this.element.style[key] = value;
    });
  }

  /**
   * 显示卡片
   */
  show() {
    this.element.style.display = '';
    // 触发重排后添加动画
    requestAnimationFrame(() => {
      this.element.classList.add('animate-fadeInUp');
    });
  }

  /**
   * 隐藏卡片
   */
  hide() {
    this.element.classList.add('animate-fadeOut');
    setTimeout(() => {
      this.element.style.display = 'none';
      this.element.classList.remove('animate-fadeOut');
    }, 300);
  }

  /**
   * 销毁卡片
   */
  destroy() {
    if (this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
  }

  /**
   * 获取DOM元素
   * @returns {HTMLElement} 卡片元素
   */
  getElement() {
    return this.element;
  }
}

/**
 * 创建卡片列表
 * @param {Array} items - 卡片配置数组
 * @param {HTMLElement|string} container - 容器元素或选择器
 * @returns {Array<Card>} 卡片实例数组
 */
export function createCardList(items, container) {
  const cards = items.map(item => new Card(item).appendTo(container));
  return cards;
}

/**
 * 快捷创建卡片
 * @param {Object} options - 配置选项
 * @param {HTMLElement|string} container - 容器元素或选择器
 * @returns {Card} 卡片实例
 */
export function createCard(options, container) {
  const card = new Card(options);
  if (container) {
    card.appendTo(container);
  }
  return card;
}

// 默认导出
export default Card;