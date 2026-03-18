import fs from 'fs';
import path from 'path';

// 默认语言
const defaultLang = 'zh-cn';

// 支持的语言列表
const supportedLangs = ['zh-cn', 'en'];

// 语言包缓存
const langCache = {};

// 获取用户语言
function getUserLang() {
  // 这里可以根据实际情况获取用户语言，例如从环境变量、浏览器设置等
  // 暂时返回默认语言
  return defaultLang;
}

// 加载语言包
function loadLang(lang) {
  // 确保语言代码格式正确
  const normalizedLang = lang.toLowerCase();

  // 如果请求的语言不支持，使用默认语言
  const langToLoad = supportedLangs.includes(normalizedLang)
    ? normalizedLang
    : defaultLang;

  // 尝试从多个可能的位置加载语言包
  const possiblePaths = [
    path.join(process.cwd(), 'locale', `${langToLoad}.json`),
    path.join(process.cwd(), 'test', 'locale', `${langToLoad}.json`),
    path.join(
      path.dirname(import.meta.url.replace('file://', '')),
      '..',
      '..',
      'locale',
      `${langToLoad}.json`,
    ),
  ];
  if (langCache[langToLoad]) {
    return langCache[langToLoad];
  }
  for (const langPath of possiblePaths) {
    try {
      const content = fs.readFileSync(langPath, 'utf8');
      const langData = JSON.parse(content);
      langCache[langToLoad] = langData;
      return langData;
    } catch (error) {
      // 忽略错误，尝试下一个路径
    }
  }
  console.error(`Failed to load language pack for ${langToLoad}`);
  return {};
}

// 翻译函数
export function $t(key, defaultValue) {
  const lang = getUserLang();
  const langData = loadLang(lang);

  // 如果当前语言匹配到翻译，直接返回
  if (langData[key]) {
    return langData[key];
  }

  // 如果当前语言是中文，返回默认值或 key
  if (lang.toLowerCase() === 'zh-cn') {
    return defaultValue !== undefined ? defaultValue : key;
  }

  // 否则，尝试从中文语言包中获取兜底翻译
  const zhCNData = loadLang('zh-cn');
  if (zhCNData[key]) {
    return zhCNData[key];
  }

  // 如果中文语言包中也没有，返回默认值或 key
  return defaultValue !== undefined ? defaultValue : key;
}

// 切换语言
export function setLang(lang) {
  // 这里可以实现语言切换逻辑，例如存储到 localStorage 或环境变量
  // 暂时只返回语言代码
  return lang;
}
