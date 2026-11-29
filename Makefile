PORT := 5000
t ?= draft
POST ?= source/_posts/变形金刚-Transformer.md

# 本地运行预览
.PHONY: run
run:
	@hexo s -p $(PORT)

# 新增 blog
# make add t="xxx"
.PHONY: add
add:
	@hexo new "$(t)"

# 提交
.PHONY: commit
commit:
	@git add .
	@git commit -m "upd"

.PHONY: push
push:
	@git push

.PHONY: cp
cp: commit push

# 清理
.PHONY: clean
clean:
	@hexo clean

# 日常发布：保留缓存，构建成功后部署
.PHONY: update
update:
	@npm run build -- --bail
	@npm run deploy

# 全量重建后发布：升级主题、修改渲染配置或排查缓存问题时使用
.PHONY: update-full
update-full:
	@npm run clean
	@$(MAKE) update

# 导出知乎版 Markdown、PNG 图片和离线预览（不发布）
.PHONY: zhihu
zhihu:
	@node tools/export-zhihu.cjs "$(POST)"
