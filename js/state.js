/**
 * 简单的状态管理（发布-订阅模式）
 */

/**
 * 状态存储
 */
const store = new Map();

/**
 * 订阅者映射
 */
const subscribers = new Map();

/**
 * 状态管理对象
 */
export const state = {
  /**
   * 获取状态值
   * @param {string} key - 状态键名
   * @returns {*} 状态值
   */
  get(key) {
    return store.get(key);
  },

  /**
   * 设置状态值
   * @param {string} key - 状态键名
   * @param {*} value - 状态值
   */
  set(key, value) {
    const oldValue = store.get(key);
    store.set(key, value);

    // 触发变更事件
    if (oldValue !== value) {
      this.emit(`${key}:change`, { key, oldValue, newValue: value });
    }
  },

  /**
   * 检查状态是否存在
   * @param {string} key - 状态键名
   * @returns {boolean}
   */
  has(key) {
    return store.has(key);
  },

  /**
   * 删除状态
   * @param {string} key - 状态键名
   */
  delete(key) {
    store.delete(key);
    this.emit(`${key}:delete`, { key });
  },

  /**
   * 清空所有状态
   */
  clear() {
    store.clear();
    this.emit('state:clear');
  },

  /**
   * 订阅事件
   * @param {string} event - 事件名称
   * @param {Function} callback - 回调函数
   * @returns {Function} 取消订阅函数
   */
  subscribe(event, callback) {
    if (!subscribers.has(event)) {
      subscribers.set(event, new Set());
    }

    subscribers.get(event).add(callback);

    // 返回取消订阅函数
    return () => {
      const callbacks = subscribers.get(event);
      if (callbacks) {
        callbacks.delete(callback);
      }
    };
  },

  /**
   * 发布事件
   * @param {string} event - 事件名称
   * @param {*} data - 事件数据
   */
  emit(event, data) {
    const callbacks = subscribers.get(event);
    if (callbacks) {
      callbacks.forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error(`事件处理错误 [${event}]:`, error);
        }
      });
    }
  },

  /**
   * 取消订阅
   * @param {string} event - 事件名称
   * @param {Function} callback - 回调函数（可选，不传则取消所有订阅）
   */
  unsubscribe(event, callback) {
    if (!callback) {
      subscribers.delete(event);
    } else {
      const callbacks = subscribers.get(event);
      if (callbacks) {
        callbacks.delete(callback);
      }
    }
  },

  /**
   * 获取所有状态
   * @returns {Object}
   */
  getAll() {
    const obj = {};
    store.forEach((value, key) => {
      obj[key] = value;
    });
    return obj;
  },

  /**
   * 批量设置状态
   * @param {Object} obj - 状态对象
   */
  setAll(obj) {
    Object.entries(obj).forEach(([key, value]) => {
      this.set(key, value);
    });
  },
};

// 导出默认状态管理实例
export default state;