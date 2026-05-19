PORT := 5000
t ?= draft

.PHONY: run
run:
	@hexo s -p $(PORT)

# make add t="xxx"
.PHONY: add
add:
	@hexo new "$(t)"

.PHONY: clean
clean:
	@hexo clean

.PHONY: update
update:
	@hexo clean
	@hexo generate
	@hexo d
