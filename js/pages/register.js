/**
 * 注册页面
 * 功能：注册表单、表单验证、手绘风格UI、跳转登录页面、注册成功跳转主页
 */

import { state } from '../state.js';
import { navigate } from '../router.js';
import { register, isAuthenticated } from '../auth.js';
import { Card, createCard } from '../components/card.js';
import { Button, createButton } from '../components/button.js';
import { FormValidator, required, length, username, password, confirmPassword } from '../utils/validators.js';
import { generateId, debounce } from '../utils/helpers.js';

/**
 * 页面状态
 */
let pageState = {
  initialized: false,
  isLoading: false,
  errors: {},
  cleanupFunctions: [],
};

/**
 * 页面容器引用
 */
let pageContainer = null;
let formContainer = null;
let registerCard = null;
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
let confirmPasswordInput = null;
let nicknameInput = null;

/**
 * 渲染注册页面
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
  mainContainer.className = 'register-page';
  mainContainer.style.cssText = `
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: var(--spacing-xl);
    background: linear-gradient(135deg, rgba(76, 175, 80, 0.1), rgba(76, 175, 80, 0.05));
    position: relative;
  `;

  // 添加装饰元素
  addDecorations(mainContainer);

  // 创建标题区域
  createHeader(mainContainer);

  // 创建注册卡片
  createRegisterForm(mainContainer);

  // 创建底部链接
  createFooterLinks(mainContainer);

  // 添加到容器
  pageContainer.appendChild(mainContainer);
}

/**
 * 添加装饰元素
 */
function addDecorations(container) {
  // 左上角装饰涂鸦
  const leftScribble = document.createElement('div');
  leftScribble.style.cssText = `
    position: absolute;
    top: 30px;
    left: 30px;
    width: 70px;
    height: 70px;
    opacity: 0.3;
    pointer-events: none;
  `;
  leftScribble.innerHTML = `
    <svg viewBox="0 0 100 100" style="width: 100%; height: 100%;">
      <!-- 手绘风格的涂鸦 -->
      <path d="M 20 30 Q 30 20 40 30 T 60 30" stroke="#4CAF50" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M 25 50 Q 35 40 45 50 T 65 50" stroke="#4CAF50" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M 30 70 Q 40 60 50 70 T 70 70" stroke="#4CAF50" stroke-width="3" fill="none" stroke-linecap="round"/>
    </svg>
  `;
  container.appendChild(leftScribble);

  // 右上角装饰花朵
  const rightFlower = document.createElement('div');
  rightFlower.style.cssText = `
    position: absolute;
    top: 20px;
    right: 20px;
    width: 80px;
    height: 80px;
    opacity: 0.3;
    pointer-events: none;
  `;
  rightFlower.innerHTML = `
    <svg viewBox="0 0 100 100" style="width: 100%; height: 100%;">
      <!-- 手绘风格的花朵 -->
      <circle cx="50" cy="50" r="10" fill="var(--color-secondary)" opacity="0.8"/>
      <circle cx="50" cy="30" r="12" fill="var(--color-primary)" opacity="0.6"/>
      <circle cx="70" cy="50" r="12" fill="var(--color-primary)" opacity="0.6"/>
      <circle cx="50" cy="70" r="12" fill="var(--color-primary)" opacity="0.6"/>
      <circle cx="30" cy="50" r="12" fill="var(--color-primary)" opacity="0.6"/>
      <!-- 叶子 -->
      <path d="M 45 85 Q 35 90 30 85 Q 35 75 45 85" fill="var(--color-accent)" opacity="0.5"/>
      <path d="M 55 85 Q 65 90 70 85 Q 65 75 55 85" fill="var(--color-accent)" opacity="0.5"/>
    </svg>
  `;
  container.appendChild(rightFlower);

  // 底部云朵装饰
  const bottomCloud = document.createElement('div');
  bottomCloud.style.cssText = `
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 120px;
    opacity: 0.2;
    pointer-events: none;
  `;
  bottomCloud.innerHTML = `
    <svg viewBox="0 0 1200 120" preserveAspectRatio="none" style="width: 100%; height: 100%;">
      <!-- 手绘风格的云朵 -->
      <ellipse cx="100" cy="80" rx="80" ry="40" fill="var(--color-secondary)" opacity="0.3"/>
      <ellipse cx="250" cy="70" rx="100" ry="50" fill="var(--color-primary)" opacity="0.2"/>
      <ellipse cx="450" cy="90" rx="90" ry="30" fill="var(--color-secondary)" opacity="0.3"/>
      <ellipse cx="700" cy="80" rx="120" ry="40" fill="var(--color-primary)" opacity="0.2"/>
      <ellipse cx="900" cy="70" rx="80" ry="50" fill="var(--color-secondary)" opacity="0.3"/>
      <ellipse cx="1100" cy="85" rx="90" ry="35" fill="var(--color-primary)" opacity="0.2"/>
    </svg>
  `;
  container.appendChild(bottomCloud);
}

