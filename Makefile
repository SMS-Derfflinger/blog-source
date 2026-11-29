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

# 更新新增的 blog 到网站上
.PHONY: update
update:
	@hexo clean
	@hexo generate
	@hexo d

# 导出知乎版 Markdown、PNG 图片和离线预览（不发布）
.PHONY: zhihu
zhihu:
	@node tools/export-zhihu.cjs "$(POST)"
