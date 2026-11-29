---
title: 变形金刚(Transformer)
date: 2026-11-29 13:22:04
categories:
  - ai learn
tags: 
  - ai
toc: false
mathjax: true
---

## Transformer

### 注意力

引导注意力分为自主性提示（主观上想要看书）和非自主性提示（红色很显眼），在注意力机制的背景下，自主性提示被称为查询（query）。

**注意力汇聚**（attention pooling）：本质上是根据 Query 和 Key 的匹配关系，对 Value 进行动态加权求和

### Nadaraya-Watson 核回归

**Nadaraya-Watson 核回归**：预测某个位置的函数值时，让距离该位置越近的训练样本发挥越大的作用。
不带参数的汇聚：
$$\boxed{f(x)=\sum_{i=1}^{n} \frac{K(x-x_i)}{\sum_jK(x-x_j)}y_i}$$
K是用来衡量接近程度的核函数，常见的核函数是高斯核。

从注意力机制框架的角度重写，成为一个更加通用的注意力汇聚（attention pooling）公式
$$\boxed{f(q)=\sum_{i=1}^{n}\alpha(q,k_i)v_i}$$

把高斯核代入注意力公式：
$$\boxed{ f(x)=\sum_i \operatorname{softmax}_i \left(-\frac{(x-x_i)^2}{2}\right)y_i}$$
当 \(x\) 与 \(x_i\) 距离较近时，注意力分数较大，当两者距离较远时，注意力分数较小，最终预测结果主要受附近训练样本的影响。

带参数注意力汇聚在距离计算中引入可学习参数 \(w\)：
$$\boxed{ f(x)=\sum_i \operatorname{softmax}_i \left(-\frac{w^2(x-x_i)^2}{2}\right)y_i }$$
通过训练 w，模型能够调整对不同距离样本的关注程度。

Transformer 使用缩放点积注意力：

$$\operatorname{Attention}(Q,K,V)= \operatorname{softmax}\left( \frac{QK^\top}{\sqrt{d_k}} + M \right)V$$

- d_k是 Query 和 Key 的向量维度，除以它是因为随着向量维度增加，点积结果的数值幅度可能变大，导致 Softmax 输出过度集中，使梯度变小；缩放操作能够缓解这个问题。
- M 是可选的掩码，用来屏蔽不需要关注的地方
- 缩放点积注意力能够使用高效矩阵乘法实现，因此非常适合 GPU 并行计算。
- 输出是加权求和后的向量表示
- 在标准 Attention 中，Key 向量的核心作用是与 Query 匹配，从而决定对应 Value 的注意力权重。Key 不只是一个简单的索引编号，而是一个可学习的特征向量
例如：

| Token | Key（用于匹配的特征） | Value（需要传递的信息） |
| ----- | ------------ | -------------- |
| 苹果    | 水果、食物        | 颜色、味道、营养       |
| 香蕉    | 水果、食物        | 颜色、味道、营养       |
- K：什么条件下应该关注
- V：当被关注时，应该提供什么信息

### 位置编码

RNN 按时间顺序处理输入，隐藏状态逐步传递，RNN 天然就有序列顺序信息；Transformer 完全使用自注意力，所以需要表示一下 token 的绝对距离或者之间的相对距离

Transformer 在编码器和解码器都使用了位置编码，给每个 token 构造一个与词向量维度相同的位置向量，然后逐元素相加：$X'=X+P$
- $X\in\mathbb R^{n\times d}$：Token Embedding。
- $P\in\mathbb R^{n\times d}$：位置编码矩阵。
- $X'$：同时包含 Token 内容和位置信息的向量。

Transformer 中希望位置编码有以下几个性质：
1. 用来表示一个token在序列中的绝对位置
2. 在序列长度不同的情况下，不同序列中token的相对位置/距离也要保持一致
3. 可以用来表示模型没有看到过的句子长度。

