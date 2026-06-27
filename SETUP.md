# UCAS校园游戏 - 配置指南

## 项目简介
这是一个基于地理位置的移动端校园社交游戏应用，采用手绘风格UI设计，使用纯HTML/CSS/JavaScript开发。

## 快速开始

### 1. 配置 Supabase（后端服务）

#### 1.1 创建 Supabase 项目
1. 访问 [Supabase官网](https://supabase.com)
2. 注册账号并登录
3. 创建新项目，记录以下信息：
   - 项目URL
   - Anon Key（匿名密钥）

#### 1.2 配置数据库表
在 Supabase Dashboard 的 SQL Editor 中运行以下SQL创建数据表：

```sql
-- 用户表
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  username VARCHAR(50) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  nickname VARCHAR(100),
  avatar_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 用户扩展信息表
CREATE TABLE profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  total_steps INTEGER DEFAULT 0,
  total_tracks INTEGER DEFAULT 0,
  game_days INTEGER DEFAULT 0,
  last_active TIMESTAMP WITH TIME ZONE
);

-- 在线状态表
CREATE TABLE online_status (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  is_online BOOLEAN DEFAULT false,
  latitude DECIMAL(10, 8),
  longitude DECIMAL(11, 8),
  last_seen TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 步数记录表
CREATE TABLE steps (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  steps_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(user_id, date)
);

-- 轨迹记录表
CREATE TABLE tracks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(200),
  description TEXT,
  distance DECIMAL(10, 2),
  duration INTEGER,
  coordinates JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
```

#### 1.3 配置 Storage（头像上传）
1. 在 Supabase Dashboard 进入 Storage
2. 创建名为 `avatars` 的存储桶
3. 设置访问权限：
   - Public读取
   - 需认证才能上传

#### 1.4 启用 Realtime
1. 在 Supabase Dashboard 进入 Database > Replication
2. 为 `online_status`、`steps` 表启用 Realtime

#### 1.5 更新配置文件
修改 `js/config.js` 文件：

```javascript
export const SUPABASE_CONFIG = {
  url: 'YOUR_SUPABASE_URL',  // 替换为你的项目URL
  anonKey: 'YOUR_SUPABASE_ANON_KEY',  // 替换为你的Anon Key
  enableRealtime: true
};
```

### 2. 配置高德地图

#### 2.1 申请高德地图 Key
1. 访问 [高德开放平台](https://lbs.amap.com)
2. 注册账号并登录
3. 进入"应用管理"创建新应用
4. 添加Web服务Key，选择"Web端(JS API)"
5. 记录Key和安全密钥（可选）

#### 2.2 更新配置文件
修改 `js/config.js` 文件：

```javascript
export const AMAP_CONFIG = {
  key: 'YOUR_AMAP_KEY',  // 替换为你的高德地图Key
  version: '2.0',
  plugins: ['AMap.Geolocation', 'AMap.Marker', 'AMap.Polyline']
};
```

同时修改 `index.html` 文件第16行：

```html
<script type="text/javascript" src="https://webapi.amap.com/maps?v=2.0&key=YOUR_AMAP_KEY"></script>
```

可选：添加安全密钥（第12行）：

```html
window._AMapSecurityConfig = {
  securityJsCode: 'YOUR_SECURITY_KEY'
}
```

### 3. 运行项目

#### 3.1 本地开发
直接在浏览器中打开 `index.html` 文件即可。

推荐使用 VS Code 的 Live Server 插件：
1. 安装 Live Server 插件
2. 右键 `index.html` 选择 "Open with Live Server"
3. 自动启动本地服务器并打开浏览器

#### 3.2 部署到静态托管平台

**Netlify部署：**
1. 注册 Netlify账号
2. 创建新站点，连接 Git仓库（如果使用Git）
3. 或直接拖拽项目文件夹到 Netlify
4. 无需构建配置，直接部署

**Vercel部署：**
1. 注册 Vercel账号
2. 创建新项目，导入 Git仓库
3. Framework Preset 选择 "Other"
4. 无需构建配置

**GitHub Pages部署：**
1. 创建 GitHub仓库
2. 推送项目文件到仓库
3. 在仓库 Settings > Pages 中启用 GitHub Pages
4. Source选择主分支

## 功能使用说明

### 用户系统
- 注册：输入账号、密码、昵称即可注册（无需邮箱验证）
- 登录：输入账号密码登录，可选择记住登录状态
- 个人信息：在个人中心页面可以修改昵称、上传头像

### 跑步计步功能
- 使用手机加速度传感器实时记录步数
- iOS设备需要授予运动与健身权限
- 显示今日步数和目标进度
- 步数排行榜查看

### "开盒"功能
- 在地图上实时显示所有在线玩家位置
- 点击玩家标记查看详细信息
- 促进线下真实互动

### 覆迹记录
- 开始记录运动轨迹
- 实时显示轨迹路线
- 保存轨迹并添加描述
- 查看历史轨迹列表

### 排行榜
- 查看步数、轨迹距离、活跃度排行
- 支持今日、本周、本月排名
- 实时更新排名数据

## 项目结构

```
ucas-campus-game/
├── index.html              # 主入口文件
├── css/
│   ├── main.css            # 主样式文件
│   ├── components.css      # 组件样式
│   ├── animations.css      # 动画样式
│   └── responsive.css      # 响应式样式
├── js/
│   ├── app.js              # 应用主入口
│   ├── config.js           # 配置文件
│   ├── router.js           # 路由系统
│   ├── auth.js             # 认证模块
│   ├── api.js              # API封装
│   ├── state.js            # 状态管理
│   ├── map.js              # 地图模块
│   ├── components/         # UI组件
│   │   ├── modal.js
│   │   ├── card.js
│   │   ├── button.js
│   │   └── navbar.js
│   ├── pages/              # 页面组件
│   │   ├── login.js
│   │   ├── register.js
│   │   ├── home.js
│   │   ├── running.js
│   │   ├── tracks.js
│   │   ├── profile.js
│   │   └── leaderboard.js
│   └── utils/
│       ├── helpers.js      # 工具函数
│       └── validators.js   # 表单验证
├── assets/
│   ├── icons/              # SVG手绘图标
│   │   ├── home.svg
│   │   ├── running.svg
│   │   ├── tracks.svg
│   │   ├── leaderboard.svg
│   │   ├── profile.svg
│   │   └── marker.svg
│   ├── images/             # 图片资源
│   └── fonts/              # 字体文件
└── SETUP.md                # 本配置文件
```

## 注意事项

1. **Supabase配置必须完成**，否则无法使用后端功能（注册、登录、数据存储等）
2. **高德地图Key必须配置**，否则地图功能无法正常显示
3. **HTTPS要求**：地理位置API和某些浏览器功能需要HTTPS环境（本地开发除外）
4. **iOS设备计步权限**：需要用户手动授予运动与健身权限
5. **浏览器兼容性**：
   - Chrome 80+、Firefox 75+、Safari 13+、Edge 80+
   - 移动端：iOS Safari 13+、Android Chrome 80+

## 开发模式

如果暂时没有配置 Supabase 或高德地图，项目支持模拟模式：

- **API模拟模式**：未配置 Supabase 时，使用 localStorage 模拟数据存储
- **地图占位符模式**：未配置高德地图时，显示占位符界面并提供浏览器原生定位

这样可以先体验界面和部分功能，待配置完成后启用完整功能。

## 常见问题

**Q: 注册登录失败？**
A: 检查 Supabase 配置是否正确，确认数据库表已创建

**Q: 地图无法显示？**
A: 检查高德地图 Key 是否正确，确认域名白名单配置

**Q: 计步功能不工作？**
A: iOS设备需要授予运动与健身权限；Android设备需要授予传感器权限

**Q: 实时定位不准确？**
A: 检查浏览器是否授予地理位置权限；室外环境定位更准确

## 技术支持

如有问题，请检查：
1. Supabase Dashboard 查看数据表状态
2. 高德开放平台查看 Key 配额和状态
3. 浏览器控制台查看错误日志

## 安全建议

1. Supabase Anon Key 可以公开，但要配置好 RLS (Row Level Security) 策略
2. 高德地图 Key 建议配置域名白名单，防止滥用
3. 生产环境建议使用 HTTPS
4. 用户密码在前端进行简单哈希处理（后端应进一步加密）