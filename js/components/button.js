/**
 * 按钮组件
 * 支持各种类型按钮、加载状态、禁用状态、点击动画效果、图标支持
 */

import { generateId } from '../utils/helpers.js';

/**
 * 按钮类
 */
export class Button {
  /**
   * 构造函数
   * @param {Object} options - 配置选项
   * @param {string} options.text - 按钮文本
   * @param {string} options.type - 按钮类型 (primary, secondary, accent)
   * @param {string} options.size - 按钮尺寸 (sm, md, lg)
   * @param {string|HTMLElement} options.icon - 图标(SVG字符串或HTML元素)
   * @param {boolean} options.disabled - 是否禁用
   * @param {boolean} options.loading - 是否加载状态
   * @param {Function} options.onClick - 点击回调
   * @param {string} options.className - 自定义样式类
   */
  constructor(options = {}) {
    this.id = generateId('btn');
    this.options = {
      text: '',
      type: 'primary',
      size: 'md',
      icon: null,
      disabled: false,
      loading: false,
      onClick: null,
      className: '',
      ...options,
    };

    this.element = null;
    this.isLoading = this.options.loading;
    this.isDisabled = this.options.disabled;

    this._create();
  }

  /**
   * 创建按钮DOM结构
   * @private
   */
  _create() {
    // 创建按钮元素
    this.element = document.createElement('button');
    this.element.className = 'btn';
    this.element.setAttribute('data-btn-id', this.id);
    this.element.setAttribute('type', 'button');

    // 添加类型样式类
    const typeClass = `btn-${this.options.type}`;
    this.element.classList.add(typeClass);

    // 添加尺寸样式类
    if (this.options.size !== 'md') {
      const sizeClass = `btn-${this.options.size}`;
      this.element.classList.add(sizeClass);
    }

    // 添加自定义样式类
    if (this.options.className) {
      this.element.classList.add(this.options.className);
    }

    // 设置禁用状态
    if (this.options.disabled) {
      this.element.disabled = true;
      this.element.classList.add('btn-disabled');
    }

    // 创建图标元素
    if (this.options.icon) {
      const iconWrapper = document.createElement('span');
      iconWrapper.className = 'btn-icon';
      iconWrapper.style.cssText = `
        display: inline-flex;
        align-items: center;
        justify-content: center;
      `;

      if (typeof this.options.icon === 'string') {
        iconWrapper.innerHTML = this.options.icon;
      } else if (this.options.icon instanceof HTMLElement) {
        iconWrapper.appendChild(this.options.icon);
      }

      this.element.appendChild(iconWrapper);
    }

    // 创建文本元素
    if (this.options.text) {
      const textSpan = document.createElement('span');
      textSpan.className = 'btn-text';
      textSpan.textContent = this.options.text;
      this.element.appendChild(textSpan);
    }

    // 设置加载状态
    if (this.options.loading) {
      this._setLoadingState(true);
    }

    // 绑定事件
    this._bindEvents();
  }

  /**
   * 绑定事件
   * @private
   */
  _bindEvents() {
    // 点击事件
    if (this.options.onClick) {
      this.element.addEventListener('click', async (e) => {
        if (this.isDisabled || this.isLoading) return;

        // 添加点击动画
        this._addClickAnimation();

        // 执行点击回调
        try {
          await this.options.onClick(e);
        } catch (error) {
          console.error('按钮点击回调执行错误:', error);
        }
      });
    }

    // 鼠标悬停效果
    this.element.addEventListener('mouseenter', () => {
      if (!this.isDisabled && !this.isLoading) {
        this.element.style.transform = 'translateY(-2px)';
      }
    });

    this.element.addEventListener('mouseleave', () => {
      this.element.style.transform = '';
    });
  }

  /**
   * 添加点击动画
   * @private
   */
  _addClickAnimation() {
    // 创建涟漪效果
    const ripple = document.createElement('span');
    ripple.className = 'btn-ripple';
    ripple.style.cssText = `
      position: absolute;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.4);
      transform: scale(0);
      animation: ripple 0.6s ease-out;
      pointer-events: none;
    `;

    // 计算涟漪位置
    const rect = this.element.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    ripple.style.width = ripple.style.height = `${size}px`;

    // 添加涟漪元素
    this.element.style.position = 'relative';
    this.element.style.overflow = 'hidden';
    this.element.appendChild(ripple);

    // 动画结束后移除
    setTimeout(() => {
      if (ripple.parentNode) {
        ripple.parentNode.removeChild(ripple);
      }
    }, 600);
  }

