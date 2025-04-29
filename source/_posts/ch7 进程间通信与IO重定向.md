---
title: ch7 进程间通信与IO重定向
date: 2025-04-29 15:07:41
categories:
  - rCore
tags:
  - OS
  - Rust
  - System
toc: false
mathjax: true
---
# ch7 进程间通信与IO重定向

本文是参加[2025春夏季开源操作系统训练营](https://opencamp.cn/os2edu/camp/2025spring)时对第二阶段文档第7章做的笔记。

文档：https://learningos.cn/rCore-Camp-Guide-2025S

完整版文档：https://rcore-os.cn/rCore-Tutorial-Book-v3

## 引言

本章将基于文件描述符实现父子进程之间的通信机制——管道。支持进程间的I/O重定向功能，即让一个进程的输出成为另外一个进程的输入。把标准I/O和管道这三种输入输出都统一在 **文件** 这个抽象之中。

## 管道

在类UNIX操作系统中，一切皆文件，操作系统可以通过文件描述符在当前进程的文件描述符表中找到某个文件，无需关心文件具体的类型，只要知道它一定实现了 `File` Trait 的 `read/write` 方法即可。通过基于文件接口的标准输入和输出，一个进程可以根据不同的输入产生对应的输出。

管道是一种进程间通信机制，通过直接编程或在shell程序的帮助下轻松地把不同进程的输入和输出对接起来。可以将管道看成一个有一定缓冲区大小的字节队列，读和写两端需要通过不同的文件描述符来访问。

为了实现管道，新增了 `sys_pipe` 和 `sys_close` 系统调用，`sys_pipe` 为当前进程打开一个管道，`sys_close` 将进程控制块中的文件描述符表对应的一项改为 `None` 代表它已经空闲；当一个管道的所有读端文件/写端文件都被关闭之后，管道占用的资源会被回收。

管道的一端被抽象为 `Pipe`：
```rust
// os/src/fs/pipe.rs

pub struct Pipe {
    readable: bool,
    writable: bool,
    buffer: Arc<Mutex<PipeRingBuffer>>,
}
```

PipeRingBuffer 即管道的本体，是一个循环字节队列：
```rust
pub struct PipeRingBuffer {
    arr: [u8; RING_BUFFER_SIZE],
    head: usize,
    tail: usize,
    status: RingBufferStatus,
    write_end: Option<Weak<Pipe>>,
}
```
对管道的读写通过对这个循环队列操作即可实现。

## 命令行参数与标准 I/O 重定向

使用 C 语言开发 Linux 应用时，可以使用标准库提供的 `argc/argv` 来获取命令行参数：
```C
int main(int argc, char* argv[]) {
	// ...
}
```

为了支持这个功能，需要修改 `sys_exec` 系统调用，因为命令行参数是 shell 通过 exec 运行子进程实现的。

在shell程序 `user_shell` 中，一旦接收到一个回车，就会开始执行。但是现在 `line` 还可能包含一些命令行参数，因此需要将 `line` 用空格进行分割，然后将处理后的参数压入用户栈，以下为新增的部分：
```rust
// os/src/task/task.rs

impl TaskControlBlock {
    pub fn exec(&self, elf_data: &[u8], args: Vec<String>) {
    // ...
    // push arguments on user stack
    user_sp -= (args.len() + 1) * core::mem::size_of::<usize>();
    let argv_base = user_sp;
    let mut argv: Vec<_> = (0..=args.len())
	    .map(|arg| {
		    translated_refmut(
			    memory_set.token(),
			    (argv_base + arg * core::mem::size_of::<usize>()) as *mut usize
			    )
			})
			.collect();
		*argv[args.len()] = 0;
		for i in 0..args.len() {
			user_sp -= args[i].len() + 1;
			*argv[i] = user_sp;
			let mut p = user_sp;
			for c in args[i].as_bytes() {
				*translated_refmut(memory_set.token(), p as *mut u8) = *c;
				p += 1;
			}
			*translated_refmut(memory_set.token(), p as *mut u8) = 0;
		}
		// make the user_sp aligned to 8B
		user_sp -= user_sp % core::mem::size_of::<usize>();
		let mut trap_cx = TrapContext::app_init_context(
			entry_point,
			user_sp,
			KERNEL_SPACE.exclusive_access().token(),
			self.kernel_stack.get_top(),
			trap_handler as usize,
		);
		trap_cx.x[10] = args.len();
		trap_cx.x[11] = argv_base;
		// **** release current PCB
	}
	// ...
}
```
- 在用户栈上分配了一个字符串指针数组，数组中的每个元素都指向一个用户栈更低处的命令行参数字符串的起始地址。
- 逐个将传入的 `args` 中的字符串压入到用户栈中，在用户栈上预留空间之后逐字节进行复制。
- 将 `user_sp` 以 8 字节对齐。
- 修改 Trap 上下文中的 `a0/a1` 寄存器，让 `a0` 表示命令行参数的个数，`a1` 表示参数的起始地址。

应用第一次进入用户态的时候，放在 Trap 上下文 a0/a1 两个寄存器中的内容可以被用户库中的入口函数 \_start 以参数的形式接受。

I/O 重定向很好解决，修改对应的文件描述符即可，新增了一个系统调用 `sys_dup`，用于将进程中一个已经打开的文件复制一份，分配到一个新的文件描述符中。在shell程序 `user_shell` 分割命令行参数的时候，检查是否存在 `<` 或 `>`，如果存在的话记录匹配到的输入文件名或输出文件名到字符串 `input` 或 `output` 中，然后在 folk 之后再替换对应的文件。
