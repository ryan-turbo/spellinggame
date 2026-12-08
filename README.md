# Power Up 英英背词工具 · Web 版

基于 Power Up 1、2、3 教材词汇，面向小学生的可视化背词工具。

**技术栈：** React + Vite + Tailwind CSS v4

## 开发环境

需要 Node.js 20.19+（Node.js 22 请使用 22.12+）。

```bash
cd web
npm ci
npm run dev     # 开发服务器 http://localhost:5173
npm run build   # 生产构建
npm test        # 答题分类、日期和统计存储测试
```

## 项目结构

```
spellinggame/
├── web/
│   ├── src/
│   │   ├── App.jsx        # 导航、闪卡和拼写游戏
│   │   ├── index.css      # Tailwind 和全局样式
│   │   ├── data/          # PU1/PU2/PU3 词库与音频文件清单
│   │   ├── lib/           # 统计存储、答题分类和测试
│   │   ├── components/    # UI 组件
│   │   └── pages/         # 统计页面
│   ├── public/images/     # 闪卡图片
│   ├── public/audio/      # 单词发音
│   └── package.json
└── vercel.json            # 部署配置
```

## 功能

- **浏览词库**：PU1/PU2/PU3，共 28 个单元
- **闯关挑战**：随机 10 词拼写（短语按词分组输入 + 完整 IPA 音标）
- **闪卡学习**：图片、释义与发音，可标记掌握
- **键盘音效**：打字音 + Bingo 和弦

## 图片命名规则

新增闪卡图片放入 `web/public/images/`，建议用单词全小写、空格变下划线命名，如 `world_tour.png`。现有素材以词库里的显式路径为准；部分原始文件名与图像内容不一致，请保留已核实的映射。补充生成插图放在 `images/generated/`，并记录来源。

## 成绩口径

每题只记录一次最终结果：独立答对、重试答对、提示后答对或放弃。
仅未出错且未使用提示的答对计入独立得分。进度保存在当前浏览器的 localStorage；统计页的 Reset 会同时清除成绩与掌握标记。旧成绩保留原有口径。

音频路径优先匹配 `web/src/data/audio-files.json`，支持空格与下划线、大小写差异；新增音频时需同步清单。缺失音频时使用浏览器语音。已核实的图片映射及补充素材说明见 `docs/CONTENT_AUDIT.md`，缺图不影响答题及文字学习。

## Learning and content checks

- Unit labels identify the Power Up book and unit in flashcards, challenges and reviews.
- Use Next word / See results on touch devices; Enter remains a shortcut. Skipped answers remain visible until you continue.
- The results page and progress page provide focused review. Reviews retain the original unit context and do not overwrite challenge best scores.
- Learned totals distinguish manual marks and repeat independent evidence (3 or more attempts, at least 80%). Completing a round only records practice.
- Run `npm run audit:vocab` in `web/` for content-reference checks. See `docs/CONTENT_AUDIT.md` for verified artwork mappings, supplementary illustrations and audio-review limits.

## Learning record backups

Open My Progress and choose Export backup to save a JSON file with statistics and manually learned words. On another device, use Import backup, review the summary and choose Replace current records. Import replaces rather than merges records; export both devices first if both have useful histories. Undo import restores the previous raw records and remains available after a refresh. Reset also removes the undo checkpoint. Files are processed locally in the browser, with a 2 MB size limit and schema validation.

Supplementary generated artwork and synthetic audio are documented in docs/generated-assets.json and web/public/audio/generated-audio.json. These are not original textbook media. Original Power Up artwork and the textbook identity remain in place.
