/**
 * 模态框组件
 * 支持自定义内容、动画效果、点击背景关闭
 */

import { generateId } from '../utils/helpers.js';

/**
 * 模态框类
 */
export class Modal {
  /**
   * 构造函数
   * @param {Object} options - 配置选项
   * @param {string} options.title - 模态框标题
   * @param {string|HTMLElement} options.content - 模态框内容
   * @param {string} options.size - 尺寸 (sm, md, lg)
   * @param {boolean} options.closeOnOverlay - 点击背景是否关闭
   * @param {boolean} options.showClose - 是否显示关闭按钮
   * @param {Function} options.onConfirm - 确认回调
   * @param {Function} options.onCancel - 取消回调
   * @param {Function} options.onClose - 关闭回调
   */
  constructor(options = {}) {
    this.id = generateId('modal');
    this.options = {
      title: '',
      content: '',
      size: 'md',
      closeOnOverlay: true,
      showClose: true,
      onConfirm: null,
      onCancel: null,
      onClose: null,
      ...options,
    };

    this.element = null;
    this.overlay = null;
    this.modalBox = null;
    this.isOpen = false;
    this.previousActiveElement = null;

    this._create();
  }

  /**
   * 创建模态框DOM结构
   * @private
   */
  _create() {
    // 创建遮罩层
    this.overlay = document.createElement('div');
    this.overlay.className = 'modal-overlay';
    this.overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.5);
      display: none;
      justify-content: center;
      align-items: center;
      z-index: 2000;
      opacity: 0;
      transition: opacity 0.3s ease;
    `;

    // 创建模态框容器
    this.modalBox = document.createElement('div');
    this.modalBox.className = `modal modal-${this.options.size}`;
    this.modalBox.style.cssText = `
      background: var(--color-bg-card, #fff);
      border-radius: var(--radius-lg, 16px);
      padding: var(--spacing-xl, 24px);
      max-width: ${this._getSize()};
      width: 90%;
      max-height: 90vh;
      overflow-y: auto;
      position: relative;
      transform: scale(0.9) translateY(-20px);
      opacity: 0;
      transition: all 0.3s ease;
      box-shadow: var(--shadow-medium, 0 4px 20px rgba(0, 0, 0, 0.15));
    `;

    // 手绘风格边框
    const handdrawnBorder = document.createElement('div');
    handdrawnBorder.className = 'modal-handdrawn-border';
    handdrawnBorder.style.cssText = `
      position: absolute;
      top: -4px;
      left: -4px;
      right: -4px;
      bottom: -4px;
      border: 3px solid var(--color-border-handdrawn, #5a5a5a);
      border-radius: var(--radius-lg, 16px);
      opacity: 0.2;
      transform: rotate(1deg);
      pointer-events: none;
    `;
    this.modalBox.appendChild(handdrawnBorder);

    // 创建标题区域
    if (this.options.title) {
      const header = document.createElement('div');
      header.className = 'modal-header';
      header.style.cssText = `
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: var(--spacing-lg, 20px);
        padding-bottom: var(--spacing-md, 16px);
        border-bottom: 2px solid var(--color-border-handdrawn, rgba(90, 90, 90, 0.2));
      `;

      const title = document.createElement('h3');
      title.className = 'modal-title';
      title.textContent = this.options.title;
      title.style.cssText = `
        margin: 0;
        font-size: var(--font-size-xl, 20px);
        font-family: var(--font-family-handwrite, inherit);
        color: var(--color-text, #333);
        font-weight: 700;
      `;
      header.appendChild(title);

      // 关闭按钮
      if (this.options.showClose) {
        const closeBtn = document.createElement('button');
        closeBtn.className = 'modal-close-btn';
        closeBtn.innerHTML = '&times;';
        closeBtn.style.cssText = `
          background: none;
          border: none;
          font-size: 28px;
          cursor: pointer;
          color: var(--color-text-light, #666);
          transition: all 0.2s ease;
          padding: 0;
          width: 30px;
          height: 30px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
        `;
        closeBtn.addEventListener('click', () => this.close());
        closeBtn.addEventListener('mouseenter', () => {
          closeBtn.style.color = 'var(--color-text, #333)';
          closeBtn.style.background = 'rgba(0,0,0,0.05)';
        });
        closeBtn.addEventListener('mouseleave', () => {
          closeBtn.style.color = 'var(--color-text-light, #666)';
          closeBtn.style.background = 'none';
        });
        header.appendChild(closeBtn);
      }

      this.modalBox.appendChild(header);
    }

    // 创建内容区域
    const content = document.createElement('div');
    content.className = 'modal-content';

    if (typeof this.options.content === 'string') {
      content.innerHTML = this.options.content;
    } else if (this.options.content instanceof HTMLElement) {
      content.appendChild(this.options.content);
    }

    content.style.cssText = `
      color: var(--color-text-light, #666);
      line-height: 1.6;
      margin-bottom: var(--spacing-lg, 20px);
    `;
    this.modalBox.appendChild(content);

    // 创建底部按钮区域
    if (this.options.onConfirm || this.options.onCancel) {
      const footer = document.createElement('div');
      footer.className = 'modal-footer';
      footer.style.cssText = `
        display: flex;
        justify-content: flex-end;
        gap: var(--spacing-md, 16px);
        margin-top: var(--spacing-lg, 20px);
        padding-top: var(--spacing-md, 16px);
        border-top: 2px solid var(--color-border-handdrawn, rgba(90, 90, 90, 0.2));
      `;

      if (this.options.onCancel) {
        const cancelBtn = document.createElement('button');
        cancelBtn.className = 'btn btn-secondary';
        cancelBtn.textContent = '取消';
        cancelBtn.addEventListener('click', () => {
          this.options.onCancel();
          this.close();
        });
        footer.appendChild(cancelBtn);
      }

      if (this.options.onConfirm) {
        const confirmBtn = document.createElement('button');
        confirmBtn.className = 'btn btn-primary';
        confirmBtn.textContent = '确认';
        confirmBtn.addEventListener('click', () => {
          this.options.onConfirm();
          this.close();
        });
        footer.appendChild(confirmBtn);
      }

      this.modalBox.appendChild(footer);
    }

    this.overlay.appendChild(this.modalBox);

    // 点击背景关闭
    if (this.options.closeOnOverlay) {
      this.overlay.addEventListener('click', (e) => {
        if (e.target === this.overlay) {
          this.close();
        }
      });
    }

    // ESC键关闭
    this._handleEscKey = this._handleEscKey.bind(this);
  }

  /**
   * 获取模态框尺寸
   * @private
   */
  _getSize() {
    const sizes = {
      sm: '400px',
      md: '500px',
      lg: '700px',
    };
    return sizes[this.options.size] || sizes.md;
  }

  /**
   * 处理ESC键
   * @private
   */
  _handleEscKey(e) {
    if (e.key === 'Escape' && this.isOpen) {
      this.close();
    }
  }

  /**
   * 显示模态框
   */
  show() {
    if (this.isOpen) return;

    // 保存当前焦点元素
    this.previousActiveElement = document.activeElement;

    // 添加到DOM
    const container = document.getElementById('modal-container') || document.body;
    container.appendChild(this.overlay);

    // 显示遮罩层
    this.overlay.style.display = 'flex';

    // 触发重排后添加动画
    requestAnimationFrame(() => {
      this.overlay.style.opacity = '1';
      this.modalBox.style.transform = 'scale(1) translateY(0)';
      this.modalBox.style.opacity = '1';
    });

    // 添加ESC键监听
    document.addEventListener('keydown', this._handleEscKey);

    this.isOpen = true;

    // 聚焦到模态框
    this.modalBox.focus();

    // 禁止背景滚动
    document.body.style.overflow = 'hidden';
  }

  /**
   * 关闭模态框
   */
  close() {
    if (!this.isOpen) return;

    // 触发关闭回调
    if (this.options.onClose) {
      this.options.onClose();
    }

    // 添加关闭动画
    this.overlay.style.opacity = '0';
    this.modalBox.style.transform = 'scale(0.9) translateY(-20px)';
    this.modalBox.style.opacity = '0';

    // 移除ESC键监听
    document.removeEventListener('keydown', this._handleEscKey);

    // 动画结束后移除DOM
    setTimeout(() => {
      if (this.overlay.parentNode) {
        this.overlay.parentNode.removeChild(this.overlay);
      }
      this.overlay.style.display = 'none';
    }, 300);

    this.isOpen = false;

    // 恢复背景滚动
    document.body.style.overflow = '';

    // 恢复焦点
    if (this.previousActiveElement) {
      this.previousActiveElement.focus();
    }
  }

  /**
   * 更新模态框内容
   * @param {string|HTMLElement} content - 新内容
   */
  setContent(content) {
    const contentElement = this.modalBox.querySelector('.modal-content');
    if (contentElement) {
      if (typeof content === 'string') {
        contentElement.innerHTML = content;
      } else if (content instanceof HTMLElement) {
        contentElement.innerHTML = '';
        contentElement.appendChild(content);
      }
    }
  }

  /**
   * 销毁模态框
   */
  destroy() {
    if (this.isOpen) {
      this.close();
    }

    if (this.overlay.parentNode) {
      this.overlay.parentNode.removeChild(this.overlay);
    }

    document.removeEventListener('keydown', this._handleEscKey);
  }
}

/**
 * 快捷方法：显示确认对话框
 * @param {string} title - 标题
 * @param {string} content - 内容
 * @param {Function} onConfirm - 确认回调
 * @param {Function} onCancel - 取消回调
 * @returns {Modal} 模态框实例
 */
export function showConfirm(title, content, onConfirm, onCancel) {
  const modal = new Modal({
    title,
    content,
    size: 'sm',
    onConfirm,
    onCancel,
  });
  modal.show();
  return modal;
}

/**
 * 快捷方法：显示提示对话框
 * @param {string} title - 标题
 * @param {string} content - 内容
 * @param {Function} onClose - 关闭回调
 * @returns {Modal} 模态框实例
 */
export function showAlert(title, content, onClose) {
  const modal = new Modal({
    title,
    content,
    size: 'sm',
    showClose: true,
    onClose,
  });
  modal.show();
  return modal;
}

/**
 * 快捷方法：显示自定义内容对话框
 * @param {Object} options - 配置选项
 * @returns {Modal} 模态框实例
 */
export function showModal(options) {
  const modal = new Modal(options);
  modal.show();
  return modal;
}

// 默认导出
export default Modal;