  /**
   * 设置加载状态
   * @private
   * @param {boolean} loading - 是否加载
   */
  _setLoadingState(loading) {
    this.isLoading = loading;

    if (loading) {
      this.element.classList.add('btn-loading');
      this.element.disabled = true;

      // 隐藏原始内容
      const children = Array.from(this.element.children);
      children.forEach(child => {
        if (!child.classList.contains('btn-spinner')) {
          child.style.visibility = 'hidden';
        }
      });

      // 创建加载动画
      if (!this.element.querySelector('.btn-spinner')) {
        const spinner = document.createElement('span');
        spinner.className = 'btn-spinner';
        spinner.style.cssText = `
          position: absolute;
          width: 20px;
          height: 20px;
          border: 2px solid rgba(255, 255, 255, 0.3);
          border-top-color: white;
          border-radius: 50%;
          animation: spin 0.8s linear infinite;
        `;
        this.element.appendChild(spinner);
      }
    } else {
      this.element.classList.remove('btn-loading');
      this.element.disabled = this.isDisabled;

      // 显示原始内容
      const children = Array.from(this.element.children);
      children.forEach(child => {
        if (!child.classList.contains('btn-spinner')) {
          child.style.visibility = 'visible';
        }
      });

      // 移除加载动画
      const spinner = this.element.querySelector('.btn-spinner');
      if (spinner) {
        spinner.parentNode.removeChild(spinner);
      }
    }
  }

  /**
   * 添加到指定容器
   * @param {HTMLElement|string} container - 容器元素或选择器
   * @returns {Button} 按钮实例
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
   * 设置加载状态
   * @param {boolean} loading - 是否加载
   */
  setLoading(loading) {
    this._setLoadingState(loading);
  }

  /**
   * 显示加载状态
   */
  showLoading() {
    this.setLoading(true);
  }

  /**
   * 隐藏加载状态
   */
  hideLoading() {
    this.setLoading(false);
  }

  /**
   * 设置禁用状态
   * @param {boolean} disabled - 是否禁用
   */
  setDisabled(disabled) {
    this.isDisabled = disabled;

    if (disabled) {
      this.element.disabled = true;
      this.element.classList.add('btn-disabled');
    } else {
      this.element.disabled = this.isLoading;
      this.element.classList.remove('btn-disabled');
    }
  }

  /**
   * 禁用按钮
   */
  disable() {
    this.setDisabled(true);
  }

  /**
   * 启用按钮
   */
  enable() {
    this.setDisabled(false);
  }

  /**
   * 更新文本
   * @param {string} text - 新文本
   */
  setText(text) {
    const textElement = this.element.querySelector('.btn-text');
    if (textElement) {
      textElement.textContent = text;
    } else {
      const newText = document.createElement('span');
      newText.className = 'btn-text';
      newText.textContent = text;
      this.element.appendChild(newText);
    }
  }

  /**
   * 更新图标
   * @param {string|HTMLElement} icon - 新图标
   */
  setIcon(icon) {
    const iconElement = this.element.querySelector('.btn-icon');
    if (iconElement) {
      if (typeof icon === 'string') {
        iconElement.innerHTML = icon;
      } else if (icon instanceof HTMLElement) {
        iconElement.innerHTML = '';
        iconElement.appendChild(icon);
      }
    } else if (icon) {
      const newIcon = document.createElement('span');
      newIcon.className = 'btn-icon';
      newIcon.style.cssText = `
        display: inline-flex;
        align-items: center;
        justify-content: center;
      `;

      if (typeof icon === 'string') {
        newIcon.innerHTML = icon;
      } else if (icon instanceof HTMLElement) {
        newIcon.appendChild(icon);
      }

      this.element.insertBefore(newIcon, this.element.firstChild);
    }
  }

  /**
   * 更新按钮类型
   * @param {string} type - 新类型
   */
  setType(type) {
    const oldTypeClass = `btn-${this.options.type}`;
    const newTypeClass = `btn-${type}`;

    this.element.classList.remove(oldTypeClass);
    this.element.classList.add(newTypeClass);
    this.options.type = type;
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
   * 模拟点击
   */
  click() {
    this.element.click();
  }

  /**
   * 获取焦点
   */
  focus() {
    this.element.focus();
  }

  /**
   * 销毁按钮
   */
  destroy() {
    if (this.element.parentNode) {
      this.element.parentNode.removeChild(this.element);
    }
  }

  /**
   * 获取DOM元素
   * @returns {HTMLElement} 按钮元素
   */
  getElement() {
    return this.element;
  }
}

/**
 * 创建按钮组
 * @param {Array} buttons - 按钮配置数组
 * @param {HTMLElement|string} container - 容器元素或选择器
 * @returns {Array<Button>} 按钮实例数组
 */
export function createButtonGroup(buttons, container) {
  const buttonInstances = buttons.map(btnOptions => new Button(btnOptions).appendTo(container));
  return buttonInstances;
}

/**
 * 快捷创建按钮
 * @param {Object} options - 配置选项
 * @param {HTMLElement|string} container - 容器元素或选择器
 * @returns {Button} 按钮实例
 */
export function createButton(options, container) {
  const button = new Button(options);
  if (container) {
    button.appendTo(container);
  }
  return button;
}

/**
 * 创建图标按钮(无文本)
 * @param {Object} options - 配置选项
 * @param {HTMLElement|string} container - 容器元素或选择器
 * @returns {Button} 按钮实例
 */
export function createIconButton(options, container) {
  const button = new Button({
    ...options,
    text: '',
  });
  if (container) {
    button.appendTo(container);
  }
  return button;
}

// 默认导出
export default Button;