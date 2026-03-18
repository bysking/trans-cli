import fs from 'fs-extra';
import path from 'path';
import { sync as glob } from 'glob';
import parser from '@babel/parser';
import traverse from '@babel/traverse';
import generate from '@babel/generator';

// 修复 traverse 和 generate 函数
const traverseDefault = traverse.default || traverse;
const generateDefault = generate.default || generate;

// 生成中文文本的 hash 用于构建 key
function generateHash(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16);
}

// 检查字符串是否包含中文
function containsChinese(str) {
  return /[\u4e00-\u9fa5]/.test(str);
}

// 遍历目录下的所有 JS/TS 文件
function getSourceFiles(dir) {
  const files = glob('**/*.{js,jsx,ts,tsx}', {
    cwd: dir,
  });
  return files.map((file) => path.join(dir, file));
}

// 提取文件中的中文文案
async function extractFromFile(filePath, baseDir) {
  const content = await fs.readFile(filePath, 'utf8');
  const relativePath = path.relative(baseDir, filePath).replace(/\//g, '_');

  // 解析 AST
  const ast = parser.parse(content, {
    sourceType: 'module',
    plugins: ['jsx', 'typescript'],
  });
  const extracted = [];
  let hasImport = false;

  // 检查是否已经导入了 $t 函数
  traverseDefault(ast, {
    ImportDeclaration(path) {
      if (
        path.node.source.value === './i18n' ||
        path.node.source.value === './i18n.js' ||
        path.node.source.value === '../i18n' ||
        path.node.source.value === '../i18n.js' ||
        path.node.source.value === '/i18n' ||
        path.node.source.value === '/i18n.js'
      ) {
        path.node.specifiers.forEach((specifier) => {
          if (
            specifier.type === 'ImportSpecifier' &&
            specifier.imported.name === '$t'
          ) {
            hasImport = true;
          }
        });
      }
    },
  });

  // 遍历 AST 节点，替换中文文本为 $t('key')
  traverseDefault(ast, {
    StringLiteral(path) {
      const { value } = path.node;
      // 检查是否已经被处理过，避免无限递归
      if (path.node.extra && path.node.extra.processed) {
        return;
      }

      // 检查是否已经是 $t 函数的参数，如果是则跳过
      let isTFunctionArg = false;
      let parent = path.parent;
      while (parent) {
        if (
          parent.type === 'CallExpression' &&
          parent.callee.type === 'Identifier' &&
          parent.callee.name === '$t'
        ) {
          isTFunctionArg = true;
          break;
        }
        parent = parent.parent;
      }

      if (isTFunctionArg) {
        return;
      }

      if (containsChinese(value)) {
        // 生成唯一的 key
        const hash = generateHash(value);
        const key = `${relativePath}_${hash}`;
        extracted.push({
          key,
          text: value,
          filePath,
          loc: path.node.loc,
        });

        // 创建新的 $t 调用节点
        const callExpr = {
          type: 'CallExpression',
          callee: {
            type: 'Identifier',
            name: '$t',
          },
          arguments: [
            {
              type: 'StringLiteral',
              value: key,
              extra: {
                processed: true,
                raw: `'${key}'`,
              },
            },
            {
              type: 'StringLiteral',
              value: value,
              extra: {
                processed: true,
                raw: `'${value}'`,
              },
            },
          ],
          trailingComments: [
            {
              type: 'CommentBlock',
              value: ` i18n-key: ${key} `,
            },
          ],
        };
        path.replaceWith(callExpr);
      }
    },
  });

  // 如果没有导入 $t 函数，添加导入语句
  if (!hasImport && extracted.length > 0) {
    const importAst = parser.parse(`import { $t } from './i18n.js';`, {
      sourceType: 'module',
    });
    const importDeclaration = importAst.program.body[0];
    const program = ast.program;
    if (program.body.length > 0) {
      program.body.unshift(importDeclaration);
    } else {
      program.body.push(importDeclaration);
    }
  }

  // 生成修改后的代码
  const { code } = generateDefault(ast, {
    comments: true,
    jsescOption: {
      minimal: true,
    },
  });

  // 写回文件
  await fs.writeFile(filePath, code);
  return extracted;
}

// 提取所有文件中的中文文案
export async function extractChinese(srcPath) {
  const files = getSourceFiles(srcPath);
  const allExtracted = [];
  for (const file of files) {
    const extracted = await extractFromFile(file, srcPath);
    allExtracted.push(...extracted);
  }
  return allExtracted;
}

// 重命名 i18n key
export async function renameKey(srcPath, oldKey, newKey) {
  // 尝试从多个可能的位置查找语言包文件
  const possibleLocalePaths = [
    path.join(process.cwd(), 'locale'),
    path.join(process.cwd(), 'test', 'locale'),
    path.join(path.dirname(srcPath), 'locale'),
  ];

  // 更新语言包文件
  for (const localePath of possibleLocalePaths) {
    if (await fs.exists(localePath)) {
      const langFiles = glob('*.json', {
        cwd: localePath,
      });
      for (const langFile of langFiles) {
        const langFilePath = path.join(localePath, langFile);
        const langData = await fs.readJson(langFilePath);
        if (langData[oldKey]) {
          langData[newKey] = langData[oldKey];
          delete langData[oldKey];
          await fs.writeJson(langFilePath, langData, {
            spaces: 2,
          });
          console.log(
            `更新了 ${langFilePath} 文件，将 ${oldKey} 重命名为 ${newKey}`,
          );
        }
      }
    }
  }

  // 更新源代码文件
  const sourceFiles = getSourceFiles(srcPath);
  for (const sourceFile of sourceFiles) {
    const content = await fs.readFile(sourceFile, 'utf8');

    // 查找并替换 i18n-key 注释
    const regex = new RegExp(`i18n-key: ${oldKey}`, 'g');
    if (regex.test(content)) {
      const modifiedContent = content.replace(regex, `i18n-key: ${newKey}`);

      // 查找并替换 $t 函数中的 key
      // 使用字符串拼接创建正则表达式，避免模板字符串的转义问题
      const escapedOldKey = oldKey.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const keyRegex = new RegExp(
        '\\$t\\([\'"]' + escapedOldKey + '[\'"]',
        'g',
      );
      const finalContent = modifiedContent.replace(
        keyRegex,
        "$t('" + newKey + "'",
      );
      await fs.writeFile(sourceFile, finalContent);
      console.log(`更新了 ${sourceFile} 文件，将 ${oldKey} 重命名为 ${newKey}`);
    }
  }
  console.log(`Key 重命名完成：${oldKey} → ${newKey}`);
}

// 检测并修复 key 不一致的情况
export async function detectAndFixKeys(srcPath) {
  // 尝试从多个可能的位置查找语言包文件
  const possibleLocalePaths = [
    path.join(process.cwd(), 'locale'),
    path.join(process.cwd(), 'test', 'locale'),
    path.join(path.dirname(srcPath), 'locale'),
  ];

  // 收集所有语言包文件中的 key
  const allLangKeys = new Set();
  for (const localePath of possibleLocalePaths) {
    if (await fs.exists(localePath)) {
      const langFiles = glob('*.json', {
        cwd: localePath,
      });
      for (const langFile of langFiles) {
        const langFilePath = path.join(localePath, langFile);
        const langData = await fs.readJson(langFilePath);
        Object.keys(langData).forEach((key) => allLangKeys.add(key));
      }
    }
  }

  // 扫描源代码文件，检测 key 不一致的情况
  const sourceFiles = getSourceFiles(srcPath);
  console.log(`正在处理文件00`, sourceFiles);
  for (const sourceFile of sourceFiles) {
    console.log(`正在处理文件11`);
    const content = await fs.readFile(sourceFile, 'utf8');

    // 查找所有 $t 函数调用和对应的 i18n-key 注释
    // 优化正则表达式，确保能匹配不同格式的调用和注释
    const regex =
      /\$t\(['"]([^'"]+)['"](?:[^;]+)?;\s*\/\*\s*i18n-key:\s*([^\*]+)\s*\*\//g;
    let match;
    while ((match = regex.exec(content)) !== null) {
      const functionKey = match[1];
      const commentKey = match[2].trim();
      if (functionKey !== commentKey) {
        console.log(`发现 key 不一致：`);
        console.log(`文件：${sourceFile}`);
        console.log(`函数中的 key: ${functionKey}`);
        console.log(`注释中的 key: ${commentKey}`);

        // 确定要使用的 key
        // 始终优先使用函数中的 key
        const targetKey = functionKey;
        console.log(`将统一使用 key: ${targetKey}`);

        // 更新源代码文件
        let modifiedContent = content;

        // 替换 $t 函数中的 key
        // 使用字符串拼接创建正则表达式，避免模板字符串的转义问题
        const escapedFunctionKey = functionKey.replace(
          /[.*+?^${}()|[\]\\]/g,
          '\\$&',
        );
        const functionKeyRegex = new RegExp(
          '\\$t\\([\'"]' + escapedFunctionKey + '[\'"]',
          'g',
        );
        modifiedContent = modifiedContent.replace(
          functionKeyRegex,
          "$t('" + targetKey + "'",
        );

        // 替换 i18n-key 注释
        // 使用字符串拼接创建正则表达式，避免模板字符串的转义问题
        const escapedCommentKey = commentKey.replace(
          /[.*+?^${}()|[\]\\]/g,
          '\\$&',
        );
        const commentKeyRegex = new RegExp(
          'i18n-key: ' + escapedCommentKey,
          'g',
        );
        modifiedContent = modifiedContent.replace(
          commentKeyRegex,
          'i18n-key: ' + targetKey,
        );

        // 写回文件
        await fs.writeFile(sourceFile, modifiedContent);
        console.log(`更新了 ${sourceFile} 文件，统一使用 key: ${targetKey}`);

        // 更新语言包文件，将旧的 key 重命名为新的 key
        for (const localePath of possibleLocalePaths) {
          if (await fs.exists(localePath)) {
            const langFiles = glob('*.json', {
              cwd: localePath,
            });
            for (const langFile of langFiles) {
              const langFilePath = path.join(localePath, langFile);
              const langData = await fs.readJson(langFilePath);

              // 检查注释中的 key 是否存在，如果存在则重命名为目标 key
              if (langData[commentKey]) {
                langData[targetKey] = langData[commentKey];
                delete langData[commentKey];
                await fs.writeJson(langFilePath, langData, {
                  spaces: 2,
                });
                console.log(
                  `更新了 ${langFilePath} 文件，将 ${commentKey} 重命名为 ${targetKey}`,
                );
              }
            }
          }
        }
      }
    }
  }
  console.log('检测和修复 key 不一致的情况完成！');
}
