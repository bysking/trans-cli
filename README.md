
# 开始
pnpm install

pnpm extract // 提取文案, 会生成locale目录，里面默认包含中文和英文文案
pnpm detect // 扫描并更新文案key


# 十二轮Agent核心对话实现你的项目国际化文案扫描提取工具 - bysking & TEAC CN

## 第一轮

帮我实现一个cli国际化工具，基于nodejs实现

功能清单：

- 基于babel相关ast语法树工具，对项目的代码进行扫描
- 提取中文文案可key到项目根目录的locale下面，按照zh-cn.json的形式存储文案key到翻译文案的映射,文案key使用代码所在path+中文hash取得
- 针对提取的文案，针对翻译的文案和源代码之前的中文位置，通过内联注释/\*\*/的形式标记位置id,方便后续通过修改locale的翻译文案key，反向修改源代码的key

<br />

## 第二轮

需要实现一个$t语言转化函数，获取用户的语言，然后选择使用对应的语言包，所以需要在每一个识别到中文的文件里面进行导入，替换掉原来中文所在的位置，注意保持对应关系

<br />

## 第三轮

<br />

现在重构这个项目的导入方式，基于es6的导入导出来实现，不要使用require

## 第四轮

继续优化，语言的生成支持采用增量生成，不然新增加的文案会覆盖旧的locale目录

## 第五轮

locale目录下，支持默认生成中文和英文两套配置，每次文案新增，都需要扫描locale目录，把对应的文案配置，进行对应修改

## 第六轮

继续优化，$t函数支持，默认展示的中文进行兜底，解决匹配不到的情况

## 第七轮

$t('welcome\_message') 支持写成 $t('welcome\_message', "你好，世界")

## 第八轮

生成的$t函数第二个参数值，没有显示中文，请改正

## 第九轮

现在有一个场景：
const name = $t("test.js\_b8bdf", "小明") /\* i18n-key: test.js\_b8bdf \*/;

如果我改了$t里面的 test.js\_b8bdf 这个key变成testNewKey,
首先程序会通过/\* i18n-key: test.js\_b8bdf */ 去locale里面的全部语言包的test.js\_b8bdf全部修改成testNewKey
然后将之前添加的位置注释 /* i18n-key: test.js\_b8bdf */; 更新成 /* i18n-key: testNewKey\*/;

## 第十轮

思路是对的，但是我期望的是，我直接修改代码里面的文案key，你能扫描出来，识别到文案$t里面的ket和注释标记的i18n-key不一致的场景后，去全局替换并更新，最后在package.json里面帮我添加一个检测重命名的执行脚本

## 第十一轮

优化逻辑 如果已经被语言函数转化过，则跳过 ，比如
const name = $t('test.js\_9f61d', '你好');

这种场景，不应该被重复处理

## 第十二轮

在现有功能基础上优化，我在执行detect脚本的时候，发现 const age = $t('test.hhhhhhh', '哈'); /\* i18n-key: test.js\_54c8 \*/

这个并没有被扫描到，应正确识别`test.hhhhhhh`和`test.js_54c8`不一致，然后去locale下面把全部语言包的test.js\_54c8都更新成test.hhhhhhh
