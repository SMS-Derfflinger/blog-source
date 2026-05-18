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

指令在硬件中以二进制编码形式存在，不同类型的指令有不同的位段划分方式。

# R-Format

* 用于逻辑或算数的寄存器到寄存器的指令。32 位指令划分为：funct7（7 位）| rs2（5 位）| rs1（5 位）| funct3（3 位）| rd（5 位）| opcode（7 位）。opcode 为 0110011，funct7 和 funct3 一起决定具体运算（例如 add 对应 funct7=0000000, funct3=000）。

# I-Format

* 与寄存器和立即数有关的运算指令，格式为：imm[11:0]（12 位）| rs1（5 位）| funct3（3 位）| rd（5 位）| opcode（7 位）。12 位立即数在使用时符号扩展到 32 位。

## Load

* Load 指令与 I 类格式相同（也是立即数 + rs1 → rd），仅 opcode 不同。例如 `lw rd, offset(rs1)` 中 offset 为 12 位立即数。

# S-format

* 只有 store 指令。格式为：imm[11:5]（7 位）| rs2（5 位）| rs1（5 位）| funct3（3 位）| imm[4:0]（5 位）| opcode（7 位）。立即数被拆成两段以适应 R 类指令的寄存器字段位置。

# B-format

* 分支指令格式类似于 S 类，但立即数编码不同：imm[12|10:5]（7 位）| rs2（5 位）| rs1（5 位）| funct3（3 位）| imm[4:1|11]（5 位）| opcode（7 位）。分支偏移按 2 字节对齐，立即数最低位始终为 0，实际偏移 = imm × 2。

# U-format Long immediates

* 在跳转位置超过 ±1024 条指令范围时，单条分支指令不够用，需要 lui（Load Upper Immediate）将 20 位立即数放入目标寄存器的高 20 位。格式：imm[31:12]（20 位）| rd（5 位）| opcode（7 位）。lui 配合 addi 可实现 32 位任意立即数加载。
* 注意 addi 按符号位扩展，与 lui 搭配时可能出错；实际编码时直接使用 `li` 伪指令即可，汇编器会自动处理。

# J-format

* J-format 专用于 jal（跳转并链接），j 伪指令也使用 jal 实现。格式：imm[20|10:1|11|19:12]（20 位）| rd（5 位）| opcode（7 位）。20 位立即数按 2 字节对齐，跳转范围为 ±1MB。
* jalr 伪指令使用 I-format，通过 ALU 计算 rs1 + imm 得到跳转目标地址。

# 解释器与编译器

* 解释器：
    * 速度慢
    * 编写简单
    * 可以向后兼容
* 编译器
    * 速度快
    * 复杂

# compiler

* 编译器将 .c 文件编译为 .s 汇编文件，其中可能包含伪指令
* 编译器的工作流程：高级语言 → 汇编 → 目标文件 → 可执行文件

# assembler

* 汇编器负责将伪指令替换为真实指令，并将 .s 文件生成为 .o 目标文件
* 伪指令替换举例：`mv rd, rs` → `addi rd, rs, 0`；`li rd, 13` → `addi rd, x0, 13`
