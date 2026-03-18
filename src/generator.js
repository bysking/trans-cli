import fs from 'fs-extra';
import path from 'path';

// 生成英文翻译（简单的占位符实现，实际项目中可能需要更复杂的翻译逻辑）
function generateEnglishTranslation(chineseText) {
  // 这里可以实现更复杂的翻译逻辑，比如调用翻译 API
  // 暂时使用中文文本作为英文翻译的占位符
  return chineseText;
}

// 生成 locale 文件
export async function generateLocaleFiles(extractedData, outputPath) {
  // 确保输出目录存在
  await fs.ensureDir(outputPath);

  // 构建 zh-cn.json 内容
  const zhCNPath = path.join(outputPath, 'zh-cn.json');
  let zhCNContent = {};

  // 检查是否存在旧的中文 locale 文件，如果存在则读取
  if (await fs.exists(zhCNPath)) {
    try {
      zhCNContent = await fs.readJson(zhCNPath);
      console.log(`读取了现有的 ${zhCNPath} 文件，包含 ${Object.keys(zhCNContent).length} 条文案`);
    } catch (error) {
      console.error(`读取 ${zhCNPath} 文件失败，将创建新文件`, error);
      zhCNContent = {};
    }
  }

  // 构建 en.json 内容
  const enPath = path.join(outputPath, 'en.json');
  let enContent = {};

  // 检查是否存在旧的英文 locale 文件，如果存在则读取
  if (await fs.exists(enPath)) {
    try {
      enContent = await fs.readJson(enPath);
      console.log(`读取了现有的 ${enPath} 文件，包含 ${Object.keys(enContent).length} 条文案`);
    } catch (error) {
      console.error(`读取 ${enPath} 文件失败，将创建新文件`, error);
      enContent = {};
    }
  }

  // 增量添加新的文案
  let newCount = 0;
  extractedData.forEach(item => {
    if (!zhCNContent[item.key]) {
      zhCNContent[item.key] = item.text;
      newCount++;
    }
    if (!enContent[item.key]) {
      enContent[item.key] = generateEnglishTranslation(item.text);
    }
  });

  // 写入 zh-cn.json 文件
  await fs.writeJson(zhCNPath, zhCNContent, {
    spaces: 2
  });
  console.log(`更新了 ${zhCNPath} 文件，新增了 ${newCount} 条文案，总计 ${Object.keys(zhCNContent).length} 条文案`);

  // 写入 en.json 文件
  await fs.writeJson(enPath, enContent, {
    spaces: 2
  });
  console.log(`更新了 ${enPath} 文件，总计 ${Object.keys(enContent).length} 条文案`);
}