/**
 * 创建标题区域
 */
function createHeader(container) {
  const header = document.createElement('div');
  header.className = 'register-header';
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
      <circle cx="50" cy="50" r="40" fill="#4CAF50" opacity="0.8" 
              stroke="#4CAF50" stroke-width="3"/>
      <circle cx="50" cy="50" r="35" fill="white" opacity="0.9"/>
      <!-- 手绘风格的人形（带星星装饰） -->
      <circle cx="50" cy="30" r="8" fill="#4CAF50" stroke="#4CAF50" stroke-width="2"/>
      <path d="M 50 38 L 50 55" stroke="#4CAF50" stroke-width="3" stroke-linecap="round"/>
      <path d="M 50 55 L 35 70" stroke="#4CAF50" stroke-width="3" stroke-linecap="round"/>
      <path d="M 50 55 L 65 70" stroke="#4CAF50" stroke-width="3" stroke-linecap="round"/>
      <path d="M 35 45 L 50 45" stroke="#4CAF50" stroke-width="3" stroke-linecap="round"/>
      <path d="M 50 45 L 65 45" stroke="#4CAF50" stroke-width="3" stroke-linecap="round"/>
      <!-- 星星装饰 -->
      <path d="M 75 20 L 78 25 L 83 25 L 79 28 L 81 33 L 75 30 L 69 33 L 71 28 L 67 25 L 72 25 Z" 
            fill="var(--color-primary)" opacity="0.6"/>
    </svg>
  `;
  header.appendChild(logo);

  // 主标题
  const title = document.createElement('h1');
  title.className = 'register-title';
  title.style.cssText = `
    font-size: var(--font-size-display);
    font-family: var(--font-family-handwrite);
    color: #4CAF50;
    margin-bottom: var(--spacing-sm);
    font-weight: 700;
    text-shadow: 2px 2px 0 rgba(76, 175, 80, 0.3);
  `;
  title.textContent = '加入我们！';
  header.appendChild(title);

  // 副标题
  const subtitle = document.createElement('p');
  subtitle.className = 'register-subtitle';
  subtitle.style.cssText = `
    font-size: var(--font-size-md);
    color: var(--color-text-light);
    font-family: var(--font-family-handwrite);
  `;
  subtitle.textContent = '注册开启你的校园冒险之旅';
  header.appendChild(subtitle);

  container.appendChild(header);
}

/**
 * 创建注册表单
 */
function createRegisterForm(container) {
  formContainer = document.createElement('div');
  formContainer.className = 'register-form-container';
  formContainer.style.cssText = `
    width: 100%;
    max-width: 400px;
    animation: fadeInUp 0.6s ease-out;
  `;

  // 创建注册卡片
  registerCard = createCard({
    compact: false,
    className: 'register-card',
  }, formContainer);

  // 添加手绘风格样式
  registerCard.setStyle({
    padding: 'var(--spacing-xl)',
    position: 'relative',
    background: 'var(--color-bg-card)',
  });

  // 创建表单元素
  createFormInputs(registerCard);

  container.appendChild(formContainer);
}

/**
 * 创建表单输入框
 */
function createFormInputs(card) {
  const form = document.createElement('form');
  form.className = 'register-form';
  form.setAttribute('novalidate', '');

  // 用户名输入组
  const usernameGroup = createInputGroup('username', '账号', '请输入账号（3-20字符）', 'text');
  usernameInput = usernameGroup.querySelector('.input');
  form.appendChild(usernameGroup);

  // 昵称输入组
  const nicknameGroup = createInputGroup('nickname', '昵称', '请输入昵称（可选）', 'text');
  nicknameInput = nicknameGroup.querySelector('.input');
  form.appendChild(nicknameGroup);

  // 密码输入组
  const passwordGroup = createInputGroup('password', '密码', '请输入密码（6-20字符）', 'password');
  passwordInput = passwordGroup.querySelector('.input');
  form.appendChild(passwordGroup);

  // 确认密码输入组
  const confirmPasswordGroup = createInputGroup('confirmPassword', '确认密码', '请再次输入密码', 'password');
  confirmPasswordInput = confirmPasswordGroup.querySelector('.input');
  form.appendChild(confirmPasswordGroup);

  // 密码强度提示
  const passwordStrengthContainer = document.createElement('div');
  passwordStrengthContainer.className = 'password-strength-container';
  passwordStrengthContainer.style.cssText = `
    margin-bottom: var(--spacing-lg);
    padding: var(--spacing-sm) var(--spacing-md);
    background: rgba(255, 184, 77, 0.1);
    border-radius: var(--radius-sm);
    display: none;
  `;

  const strengthLabel = document.createElement('div');
  strengthLabel.className = 'strength-label';
  strengthLabel.style.cssText = `
    font-size: var(--font-size-xs);
    color: var(--color-text-light);
    font-family: var(--font-family-handwrite);
    margin-bottom: var(--spacing-xs);
  `;
  strengthLabel.textContent = '密码强度提示：';
  passwordStrengthContainer.appendChild(strengthLabel);

  const strengthTips = document.createElement('ul');
  strengthTips.className = 'strength-tips';
  strengthTips.style.cssText = `
    font-size: var(--font-size-xs);
    color: var(--color-text-light);
    font-family: var(--font-family-base);
    padding-left: var(--spacing-md);
    margin: 0;
  `;
  strengthTips.innerHTML = `
    <li style="margin-bottom: 4px;">• 建议包含字母和数字</li>
    <li style="margin-bottom: 4px;">• 建议长度不少于8个字符</li>
    <li>• 可包含特殊字符增强安全性</li>
  `;
  passwordStrengthContainer.appendChild(strengthTips);

  form.appendChild(passwordStrengthContainer);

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
    text: '注册',
    type: 'primary',
    size: 'lg',
    className: 'register-submit-btn',
    onClick: handleRegisterSubmit,
  }, buttonContainer);

  // 添加额外样式
  submitButton.addClass('btn-register');
  submitButton.setStyle({
    background: 'linear-gradient(135deg, #4CAF50, #66BB6A)',
  });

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
  input.setAttribute('autocomplete', type === 'password' ? 'new-password' : 'username');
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
  footer.className = 'register-footer';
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
  text.textContent = '已有账号？';
  footer.appendChild(text);

  const link = document.createElement('a');
  link.className = 'register-link';
  link.style.cssText = `
    font-size: var(--font-size-md);
    color: #4CAF50;
    font-family: var(--font-family-handwrite);
    font-weight: 500;
    text-decoration: none;
    cursor: pointer;
    margin-left: var(--spacing-xs);
    transition: color var(--transition-fast);
  `;
  link.textContent = '立即登录';
  link.addEventListener('click', (e) => {
    e.preventDefault();
    navigate('/login');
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
    (value) => password(value, { minLength: 6, requireNumber: false, requireLetter: false }),
  ]);

  validator.addRule('confirmPassword', [
    (value) => required(value, '请确认密码'),
    (value) => confirmPassword(passwordInput ? passwordInput.value : '', value, '两次输入的密码不一致'),
  ]);

  // 昵称可选，不做强制验证
  validator.addRule('nickname', [
    (value) => {
      if (!value) return { valid: true, message: '' };
      return length(value, 2, 20, '昵称长度应为2-20个字符');
    },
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
    // 密码改变时重新验证确认密码
    if (confirmPasswordInput.value) {
      validateField('confirmPassword', confirmPasswordInput.value);
    }
    // 显示密码强度提示
    showPasswordStrength(passwordInput.value);
  }, 300);

  const validateConfirmPassword = debounce(() => {
    validateField('confirmPassword', confirmPasswordInput.value);
  }, 300);

  const validateNickname = debounce(() => {
    if (nicknameInput.value) {
      validateField('nickname', nicknameInput.value);
    }
  }, 300);

  usernameInput.addEventListener('input', validateUsername);
  usernameInput.addEventListener('blur', () => {
    validateField('username', usernameInput.value);
  });

  passwordInput.addEventListener('input', validatePassword);
  passwordInput.addEventListener('blur', () => {
    validateField('password', passwordInput.value);
    showPasswordStrength(passwordInput.value);
  });

  confirmPasswordInput.addEventListener('input', validateConfirmPassword);
  confirmPasswordInput.addEventListener('blur', () => {
    validateField('confirmPassword', confirmPasswordInput.value);
  });

  nicknameInput.addEventListener('input', validateNickname);
  nicknameInput.addEventListener('blur', () => {
    if (nicknameInput.value) {
      validateField('nickname', nicknameInput.value);
    }
  });

  // 表单提交
  const form = formContainer.querySelector('.register-form');
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    handleRegisterSubmit();
  });

  // 保存清理函数
  pageState.cleanupFunctions.push(() => {
    usernameInput.removeEventListener('input', validateUsername);
    usernameInput.removeEventListener('blur', validateUsername);
    passwordInput.removeEventListener('input', validatePassword);
    passwordInput.removeEventListener('blur', validatePassword);
    confirmPasswordInput.removeEventListener('input', validateConfirmPassword);
    confirmPasswordInput.removeEventListener('blur', validateConfirmPassword);
    nicknameInput.removeEventListener('input', validateNickname);
    nicknameInput.removeEventListener('blur', validateNickname);
  });
}

/**
 * 显示密码强度提示
 */
function showPasswordStrength(password) {
  const strengthContainer = formContainer.querySelector('.password-strength-container');

  if (password && password.length > 0) {
    strengthContainer.style.display = 'block';

    // 根据密码强度更新提示颜色
    let strengthColor = '#FFB84D'; // 默认橙色（中等强度）
    let hasLetter = /[a-zA-Z]/.test(password);
    let hasNumber = /\d/.test(password);
    let hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(password);
    let lengthOk = password.length >= 8;

    if (hasLetter && hasNumber && (hasSpecial || lengthOk)) {
      strengthColor = '#4CAF50'; // 绿色（强）
    } else if (password.length < 6) {
      strengthColor = '#FF6B6B'; // 红色（弱）
    }

    strengthContainer.style.background = `rgba(${strengthColor === '#4CAF50' ? '76, 175, 80' : strengthColor === '#FF6B6B' ? '255, 107, 107' : '255, 184, 77'}, 0.1)`;
    strengthContainer.style.borderLeft = `3px solid ${strengthColor}`;
  } else {
    strengthContainer.style.display = 'none';
  }
}

/**
 * 验证单个字段
 */
function validateField(field, value) {
  // 确认密码需要特殊处理
  if (field === 'confirmPassword' && validator) {
    validator.addRule('confirmPassword', [
      (val) => required(val, '请确认密码'),
      (val) => confirmPassword(passwordInput.value, val, '两次输入的密码不一致'),
    ]);
  }

  const result = validator.validateField(field, value);

  const inputMap = {
    username: usernameInput,
    password: passwordInput,
    confirmPassword: confirmPasswordInput,
    nickname: nicknameInput,
  };

  const input = inputMap[field];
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
 * 处理注册提交
 */
async function handleRegisterSubmit() {
  if (pageState.isLoading) return;

  // 验证表单
  const formData = {
    username: usernameInput.value.trim(),
    nickname: nicknameInput.value.trim(),
    password: passwordInput.value,
    confirmPassword: confirmPasswordInput.value,
  };

  // 重新设置确认密码验证规则（确保密码匹配）
  validator.addRule('confirmPassword', [
    (value) => required(value, '请确认密码'),
    (value) => confirmPassword(formData.password, value, '两次输入的密码不一致'),
  ]);

  const isValid = validator.validate(formData);

  // 显示所有验证错误
  const errors = validator.getAllErrors();
  Object.keys(errors).forEach(field => {
    validateField(field, formData[field]);
  });

  if (!isValid) {
    showError('请检查表单填写是否正确');
    return;
  }

  // 开始注册
  try {
    pageState.isLoading = true;
    submitButton.setLoading(true);
    clearError();

    // 执行注册
    const result = await register({
      username: formData.username,
      password: formData.password,
      nickname: formData.nickname,
    });

    if (result.success) {
      // 显示成功提示
      showSuccess('注册成功！正在跳转...');

      // 延迟跳转，让用户看到成功提示
      setTimeout(() => {
        navigate('/');
      }, 800);
    }
  } catch (error) {
    console.error('注册失败:', error);
    showError(error.message || '注册失败，请重试');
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

  // 成功图标（带庆祝效果）
  successBox.innerHTML = `
    <svg viewBox="0 0 24 24" width="20" height="20" fill="#4CAF50">
      <path d="M 12 2 C 6.48 2 2 6.48 2 12 s 4.48 10 10 10 s 10 -4.48 10 -10 S 17.52 2 12 2 Z M 10 17 l -5 -5 l 1.41 -1.41 L 10 14.17 l 7.59 -7.59 L 19 8 l -9 9 Z"/>
    </svg>
    <span>${message}</span>
  `;

  errorContainer.appendChild(successBox);

  // 添加庆祝动画效果
  successBox.style.animation = 'fadeIn 0.3s ease-out, celebrate 0.8s ease-out';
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
    errors: {},
    cleanupFunctions: [],
  };

  // 清空引用
  pageContainer = null;
  formContainer = null;
  registerCard = null;
  submitButton = null;
  usernameInput = null;
  passwordInput = null;
  confirmPasswordInput = null;
  nicknameInput = null;
  validator = null;

  console.log('注册页面已清理');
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