# BrightPath PPDK 图片生成提示词清单

> 共 59 张：写实照片 29 + 半写实 3D 21 + 拼图场景 3 + 纯矢量 6。
> 此前去重清单为 56 张；本表额外加入 `boy`、`girl`、`teacher` 3 张，凑成 59。若不需要这 3 张，跳过即可，剩余 56 张仍满足 T1.4。

## 交付规格

- 512×512，1:1，PNG，sRGB
- 写实照片：纯白 `#FFFFFF` 背景，不要透明底，不要灰底/渐变/暗角
- 半写实 3D：优先透明背景；生成器不支持时用纯白 `#FFFFFF`
- 拼图场景：满幅，不要白边
- 纯矢量：透明背景
- 单张 <150KB
- 文件名必须完全一致，小写，连字符
- 不要文字、水印、签名、边框、版权角色

## 通用反向提示词

```text
text, letters, watermark, logo, signature, border, frame, vignette, gradient background,
busy background, multiple objects, cropped subject, distorted shape, extra limbs,
uncanny face, plastic skin, low resolution, blurry, duplicate subject
```

生成字母图时，把 `letters` 从反向词里去掉，否则可能连字母本身也被抑制。

## 建议顺序

1. 先出 7 张样片校准：`cat`、`apple`、`cup`、`mother`、`star`、`puzzle-jungle`、`circle`
2. 确认风格后，按「写实 29 → 3D 21 → 拼图 3 → 矢量 6」分批生成
3. 放到 `d:\AIprojects\341\public\gallery\`

---

# 一、写实照片（29 张）

统一要求：纯白 `#FFFFFF` 背景，柔光从左前方来，很轻的接触阴影，主体居中，真实比例。动物全身，食物单个，用品完整不裁切，衣物平铺。

### 01 · cat.png
**主体**：友好的家猫，全身，坐姿，看镜头

```text
Professional studio photograph of a friendly domestic cat, full body, sitting, looking at the camera, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 02 · dog.png
**主体**：友好的中型犬，全身，坐姿，看镜头

```text
Professional studio photograph of a friendly medium-sized dog, full body, sitting, looking at the camera, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 03 · fish.png
**主体**：一条彩色热带鱼，侧视，全身

```text
Professional studio photograph of a single colorful tropical fish, side view, full body, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 04 · bird.png
**主体**：一只友好的小鸟，全身，站立，侧视

```text
Professional studio photograph of a small friendly songbird, full body, standing, side view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 05 · rabbit.png
**主体**：可爱的兔子，全身，坐姿

```text
Professional studio photograph of a cute rabbit, full body, sitting, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 06 · elephant.png
**主体**：友好的大象，全身，站立，侧视

```text
Professional studio photograph of a friendly African elephant, full body, standing, side view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 07 · lion.png
**主体**：友好的狮子，全身，坐姿，侧视

```text
Professional studio photograph of a friendly lion, full body, sitting, side view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 08 · frog.png
**主体**：可爱的绿青蛙，全身，坐姿

```text
Professional studio photograph of a cute green frog, full body, sitting, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 09 · butterfly.png
**主体**：一只彩色蝴蝶，翅膀展开，俯视

```text
Professional studio photograph of a single colorful butterfly, wings open, top view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 10 · apple.png
**主体**：一个新鲜红苹果，带一片绿叶

```text
Professional studio photograph of a single fresh red apple with a small green leaf, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 11 · banana.png
**主体**：一根成熟的黄香蕉，完整，微弯

```text
Professional studio photograph of a single ripe yellow banana, whole, slight curve, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 12 · orange.png
**主体**：一个完整的橙子，带绿叶

```text
Professional studio photograph of a single whole orange with a green leaf, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 13 · bread.png
**主体**：一条完整的白面包

```text
Professional studio photograph of a single loaf of white bread, whole, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 14 · milk.png
**主体**：一杯牛奶，完整玻璃杯

```text
Professional studio photograph of a single clear glass filled with milk, full view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 15 · egg.png
**主体**：一个单面煎蛋

```text
Professional studio photograph of a single fried egg, sunny side up, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 16 · rice.png
**主体**：一碗白米饭

```text
Professional studio photograph of a single white bowl filled with cooked white rice, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 17 · ball.png
**主体**：一个彩色皮球

```text
Professional studio photograph of a single colorful playground ball, full view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 18 · bag.png
**主体**：一个儿童书包，正面

```text
Professional studio photograph of a single child's school backpack, front view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 19 · cup.png
**主体**：一个陶瓷杯，完整

```text
Professional studio photograph of a single ceramic cup, full view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 20 · spoon.png
**主体**：一把金属勺子，完整

```text
Professional studio photograph of a single metal spoon, full view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 21 · shoe.png
**主体**：一只儿童鞋，侧视