因为输入是 $d_{model}$ (Transformer 中是 512)的，自然就能想到用一个同样长度的向量表示位置，最简单的是二进制向量，但是它是离散的，需要映射到连续空间，这需要一个有界连续函数，自然就想到比较简单的有界连续函数 sin cos，可以考虑把位置向量当中的每一个元素都用一个sin函数来表示![](<img/ai learn/assets/Pasted image 20261115220231.png>)

对位置向量再提出一个要求，**不同的位置向量是可以通过线性转换得到的**，这样就能表示相对位置了，通过线性空间的旋转，将 t 想象为一个角度，那么 $\Delta t$ 就是其旋转的角度，则上面的式子可以进一步写成：
![](<img/ai learn/assets/Pasted image 20261115220326.png>)
这样就可以通过矩阵的线性变换把 $PE_t$ 变成 $PE_{t + \Delta t}$ 了

把512维的向量两两一组，每组都是一个sin和一个cos，这两个函数共享同一个频率，一共有256组，由于我们从0开始编号，所以最后一组编号是255。
$$\boxed{ \begin{aligned} PE(pos,2i)&=\sin\left(\frac{pos}{10000^{2i/d}}\right)\\\\ PE(pos,2i+1)&=\cos\left(\frac{pos}{10000^{2i/d}}\right) \end{aligned} }$$
由于sin/cos函数的性质，位置向量的每一个值都位于[-1, 1]之间。同时低维度变化快，高维度变化慢。(位置编码的“高低维度”通常只是指索引大小，低维度是编码中左边的数值。。。和低位高位的概念相反)

### 自注意力

之前介绍的 RNN、GRU 和 LSTM 都通过隐藏状态传递信息，这意味着处理第 t 个 token 时，需要依赖前一个时间步的隐藏状态。**没有办法并行计算，而且距离远的token之间要传递很多次。**

自注意力处理时，可以直接计算当前 token 与其他 token 的关联程度，从而获得上下文信息。不需要像 RNN 一样，让信息逐个时间步传递。

自注意力处理 token 时，对于每个token，先产生三个向量query，key，value；第 k 个 token 的 query 查询其余的 token 和自己的关联程度，它的 query 和其余  token 的 key 做“**某种方式**”的计算，例如缩放点积注意力和其它的注意力的核函数的运算，缩放点积注意力是点乘再除以根号维度；之后结果再和 value 点乘，得到维度数个结果，再求和，就是第 k 个 Token 的 Attention 输出向量

### 多头注意力

Transformer 完全基于注意力，但代价是单头的注意力准确度下降，使用多头注意力抵消这一点

多头注意力将 Query、Key、Value 投影到多个不同的表示子空间，在每个子空间中独立计算注意力，最后将各个注意力头的结果组合起来。这样模型可以从不同角度学习 Token 之间的关系，不必依赖单一的注意力分布。每个 Head 都有自己的权重矩阵 w_q w_k w_v，而且输出会等比例缩小，例如 2 维的情况![](<img/ai learn/assets/Pasted image 20261122213432.png>)，所以多头注意力的总计算量与单头注意力相近，主要就是因为每个 Head 的维度按 Head 数量等比例缩小了。之后不同 Head 得到的输出 attention 直接Concat（拼接），再通过一个可学习的输出投影矩阵：$Y=\operatorname{Concat}(head_1,head_2)W_O$，得到最终的 4 维输出，$W_O$学习拼接注意力。**不过权重矩阵在实现上，一般还是使用一个大的拼接矩阵来表示**

有点像 CNN 中的不同卷积核产生的特征通道，用于识别不同的模式

