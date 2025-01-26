---
title: Lec14-16 Synchronous Digital Systems
date: 2024-09-14 20:00:11
categories:
  - CS61C
tags:
  - Synchronous-Digital
toc: false
mathjax: true
---
# Switches

* 与门和或门的结构类似于串联电路和并联电路
![alt text](img/CS61C/asserts/image-26.png)

# Transistors

* N晶体管：当基极（P型）与发射极（N型）之间施加正电压时，电流能够从发射极流向集电极（N型）。基极电流控制集电极和发射极之间的电流大小。通常用于放大电路

* P晶体管：当基极（N型）与发射极（P型）之间施加负电压时，电流能够从集电极（P型）流向发射极（N型）。基极电流控制集电极和发射极之间的电流大小。

![alt text](img/CS61C/asserts/image-27.png)

* 非门可以通过晶体管构成
![alt text](img/CS61C/asserts/image-28.png)

* 与非门可以通过晶体管构成
![alt text](img/CS61C/asserts/image-29.png)

# Signals and Waveforms

* 本课程中主要关注组合逻辑和状态机：
    * 组合逻辑电路是基于逻辑门和组合电路组件的电路，其输出仅依赖于当前输入状态，而不依赖于之前的状态。例如加法器。
    * 状态机包括一组状态、状态之间的转换规则，以及根据输入和当前状态决定下一状态的逻辑。例如寄存器。
* 电路有建立时间和保持时间和延迟，采样最好在保持时间内进行。

# Accumulator

* 使用加法器和寄存器实现
![alt text](img/CS61C/asserts/image-30.png)

# Register Details

* Flip-Flop(触发器)
    * 一个n位寄存器实际上是n个并行的1位触发器
    ![alt text](img/CS61C/asserts/image-31.png)

# Accumulator Revisited

* 电路有建立时间和保持时间和延迟，采样最好在保持时间内进行。
* 设计良好的电路，在时钟上升前后，不会发生不稳定变化
![alt text](img/CS61C/asserts/image-32.png)
* 黄线应该落在稳定时间内，如果进行超频，黄线之间的间隔会缩短，可能会出错
* 寄存器中的值可以是不准确的，只要在时钟上升时是稳定值就行

