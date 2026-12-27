export const GAME_TITLE = '飞跃大气层';
export const LOGICAL_WIDTH = 450;
export const LOGICAL_HEIGHT = 800;
export const LUNAR_TRANSITION_DISTANCE = 3000;

export const TIMING = {
  pedalDuration: 5.0,
  inputLockDuration: 0.22,
  rampApproachDuration: 0.85,
  launchFreezeDuration: 0.22,
  stopHoldDuration: 0.45,
  maxDt: 0.05,
};

export const CHARACTERS = [
  {
    id: 'naiwa',
    name: '正宗奶蛙',
    badge: '抽象顶流',
    icon: '🟡',
    tagline: '无脖大梨肚 · 尖叫冲天',
    tapWords: ['啊——!!', '哈哈哈哈!!', '绷不住了!!', '奶蛙冲天!!', '呱!!'],
  },
  {
    id: 'boy',
    name: '颜艺小哥',
    badge: '热血漫男',
    icon: '🔥',
    tagline: '爆青筋狂蹬 · 奶茶洒满地',
    tapWords: ['蹬!!', '冲呀!!', '冒火了!!', '起飞!!', '离谱!!'],
  },
];

export const VEHICLES = [
  {
    id: 'yellow_bike',
    name: '共享小黄车',
    badge: '初始座驾',
    desc: '车筐还插着半杯珍珠奶茶，蹬急了铃铛狂响',
    quirkName: '全能基准',
    quirkDesc: '各项手感均衡，最适合练手速和起跳节奏',
    primary: '#FFD426',
    accent: '#FF7A00',
    drawW: 190,
    unlock: { minDistance: 0, minPlays: 0 },
    stats: {
      startSpeedRatio: 0.0,
      tapGainMult: 1.0,
      maxSpeedMult: 1.0,
      perfectZoneMult: 1.0,
      airLiftMult: 1.0,
      bounceRestitution: 0.42,
      groundFrictionMult: 1.0,
      hasRocketBoost: false,
    },
  },
  {
    id: 'vintage_28',
    name: '二八大杠',
    badge: '玩满 2 局',
    desc: '经典墨绿老铁大杠，后座绑满红白蓝编织袋',
    quirkName: '老铁稳如山',
    quirkDesc: '完美起跳判定区 +25%，极速上限 +12%',
    primary: '#1E6F50',
    accent: '#D93829',
    drawW: 196,
    unlock: { minDistance: Infinity, minPlays: 2 },
    stats: {
      startSpeedRatio: 0.04,
      tapGainMult: 1.05,
      maxSpeedMult: 1.12,
      perfectZoneMult: 1.25,
      airLiftMult: 1.04,
      bounceRestitution: 0.46,
      groundFrictionMult: 0.92,
      hasRocketBoost: false,
    },
  },
  {
    id: 'shopping_cart',
    name: '超市购物车',
    badge: '450m 或 4 局',
    desc: '缩进金属网筐握紧推手，四个万向轮疯狂乱弹',
    quirkName: '万向轮乱弹',
    quirkDesc: '落地弹跳回弹 +60%，落地滑行阻力 -35%',
    primary: '#CBD5E1',
    accent: '#FF3B5C',
    drawW: 174,
    unlock: { minDistance: 450, minPlays: 4 },
    stats: {
      startSpeedRatio: 0.05,
      tapGainMult: 1.08,
      maxSpeedMult: 1.15,
      perfectZoneMult: 1.05,
      airLiftMult: 1.06,
      bounceRestitution: 0.68,
      groundFrictionMult: 0.65,
      hasRocketBoost: false,
    },
  },
  {
    id: 'delivery_ebike',
    name: '外卖小电驴',
    badge: '900m 或 7 局',
    desc: '戴上兔耳外卖头盔，超时警告全速电推',
    quirkName: '电推狂飙',
    quirkDesc: '开局自带 25% 初始速度，单次蹬踏加速 +18%',
    primary: '#1E88E5',
    accent: '#FFD426',
    drawW: 190,
    unlock: { minDistance: 900, minPlays: 7 },
    stats: {
      startSpeedRatio: 0.25,
      tapGainMult: 1.18,
      maxSpeedMult: 1.32,
      perfectZoneMult: 1.1,
      airLiftMult: 1.12,
      bounceRestitution: 0.5,
      groundFrictionMult: 0.85,
      hasRocketBoost: false,
    },
  },
  {
    id: 'rocket_bike',
    name: '土法火箭单车',
    badge: '1500m 或 11 局',
    desc: '后架捆两罐红煤气罐，“航天严选”直接上天',
    quirkName: '二段冲天喷射',
    quirkDesc: '飞到最高点自动点火二次喷射，轻松冲破大气层！',
    primary: '#FF3D5A',
    accent: '#00D2FF',
    drawW: 212,
    unlock: { minDistance: 1500, minPlays: 11 },
    stats: {
      startSpeedRatio: 0.15,
      tapGainMult: 1.15,
      maxSpeedMult: 1.38,
      perfectZoneMult: 1.15,
      airLiftMult: 1.18,
      bounceRestitution: 0.52,
      groundFrictionMult: 0.8,
      hasRocketBoost: true,
    },
  },
];

