/**
 * Supabase API 封装
 * 直接用，不要搞什么模拟模式，有病
 */

import { SUPABASE_CONFIG, TABLES, STORAGE } from './config.js';
import { state } from './state.js';

let supabaseClient = null;

export async function initAPI() {
  if (!window.supabase) {
    throw new Error('Supabase SDK 未加载，请检查 index.html 中的 CDN 引用');
  }

  if (!SUPABASE_CONFIG.url || SUPABASE_CONFIG.url.startsWith('YOUR_')) {
    throw new Error('Supabase URL 未配置，请在 js/config.js 中设置 SUPABASE_CONFIG.url');
  }

  if (!SUPABASE_CONFIG.anonKey || SUPABASE_CONFIG.anonKey.startsWith('YOUR_')) {
    throw new Error('Supabase anonKey 未配置，请在 js/config.js 中设置 SUPABASE_CONFIG.anonKey');
  }

  supabaseClient = window.supabase.createClient(
    SUPABASE_CONFIG.url,
    SUPABASE_CONFIG.anonKey,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
      realtime: {
        params: { eventsPerSecond: 10 },
      },
    }
  );

  state.set('api:ready', true);
  console.log('✅ Supabase 初始化成功');
}

export const api = {
  from(table) {
    return new QueryBuilder(table);
  },

  async insert(table, data) {
    return supabaseClient.from(table).insert(data).select();
  },

  async update(table, id, data) {
    return supabaseClient
      .from(table)
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select();
  },

  async delete(table, id) {
    return supabaseClient.from(table).delete().eq('id', id);
  },

  async uploadFile(bucket, path, file) {
    return supabaseClient.storage.from(bucket).upload(path, file, {
      upsert: true,
    });
  },

  getPublicUrl(bucket, path) {
    return supabaseClient.storage.from(bucket).getPublicUrl(path);
  },

  subscribe(table, callback) {
    return supabaseClient
      .channel(`public:${table}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, callback)
      .subscribe();
  },
};

class QueryBuilder {
  constructor(table) {
    this.table = table;
    this.filters = [];
    this.orderField = null;
    this.orderDirection = 'asc';
    this.limitCount = null;
    this.offsetCount = null;
  }

  eq(field, value) {
    this.filters.push({ type: 'eq', field, value });
    return this;
  }

  neq(field, value) {
    this.filters.push({ type: 'neq', field, value });
    return this;
  }

  in(field, values) {
    this.filters.push({ type: 'in', field, value: values });
    return this;
  }

  gt(field, value) {
    this.filters.push({ type: 'gt', field, value });
    return this;
  }

  lt(field, value) {
    this.filters.push({ type: 'lt', field, value });
    return this;
  }

  gte(field, value) {
    this.filters.push({ type: 'gte', field, value });
    return this;
  }

  lte(field, value) {
    this.filters.push({ type: 'lte', field, value });
    return this;
  }

  order(field, direction = 'asc') {
    this.orderField = field;
    this.orderDirection = direction;
    return this;
  }

  limit(count) {
    this.limitCount = count;
    return this;
  }

  offset(count) {
    this.offsetCount = count;
    return this;
  }

  async select(columns = '*') {
    let query = supabaseClient.from(this.table).select(columns);

    this.filters.forEach(filter => {
      switch (filter.type) {
        case 'eq': query = query.eq(filter.field, filter.value); break;
        case 'neq': query = query.neq(filter.field, filter.value); break;
        case 'in': query = query.in(filter.field, filter.value); break;
        case 'gt': query = query.gt(filter.field, filter.value); break;
        case 'lt': query = query.lt(filter.field, filter.value); break;
        case 'gte': query = query.gte(filter.field, filter.value); break;
        case 'lte': query = query.lte(filter.field, filter.value); break;
      }
    });

    if (this.orderField) {
      query = query.order(this.orderField, { ascending: this.orderDirection === 'asc' });
    }

    if (this.limitCount) {
      query = query.limit(this.limitCount);
    }

    if (this.offsetCount) {
      query = query.range(this.offsetCount, this.offsetCount + (this.limitCount || 10) - 1);
    }

    return query;
  }
}

export const userAPI = {
  async getByUsername(username) {
    return api.from(TABLES.USERS).eq('username', username).limit(1).select();
  },

  async getById(id) {
    return api.from(TABLES.USERS).eq('id', id).limit(1).select();
  },

  async create(data) {
    return api.insert(TABLES.USERS, data);
  },

  async update(id, data) {
    return api.update(TABLES.USERS, id, data);
  },
};

export const profileAPI = {
  async getByUserId(userId) {
    return api.from(TABLES.PROFILES).eq('user_id', userId).limit(1).select();
  },

  async create(data) {
    return api.insert(TABLES.PROFILES, data);
  },

  async update(userId, data) {
    return supabaseClient
      .from(TABLES.PROFILES)
      .update(data)
      .eq('user_id', userId)
      .select();
  },
};

export const onlineStatusAPI = {
  async getOnlineUsers() {
    return api.from(TABLES.ONLINE_STATUS).eq('is_online', true).select();
  },

  async getByUserId(userId) {
    return api.from(TABLES.ONLINE_STATUS).eq('user_id', userId).limit(1).select();
  },

  async create(data) {
    return api.insert(TABLES.ONLINE_STATUS, data);
  },

  async upsert(userId, data) {
    return supabaseClient
      .from(TABLES.ONLINE_STATUS)
      .upsert({ user_id: userId, ...data }, { onConflict: 'user_id' })
      .select();
  },
};

export const stepsAPI = {
  async getByDate(userId, date) {
    return api.from(TABLES.STEPS).eq('user_id', userId).eq('date', date).limit(1).select();
  },

  async getLeaderboard(date, limit = 50, offset = 0) {
    return api
      .from(TABLES.STEPS)
      .eq('date', date)
      .order('steps_count', { ascending: false })
      .limit(limit)
      .offset(offset)
      .select();
  },

  async create(data) {
    return api.insert(TABLES.STEPS, data);
  },

  async upsert(userId, date, stepsCount) {
    return supabaseClient
      .from(TABLES.STEPS)
      .upsert(
        { user_id: userId, date, steps_count: stepsCount },
        { onConflict: 'user_id,date' }
      )
      .select();
  },
};

export const tracksAPI = {
  async getByUserId(userId, limit = 20, offset = 0) {
    return api
      .from(TABLES.TRACKS)
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(limit)
      .offset(offset)
      .select();
  },

  async getById(id) {
    return api.from(TABLES.TRACKS).eq('id', id).limit(1).select();
  },

  async create(data) {
    return api.insert(TABLES.TRACKS, data);
  },

  async update(id, data) {
    return api.update(TABLES.TRACKS, id, data);
  },

  async delete(id) {
    return api.delete(TABLES.TRACKS, id);
  },
};

export const storageAPI = {
  async uploadAvatar(userId, file) {
    const timestamp = Date.now();
    const ext = file.name.split('.').pop() || 'png';
    const path = `${userId}/${timestamp}.${ext}`;
    const result = await api.uploadFile(STORAGE.AVATARS, path, file);
    return { ...result, path };
  },

  getAvatarUrl(path) {
    return api.getPublicUrl(STORAGE.AVATARS, path);
  },
};

export const explorationAPI = {
  async getExplorationPoints() {
    const { data, error } = await supabaseClient.rpc('get_exploration_points');
    if (error) throw error;
    return data;
  },

  async explorePoint(pointId, userLat, userLng) {
    const { data, error } = await supabaseClient.rpc('explore_point', {
      p_point_id: pointId,
      p_user_lat: userLat,
      p_user_lng: userLng,
    });
    if (error) throw error;
    return data;
  },
};

export default api;