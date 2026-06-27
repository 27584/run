/**
 * 表单验证工具
 * 提供常用的表单验证函数
 */

/**
 * 验证规则结果
 * @typedef {Object} ValidationResult
 * @property {boolean} valid - 是否有效
 * @property {string} message - 错误消息
 */

/**
 * 验证必填字段
 * @param {*} value - 要验证的值
 * @param {string} message - 自定义错误消息
 * @returns {ValidationResult}
 */
export function required(value, message = '此项为必填项') {
  if (value === null || value === undefined) {
    return { valid: false, message };
  }

  if (typeof value === 'string' && value.trim() === '') {
    return { valid: false, message };
  }

  if (Array.isArray(value) && value.length === 0) {
    return { valid: false, message };
  }

  return { valid: true, message: '' };
}

/**
 * 验证邮箱
 * @param {string} email - 邮箱地址
 * @param {string} message - 自定义错误消息
 * @returns {ValidationResult}
 */
export function email(email, message = '请输入有效的邮箱地址') {
  if (!email) {
    return { valid: true, message: '' };
  }

  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const valid = regex.test(email);

  return { valid, message: valid ? '' : message };
}

/**
 * 验证手机号（中国大陆）
 * @param {string} phone - 手机号
 * @param {string} message - 自定义错误消息
 * @returns {ValidationResult}
 */
export function phone(phone, message = '请输入有效的手机号') {
  if (!phone) {
    return { valid: true, message: '' };
  }

  const regex = /^1[3-9]\d{9}$/;
  const valid = regex.test(phone);

  return { valid, message: valid ? '' : message };
}

/**
 * 验证身份证号（中国大陆）
 * @param {string} idCard - 身份证号
 * @param {string} message - 自定义错误消息
 * @returns {ValidationResult}
 */
export function idCard(idCard, message = '请输入有效的身份证号') {
  if (!idCard) {
    return { valid: true, message: '' };
  }

  const regex = /(^\d{15}$)|(^\d{18}$)|(^\d{17}(\d|X|x)$)/;
  const valid = regex.test(idCard);

  return { valid, message: valid ? '' : message };
}

/**
 * 验证字符串长度
 * @param {string} value - 要验证的值
 * @param {number} min - 最小长度
 * @param {number} max - 最大长度
 * @param {string} message - 自定义错误消息
 * @returns {ValidationResult}
 */
export function length(value, min, max, message) {
  if (!value) {
    return { valid: true, message: '' };
  }

  const len = String(value).length;

  if (len < min) {
    return {
      valid: false,
      message: message || `长度不能少于 ${min} 个字符`,
    };
  }

  if (max && len > max) {
    return {
      valid: false,
      message: message || `长度不能超过 ${max} 个字符`,
    };
  }

  return { valid: true, message: '' };
}

/**
 * 验证数字范围
 * @param {number} value - 要验证的值
 * @param {number} min - 最小值
 * @param {number} max - 最大值
 * @param {string} message - 自定义错误消息
 * @returns {ValidationResult}
 */
export function range(value, min, max, message) {
  if (value === null || value === undefined || value === '') {
    return { valid: true, message: '' };
  }

  const num = Number(value);

  if (isNaN(num)) {
    return { valid: false, message: '请输入有效的数字' };
  }

  if (num < min) {
    return {
      valid: false,
      message: message || `数值不能小于 ${min}`,
    };
  }

  if (max !== undefined && num > max) {
    return {
      valid: false,
      message: message || `数值不能大于 ${max}`,
    };
  }

  return { valid: true, message: '' };
}

/**
 * 验证 URL
 * @param {string} url - URL 地址
 * @param {string} message - 自定义错误消息
 * @returns {ValidationResult}
 */
export function url(url, message = '请输入有效的 URL') {
  if (!url) {
    return { valid: true, message: '' };
  }

  try {
    new URL(url);
    return { valid: true, message: '' };
  } catch {
    return { valid: false, message };
  }
}

/**
 * 验证密码强度
 * @param {string} password - 密码
 * @param {Object} options - 选项 { minLength, requireNumber, requireLetter, requireSpecial }
 * @returns {ValidationResult}
 */