在 NLP 中这种模式识别同样重要。比如第一个 head 用来识别词语间的指代关系(某个句子里有一个单词 it，这个 it 具体指什么呢），第二个 head 用于识别词语间的时态关系（看见 yesterday 就要用过去式）等等。
![](<img/ai learn/assets/Pasted image 20261115225910.png>)
![不同注意力头对同一位置产生不同的加权结果](<img/ai learn/assets/multi-head-attention-detail.svg>)
![多头注意力投影、拆分、拼接的张量维度](<img/ai learn/assets/multi-head-attention-shapes.svg>)

### Batch Normalization & Layer Normalization

一层神经网络可以表示为：
$$A^{[L-1]}\xrightarrow{W,b}Z^{[L]} \xrightarrow{g}A^{[L]}$$
上一层的输出作为这一层的输入，经过线性变换或非线性变换得到结果 A；在训练过程中，梯度下降会不断更新第 x 层的参数，即使第一层的输入没有变，第 x+1 层的输入也可能会变，如果这种变化持续发生，第 x+1 层的参数就需要不断适应上游网络产生的新特征分布。这就是原始 BN 论文所描述的 Internal Covariate Shift（内部协变量偏移）ICS

BN 最初的设计思路就是：对中间特征进行规范化，减轻输入数值分布变化带来的训练困难。BN 更重要的作用可能是改善优化目标的平滑性，使梯度更加稳定，从而加快训练。

BN 对一个 Mini-batch 内的特征计算均值和方差，然后进行标准化，最后通过可学习参数进行缩放和平移

Layer Normalization（层归一化，简称 LayerNorm 或 LN）对单个样本内部的特征计算均值和方差，将其标准化，再通过可学习参数调整结果，从而改善神经网络训练的稳定性。
![](<img/ai learn/assets/Pasted image 20261117003442.png>)

在最简单的二维情况
- BatchNorm：按列归一化。
- LayerNorm：按行归一化。

### 残差

神经网络的非线性操作可以更好地拟合模型的特征，为了加强模型的表现，一种直观的想法就是增加网络的层数，能使网络的每一层都尽量学到不同的模式

理想中的深层网络，表现至少应该不差于浅网络，让网络的深层尽量逼近恒等映射的极端情况，使得网络在学到新东西的同时，其输出又能逼近输入，这样就能保证深网络的效果不会比浅网络更差。但是可能遇到梯度消失/爆炸问题（可以通过归一化缓解），和退化的问题（学习到的参数不理想）：在模型能够收敛的情况下，网络越深，模型的准确率越低，同时，模型的准确率先达到饱和，此后迅速下降。残差神经网络通过残差连接（![](<img/ai learn/assets/Pasted image 20261118000013.png>)），让神经网络学习输入与目标输出之间的差异，让深网络能更好地训练

transformer 中，encoder 和 decoder 各 6 个模块，每个 attention 模块中，attention 层连接前反馈层（FFN），同时每一层都有残差连接和归一化，即把每一个位置的输入数据和输出数据相加，残差连接之后，再做 Layer Nomalization。
![](<img/ai learn/assets/Pasted image 20261118001723.png>)
（这种是 Post-LN，缺点是在极深的网络中，由于最外层有 LayerNorm，反向传播时梯度在靠近输入层的梯度容易不稳定，训练初期需要非常小且仔细调节的学习率（Warm-up）。现代大模型主流 Pre-LN，先对输入进行 Layer Normalization，然后输入到子层计算，最后与原始输入相加。）

### 组装

Encoder Layer和Decoder Layer的内部非常相似，区别是Decoder Layer有两个多头注意力层，其中第一个是Masked Multi-Head Attention，第二个是交叉注意力，Q 来自 Decoder，K V 来自 encoder 的输出，其余部分几乎完全一样。

在推理的过程中，先进入 encoder 计算一次前向计算，得到 encoder 的输出，然后 decoder 类似 RNN 一样循环执行，是一种自回归网络，即这一轮的输出会作为下一轮的输入。例如使用 Transformer 将“I Love You”翻译为“我爱你”，首先“I Love You”整体会同时输入进 Encoder 得到 Encoder output，而 Decoder 的第一个输入是一个开始符："\<sos\>"，提示 Decoder 可以进行输出了。Decoder 首先输出“我”，然后将“\<sos\> 我”一起再次输入 Decoder，Decoder 输出“ 爱”，再将“\<sos\> 我 爱”输入给 Decoder，Decoder 输出“ 你”（实际上会以输出结束符作为结束），直到输出所有结果。

#### embedding 层

概念上，输入的一个维度是独热编码(d_vocab)，也就是词汇表的大小，经过线性变换，把它转换为我们自定义的维度大小(d_model)。实际的 nn.Embedding 使用 Token ID 查表，不需要构造独热向量。
![Embedding 根据 Token ID 查表并生成特征向量](<img/ai learn/assets/embedding-lookup.svg>)
```python
import math

import torch
from torch import nn
from torch.nn import functional as F


class Embedding(nn.Module):
    def __init__(self, d_model, vocab):
        super().__init__()
        self.lut = nn.Embedding(vocab, d_model)
        self.d_model = d_model

    def forward(self, x):
        return self.lut(x) * math.sqrt(self.d_model)
```
继承 PyTorch 的 `nn.Module`，表示这是一个神经网络模块，可以注册和管理可训练参数，并参与反向传播。`lut` 是 Look-Up Table（查找表）的缩写。`nn.Embedding` 创建一个可训练的矩阵：$E\in\mathbb{R}^{vocab\times d_{\text{model}}}$（就是初始化词表的向量，之前是 vocab 维的独热编码，把 vocab 个 vocab 维向量映射到 vocab 个 d_model 维向量）`nn.Embedding` 的权重 `embedding.lut.weight` 在创建时会被初始化，并在训练过程中通过反向传播更新。

#### 位置编码

不带位置信息和顺序掩码的注意力机制对句子中的词的位置是不敏感的，因为它本质上是在进行矩阵运算，矩阵乘法对于左侧矩阵的每一行（每个词），是并行计算的，所以不会关注到每个词的位置信息，RNN LSTM 则是循环计算，天然就引入了顺序。transformer 只使用注意力，做法是给句子中每个词一个位置编码，将位置编码加到embedding向量上
```python
class PositionalEncoding(nn.Module):
    def __init__(self, d_model, dropout, max_len=5000):
        # 参数max_len表示一个句子的最大长度，也就是最多包含5000个词，d_model表示词向量的维度
        super().__init__()
        self.dropout = nn.Dropout(p=dropout)
        self.d_model = d_model

        # Compute the positional encodings once in log space.
        pe = torch.zeros(max_len, d_model)
        position = torch.arange(0, max_len, dtype=torch.float32).unsqueeze(1)
        div_term = torch.exp(
            torch.arange(0, d_model, 2, dtype=torch.float32)
            * -(math.log(10000.0) / d_model)
        )
        pe[:, 0::2] = torch.sin(position * div_term)
        # d_model 为奇数时，cos 列比 sin 列少一列。
        pe[:, 1::2] = torch.cos(position * div_term[: d_model // 2])
        pe = pe.unsqueeze(0)
        self.register_buffer("pe", pe)

    def forward(self, x):
        if x.size(1) > self.pe.size(1):
            raise ValueError("输入序列长度超过位置编码的 max_len")
        # buffer 默认不需要梯度；随 model.to(device) 移动到相同设备。
        x = x + self.pe[:, : x.size(1)].to(dtype=x.dtype)
        return self.dropout(x)
```
有点绕，实际上跟上面的公式差不多。。。

#### Self-Attention

[注意力](#注意力)
参考上面的公式，Q K V 都是由前面一层的输出（对于第一层Encoder Layer，就是Embedding+Positional Encoding，对于后面层的Encoder Layer，就是前一层Encoder Layer的输出，Decoder也类似）做线性变换得到的。
![自注意力中 Q、K、V 的投影和加权计算](<img/ai learn/assets/self-attention-qkv.svg>)
```python
def attention(query, key, value, mask=None, dropout=None):
    d_k = query.size(-1)
    # 半精度输入使用 float32 计算分数和 Softmax，减小数值溢出的风险。
    score_dtype = (
        torch.float32
        if query.dtype in (torch.float16, torch.bfloat16)
        else query.dtype
    )
    scores = torch.matmul(
        query.to(score_dtype), key.to(score_dtype).transpose(-2, -1)
    ) / math.sqrt(d_k)
    if mask is not None:
        if mask.dtype != torch.bool:
            raise TypeError("mask 必须为 bool：True 表示允许关注")
        scores = scores.masked_fill(~mask, float("-inf"))
        # 一整行都被屏蔽时，先避免 softmax([-inf, ...]) 产生 NaN。
        scores = scores.masked_fill(~mask.any(dim=-1, keepdim=True), 0.0)
    p_attn = scores.softmax(dim=-1)
    if mask is not None:
        p_attn = p_attn.masked_fill(~mask, 0.0)
    if dropout is not None:
        p_attn = dropout(p_attn)
    output = torch.matmul(p_attn, value.to(score_dtype)).to(query.dtype)
    return output, p_attn
```
- size(-1) 获得最后一维的 shape
- transpose(-2, -1) 交换最后两个维度
- masked_fill(condition, value) 会将满足条件的位置替换为指定数值，这里用于应用 mask。padding mask 的主要作用是忽略因为句子长度不同而填充的位，图里灰色的![Padding Mask 屏蔽补齐 Token 对应的 Key 列](<img/ai learn/assets/padding-mask.svg>)
- Decoder 还需要另外一种 Sequence Mask，在训练的时候，无法提前知道下文的信息，也就不能计算当前词和后面的词的注意力，只能计算当前词和前面所有词的注意力。
- 使用 `-inf` 是因为后续经过 Softmax，这些位置对应的权重会变成零，从而阻止 Token 关注被屏蔽的位置，同时避免 `-1e9` 在 float16 中溢出。整行被屏蔽时，代码单独将该行权重设为零，避免 NaN。

#### Multi-Head Self-Attention

多头注意力实际上很简单，就是同时计算h个不同的自注意力，把它们的结果连接起来作为输出。
```python
class MultiHeadAttention(nn.Module):
    def __init__(self, num_head, d_model, drop=0.1):
        super().__init__()
        self.d_model = d_model
        self.num_head = num_head

        if num_head <= 0 or d_model <= 0 or d_model % num_head != 0:
            raise ValueError("d_model 必须是 num_head 的正整数倍")
        self.d_k = d_model // num_head
        # in fact, d_k equals to the dimension of each head's q, k, and v

        self.w_q = nn.Linear(d_model, d_model)
        self.w_k = nn.Linear(d_model, d_model)
        self.w_v = nn.Linear(d_model, d_model)
        self.w_o = nn.Linear(d_model, d_model)
        # 每个 Q/K/V 投影等价于 num_head 个 Linear(d_model, d_k) 的拼接。
        # W_O 则负责将拼接后的 Head 输出重新混合。

        self.dropout = nn.Dropout(p=drop)

    def forward(self, query, key, value, mask=None):
        b = value.size(0)

        if mask is not None:
            # 分数形状为 [B, H, T_q, T_k]，补齐 Mask 的广播维度。
            if mask.dim() == 2:       # [B, T_k]：Key padding mask
                mask = mask[:, None, None, :]
            elif mask.dim() == 3:     # [B, 1 或 T_q, T_k]
                mask = mask.unsqueeze(1)
            elif mask.dim() != 4:
                raise ValueError("mask 必须是 2、3 或 4 维张量")

        # split q, k, and v into num_heads of sub- q, k, and v
        query = self.w_q(query).view(b, -1, self.num_head, self.d_k).transpose(1, 2)
        key = self.w_k(key).view(b, -1, self.num_head, self.d_k).transpose(1, 2)
        value = self.w_v(value).view(b, -1, self.num_head, self.d_k).transpose(1, 2)

        # compute (masked) attention
        x, attn = attention(query, key, value, mask=mask, dropout=self.dropout)
        self.attn = attn.detach()  # 仅用于观察权重，不保留计算图。

        x = x.transpose(1, 2).contiguous().view(b, -1, self.d_model)

        return self.w_o(x)
```

#### Layer Normalization

```python
class LayerNorm(nn.Module):
    def __init__(self, feat_size, eps=1e-6):
        super().__init__()
        self.w = nn.Parameter(torch.ones(feat_size))
        self.b = nn.Parameter(torch.zeros(feat_size))
        self.eps = eps

    def forward(self, x):
        # shape of x: (b, s, d)
        # where b is batch size, s is the length of input sequence, d is the feature dimension

        mean = x.mean(dim=-1, keepdim=True)
        var = x.var(dim=-1, keepdim=True, unbiased=False)
        # shape of mean and var: (b, s, 1)

        return self.w * (x - mean) * torch.rsqrt(var + self.eps) + self.b
```

#### Feed Forward

FFN 层就是 2 层的 MLP，很简单
```python
class FeedForward(nn.Module):
    def __init__(self, d_model, d_ff, dropout=0.1):
        super().__init__()
        self.w1 = nn.Linear(d_model, d_ff)
        self.w2 = nn.Linear(d_ff, d_model)
        self.dropout = nn.Dropout(p=dropout)

    def forward(self, x):
        return self.w2(self.dropout(F.relu(self.w1(x))))
```

#### encoder 和 decoder

Encoder Layer：
```python
class EncoderLayer(nn.Module):
    def __init__(self, num_head, d_model, d_ff, dropout=0.1):
        super().__init__()
        self.mul_att = MultiHeadAttention(num_head, d_model, drop=dropout)
        self.ff = FeedForward(d_model, d_ff, dropout=dropout)
        self.layer_norm1 = LayerNorm(feat_size=d_model)
        self.layer_norm2 = LayerNorm(feat_size=d_model)
        self.dropout = nn.Dropout(dropout)

    def forward(self, x, mask):
        x = self.layer_norm1(x + self.dropout(self.mul_att(x, x, x, mask)))
        x = self.layer_norm2(x + self.dropout(self.ff(x)))
        return x
```
x + ...的直接相加的部分就是残差连接

Encoder就是堆叠多层Encoder Layer即可：
```python
class Encoder(nn.Module):
    def __init__(self, num_layer, num_head, d_model, d_ff, dropout=0.1):
        super().__init__()
        self.encoder_layers = nn.ModuleList(
            [EncoderLayer(num_head, d_model, d_ff, dropout) for _ in range(num_layer)]
        )

    def forward(self, x, mask):
        for layer in self.encoder_layers:
            x = layer(x, mask)
        return x
```

Decoder Layer，只是在Encoder Layer的基础上，多添加一个Cross-Attention，自注意力则加上因果掩码：
```python
class DecoderLayer(nn.Module):
    def __init__(self, num_head, d_model, d_ff, dropout=0.1):
        super().__init__()
        self.self_mul_att = MultiHeadAttention(num_head, d_model, drop=dropout)
        self.src_mul_att = MultiHeadAttention(num_head, d_model, drop=dropout)
        self.ff = FeedForward(d_model, d_ff, dropout=dropout)
        self.layer_norm1 = LayerNorm(feat_size=d_model)
        self.layer_norm2 = LayerNorm(feat_size=d_model)
        self.layer_norm3 = LayerNorm(feat_size=d_model)
        self.dropout = nn.Dropout(dropout)

    def forward(self, x, memory, src_mask, tgt_mask):
        x = self.layer_norm1(x + self.dropout(self.self_mul_att(x, x, x, tgt_mask)))
        x = self.layer_norm2(
            x + self.dropout(self.src_mul_att(x, memory, memory, src_mask))
        )
        x = self.layer_norm3(x + self.dropout(self.ff(x)))
        return x
```

Decoder 是同样的堆叠多层的 Decoder Layer

```python
class Decoder(nn.Module):
    def __init__(self, num_layer, num_head, d_model, d_ff, dropout=0.1):
        super().__init__()
        self.decoder_layers = nn.ModuleList(
            [DecoderLayer(num_head, d_model, d_ff, dropout) for _ in range(num_layer)]
        )

    def forward(self, x, memory, src_mask, tgt_mask):
        for layer in self.decoder_layers:
            x = layer(x, memory, src_mask, tgt_mask)
        return x
```

模型最终的输出是Decoder的输出经过线性变换加log_softmax()得到的对数概率:
```python
class OutputGenerator(nn.Module):
    def __init__(self, d_model, vocab):
        super().__init__()
        self.proj = nn.Linear(d_model, vocab)

    def forward(self, x):
        return F.log_softmax(self.proj(x), dim=-1)
```

#### 整体

将embedding，positional encoding，Encoder，Decoder，generator堆叠起来，就是完整的Transformer模型：
```python
class Transformer(nn.Module):
    def __init__(
        self,
        d_src_vocab,
        d_tgt_vocab,
        d_model=512,
        d_ff=2048,
        num_layer=6,
        num_head=8,
        dropout=0.1,
    ):
        super().__init__()
        if num_layer < 1:
            raise ValueError("num_layer 必须至少为 1")
        self.src_embedding = Embedding(d_model, d_src_vocab)
        self.tgt_embedding = Embedding(d_model, d_tgt_vocab)
        self.d_model = d_model
        self.pe = PositionalEncoding(d_model=d_model, dropout=dropout)
        self.encoder = Encoder(num_layer, num_head, d_model, d_ff, dropout)
        self.decoder = Decoder(num_layer, num_head, d_model, d_ff, dropout)
        self.generator = OutputGenerator(d_model=d_model, vocab=d_tgt_vocab)
        self.reset_param()

    def encode(self, x, src_mask):
        # encode
        pe_embedding = self.pe(self.src_embedding(x))
        encoder_output = self.encoder(pe_embedding, src_mask)
        return encoder_output

    def decode(self, x, memory, src_mask, tgt_mask):
        # decode
        pe_embedding = self.pe(self.tgt_embedding(x))
        decoder_output = self.decoder(pe_embedding, memory, src_mask, tgt_mask)
        return decoder_output

    def forward(self, src, tgt, src_mask, tgt_mask):
        return self.generator(
            self.decode(tgt, self.encode(src, src_mask), src_mask, tgt_mask)
        )

    def reset_param(self):
        for p in self.parameters():
            if p.dim() > 1:
                nn.init.xavier_uniform_(p)
```

整体流程是
```text
源语言 src                  目标语言 tgt
"I love you"                "<bos> 我 爱"
      │                          │
Source Embedding           Target Embedding
      │                          │
Positional Encoding       Positional Encoding
      │                          │
Encoder × 6                    Decoder × 6
      │                          │
      └── Memory ────────────────┤ Cross-Attention
                                 │
                           OutputGenerator
                                 │
                           目标 Token 预测
```
![Transformer 的编码器、解码器与交叉注意力数据流](<img/ai learn/assets/transformer-encoder-decoder.svg>)

（BTW，自回归推理中，新 Token 的 Q K V 每一轮都要计算，但是历史 Token 的 K V 不用重复算，这也是 KV cache 的理论来源）

---

代码参考：Harvard NLP《[The Annotated Transformer](https://nlp.seas.harvard.edu/annotated-transformer/)》
