/**
 * 登录页面
 * 功能：登录表单、手绘风格UI、表单验证、记住登录状态、错误提示
 */

import { state } from '../state.js';
import { navigate } from '../router.js';
import { login, isAuthenticated } from '../auth.js';
import { Card, createCard } from '../components/card.js';
import { Button, createButton } from '../components/button.js';
import { FormValidator, required, length, username } from '../utils/validators.js';
import { generateId, debounce } from '../utils/helpers.js';

/**
 * 页面状态
 */
let pageState = {
  initialized: false,
  isLoading: false,
  rememberMe: false,
  errors: {},
  cleanupFunctions: [],
};

/**
 * 页面容器引用
 */
let pageContainer = null;
let formContainer = null;
let loginCard = null;
let submitButton = null;

/**
 * 表单验证器
 */
let validator = null;

/**
 * 输入框引用
 */
let usernameInput = null;
let passwordInput = null;
let rememberCheckbox = null;

/**
 * 渲染登录页面
 * @param {HTMLElement} container - 页面容器
 */
export function render(container) {
  pageContainer = container;

  // 检查是否已登录
  if (isAuthenticated()) {
    navigate('/');
    return;
  }

  // 创建页面结构
  createPageStructure();

  // 初始化表单验证器
  initFormValidator();

  // 绑定事件
  bindEvents();

  pageState.initialized = true;
}

/**
 * 创建页面结构
 */
function createPageStructure() {
  // 清空容器
  pageContainer.innerHTML = '';

  // 创建页面主容器
  const mainContainer = document.createElement('div');
  mainContainer.className = 'login-page';
  mainContainer.style.cssText = `
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: var(--spacing-xl);
    background: linear-gradient(135deg, rgba(255, 184, 77, 0.1), rgba(255, 184, 77, 0.05));
    position: relative;
  `;

  // 添加装饰元素
  addDecorations(mainContainer);

  // 创建标题区域
  createHeader(mainContainer);

  // 创建登录卡片
  createLoginForm(mainContainer);

  // 创建底部链接
  createFooterLinks(mainContainer);

  // 添加到容器
  pageContainer.appendChild(mainContainer);
}

/**
 * 添加装饰元素
 */
