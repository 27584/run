/**
 * 应用主入口文件
 * 负责初始化应用各个模块
 */

import { initRouter, registerRoutes as setupRoutes, navigate } from './router.js';
import { initAuth, isAuthenticated } from './auth.js';
import { initAPI } from './api.js';
import { state } from './state.js';
import { APP_CONFIG } from './config.js';
import * as loginPage from './pages/login.js';
import * as registerPage from './pages/register.js';
import * as homePage from './pages/home.js';
import * as runningPage from './pages/running.js';
import * as tracksPage from './pages/tracks.js';
import * as leaderboardPage from './pages/leaderboard.js';
import * as profilePage from './pages/profile.js';
import { initNavbar } from './components/navbar.js';

/**
 * 应用主类
 */
class App {
  constructor() {
    this.isInitialized = false;
    this.state = state;
  }

  /**
   * 初始化应用
   */
  async init() {
    try {
      console.log(`初始化应用: ${APP_CONFIG.name} v${APP_CONFIG.version}`);

      // 1. 初始化 API
      await initAPI();

      // 2. 初始化认证模块
      await initAuth();

      // 3. 注册路由
      this.registerRoutes();

      // 4. 初始化路由
      initRouter();

      // 5. 初始化导航栏
      this.navbar = initNavbar();

      // 6. 标记初始化完成
      this.isInitialized = true;

      console.log('✅ 应用初始化完成');

      // 隐藏加载屏幕
      this.hideLoadingScreen();

      // 触发应用就绪事件
      this.state.emit('app:ready');
    } catch (error) {
      console.error('应用初始化失败:', error);

      // 即使出错也隐藏加载屏幕，显示错误
      this.hideLoadingScreen();

      this.state.emit('app:error', error);
    }
  }

  /**
   * 注册所有路由
   */
  registerRoutes() {
    const pageContainer = document.getElementById('page-container');
    const navbar = document.getElementById('navbar');

    const renderPage = (pageModule) => {
      return (route) => {
        pageModule.render(pageContainer, route);
        state.set('currentPage', route.path);
      };
    };

    const showNavbar = () => {
      if (navbar) navbar.classList.remove('hidden');
    };

    const hideNavbar = () => {
      if (navbar) navbar.classList.add('hidden');
    };

    setupRoutes({
      '/login': (route) => {
        hideNavbar();
        renderPage(loginPage)(route);
      },
      '/register': (route) => {
        hideNavbar();
        renderPage(registerPage)(route);
      },
      '/': (route) => {
        if (!isAuthenticated()) {
          navigate('/login');
          return;
        }
        showNavbar();
        renderPage(homePage)(route);
      },
      '/running': (route) => {
        if (!isAuthenticated()) {
          navigate('/login');
          return;
        }
        showNavbar();
        renderPage(runningPage)(route);
      },
      '/tracks': (route) => {
        if (!isAuthenticated()) {
          navigate('/login');
          return;
        }
        showNavbar();
        renderPage(tracksPage)(route);
      },
      '/leaderboard': (route) => {
        if (!isAuthenticated()) {
          navigate('/login');
          return;
        }
        showNavbar();
        renderPage(leaderboardPage)(route);
      },
      '/profile': (route) => {
        if (!isAuthenticated()) {
          navigate('/login');
          return;
        }
        showNavbar();
        renderPage(profilePage)(route);
      },
    });
  }

  /**
   * 隐藏加载屏幕
   */
  hideLoadingScreen() {
    const loadingScreen = document.getElementById('loading-screen');
    if (loadingScreen) {
      setTimeout(() => {
        loadingScreen.classList.add('hidden');
        // 动画结束后从DOM中移除
        setTimeout(() => {
          if (loadingScreen.parentNode) {
            loadingScreen.parentNode.removeChild(loadingScreen);
          }
        }, 500);
      }, 300);
    }
  }

  /**
   * 获取应用状态
   */
  getState(key) {
    return this.state.get(key);
  }

  /**
   * 设置应用状态
   */
  setState(key, value) {
    this.state.set(key, value);
  }

  /**
   * 订阅状态变化
   */
  subscribe(key, callback) {
    return this.state.subscribe(key, callback);
  }
}

// 创建应用实例
const app = new App();

// DOM 加载完成后初始化应用
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => app.init());
} else {
  app.init();
}

// 导出应用实例供其他模块使用
export default app;
export { App };