export const LANDMARKS = [
  {
    id: 'grass',
    distance: 0,
    name: '坡底草坪',
    aerial: false,
    titleNormal: '腿软了，但车先走了',
    titleCrash: '坡顶磕牙大师',
  },
  {
    id: 'goose',
    distance: 100,
    name: '村口大鹅警戒线',
    aerial: false,
    titleNormal: '村口大鹅看了都直呼内行',
    titleCrash: '脸刹滑过村口大鹅',
  },
  {
    id: 'guard_booth',
    distance: 250,
    name: '小区保安亭',
    aerial: false,
    titleNormal: '保安大爷没来得及拦杆',
    titleCrash: '连人带车滚穿保安亭',
  },
  {
    id: 'etc_gate',
    distance: 500,
    name: '高速 ETC 收费站',
    aerial: false,
    titleNormal: '免密通行 · 人肉逃费侠',
    titleCrash: '人肉滚筒刷爆 ETC',
  },
  {
    id: 'sea_bridge',
    distance: 800,
    name: '跨海大桥主塔',
    aerial: false,
    titleNormal: '两轮跨海 · 物理老师气哭',
    titleCrash: '跨海大桥翻滚泥石流',
  },
  {
    id: 'skyscraper',
    distance: 1200,
    name: '摩天大楼避雷针',
    aerial: false,
    titleNormal: '楼顶遛弯 · 高空腿王',
    titleCrash: '擦着避雷针滚了一公里',
  },
  {
    id: 'airliner',
    distance: 1800,
    name: '民航客机航线',
    aerial: true,
    titleNormal: '机长：窗外刚才骑过去一个啥？',
    titleCrash: '高空失控贴机翼滑行',
  },
  {
    id: 'iss',
    distance: 2500,
    name: '国际空间站',
    aerial: true,
    titleNormal: '单车突破第一宇宙速度！',
    titleCrash: '太空滚筒撞懵宇航员',
  },
  {
    id: 'moon_crater',
    distance: 3500,
    name: '月球环形山',
    aerial: false,
    titleNormal: '嫦娥问我这车扫码多少钱',
    titleCrash: '月球表面脸刹留深坑',
  },
];

export function getCharacterById(id) {
  return CHARACTERS.find((c) => c.id === id) || CHARACTERS[0];
}

export function getVehicleById(id) {
  return VEHICLES.find((v) => v.id === id) || VEHICLES[0];
}

export function getSpriteKey(characterId, vehicleId) {
  const c = getCharacterById(characterId).id;
  const v = getVehicleById(vehicleId).id;
  return `${c}_${v}`;
}

export function getLandmarkForDistance(totalDistance, maxAirborneDistance = totalDistance) {
  let chosen = LANDMARKS[0];
  for (const lm of LANDMARKS) {
    if (lm.aerial) {
      if (maxAirborneDistance >= lm.distance && totalDistance >= lm.distance) {
        chosen = lm;
      }
    } else if (totalDistance >= lm.distance) {
      chosen = lm;
    }
  }
  return chosen;
}

export function computePercentile(distance) {
  const d = Math.max(0, Number(distance) || 0);
  // Smooth S-curve mapping typical Douyin player distribution (100m..3600m -> 12%..99.9%)
  const pct = 100 * (1 - Math.exp(-Math.pow(d / 620, 1.05)));
  const clamped = Math.max(1.2, Math.min(99.9, pct));
  return Number(clamped.toFixed(1));
}