```text
Professional studio photograph of a single child's shoe, side view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 22 · pencil.png
**主体**：一支黄色铅笔，侧视

```text
Professional studio photograph of a single yellow pencil, side view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 23 · book.png
**主体**：一本合上的硬皮图画书，正面封面

```text
Professional studio photograph of a single closed hardcover picture book, front cover, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 24 · chair.png
**主体**：一把简单的木椅，正面四分之三视角

```text
Professional studio photograph of a single simple wooden chair, front three-quarter view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 25 · table.png
**主体**：一张简单的木桌，正面四分之三视角

```text
Professional studio photograph of a single simple wooden table, front three-quarter view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 26 · shirt.png
**主体**：一件叠好的儿童上衣，平铺

```text
Professional studio photograph of a single neatly folded child's shirt, flat lay, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 27 · hat.png
**主体**：一顶儿童遮阳帽，正面

```text
Professional studio photograph of a single child's sun hat, front view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 28 · socks.png
**主体**：一双儿童袜子，平铺

```text
Professional studio photograph of a pair of child's socks, flat lay, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

### 29 · car.png
**主体**：一辆现代紧凑型汽车，前四分之三视角

```text
Professional studio photograph of a modern compact car, three-quarter front view, isolated on a pure white #FFFFFF background, soft diffused studio lighting from the front-left, very subtle contact shadow, centered composition with generous margins, realistic proportions, sharp focus, natural colors, clean edges, no props, no hands, no people, no text, no watermark, no logo, no border, no vignette, no gradient background, square 1:1, 512x512.
```

---

# 二、半写实 3D（21 张）

统一要求：柔和 3D 绘本质感，圆润造型，暖色，哑光表面，柔光从左前方来，透明背景（不支持则纯白），主体居中。

### 30 · mother.png
**主体**：温柔的马来西亚妈妈，朴素便装，半身，微笑

```text
Soft 3D children's book render of a warm Malaysian mother in modest casual clothing, upper body, gentle smile, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 31 · father.png
**主体**：温和的马来西亚爸爸，朴素便装，半身，微笑

```text
Soft 3D children's book render of a warm Malaysian father in modest casual clothing, upper body, gentle smile, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 32 · baby.png
**主体**：开心的马来西亚婴儿，简单连体衣，半身

```text
Soft 3D children's book render of a happy Malaysian baby in a simple onesie, upper body, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 33 · boy.png
**主体**：开朗的马来西亚男孩，简单 T 恤，半身

```text
Soft 3D children's book render of a cheerful Malaysian boy in a simple t-shirt, upper body, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 34 · girl.png
**主体**：开朗的马来西亚女孩，简单连衣裙，半身

```text
Soft 3D children's book render of a cheerful Malaysian girl in a simple dress, upper body, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 35 · teacher.png
**主体**：友好的马来西亚老师，朴素商务休闲装，半身

```text
Soft 3D children's book render of a friendly Malaysian teacher in modest smart-casual clothing, upper body, warm smile, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 36 · hand.png
**主体**：友好的卡通手掌，张开，风格化，非写实

```text
Soft 3D children's book render of a friendly cartoon hand, open palm, stylized and not photorealistic, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 37 · eye.png
**主体**：友好的卡通眼睛，圆润，风格化，非写实

```text
Soft 3D children's book render of a friendly cartoon eye, simple rounded shape, stylized and not photorealistic, cute and friendly, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 38 · ear.png
**主体**：友好的卡通耳朵，圆润，风格化，非写实

```text
Soft 3D children's book render of a friendly cartoon ear, simple rounded shape, stylized and not photorealistic, cute and friendly, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 39 · nose.png
**主体**：友好的卡通鼻子，圆润，风格化，非写实

```text
Soft 3D children's book render of a friendly cartoon nose, simple rounded shape, stylized and not photorealistic, cute and friendly, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 40 · happy.png
**主体**：圆脸马来西亚孩子，开心微笑

```text
Soft 3D children's book render of a round child face with a happy smile, Malaysian child, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 41 · sad.png
**主体**：圆脸马来西亚孩子，温和难过，不流泪

```text
Soft 3D children's book render of a round child face with a gentle sad expression, no tears, Malaysian child, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 42 · sun.png
**主体**：可爱的 3D 太阳图标，柔和光芒

```text
Soft 3D children's book render of a sun icon with soft rounded rays, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 43 · flower.png
**主体**：可爱的 3D 花朵，带茎和两片叶

```text
Soft 3D children's book render of a flower with a stem and two leaves, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 44 · star.png
**主体**：可爱的 3D 星星图标

```text
Soft 3D children's book render of a star icon, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 45 · cloud.png
**主体**：可爱的 3D 蓬松云朵

```text
Soft 3D children's book render of a fluffy cloud, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 46 · rain.png
**主体**：可爱的 3D 云朵，带三滴雨

