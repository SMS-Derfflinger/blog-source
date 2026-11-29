#!/usr/bin/env node
'use strict';

// Export only: never edits source posts, assets, public/, or deployment files.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const yaml = require('js-yaml');
const { marked } = require('marked');

const root = path.resolve(__dirname, '..');
const post = path.resolve(root, process.argv[2] || 'source/_posts/变形金刚-Transformer.md');
const source = fs.readFileSync(post, 'utf8');
const front = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
if (!front) throw new Error('Expected Hexo front matter.');
const title = String(yaml.load(front[1]).title || path.basename(post, '.md'));
const stem = path.basename(post, '.md');
const out = path.join(root, 'exports', 'zhihu', stem);
const imageDir = path.join(out, 'images');
fs.mkdirSync(imageDir, { recursive: true });

function escapeHtml(text) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Keep fenced code and inline code byte-for-byte intact during conversion.
function mapProse(markdown, transform) {
  const protectedCode = /(^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\2[ \t]*(?:\n|$)|(`+)[^`\n]*\3)/gm;
  let result = '', last = 0;
  for (const match of markdown.matchAll(protectedCode)) {
    result += transform(markdown.slice(last, match.index)) + match[0];
    last = match.index + match[0].length;
  }
  return result + transform(markdown.slice(last));
}