function addDecorations(container) {
  // 左上角装饰箭头
  const leftArrow = document.createElement('div');
  leftArrow.style.cssText = `
    position: absolute;
    top: 20px;
    left: 20px;
    width: 80px;
    height: 80px;
    opacity: 0.3;
    pointer-events: none;
  `;
  leftArrow.innerHTML = `
    <svg viewBox="0 0 100 100" style="width: 100%; height: 100%;">
      <path d="M 20 50 L 80 50" stroke="var(--color-primary)" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M 60 30 L 80 50 L 60 70" stroke="var(--color-primary)" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
  container.appendChild(leftArrow);

  // 右上角装饰星星
  const rightStar = document.createElement('div');
  rightStar.style.cssText = `
    position: absolute;
    top: 30px;
    right: 30px;
    width: 60px;
    height: 60px;
    opacity: 0.3;
    pointer-events: none;
  `;
  rightStar.innerHTML = `
    <svg viewBox="0 0 100 100" style="width: 100%; height: 100%;">
      <path d="M 50 10 L 55 40 L 90 40 L 65 55 L 75 90 L 50 70 L 25 90 L 35 55 L 10 40 L 45 40 Z" 
            fill="var(--color-secondary)" stroke="var(--color-secondary)" stroke-width="2"/>
    </svg>
  `;
  container.appendChild(rightStar);

  // 底部波浪装饰
  const bottomWave = document.createElement('div');
  bottomWave.style.cssText = `
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 100px;
    opacity: 0.2;
    pointer-events: none;
  `;
  bottomWave.innerHTML = `
    <svg viewBox="0 0 1200 100" preserveAspectRatio="none" style="width: 100%; height: 100%;">
      <path d="M 0 50 Q 150 20 300 50 T 600 50 T 900 50 T 1200 50 L 1200 100 L 0 100 Z" 
            fill="var(--color-primary)" opacity="0.3"/>
      <path d="M 0 60 Q 150 40 300 60 T 600 60 T 900 60 T 1200 60 L 1200 100 L 0 100 Z" 
            fill="var(--color-secondary)" opacity="0.2"/>
    </svg>
  `;
  container.appendChild(bottomWave);
}

/**
 * 创建标题区域
 */
function createHeader(container) {
  const header = document.createElement('div');
  header.className = 'login-header';
  header.style.cssText = `
    text-align: center;
    margin-bottom: var(--spacing-xl);
    animation: fadeInDown 0.6s ease-out;
  `;

  // Logo图标
  const logo = document.createElement('div');
  logo.style.cssText = `
    width: 100px;
    height: 100px;
    margin: 0 auto var(--spacing-lg);
    position: relative;
  `;
  logo.innerHTML = `
    <svg viewBox="0 0 100 100" style="width: 100%; height: 100%;">
      <!-- 手绘风格的圆形 -->
      <circle cx="50" cy="50" r="40" fill="var(--color-primary)" opacity="0.8" 
              stroke="var(--color-primary)" stroke-width="3"/>
      <circle cx="50" cy="50" r="35" fill="white" opacity="0.9"/>
      <!-- 手绘风格的人形 -->
      <circle cx="50" cy="30" r="8" fill="var(--color-primary)" stroke="var(--color-primary)" stroke-width="2"/>
      <path d="M 50 38 L 50 55" stroke="var(--color-primary)" stroke-width="3" stroke-linecap="round"/>
      <path d="M 50 55 L 35 70" stroke="var(--color-primary)" stroke-width="3" stroke-linecap="round"/>
      <path d="M 50 55 L 65 70" stroke="var(--color-primary)" stroke-width="3" stroke-linecap="round"/>
      <path d="M 35 45 L 50 45" stroke="var(--color-primary)" stroke-width="3" stroke-linecap="round"/>
      <path d="M 50 45 L 65 45" stroke="var(--color-primary)" stroke-width="3" stroke-linecap="round"/>
    </svg>
  `;
  header.appendChild(logo);

  // 主标题
  const title = document.createElement('h1');
  title.className = 'login-title';
  title.style.cssText = `
    font-size: var(--font-size-display);
    font-family: var(--font-family-handwrite);
    color: var(--color-primary);
    margin-bottom: var(--spacing-sm);
    font-weight: 700;
    text-shadow: 2px 2px 0 rgba(255, 184, 77, 0.3);
  `;
  title.textContent = '欢迎回来！';
  header.appendChild(title);

  // 副标题
  const subtitle = document.createElement('p');
  subtitle.className = 'login-subtitle';
  subtitle.style.cssText = `
    font-size: var(--font-size-md);
    color: var(--color-text-light);
    font-family: var(--font-family-handwrite);
  `;
  subtitle.textContent = '登录开启你的校园冒险之旅';
  header.appendChild(subtitle);

  container.appendChild(header);
}

/**
 * 创建登录表单
 */
function createLoginForm(container) {
  formContainer = document.createElement('div');
  formContainer.className = 'login-form-container';
  formContainer.style.cssText = `
    width: 100%;
    max-width: 400px;
    animation: fadeInUp 0.6s ease-out;
  `;

  // 创建登录卡片
  loginCard = createCard({
    compact: false,
    className: 'login-card',
  }, formContainer);

  // 添加手绘风格样式
  loginCard.setStyle({
    padding: 'var(--spacing-xl)',
    position: 'relative',
    background: 'var(--color-bg-card)',
  });

  // 创建表单元素
  createFormInputs(loginCard);

  container.appendChild(formContainer);
}

/**
 * 创建表单输入框
 */
function createFormInputs(card) {
  const form = document.createElement('form');
  form.className = 'login-form';
  form.setAttribute('novalidate', '');

  // 用户名输入组
  const usernameGroup = createInputGroup('username', '账号', '请输入账号', 'text');
  usernameInput = usernameGroup.querySelector('.input');
  form.appendChild(usernameGroup);

  // 密码输入组
  const passwordGroup = createInputGroup('password', '密码', '请输入密码', 'password');
  passwordInput = passwordGroup.querySelector('.input');
  form.appendChild(passwordGroup);

  // 记住登录状态复选框
  const rememberGroup = document.createElement('div');
  rememberGroup.className = 'input-group';
  rememberGroup.style.cssText = `
    margin-bottom: var(--spacing-lg);
    display: flex;
    align-items: center;
    gap: var(--spacing-sm);
  `;

  rememberCheckbox = document.createElement('input');
  rememberCheckbox.type = 'checkbox';
  rememberCheckbox.id = 'remember-me';
  rememberCheckbox.className = 'remember-checkbox';
  rememberCheckbox.style.cssText = `
    width: 20px;
    height: 20px;
    cursor: pointer;
    accent-color: var(--color-primary);
    border: 2px solid var(--color-border-handdrawn);
    border-radius: var(--radius-sm);
  `;
  rememberGroup.appendChild(rememberCheckbox);

  const rememberLabel = document.createElement('label');
  rememberLabel.className = 'remember-label';
  rememberLabel.setAttribute('for', 'remember-me');
  rememberLabel.style.cssText = `
    font-size: var(--font-size-sm);
    color: var(--color-text-light);
    font-family: var(--font-family-handwrite);
    cursor: pointer;
    user-select: none;
  `;
  rememberLabel.textContent = '记住登录状态';
  rememberGroup.appendChild(rememberLabel);

  form.appendChild(rememberGroup);

  // 错误提示区域
  const errorContainer = document.createElement('div');
  errorContainer.className = 'error-container';
  errorContainer.style.cssText = `
    margin-bottom: var(--spacing-md);
    min-height: 40px;
  `;
  form.appendChild(errorContainer);

  // 提交按钮
  const buttonContainer = document.createElement('div');
  buttonContainer.className = 'button-container';
  buttonContainer.style.cssText = `
    display: flex;
    justify-content: center;
  `;

  submitButton = createButton({
    text: '登录',
    type: 'primary',
    size: 'lg',
    className: 'login-submit-btn',
    onClick: handleLoginSubmit,
  }, buttonContainer);

  form.appendChild(buttonContainer);

  // 添加表单到卡片
  card.addChild(form);
}

/**
 * 创建输入组
 */
function createInputGroup(name, label, placeholder, type) {
  const group = document.createElement('div');
  group.className = 'input-group';
  group.style.cssText = `
    margin-bottom: var(--spacing-lg);
  `;

  // 标签
  const labelElement = document.createElement('label');
  labelElement.className = 'input-label';
  labelElement.setAttribute('for', name);
  labelElement.textContent = label;
  group.appendChild(labelElement);

  // 输入框容器
  const inputWrapper = document.createElement('div');
  inputWrapper.className = 'input-wrapper';
  inputWrapper.style.cssText = `
    position: relative;
  `;

  // 输入框
  const input = document.createElement('input');
  input.className = 'input';
  input.id = name;
  input.name = name;
  input.type = type;
  input.placeholder = placeholder;
  input.setAttribute('autocomplete', type === 'password' ? 'current-password' : 'username');
  input.style.cssText = `
    width: 100%;
    padding: var(--spacing-md);
    border: 2px solid var(--color-border-handdrawn);
    border-radius: var(--radius-md);
    font-size: var(--font-size-md);
    font-family: var(--font-family-base);
    background: var(--color-bg-card);
    color: var(--color-text);
    transition: all var(--transition-fast);
    outline: none;
    box-sizing: border-box;
  `;
  inputWrapper.appendChild(input);

  // 错误提示
  const errorElement = document.createElement('div');
  errorElement.className = 'input-error-message';
  errorElement.id = `${name}-error`;
  errorElement.style.cssText = `
    color: var(--color-error);
    font-size: var(--font-size-xs);
    margin-top: var(--spacing-xs);
    display: none;
  `;
  inputWrapper.appendChild(errorElement);

  group.appendChild(inputWrapper);

  return group;
}

/**
 * 创建底部链接
 */
function createFooterLinks(container) {
  const footer = document.createElement('div');
  footer.className = 'login-footer';
  footer.style.cssText = `
    text-align: center;
    margin-top: var(--spacing-xl);
    animation: fadeIn 0.8s ease-out;
  `;

  const text = document.createElement('span');
  text.style.cssText = `
    font-size: var(--font-size-md);
    color: var(--color-text-light);
    font-family: var(--font-family-handwrite);
  `;
  text.textContent = '还没有账号？';
  footer.appendChild(text);

  const link = document.createElement('a');
  link.className = 'login-link';
  link.style.cssText = `
    font-size: var(--font-size-md);
    color: var(--color-primary);
    font-family: var(--font-family-handwrite);
    font-weight: 500;
    text-decoration: none;
    cursor: pointer;
    margin-left: var(--spacing-xs);
    transition: color var(--transition-fast);
  `;
  link.textContent = '立即注册';
  link.addEventListener('click', (e) => {
    e.preventDefault();
    navigate('/register');
  });
  footer.appendChild(link);

  container.appendChild(footer);
}

/**
 * 初始化表单验证器
 */
function initFormValidator() {
  validator = new FormValidator();

  // 添加验证规则
  validator.addRule('username', [
    (value) => required(value, '请输入账号'),
    (value) => username(value, { minLength: 3, maxLength: 20 }),
  ]);

  validator.addRule('password', [
    (value) => required(value, '请输入密码'),
    (value) => length(value, 6, 20, '密码长度应为6-20个字符'),
  ]);
}

/**
 * 绑定事件
 */
function bindEvents() {
  // 实时验证
  const validateUsername = debounce(() => {
    validateField('username', usernameInput.value);
  }, 300);

  const validatePassword = debounce(() => {
    validateField('password', passwordInput.value);
  }, 300);

  usernameInput.addEventListener('input', validateUsername);
  usernameInput.addEventListener('blur', () => {
    validateField('username', usernameInput.value);
  });

  passwordInput.addEventListener('input', validatePassword);
  passwordInput.addEventListener('blur', () => {
    validateField('password', passwordInput.value);
  });

  // 表单提交
  const form = formContainer.querySelector('.login-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    handleLoginSubmit();
  });

  // 保存清理函数
  pageState.cleanupFunctions.push(() => {
    usernameInput.removeEventListener('input', validateUsername);
    usernameInput.removeEventListener('blur', validateUsername);
    passwordInput.removeEventListener('input', validatePassword);
    passwordInput.removeEventListener('blur', validatePassword);
  });
}

/**
 * 验证单个字段
 */
function validateField(field, value) {
  const result = validator.validateField(field, value);

  const input = field === 'username' ? usernameInput : passwordInput;
  const errorElement = document.getElementById(`${field}-error`);

  if (!result.valid) {
    input.classList.add('input-error');
    errorElement.textContent = result.message;
    errorElement.style.display = 'block';
    pageState.errors[field] = result.message;
  } else {
    input.classList.remove('input-error');
    errorElement.style.display = 'none';
    delete pageState.errors[field];
  }

  return result.valid;
}

/**
 * 处理登录提交
 */
async function handleLoginSubmit() {
  if (pageState.isLoading) return;

  // 验证表单
  const formData = {
    username: usernameInput.value.trim(),
    password: passwordInput.value,
  };

  const isValid = validator.validate(formData);

  // 显示所有验证错误
  validator.getAllErrors();
  const errors = validator.getAllErrors();
  Object.keys(errors).forEach(field => {
    validateField(field, formData[field]);
  });

  if (!isValid) {
    showError('请检查表单填写是否正确');
    return;
  }

  // 开始登录
  try {
    pageState.isLoading = true;
    submitButton.setLoading(true);
    clearError();

    // 执行登录
    const result = await login(formData.username, formData.password);

    if (result.success) {
      // 保存记住登录状态
      if (rememberCheckbox.checked) {
        localStorage.setItem('rememberMe', 'true');
      }

      // 显示成功提示
      showSuccess('登录成功！正在跳转...');

      // 延迟跳转，让用户看到成功提示
      setTimeout(() => {
        navigate('/');
      }, 800);
    }
  } catch (error) {
    console.error('登录失败:', error);
    showError(error.message || '登录失败，请重试');
    pageState.isLoading = false;
    submitButton.setLoading(false);
  }
}

/**
 * 显示错误提示
 */
function showError(message) {
  const errorContainer = formContainer.querySelector('.error-container');
  errorContainer.innerHTML = '';

  const errorBox = document.createElement('div');
  errorBox.className = 'error-message-box';
  errorBox.style.cssText = `
    background: rgba(255, 107, 107, 0.1);
    border: 2px solid var(--color-error);
    border-radius: var(--radius-md);
    padding: var(--spacing-md);
    color: var(--color-error);
    font-size: var(--font-size-sm);
    font-family: var(--font-family-handwrite);
    display: flex;
    align-items: center;
    gap: var(--spacing-sm);
    animation: shake 0.5s ease-in-out;
  `;

  // 错误图标
  errorBox.innerHTML = `
    <svg viewBox="0 0 24 24" width="20" height="20" fill="var(--color-error)">
      <path d="M 12 2 C 6.48 2 2 6.48 2 12 s 4.48 10 10 10 s 10 -4.48 10 -10 S 17.52 2 12 2 Z M 13 17 h -2 v -2 h 2 v 2 Z M 13 13 h -2 V 7 h 2 v 6 Z"/>
    </svg>
    <span>${message}</span>
  `;

  errorContainer.appendChild(errorBox);
}

/**
 * 显示成功提示
 */
function showSuccess(message) {
  const errorContainer = formContainer.querySelector('.error-container');
  errorContainer.innerHTML = '';

  const successBox = document.createElement('div');
  successBox.className = 'success-message-box';
  successBox.style.cssText = `
    background: rgba(76, 175, 80, 0.1);
    border: 2px solid #4CAF50;
    border-radius: var(--radius-md);
    padding: var(--spacing-md);
    color: #4CAF50;
    font-size: var(--font-size-sm);
    font-family: var(--font-family-handwrite);
    display: flex;
    align-items: center;
    gap: var(--spacing-sm);
    animation: fadeIn 0.3s ease-out;
  `;

  // 成功图标
  successBox.innerHTML = `
    <svg viewBox="0 0 24 24" width="20" height="20" fill="#4CAF50">
      <path d="M 12 2 C 6.48 2 2 6.48 2 12 s 4.48 10 10 10 s 10 -4.48 10 -10 S 17.52 2 12 2 Z M 10 17 l -5 -5 l 1.41 -1.41 L 10 14.17 l 7.59 -7.59 L 19 8 l -9 9 Z"/>
    </svg>
    <span>${message}</span>
  `;

  errorContainer.appendChild(successBox);
}

/**
 * 清除错误提示
 */
function clearError() {
  const errorContainer = formContainer.querySelector('.error-container');
  errorContainer.innerHTML = '';
}

/**
 * 清理页面
 */
export function cleanup() {
  // 执行所有清理函数
  pageState.cleanupFunctions.forEach(fn => fn());

  // 清空容器
  if (pageContainer) {
    pageContainer.innerHTML = '';
  }

  // 重置状态
  pageState = {
    initialized: false,
    isLoading: false,
    rememberMe: false,
    errors: {},
    cleanupFunctions: [],
  };

  // 清空引用
  pageContainer = null;
  formContainer = null;
  loginCard = null;
  submitButton = null;
  usernameInput = null;
  passwordInput = null;
  rememberCheckbox = null;
  validator = null;

  console.log('登录页面已清理');
}

/**
 * 获取页面状态
 */
export function getPageState() {
  return { ...pageState };
}

export default {
  render,
  cleanup,
  getPageState,
};