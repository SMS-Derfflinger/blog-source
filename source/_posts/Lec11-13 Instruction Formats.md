---
title: Lec11-13 Instruction Formats
date: 2024-08-30 19:58:07
categories:
  - CS61C
tags:
  - Assembly
  - RISC-V
toc: false
mathjax: true
---
# intro

* 电线 -> 二进制编码

![format](img/CS61C/asserts/image-8.png)

# R-Format

* 用于逻辑或算数的寄存器到寄存器的指令
* 格式：
![R](img/CS61C/asserts/image-9.png)
    * R-format的opcode都为0110011（6位到0位）
    * funct7+funct3决定运行哪种指令（例如add）

![all R](img/CS61C/asserts/image-10.png)

# I-Format

* 与寄存器和立即数有关的指令和load
![I](img/CS61C/asserts/image-11.png)

![all I](img/CS61C/asserts/image-12.png)

## Load

* 与I类指令格式相同，opcode不同
![Load](img/CS61C/asserts/image-13.png)

# S-format

* 只有store指令
![S](img/CS61C/asserts/image-14.png)
![S](img/CS61C/asserts/image-15.png)

# B-format

* 分支指令
* E.g., beq x1, x2, Label
* branch offset by 2 bytes，PC = PC + immediate * 4
* 立即数不必保存最低有效位，因为PC按字节对的倍数增加，立即数最低位始终为0

![B](img/CS61C/asserts/image-16.png)
![B](img/CS61C/asserts/image-17.png)

# U-format Long immediates

* 在跳转位置在正负1024条指令之外时，单条分支指令做不到
* lui：将一个立即数的高20位加载进寄存器
![alt text](img/CS61C/asserts/image-20.png)
![lui](img/CS61C/asserts/image-18.png)
![louis](img/CS61C/asserts/image-19.png)
* addi是按符号位扩展的，与lui搭配有时会出错；实际使用时使用li就行

# J-format

* 跳转，只有jal，j伪指令也使用jal
* jalr伪指令使用了I-format

![J](img/CS61C/asserts/image-21.png)

# 解释器与编译器

* 解释器：
    * 速度慢
    * 编写简单
    * 可以向后兼容
* 编译器
    * 速度快
    * 复杂

# compiler

![level](img/CS61C/asserts/image-22.png)

* 编译器将.c文件编译为.s汇编文件，可能包含伪指令

# assembler

* 汇编器将伪指令替换为指令，将.s文件生成为.o目标文件

![assembler](img/CS61C/asserts/image-24.png)
替换伪指令：
![替换伪指令](img/CS61C/asserts/image-25.png)
