#!/usr/bin/env node

import fs from 'fs-extra';
import path from 'path';
import { program } from 'commander';
import {
  extractChinese,
  renameKey,
  detectAndFixKeys,
} from './src/extractor.js';
import { generateLocaleFiles } from './src/generator.js';

program.version('1.0.0').description('CLI 国际化工具');

// 提取中文文案命令
program
  .command('extract')
  .description('提取中文文案并生成 locale 文件')
  .option('-s, --src <path>', '源代码目录', './src')
  .option('-o, --output <path>', '输出目录', './locale')
  .action(async (options) => {
    try {
      const srcPath = path.resolve(options.src);
      const outputPath = path.resolve(options.output);

      console.log('开始提取中文文案...');
      const extractedData = await extractChinese(srcPath);

      console.log('生成 locale 文件...');
      await generateLocaleFiles(extractedData, outputPath);

      console.log('国际化处理完成！');
    } catch (error) {
      console.error('处理过程中出现错误:', error);
    }
  });

// 重命名 key 命令
program
  .command('rename')
  .description('重命名 i18n key')
  .option('-s, --src <path>', '源代码目录', './src')
  .argument('<oldKey>', '旧的 key')
  .argument('<newKey>', '新的 key')
  .action(async (oldKey, newKey, options) => {
    try {
      const srcPath = path.resolve(options.src);

      console.log(`开始重命名 key: ${oldKey} → ${newKey}`);
      await renameKey(srcPath, oldKey, newKey);

      console.log('Key 重命名完成！');
    } catch (error) {
      console.error('处理过程中出现错误:', error);
    }
  });

// 检测和修复 key 不一致的命令
program
  .command('detect')
  .description('检测并修复 key 不一致的情况')
  .option('-s, --src <path>', '源代码目录', './src')
  .action(async (options) => {
    try {
      const srcPath = path.resolve(options.src);

      console.log('开始检测和修复 key 不一致的情况...');
      await detectAndFixKeys(srcPath);

      console.log('检测和修复完成！');
    } catch (error) {
      console.error('处理过程中出现错误:', error);
    }
  });

program.parse(process.argv);