export function password(password, options = {}) {
  const {
    minLength = 6,
    requireNumber = false,
    requireLetter = false,
    requireSpecial = false,
  } = options;

  if (!password) {
    return { valid: false, message: '请输入密码' };
  }

  if (password.length < minLength) {
    return { valid: false, message: `密码长度不能少于 ${minLength} 个字符` };
  }

  if (requireNumber && !/\d/.test(password)) {
    return { valid: false, message: '密码必须包含数字' };
  }

  if (requireLetter && !/[a-zA-Z]/.test(password)) {
    return { valid: false, message: '密码必须包含字母' };
  }

  if (requireSpecial && !/[!@#$%^&*(),.?":{}|<>]/.test(password)) {
    return { valid: false, message: '密码必须包含特殊字符' };
  }

  return { valid: true, message: '' };
}

/**
 * 验证确认密码
 * @param {string} password - 密码
 * @param {string} confirmPassword - 确认密码
 * @param {string} message - 自定义错误消息
 * @returns {ValidationResult}
 */
export function confirmPassword(password, confirmPassword, message = '两次输入的密码不一致') {
  if (!confirmPassword) {
    return { valid: false, message: '请确认密码' };
  }

  if (password !== confirmPassword) {
    return { valid: false, message };
  }

  return { valid: true, message: '' };
}

/**
 * 验证用户名
 * @param {string} username - 用户名
 * @param {Object} options - 选项 { minLength, maxLength, allowChinese }
 * @returns {ValidationResult}
 */
export function username(username, options = {}) {
  const {
    minLength = 3,
    maxLength = 20,
    allowChinese = true,
  } = options;

  if (!username) {
    return { valid: false, message: '请输入用户名' };
  }

  const len = username.length;

  if (len < minLength) {
    return { valid: false, message: `用户名长度不能少于 ${minLength} 个字符` };
  }

  if (len > maxLength) {
    return { valid: false, message: `用户名长度不能超过 ${maxLength} 个字符` };
  }

  // 基本字符验证（字母、数字、下划线）
  const basePattern = /^[a-zA-Z0-9_]+$/;

  // 如果允许中文，添加中文字符
  const pattern = allowChinese
    ? /^[a-zA-Z0-9_\u4e00-\u9fa5]+$/
    : basePattern;

  if (!pattern.test(username)) {
    return {
      valid: false,
      message: allowChinese
        ? '用户名只能包含中文、字母、数字和下划线'
        : '用户名只能包含字母、数字和下划线',
    };
  }

  return { valid: true, message: '' };
}

/**
 * 自定义正则验证
 * @param {string} value - 要验证的值
 * @param {RegExp} pattern - 正则表达式
 * @param {string} message - 错误消息
 * @returns {ValidationResult}
 */
export function pattern(value, pattern, message = '格式不正确') {
  if (!value) {
    return { valid: true, message: '' };
  }

  const valid = pattern.test(value);

  return { valid, message: valid ? '' : message };
}

/**
 * 表单验证器类
 */
export class FormValidator {
  constructor() {
    this.rules = new Map();
    this.errors = new Map();
  }

  /**
   * 添加验证规则
   * @param {string} field - 字段名
   * @param {Array<Function>} validators - 验证函数数组
   */
  addRule(field, validators) {
    this.rules.set(field, validators);
  }

  /**
   * 验证单个字段
   * @param {string} field - 字段名
   * @param {*} value - 字段值
   * @returns {ValidationResult}
   */
  validateField(field, value) {
    const validators = this.rules.get(field);

    if (!validators || validators.length === 0) {
      return { valid: true, message: '' };
    }

    for (const validator of validators) {
      const result = validator(value);
      if (!result.valid) {
        this.errors.set(field, result.message);
        return result;
      }
    }

    this.errors.delete(field);
    return { valid: true, message: '' };
  }

  /**
   * 验证整个表单
   * @param {Object} formData - 表单数据
   * @returns {boolean} 是否全部通过验证
   */
  validate(formData) {
    this.errors.clear();
    let isValid = true;

    for (const [field, validators] of this.rules.entries()) {
      const value = formData[field];

      for (const validator of validators) {
        const result = validator(value);
        if (!result.valid) {
          this.errors.set(field, result.message);
          isValid = false;
          break;
        }
      }
    }

    return isValid;
  }

  /**
   * 获取字段错误
   * @param {string} field - 字段名
   * @returns {string} 错误消息
   */
  getError(field) {
    return this.errors.get(field) || '';
  }

  /**
   * 获取所有错误
   * @returns {Object} 错误对象
   */
  getAllErrors() {
    const errors = {};
    this.errors.forEach((value, key) => {
      errors[key] = value;
    });
    return errors;
  }

  /**
   * 清除所有错误
   */
  clearErrors() {
    this.errors.clear();
  }
}

export default {
  required,
  email,
  phone,
  idCard,
  length,
  range,
  url,
  password,
  confirmPassword,
  username,
  pattern,
  FormValidator,
};