```text
Soft 3D children's book render of a cloud with three raindrops, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 47 · tree.png
**主体**：可爱的 3D 树，圆形绿色树冠，棕色树干

```text
Soft 3D children's book render of a tree with a round green canopy and a brown trunk, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 48 · bed.png
**主体**：简单的圆润儿童床，独立显示

```text
Soft 3D children's book render of a simple rounded child's bed, isolated, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 49 · door.png
**主体**：简单的圆润木门，独立显示

```text
Soft 3D children's book render of a simple rounded wooden door, isolated, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

### 50 · window.png
**主体**：简单的圆润窗户，四格窗格，独立显示

```text
Soft 3D children's book render of a simple rounded window with four panes, isolated, cute and friendly, rounded shapes, warm cheerful colors, smooth matte surfaces, gentle studio lighting from the front-left, clean transparent background, soft contact shadow, centered composition with generous margins, high quality, no text, no watermark, no border, no vignette, square 1:1, 512x512.
```

---

# 三、拼图场景（3 张）

统一要求：满幅方形场景，细节均匀铺满四个象限，每个象限都有清晰焦点，正中心不要放主体，无边框。

### 51 · puzzle-jungle.png
**主体**：友好的丛林场景，老虎、猴子、鹦鹉、大叶子、小瀑布

```text
Rich soft 3D children's book illustration of a friendly jungle scene with a tiger, a monkey, a parrot, big leaves and a small waterfall, full-bleed square composition filling the entire frame, colorful and friendly, details spread evenly across all four quadrants, clear focal points in each quadrant, no dominant subject exactly in the center, no text, no watermark, no border, no frame, square 1:1, 512x512.
```

### 52 · puzzle-sea.png
**主体**：友好的海底场景，海龟、小丑鱼、珊瑚、气泡

```text
Rich soft 3D children's book illustration of a friendly underwater scene with a sea turtle, a clownfish, coral and bubbles, full-bleed square composition filling the entire frame, colorful and friendly, details spread evenly across all four quadrants, clear focal points in each quadrant, no dominant subject exactly in the center, no text, no watermark, no border, no frame, square 1:1, 512x512.
```

### 53 · puzzle-space.png
**主体**：友好的太空场景，火箭、行星、星星、小宇航员

```text
Rich soft 3D children's book illustration of a friendly space scene with a rocket, planets, stars and a small astronaut, full-bleed square composition filling the entire frame, colorful and friendly, details spread evenly across all four quadrants, clear focal points in each quadrant, no dominant subject exactly in the center, no text, no watermark, no border, no frame, square 1:1, 512x512.
```

---

# 四、纯矢量（6 张）

统一要求：扁平矢量，粗圆角深色描边 `#334155`，纯色填充，居中，透明背景。字母建议用字体工具导出，不推荐 AI 生成。

### 54 · circle.png
**主体**：单个圆形，天蓝色填充

```text
Single circle icon, flat vector style, thick rounded dark slate #334155 outline, solid sky-blue #38BDF8 fill, centered, transparent background, no text, no watermark, no border, no shadow, no gradient, square 1:1, 512x512.
```

### 55 · square.png
**主体**：单个正方形，琥珀色填充

```text
Single square icon, flat vector style, thick rounded dark slate #334155 outline, solid amber #FBBF24 fill, centered, transparent background, no text, no watermark, no border, no shadow, no gradient, square 1:1, 512x512.
```

### 56 · triangle.png
**主体**：单个三角形，珊瑚色填充

```text
Single triangle icon, flat vector style, thick rounded dark slate #334155 outline, solid coral #FB7185 fill, centered, transparent background, no text, no watermark, no border, no shadow, no gradient, square 1:1, 512x512.
```

### 57 · letter-a.png
**主体**：单个大写字母 A，粗圆角无衬线，天蓝色填充

```text
Single uppercase letter A, chunky rounded sans-serif typeface, solid sky-blue #38BDF8 fill with a thick dark slate #334155 outline, centered, transparent background, no other text, no watermark, no border, no shadow, square 1:1, 512x512.
```

### 58 · letter-b.png
**主体**：单个大写字母 B，粗圆角无衬线，琥珀色填充

```text
Single uppercase letter B, chunky rounded sans-serif typeface, solid amber #FBBF24 fill with a thick dark slate #334155 outline, centered, transparent background, no other text, no watermark, no border, no shadow, square 1:1, 512x512.
```

### 59 · letter-c.png
**主体**：单个大写字母 C，粗圆角无衬线，珊瑚色填充

```text
Single uppercase letter C, chunky rounded sans-serif typeface, solid coral #FB7185 fill with a thick dark slate #334155 outline, centered, transparent background, no other text, no watermark, no border, no shadow, square 1:1, 512x512.
```