const mathPattern = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g;
const images = new Map();
let svgCount = 0;
let articleMarkdown = source.slice(front[0].length);
// Zhihu has two native heading levels (h2/h3). A single outer h2 title
// consumes one unnecessarily: omit it and promote its children.
const headingLevels = [];
mapProse(articleMarkdown, text => {
  for (const match of text.matchAll(/^(#{1,6})[ \t]+.+$/gm)) headingLevels.push(match[1].length);
  return text;
});
const flattenOuterTitle = /^\s*##[ \t]+[^\n]+/.test(articleMarkdown) &&
  headingLevels.filter(level => level === 2).length === 1 &&
  headingLevels.every(level => level >= 2 && level <= 4);
if (flattenOuterTitle) {
  articleMarkdown = mapProse(articleMarkdown, text => text.replace(
    /^(#{2,4})[ \t]+([^\n]+)$/gm,
    (_, hashes, label) => hashes.length === 2 ? '' : `${hashes.slice(1)} ${label}`
  ));
}
let body = mapProse(articleMarkdown, text => {
  text = text.replace(/\\\(([\s\S]*?)\\\)/g, (_, tex) => `$${tex}$`)
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, tex) => `$$${tex}$$`);
  text = text.replace(mathPattern, (_, block, inline) => {
    // Hexo's marked renderer needs doubled escaping for LaTeX line breaks.
    const tex = (block ?? inline).replace(/\\{4}/g, '\\\\')
      // 还原为避免 Markdown 斜体解析而转义的下划线。
      .replace(/\\_/g, '_');
    return block !== undefined ? `$$\n${tex.trim()}\n$$` : `$${tex}$`;
  });
  return text.replace(/!\[([^\]]*)\]\(\s*(?:<([^>]+)>|([^\s)]+))\s*\)/g,
    (_, alt, bracketed, plain) => {
      const target = bracketed || plain;
      if (/^(?:https?:|data:|\/\/)/.test(target)) {
        throw new Error(`External image must be downloaded before export: ${target}`);
      }
      const sourceRoot = path.join(root, 'source');
      const original = path.resolve(sourceRoot, decodeURI(target).replace(/^\//, ''));
      if (!original.startsWith(sourceRoot + path.sep)) throw new Error(`Invalid image path: ${target}`);
      if (!images.has(original)) {
        const isSvg = path.extname(original).toLowerCase() === '.svg';
        const safeStem = path.basename(original, path.extname(original))
          .replace(/[^a-zA-Z0-9-]+/g, '-').toLowerCase();
        const name = `${String(images.size + 1).padStart(2, '0')}-${safeStem}${isSvg ? '.png' : path.extname(original)}`;
        const destination = path.join(imageDir, name);
        if (isSvg) {
          execFileSync('python3', [path.join(__dirname, 'render-svg.py'), original, destination, '--scale', '2'], { stdio: 'inherit' });
          svgCount++;
        } else {
          fs.copyFileSync(original, destination);
        }
        images.set(original, { name, destination });
      }
      return `![](images/${images.get(original).name})`;
    });
}).trim() + '\n';

const markdownName = `${stem}-知乎版.md`;
fs.writeFileSync(path.join(out, markdownName), body);
fs.writeFileSync(path.join(out, 'title.txt'), title + '\n');

// Use the same caption-free Markdown for the upload copy.
const uploadDir = path.join(out, '自动传图版');
fs.mkdirSync(path.join(uploadDir, 'images'), { recursive: true });
const uploadName = `${stem}.md`;
fs.writeFileSync(path.join(uploadDir, uploadName), body);
for (const { name, destination } of images.values()) {
  fs.copyFileSync(destination, path.join(uploadDir, 'images', name));
}

// Protect TeX from Markdown parsing, then render equations locally for preview.
const formulas = [];
const previewMarkdown = mapProse(body, text => text.replace(mathPattern, (_, block, inline) => {
  const i = formulas.length;
  const display = block !== undefined;
  formulas.push({ tex: (block ?? inline).trim(), display });
  const placeholder = `ZH_EXPORT_MATH_${i}_END`;
  return display ? `\n\n${placeholder}\n\n` : placeholder;
}));
let html = marked.parse(previewMarkdown);
for (const [i, formula] of formulas.entries()) {
  const placeholder = `ZH_EXPORT_MATH_${i}_END`;
  const delimiters = formula.display ? '$$' : '$';
  const tex = escapeHtml(delimiters + formula.tex + delimiters);
  html = formula.display
    ? html.replace(`<p>${placeholder}</p>`, () => `<div>${tex}</div>`)
    : html.replace(placeholder, () => `<span>${tex}</span>`);
}
const renderMath = require('hexo-filter-mathjax/lib/filter')({
  tags: 'none', single_dollars: true, cjk_width: 0.9, normal_width: 0.6,
  extension_options: {}
});
html = renderMath(html);
if (/data-mjx-error=|data-mml-node="merror"|ZH_EXPORT_MATH_/.test(html)) {
  throw new Error('Math rendering failed in export preview.');
}
for (const { name, destination } of images.values()) {
  const mime = /\.jpe?g$/i.test(name) ? 'image/jpeg' : 'image/png';
  html = html.replaceAll(`src="images/${name}"`, `src="data:${mime};base64,${fs.readFileSync(destination).toString('base64')}"`);
}
const mathCss = require('hexo-filter-mathjax/lib/css');
const preview = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)} · 知乎版预览</title>
<style>${mathCss}
*{box-sizing:border-box}body{margin:0;background:#f5f6f7;color:#262626;font-family:system-ui,"Microsoft YaHei",sans-serif;line-height:1.85}
main{max-width:860px;margin:32px auto;background:white;padding:44px 48px;border-radius:8px}h1{font-size:30px;line-height:1.4}h2{margin-top:2em}h3,h4{margin-top:1.7em}
p{margin:1em 0}img{display:block;max-width:100%;height:auto;margin:22px auto}pre{overflow:auto;padding:18px;background:#f6f8fa;border-radius:5px;line-height:1.55;font-size:13px}
code{font-family:ui-monospace,Consolas,monospace}p code,li code{background:#f2f3f5;padding:2px 4px}table{border-collapse:collapse;width:100%}th,td{padding:8px 14px;border:1px solid #ddd;text-align:left}
a{color:#175199}mjx-container[display="true"]{overflow-x:auto;padding:8px 0}aside{font-size:14px;color:#666;border-bottom:1px solid #ddd;padding-bottom:16px;margin-bottom:28px}
@media(max-width:640px){main{margin:0;padding:24px 18px;border-radius:0}h1{font-size:25px}}@media print{body{background:white}main{margin:0;padding:0}aside{display:none}}
</style></head><body><main><aside>知乎版本地预览 · 公式与图片已内嵌，可离线打开。知乎导入后的实际排版请在编辑器中检查。</aside>
<h1>${escapeHtml(title)}</h1>${html}</main></body></html>`;
fs.writeFileSync(path.join(out, 'preview.html'), preview);

fs.writeFileSync(path.join(out, '使用说明.txt'), `文章标题：${title}

1. 先打开 preview.html 查看导出效果；此预览可离线查看。
2. 打开 https://zhuanlan.zhihu.com/write，标题填写 title.txt 的内容。
3. 不要直接复制带 images/... 本地路径的 Markdown 并期待图片自动上传。
   preview.html 的内嵌图片也仅供本地预览，不保证粘贴到知乎后能够上传。
4. 当前使用 MD Export（marsggbo.md2wechat）：
   文档：https://marketplace.visualstudio.com/items?itemName=marsggbo.md2wechat
   打开“自动传图版”文件夹，再打开里面的 ${uploadName}。
   Ctrl+Shift+P 执行“markdown2anything: 预览微信公众号效果”。
   在预览工具栏选择“知乎 → 自动发布（旧版浏览器兼容）”，登录后选择“保存草稿”。
   按要求不导出图片说明（图片 alt 留空），不会生成图注或说明段落。
   页内链接保留原 Markdown 锚点；知乎是否支持页内跳转需在草稿中确认。
   ${flattenOuterTitle ? '移除最外层标题，正文直接从第一个小节开始；内部章节提升一级，使章节和小节分别对应知乎的两级标题。' : '标题保持源文档层级。'}
   本机 5.0.4 已修补知乎私有图片域名识别、图注结构及空段落处理；更新插件可能覆盖修补。
5. 在知乎草稿中检查图片顺序、说明、公式和代码，再自行发布。
   不用扩展时，可在原图片所在位置插入对应编号图片。
   此本地导出命令不会上传或发布内容。

导出处理：去除 Hexo front matter；${svgCount} 张 SVG 转为 2 倍尺寸 PNG；
还原 Hexo 公式换行转义；统一公式分隔符；保留页内链接；移除导出版图片说明。
博客源文章和原图保持不变。正文与代码未润色。

重新导出：在 blog-source 中运行 make zhihu。
指定文章：make zhihu POST="source/_posts/文章名.md"
依赖：npm 依赖、Python 3、系统 librsvg/Cairo，以及中文字体。
`);

// Package only this export's current assets, not stale files from earlier runs.
const zip = path.join(root, 'exports', 'zhihu', `${stem}-知乎版.zip`);
const members = [markdownName, 'title.txt', 'preview.html', '使用说明.txt',
  `自动传图版/${uploadName}`,
  ...Array.from(images.values(), ({ name }) => `images/${name}`),
  ...Array.from(images.values(), ({ name }) => `自动传图版/images/${name}`)];
execFileSync('python3', ['-c',
  'import sys,zipfile,pathlib; base=pathlib.Path(sys.argv[1]); z=zipfile.ZipFile(sys.argv[2],"w",zipfile.ZIP_DEFLATED); [z.write(base/n,base.name+"/"+n) for n in sys.argv[3:]]; z.close()',
  out, zip, ...members], { stdio: 'inherit' });
console.log(`Exported ${images.size} images (${svgCount} SVG → PNG) and ${formulas.length} formulas.`);
console.log(`Preview: ${path.relative(root, path.join(out, 'preview.html'))}`);
console.log(`Package: ${path.relative(root, zip)}`);
