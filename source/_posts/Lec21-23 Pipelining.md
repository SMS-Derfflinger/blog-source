---
title: Lec21-23 Pipelining
date: 2024-09-24 16:25:12
categories:
  - CS61C
tags:
  - Arch
  - Pipeline
  - Hazard
toc: false
mathjax: true
---
# Performance Measures

* 处理器性能铁律：
  $\frac{time}{program}=\frac{instructions}{program}\times\frac{cycles}{instruction}\times\frac{time}{cycle}$
  程序的运行时间 = 指令数 × CPI × 时钟周期。
* $CPI=Cycles Per Instruction$，不同处理器实现可能有不同的 CPI。
* 能效损失主要来自电容充放电的耗散和晶体管的漏电流。功耗与 $CV^2f$ 成正比（C 为电容，V 为电压，f 为频率）。
* 流水线不能缩短单条指令的延迟，但能提高整个工作负载的吞吐量。整个流水线的吞吐量由最慢的阶段决定。

# Pipelining RISC-V

* 单周期 CPU 往往效率低下：时钟周期必须容纳最慢的指令，简单指令也需要等待同样长时间。
* 经典的 5 级流水线将指令执行分为：取指(IF)、译码(ID)、执行(EX)、访存(MEM)、写回(WB)，各阶段可重叠执行不同指令。

# Pipeline Hazards

* 流水线冒险是指后续指令因前序指令尚未完成而无法正常推进的情况。主要有三种类型：

  **结构冒险（Structural Hazard）**：多条指令争抢同一硬件资源。解决方法是增加硬件（如设计双端口寄存器堆：两个读口 + 一个写口，使同一周期内可以同时读取两个操作数和写入一个结果），或插入停顿（nop）。

  **数据冒险（Data Hazard）**：指令间的数据依赖导致读取到旧值。例如，前一条指令要写入的寄存器值尚未更新就被后一条指令读取。解决方法：
  * 在数据通路中加入转发路径（forwarding），将 ALU 结果直接转发给下一条指令的输入端，不等待写回寄存器。
  * 对于 load 指令后立即使用数据的情况（load-use hazard），转发无法解决，需插入一个 nop 使流水线暂停一个周期。

  **控制冒险（Control Hazard）**：分支和跳转指令会导致后续已取出的指令可能作废。分支指令的结果要在 EX 阶段才能确定，而后续指令已进入 IF/ID。解决方法：
  * 分支预测：预测分支是否跳转，最简单的策略是假设不跳转，跳转时则刷新流水线。
  * 在循环场景中，分支跳转概率高，可追踪上次结果作为预测依据。

# Superscalar Processors

* 随着流水线级数增加，冒险概率上升，CPI 趋向 >1。超标量处理器每个周期发射并执行多条指令，理论上 CPI << 1。它通常采用乱序执行方式，通过多个执行单元并行处理。
