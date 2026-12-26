/**
 * Uni+ 3D 三角宇宙 — Curriculum Notes, 6 Trap Cards, Bilingual Glossary & Synced Quiz
 * All items are original Uni+ HKDSE-style practice problems verified numerically
 * against src/trigEngine.js by scripts/test_trig_engine.mjs.
 */

export const STATION_NOTES = Object.freeze([
  {
    station: 0,
    tag: 'F → NF',
    title: { zh: '第 1 站｜剛體摺紙不變量', en: 'Station 1 | Rigid Folding Invariants' },
    summary: {
      zh: '將平面三角形 △ABC 沿摺痕 BC 摺起時，△ABC 內部嘅邊長（AB、AC、BC）、高 AN 同面積完全唔會改變。變嘅只係點 A 喺空間嘅高度同投影位置。',
      en: 'When △ABC folds along crease BC, every internal edge (AB, AC, BC), altitude AN, and area stays strictly conserved. Only vertex A’s height and ground projection move.',
    },
    points: {
      zh: [
        '做 3D 摺紙題第一步：先喺 2D 展開圖用畢氏定理／餘弦公式鎖定所有「剛體邊長」。',
        '搵出點 A 垂直於摺痕 BC 嘅垂足 N（AN ⊥ BC），N 係之後求兩平面夾角嘅關鍵支點。',
        '切忌誤以為 D（底面頂點）一定同 N 對齊；一般唔對稱紙卡 N ≠ D 嘅投影。',
      ],
      en: [
        'Step 1 of any folding problem: lock all rigid side lengths from the flat 2D net using Pythagoras / Cosine Rule.',
        'Locate foot N on crease BC where AN ⊥ BC — this point anchors the true dihedral angle later.',
        'Never assume vertex D aligns perpendicularly with N; in general asymmetric nets, ND is NOT ⊥ BC.',
      ],
    },
  },
  {
    station: 1,
    tag: 'NF',
    title: { zh: '第 2 站｜圓弧軌跡與垂直截面', en: 'Station 2 | Circular Arc & Cross-Section' },
    summary: {
      zh: '摺起 △ABC 時，頂點 A 繞固定軸 BC 旋轉，所以 A 永遠停喺垂直於 BC 嘅平面 z = zN 上，並以 N 為圓心、AN 為半徑畫出圓弧。',
      en: 'As △ABC rotates about fixed crease BC, vertex A remains strictly inside the perpendicular plane z = zN, sweeping a circular arc of radius AN centred at N.',
    },
    points: {
      zh: [
        '垂直高度 AH = AN · sin φ；水平位移 NH = |AN · cos φ|。',
        '當 φ = 90°（兩面垂直），A 正好喺 N 正上方，垂足 H 與 N 重合。',
        '當 φ > 90°（鈍角摺疊），H 會跌到摺痕 BC 嘅另一邊（底面 △BCD 以外）。',
      ],
      en: [
        'Vertical height AH = AN · sin φ; horizontal offset NH = |AN · cos φ|.',
        'At φ = 90° (perpendicular planes), A sits straight above N so H coincides with N.',
        'At φ > 90° (obtuse fold), foot H drops outside △BCD across the crease BC.',
      ],
    },
  },
  {
    station: 2,
    tag: 'NF',
    title: { zh: '第 3 站｜陽光投影與直線—平面夾角', en: 'Station 3 | Projection & Line-Plane Angle' },
    summary: {
      zh: '直線 AB 同水平面 BCD 嘅夾角，係「AB」同「佢喺底面嘅垂直投影 HB」之間嘅夾角 ∠ABH。',
      en: 'The angle between line AB and base plane BCD is ∠ABH, formed by slant line AB and its orthogonal projection HB onto the plane.',
    },
    points: {
      zh: [
        '求線面角固定三步：落垂線 AH ⊥ 平面 → 連投影線 HB → 喺直角 △AHB 用 sin⁻¹(AH/AB)。',
        '線面角 ∠ABH 永遠介乎 0° 至 90°，而且一般細於兩平面夾角 φ。',
        '即使鈍角摺疊令 H 跌出 △BCD 外，△AHB 依然係直角三角形（∠AHB = 90°）。',
      ],
      en: [
        'Fixed 3-step recipe: drop AH ⊥ plane → connect shadow HB → compute sin⁻¹(AH/AB) inside right △AHB.',
        'A line-plane angle always lies in [0°, 90°], and generally differs from the dihedral angle φ.',
        'Even when an obtuse fold pushes H outside △BCD, △AHB remains strictly right-angled at H.',
      ],
    },
  },
  {
    station: 3,
    tag: 'NF ★ 必考',
    title: { zh: '第 4 站｜兩平面夾角（雙 90° 同點法則）', en: 'Station 4 | Dihedral Angle (Dual-90° Rule)' },
    summary: {
      zh: 'HKDSE 乙部頭號失分陷阱：兩平面夾角必須喺公共邊 BC 上揀「同一點 N」，分別喺兩個平面畫兩條線 AN、RN 同時垂直於 BC，夾角 ∠ANR 先係真答案。',
      en: 'Top Paper 1 Section B trap: both rays AN (in plane ABC) and RN (in plane BCD) must meet the common edge BC at the exact SAME foot N at 90°.',
    },
    points: {
      zh: [
        '錯誤 1（頂點陷阱 ∠ABD）：直接用現有頂點角，兩條邊都冇垂直 BC，評卷直接失方法分 (M0)。',
        '錯誤 2（單直角陷阱 ∠AND）：只得 AN ⊥ BC，但 ND 唔垂直 BC（除非題目湊巧對稱 zN = zD）。',
        '鈍角摺疊（φ = 125°）時，真夾角係鈍角 125°，而唔係隨手用尖銳內角代替。',
      ],
      en: [
        'Trap 1 (∠ABD): neither ray is ⊥ BC — loses the Method Mark (M0) immediately.',
        'Trap 2 (∠AND): only AN ⊥ BC while ND is skewed (matches only by coincidence when zN = zD).',
        'When folded obtusely (φ = 125°), the angle between the two face half-planes is obtuse 125°.',
      ],
    },
  },
  {
    station: 4,
    tag: 'NF ★ 壓軸',
    title: { zh: '第 5 站｜動點極值與三垂線定理', en: 'Station 5 | Moving Point & Three-Perpendiculars' },
    summary: {
      zh: '當動點 P 沿邊 BD（或 CD）移動，由於垂直高度 AH 固定，仰角 θ = tan⁻¹(AH / HP) 喺投影距離 HP 最短嘅一刻衝上最大值！',
      en: 'As P slides along edge BD (or CD), height AH stays constant, so elevation θ = tan⁻¹(AH / HP) peaks precisely when horizontal distance HP is shortest!',
    },
    points: {
      zh: [
        '最短距離 HP* 係由 H 向線段 BD 落垂線（HP* ⊥ BD）。',
        '三垂線定理：AH ⊥ 底面 且 HP* ⊥ BD ⇒ 斜線 AP* 亦必定垂直於 BD（∠AP*B = 90°）！',
        '務必檢查垂足 P* 係咪跌喺線段 BD 入面；若跌出外圍，極值會鎖定喺最近端點。',
      ],
      en: [
        'Shortest horizontal run HP* is the perpendicular from H to line segment BD (HP* ⊥ BD).',
        'Three-Perpendiculars Theorem: AH ⊥ base and HP* ⊥ BD ⇒ slant AP* ⊥ BD simultaneously!',
        'Always verify whether foot P* lies inside the segment; if outside, clamp to the nearest endpoint.',
      ],
    },
  },
  {
    station: 5,
    tag: 'NF ★ 考場',
    title: { zh: '第 6 站｜3 大經典 HKDSE 乙部立體剖面', en: 'Station 6 | 3 Classic Section B Solid Cutaways' },
    summary: {
      zh: '所有立體題其實都係同一套三步法：「落垂足投影 → 抽出 2D 直角三角形 → 代三角比」。',
      en: 'Every 3D exam solid uses the identical 3-step engine: “Drop perpendicular foot → Extract 2D right triangle → Apply trig ratio”.',
    },
    points: {
      zh: [
        '正四角錐體：側面與底面夾角 ∠VMO（底邊中點 M），永遠大於側稜與底面夾角 ∠VBO（底角頂點 B），因為 OB = √2 · OM。',
        '長方體體對角線：先用底面畢氏定理計 AC，再抽直角 △ACG 求 ∠GAC = tan⁻¹(CG / AC)。',
        '斜坡最大傾角：沿最大斜率線 AF 直上最陡；斜走 AP（水平偏角 β）滿足 tan ∠PAQ = tan α · cos β，必較平緩。',
      ],
      en: [
        'Right Square Pyramid: face-base angle ∠VMO (midpoint M) always exceeds edge-base angle ∠VBO (corner B) because OB = √2 · OM.',
        'Cuboid Diagonal: find base diagonal AC first, then extract right △ACG for ∠GAC = tan⁻¹(CG / AC).',
        'Inclined Slope: climbing straight up AF gives max angle α; oblique path AP (horizontal deviation β) yields tan ∠PAQ = tan α · cos β < tan α.',
      ],
    },
  },
]);

export const TRAP_CARDS = Object.freeze([
  {
    id: 'trap1',
    station: 3,
    mode: 'dihedral',
    title: { zh: '誤指頂點角 ∠ABD 為兩平面夾角', en: 'Picking vertex angle ∠ABD as dihedral' },
    why: {
      zh: 'AB 同 DB 都冇垂直於交線 BC，直接攞嚟答會令角度偏差好幾度甚至二十度。',
      en: 'Neither AB nor DB is perpendicular to crease BC, causing errors of 6°–21°+.',
    },
    fix: {
      zh: '必先喺公共邊 BC 上搵垂足 N，確保 AN ⊥ BC 及 RN ⊥ BC，再答 ∠ANR。',
      en: 'Always drop BOTH perpendiculars to the SAME foot N on crease BC: ∠ANR.',
    },
    jump: { station: 3, foldPhi: 60 },
  },
  {
    id: 'trap2',
    station: 3,
    mode: 'dihedral',
    title: { zh: '只做一邊垂直（∠AND 單直角陷阱）', en: 'Single-perpendicular trap (∠AND)' },
    why: {
      zh: '雖然 AN ⊥ BC，但唔對稱三角形內 ND 未必垂直於 BC，只有 zN = zD 時先湊巧重合。',
      en: 'AN ⊥ BC alone is insufficient unless ND is also ⊥ BC (coincidence only when zN = zD).',
    },
    fix: {
      zh: '考試寫步驟要同時證明 AN ⊥ BC 同 RN ⊥ BC，先拎足 1M。',
      en: 'Explicitly prove BOTH AN ⊥ BC and RN ⊥ BC before naming the angle to secure 1M.',
    },
    jump: { station: 3, foldPhi: 60, zn: -1.5 },
  },
  {
    id: 'trap3',
    station: 2,
    mode: 'proj',
    title: { zh: '鈍角摺疊時垂足 H 唔一定喺底面入面', en: 'Foot H falls outside base on obtuse fold' },
    why: {
      zh: '好多學生死記垂足喺 △BCD 內，見到 φ > 90° 就畫錯直角三角形。',
      en: 'Assuming foot H always lies inside △BCD breaks immediately when φ > 90°.',
    },
    fix: {
      zh: '延展平面 BCD，H 會跌落摺痕另一側，距離公式 AH = AN sin φ 及 ∠ABH 依然適用。',
      en: 'Extend base plane BCD; H lands across the crease while AH = AN sin φ and △AHB still hold.',
    },
    jump: { station: 2, foldPhi: 125 },
  },
  {
    id: 'trap4',
    station: 4,
    mode: 'moving',
    title: { zh: '誤認邊緣中點就係最大仰角', en: 'Assuming midpoint gives max elevation' },
    why: {
      zh: '只有當 H 同兩端點等距（對稱）時中點先係垂足；一般三角形中點唔成 90°。',
      en: 'The midpoint works only when HB = HD; otherwise the perpendicular foot P* shifts away.',
    },
    fix: {
      zh: '搵 HP* ⊥ 邊（並檢查 P* 係咪喺線段內），用 tan⁻¹(AH / HP*) 計真正極值。',
      en: 'Drop HP* ⊥ edge (clamping if outside segment), then use tan⁻¹(AH / HP*).',
    },
    jump: { station: 4, foldPhi: 60, edge: 'BD', t: 0.41 },
  },
  {
    id: 'trap5',
    station: 5,
    mode: 'pyramid',
    title: { zh: '四角錐體混淆「面角 ∠VMO」與「稜角 ∠VBO」', en: 'Pyramid face angle ∠VMO vs edge angle ∠VBO' },
    why: {
      zh: '頂點投影 O 到角點 B 嘅距離 OB 係 OM 嘅 √2 倍，所以 ∠VBO 永遠細過 ∠VMO！',
      en: 'Corner distance OB is √2 times midpoint distance OM, making ∠VBO strictly smaller than ∠VMO!',
    },
    fix: {
      zh: '問「側面與底面」搵中點 M（△VMO）；問「側稜與底面」搵角點 B（△VBO）。',
      en: 'Face-to-base uses midpoint M (△VMO); edge-to-base uses corner B (△VBO).',
    },
    jump: { station: 5, mode: 'pyramid' },
  },
  {
    id: 'trap6',
    station: 5,
    mode: 'slope',
    title: { zh: '斜坡斜走誤當係坡面傾角 α', en: 'Confusing oblique path angle with slope α' },
    why: {
      zh: '偏離最大斜率線行斜路會拉長水平距離 AQ，實際仰角一定細過坡面最大傾角。',
      en: 'Walking diagonally stretches horizontal run AQ, strictly reducing the climbing angle.',
    },
    fix: {
      zh: '記實關係式：tan ∠PAQ = tan α · cos β（β 為水平偏角）。',
      en: 'Apply tan ∠PAQ = tan α · cos β, where β is the horizontal deviation angle.',
    },
    jump: { station: 5, mode: 'slope', t: 0.55 },
  },
]);

export const GLOSSARY_TERMS = Object.freeze([
  { zh: '兩平面夾角', en: 'Angle between two planes (Dihedral angle)', desc: { zh: '由兩平面公共邊上同一點出發、分別喺兩面內垂直於公共邊嘅兩條射線所夾嘅角。', en: 'Angle between two rays lying in each plane, perpendicular to their line of intersection at the exact same point.' } },
  { zh: '線面夾角', en: 'Angle between a line and a plane', desc: { zh: '斜線與佢喺該平面上嘅垂直投影之間嘅銳角。', en: 'Acute angle between the line and its orthogonal projection onto the plane.' } },
  { zh: '垂足', en: 'Foot of perpendicular', desc: { zh: '由一點向直線或平面落垂線時嘅交點（例如 N、H、P*）。', en: 'Intersection point where a perpendicular dropped from a point meets a line or plane (e.g. N, H, P*).' } },
  { zh: '正射投影', en: 'Orthogonal projection', desc: { zh: '由垂直光束照射落平面後形成嘅「影子」（線段 BH、對角線 AC）。', en: 'The perpendicular “shadow” cast onto a plane (e.g. BH, AC).' } },
  { zh: '公共邊／交線', en: 'Line of intersection', desc: { zh: '兩個相交平面共用嘅直線（例如摺痕 BC）。', en: 'The common line shared by two intersecting planes (e.g. crease BC).' } },
  { zh: '三垂線定理', en: 'Three-Perpendiculars Theorem', desc: { zh: 'AH ⊥ 平面且 HP* ⊥ 邊 ⇒ AP* ⊥ 邊，令最短距離與最大仰角同時出現。', en: 'If AH ⊥ plane and HP* ⊥ line L in the plane, then slant AP* ⊥ L.' } },
  { zh: '最大斜率線', en: 'Line of greatest slope', desc: { zh: '傾斜面上垂直於水平交線（等高線）嘅直線，具有最大傾角。', en: 'Line on an inclined plane perpendicular to horizontal contour lines; has the steepest angle.' } },
  { zh: '仰角', en: 'Angle of elevation', desc: { zh: '視線高過水平面時，與水平線之間嘅向上夾角。', en: 'Angle measured upwards from the horizontal plane to a line of sight.' } },
  { zh: '體對角線', en: 'Body diagonal', desc: { zh: '穿過長方體內部連接兩個對頂角嘅線段（如 AG）。', en: 'Segment passing through the interior of a cuboid linking opposite vertices (e.g. AG).' } },
  { zh: '斜高', en: 'Slant height', desc: { zh: '正四角錐體側面三角形嘅高（VM），垂直於底邊 BC。', en: 'Altitude of a lateral triangular face of a right pyramid (VM ⊥ BC).' } },
  { zh: '側稜', en: 'Slant edge', desc: { zh: '連接錐體頂點與底面角頂點嘅棱邊（VB）。', en: 'Edge connecting the apex to a base corner of a pyramid (VB).' } },
  { zh: '剛體變換', en: 'Rigid transformation', desc: { zh: '摺疊過程唔會拉長或壓短任何邊長、角度或面積。', en: 'Folding preserves all internal lengths, angles, and surface areas inside each flat face.' } },
]);

/**
 * 12 original HKDSE-style MC questions + 3 Paper 1 Section B Structured Questions.
 * Numeric answers cross-verified directly against src/trigEngine.js in scripts/test_trig_engine.mjs.
 */
export const QUIZ_MC = Object.freeze([
  {
    id: 'mc0',
    station: 0,
    jump: { station: 0, foldPhi: 180 },
    prompt: {
      zh: '一張紙卡中，N 在摺痕 BC 上使 AN ⊥ BC。若 AN = 6、NB = 2.5，沿 BC 摺起至 φ = 60° 後，線段 AB 的長度是多少？',
      en: 'On a paper card, AN ⊥ BC with AN = 6 and NB = 2.5. After folding along BC to φ = 60°, what is the length of AB?',
    },
    options: [
      { zh: '6.0', en: '6.0' },
      { zh: '6.5', en: '6.5' },
      { zh: '5.2', en: '5.2' },
      { zh: '8.5', en: '8.5' },
    ],
    answer: 1,
    hint: { zh: '摺疊係剛體變換，AB 喺平面直角 △ANB 入面已經固定咗！', en: 'Folding is rigid — AB is fixed inside right triangle △ANB!' },
    explain: { zh: 'AB = √(6² + 2.5²) = √42.25 = 6.5，不論摺角 φ 係幾多都唔會變。', en: 'AB = √(6² + 2.5²) = √42.25 = 6.5, invariant for every fold angle φ.' },
    verifyKey: 'fold60_AB',
  },
  {
    id: 'mc1',
    station: 1,
    jump: { station: 1, foldPhi: 60 },
    prompt: {
      zh: '在預設紙卡中，AN = 6、摺角 φ = 60°。點 A 到水平底面 BCD 的垂直高度 AH 是多少（取 2 位小數）？',
      en: 'With AN = 6 and fold angle φ = 60°, what is the perpendicular height AH above horizontal base BCD (2 d.p.)?',
    },
    options: [
      { zh: '3.00', en: '3.00' },
      { zh: '5.20', en: '5.20' },
      { zh: '6.00', en: '6.00' },
      { zh: '4.24', en: '4.24' },
    ],
    answer: 1,
    hint: { zh: '對邊係高度 AH，斜邊係 AN = 6。', en: 'AH is opposite to φ inside the cross-section right triangle with hypotenuse AN = 6.' },
    explain: { zh: 'AH = 6 sin 60° = 3√3 ≈ 5.20。', en: 'AH = 6 sin 60° = 3√3 ≈ 5.20.' },
    verifyKey: 'fold60_AH',
  },
  {
    id: 'mc2',
    station: 1,
    jump: { station: 1, foldPhi: 90 },
    prompt: {
      zh: '當摺角 φ 剛好等於 90°（兩平面互相垂直）時，點 A 在底面的垂足 H 落在哪裡？',
      en: 'When the fold angle φ equals 90° (perpendicular planes), where does foot H of A on plane BCD lie?',
    },
    options: [
      { zh: '底面頂點 D', en: 'At vertex D' },
      { zh: '摺痕 BC 垂足 N', en: 'At foot N on crease BC' },
      { zh: 'BC 中點（不論 zN）', en: 'Midpoint of BC (for any zN)' },
      { zh: '底面中心', en: 'Centroid of △BCD' },
    ],
    answer: 1,
    hint: { zh: 'φ = 90° 時 cos 90° = 0，水平位移 NH 係幾多？', en: 'At φ = 90°, cos 90° = 0 — what is horizontal shift NH?' },
    explain: { zh: 'NH = AN cos 90° = 0，所以 A 直接懸浮喺 N 正上方，H 與 N 重合。', en: 'NH = AN cos 90° = 0, so A sits directly above N (H = N).' },
    verifyKey: 'fold90_region',
  },
  {
    id: 'mc3',
    station: 2,
    jump: { station: 2, foldPhi: 60 },
    prompt: {
      zh: '預設紙卡摺角 φ = 60°（AB = 6.5、AH = 3√3）。直線 AB 與水平底面 BCD 的夾角 ∠ABH 是多少（準確至 0.1°）？',
      en: 'At φ = 60° (AB = 6.5, AH = 3√3), what is the angle ∠ABH between line AB and plane BCD (nearest 0.1°)?',
    },
    options: [
      { zh: '60.0°', en: '60.0°' },
      { zh: '53.1°', en: '53.1°' },
      { zh: '36.9°', en: '36.9°' },
      { zh: '67.4°', en: '67.4°' },
    ],
    answer: 1,
    hint: { zh: '用直角 △AHB，sin ∠ABH = AH / AB。', en: 'In right △AHB, sin ∠ABH = AH / AB.' },
    explain: { zh: '∠ABH = sin⁻¹(3√3 / 6.5) ≈ 53.1°，明顯細過兩平面夾角 60.0°。', en: '∠ABH = sin⁻¹(3√3 / 6.5) ≈ 53.1°, clearly smaller than dihedral 60.0°.' },
    verifyKey: 'fold60_ABH',
  },
  {
    id: 'mc4',
    station: 2,
    jump: { station: 2, foldPhi: 125 },
    prompt: {
      zh: '若紙卡鈍角摺疊至 φ = 125°（H 跌出摺痕 BC 另一邊），直線 AB 與平面 BCD 的夾角 ∠ABH 約是多少？',
      en: 'When folded obtusely to φ = 125° (H falls across crease BC), what is the line-plane angle ∠ABH (nearest 0.1°)?',
    },
    options: [
      { zh: '125.0°', en: '125.0°' },
      { zh: '55.0°', en: '55.0°' },
      { zh: '49.1°', en: '49.1°' },
      { zh: '35.0°', en: '35.0°' },
    ],
    answer: 2,
    hint: { zh: '線面夾角一定係銳角！先求 AH = 6 sin 125°，再用 sin⁻¹(AH / 6.5)。', en: 'Line-plane angle is acute! Find AH = 6 sin 125°, then sin⁻¹(AH / 6.5).' },
    explain: { zh: 'AH = 6 sin 125° ≈ 4.915，故 ∠ABH = sin⁻¹(4.915 / 6.5) ≈ 49.1°。', en: 'AH = 6 sin 125° ≈ 4.915, so ∠ABH = sin⁻¹(4.915 / 6.5) ≈ 49.1°.' },
    verifyKey: 'fold125_ABH',
  },
  {
    id: 'mc5',
    station: 3,
    jump: { station: 3, foldPhi: 60 },
    prompt: {
      zh: '求兩個相交平面 ABC 與 BCD 的夾角時，以下哪一個條件必須同時成立？',
      en: 'Which condition is strictly required to identify the dihedral angle between planes ABC and BCD?',
    },
    options: [
      { zh: '只需兩條邊共頂點 B', en: 'Both edges share vertex B' },
      { zh: '只需其中一條邊垂直於 BC', en: 'Only one ray is ⊥ BC' },
      { zh: '兩條射線分別在兩平面內、於 BC 同一點 N 同時垂直 BC', en: 'Both rays lie in each plane and meet BC at the SAME point N at 90°' },
      { zh: '連接 A 與 D 的最短直線夾角', en: 'Angle formed by connecting A to D' },
    ],
    answer: 2,
    hint: { zh: '諗下第 4 站綠角 ∠ANR 同紅角 ∠ABD／橙角 ∠AND 嘅分別！', en: 'Recall Station 4: green ∠ANR vs red ∠ABD and amber ∠AND!' },
    explain: { zh: '必須「雙 90°＋同點垂足」：AN ⊥ BC 且 RN ⊥ BC（N 在公共邊 BC 上）。', en: 'Requires dual 90° at the exact same foot N on common edge BC: AN ⊥ BC and RN ⊥ BC.' },
    verifyKey: 'concept_dual90',
  },
  {
    id: 'mc6',
    station: 3,
    jump: { station: 3, foldPhi: 60, zn: -1.5 },
    prompt: {
      zh: '在預設不對稱紙卡（zN = −1.5，zD = +1.0，φ = 60°）中，為甚麼 ∠AND 不能當作兩平面夾角？',
      en: 'In the default asymmetric card (zN = −1.5, zD = +1.0, φ = 60°), why is ∠AND NOT the true dihedral angle?',
    },
    options: [
      { zh: '因為 AN 唔垂直 BC', en: 'Because AN is not ⊥ BC' },
      { zh: '因為 ND 唔垂直 BC（zN ≠ zD）', en: 'Because ND is not ⊥ BC (zN ≠ zD)' },
      { zh: '因為 A、N、D 不共線', en: 'Because A, N, D are not collinear' },
      { zh: '因為 φ 是銳角', en: 'Because φ is acute' },
    ],
    answer: 1,
    hint: { zh: '喺圖上開啟「湊巧對稱」試下將 zN 移到 1.0，睇下邊條線垂直 BC！', en: 'Toggle “Symmetric Case” (zN = 1.0) in Station 4 to see when ND turns 90°!' },
    explain: { zh: 'AN ⊥ BC 成立，但 zN = −1.5 ≠ zD = 1.0 令 ND 斜向一側，∠AND ≈ 61.5° ≠ 60.0°。', en: 'AN ⊥ BC holds, but zN ≠ zD skews ND, yielding ∠AND ≈ 61.5° ≠ 60.0°.' },
    verifyKey: 'fold60_AND_ne_true',
  },
  {
    id: 'mc7',
    station: 4,
    jump: { station: 4, foldPhi: 60, edge: 'BD', t: 0.41 },
    prompt: {
      zh: '當動點 P 沿邊 BD 滑動時，在仰角 ∠APH 達到最大的一刻，以下哪項幾何關係必定成立（設垂足在 BD 內）？',
      en: 'As P slides along edge BD, when elevation ∠APH reaches its maximum (foot strictly inside BD), which holds?',
    },
    options: [
      { zh: 'P 是 BD 中點', en: 'P is the midpoint of BD' },
      { zh: 'HP ⊥ BD 且 AP ⊥ BD（三垂線定理）', en: 'HP ⊥ BD and AP ⊥ BD (Three-Perpendiculars)' },
      { zh: 'HP = AH', en: 'HP = AH' },
      { zh: 'AP 為 BD 上最長距離', en: 'AP is the longest distance to BD' },
    ],
    answer: 1,
    hint: { zh: 'AH 固定，想 tan⁻¹(AH / HP) 最大就要令分母 HP 點樣？', en: 'With fixed AH, maximizing tan⁻¹(AH / HP) means minimizing HP!' },
    explain: { zh: 'HP 最短即 HP* ⊥ BD；由三垂線定理，斜線 AP* 同時垂直 BD，距離 AP* 亦最小。', en: 'Shortest HP* means HP* ⊥ BD; by Three-Perpendiculars, AP* ⊥ BD simultaneously.' },
    verifyKey: 'fold60_threePerp',
  },
  {
    id: 'mc8',
    station: 4,
    jump: { station: 4, foldPhi: 60, edge: 'CD', t: 0.55 },
    prompt: {
      zh: '預設紙卡 φ = 60°，將動點 P 切換至沿 CD 邊滑動，最大仰角 max ∠APH 約是多少？',
      en: 'At φ = 60° with P moving along edge CD, what is the maximum elevation ∠APH (nearest 0.1°)?',
    },
    options: [
      { zh: '84.2°', en: '84.2°' },
      { zh: '60.0°', en: '60.0°' },
      { zh: '51.8°', en: '51.8°' },
      { zh: '38.2°', en: '38.2°' },
    ],
    answer: 2,
    hint: { zh: 'H = (3, 0, −1.5) 離邊 CD 遠過離邊 BD，可到第 5 站「沿 CD 邊 → 跳到 P*」驗證！', en: 'H lies farther from CD than from BD — switch to Edge CD and click Snap to P*!' },
    explain: { zh: '沿 CD 之垂足在 t* ≈ 0.555，對應最大仰角 ≈ 51.8°（遠低於 BD 的 84.2°）。', en: 'On CD, foot P* sits at t* ≈ 0.555 with max elevation ≈ 51.8° (well below BD’s 84.2°).' },
    verifyKey: 'foldCD_maxElev',
  },
  {
    id: 'mc9',
    station: 5,
    jump: { station: 5, mode: 'pyramid' },
    prompt: {
      zh: '正四角錐體 V-ABCD，底邊長 a = 6、高 h = 5。側面 VBC 與底面的夾角 ∠VMO，比側稜 VB 與底面的夾角 ∠VBO 大多少度？',
      en: 'In right square pyramid V-ABCD with base side 6 and height 5, how much larger is face angle ∠VMO than edge angle ∠VBO?',
    },
    options: [
      { zh: '兩角相等（差 0°）', en: 'Equal (0° difference)' },
      { zh: '約大 9.4°（59.0° vs 49.7°）', en: 'About 9.4° larger (59.0° vs 49.7°)' },
      { zh: '約小 9.4°（49.7° vs 59.0°）', en: 'About 9.4° smaller (49.7° vs 59.0°)' },
      { zh: '約大 15.0°', en: 'About 15.0° larger' },
    ],
    answer: 1,
    hint: { zh: 'OM = 3，而 OB = 3√2 ≈ 4.24；分母越小角度越大！', en: 'OM = 3 while OB = 3√2 ≈ 4.24; smaller run means steeper angle!' },
    explain: { zh: '∠VMO = tan⁻¹(5/3) ≈ 59.04°，∠VBO = tan⁻¹(5/(3√2)) ≈ 49.68°，相差約 9.36° ≈ 9.4°。', en: '∠VMO = tan⁻¹(5/3) ≈ 59.04°, ∠VBO = tan⁻¹(5/(3√2)) ≈ 49.68°; diff ≈ 9.36° ≈ 9.4°.' },
    verifyKey: 'pyr_angles',
  },
  {
    id: 'mc10',
    station: 5,
    jump: { station: 5, mode: 'cuboid' },
    prompt: {
      zh: '長方體長 8、闊 6、高 5。體對角線 AG 與水平底面 ABCD 的夾角 ∠GAC 是多少（準確至 0.1°）？',
      en: 'A cuboid has length 8, width 6, height 5. Find the angle ∠GAC between body diagonal AG and base ABCD (0.1°).',
    },
    options: [
      { zh: '32.0°', en: '32.0°' },
      { zh: '39.8°', en: '39.8°' },
      { zh: '26.6°', en: '26.6°' },
      { zh: '29.2°', en: '29.2°' },
    ],
    answer: 2,
    hint: { zh: '底面對角線 AC = √(8² + 6²) = 10（經典 6-8-10！）。', en: 'Base diagonal AC = √(8² + 6²) = 10 (classic 6-8-10!).' },
    explain: { zh: 'tan ∠GAC = CG / AC = 5 / 10 = 0.5 ⇒ ∠GAC ≈ 26.6°。', en: 'tan ∠GAC = CG / AC = 5 / 10 = 0.5 ⇒ ∠GAC ≈ 26.6°.' },
    verifyKey: 'cub_GAC',
  },
  {
    id: 'mc11',
    station: 5,
    jump: { station: 5, mode: 'slope', t: 1.0 },
    prompt: {
      zh: '斜坡最大傾角 α = 30°，水平推進 8、闊 7。沿對角線由 A 走至頂邊另一端 E（t = 1），實際行山傾角 ∠EAQ 約是多少？',
      en: 'A slope has max angle α = 30°, run 8, width 7. Walking diagonally from A to top corner E (t = 1), what is ∠EAQ (0.1°)?',
    },
    options: [
      { zh: '30.0°', en: '30.0°' },
      { zh: '27.5°', en: '27.5°' },
      { zh: '23.5°', en: '23.5°' },
      { zh: '18.2°', en: '18.2°' },
    ],
    answer: 2,
    hint: { zh: '先計 H = 8 tan 30° 及 AQ = √(8² + 7²) = √113。', en: 'Compute H = 8 tan 30° and horizontal run AQ = √(8² + 7²) = √113.' },
    explain: { zh: 'H ≈ 4.619，AQ = √113 ≈ 10.630 ⇒ ∠EAQ = tan⁻¹(4.619 / 10.630) ≈ 23.5° < 30.0°。', en: 'H ≈ 4.619, AQ = √113 ≈ 10.630 ⇒ ∠EAQ = tan⁻¹(4.619 / 10.630) ≈ 23.5° < 30.0°.' },
    verifyKey: 'slope_t1',
  },
]);

export const QUIZ_LQ = Object.freeze([
  {
    id: 'lq1',
    station: 3,
    marks: 7,
    jump: { station: 3, foldPhi: 125 },
    title: { zh: '乙部長題 1｜不對稱摺紙的鈍角陷阱 (7 分)', en: 'Section B Q1 | Asymmetric Obtuse Paper Fold (7 marks)' },
    prompt: {
      zh: '平面紙卡由兩個三角形組成：BC = 8，D = (8, 0, 1)。點 N 在 BC 上使 AN ⊥ BC，其中 NB = 2.5，AN = 6。現沿 BC 摺起至兩平面夾角 φ = 125°。\n(a) 解釋為何 ∠ABD 並不是兩平面的夾角。(2 分)\n(b) 求點 A 到平面 BCD 的垂直距離及直線 AB 與平面 BCD 的夾角。(5 分)',
      en: 'A flat paper card has crease BC = 8 and base vertex D = (8, 0, 1). Point N lies on BC with AN ⊥ BC, NB = 2.5, AN = 6. It is folded along BC so the dihedral angle is φ = 125°.\n(a) Explain why ∠ABD is NOT the angle between planes ABC and BCD. (2 marks)\n(b) Find the perpendicular distance from A to plane BCD and the angle between line AB and plane BCD. (5 marks)',
    },
    steps: {
      zh: [
        '(a) 兩平面夾角必須由兩平面內、於公共邊 BC 同一點 N 同時垂直於 BC 嘅兩條線組成。 (1M)',
        '    但 AB 及 DB 均不垂直於 BC（且 AN ≠ AB），故 ∠ABD ≈ 104.2° ≠ 125.0°。 (1A)',
        '(b) 過 N 在底面作 NR ⊥ BC，A 之垂足 H 位於摺痕外側：AH = 6 sin 125° ≈ 4.91。 (1M + 1A)',
        '    由剛體不變性，AB = √(6² + 2.5²) = 6.5。 (1A)',
        '    sin ∠ABH = AH / AB = 4.9149 / 6.5 ⇒ ∠ABH ≈ 49.1°（取 1 位小數）。 (1M + 1A)',
      ],
      en: [
        '(a) A dihedral angle must be formed by rays lying in both planes perpendicular to crease BC at the SAME foot. (1M)',
        '    Neither AB nor DB is perpendicular to BC, so ∠ABD ≈ 104.2° ≠ 125.0°. (1A)',
        '(b) Drop perpendicular from A to extended plane BCD (foot H outside BC): AH = 6 sin 125° ≈ 4.91. (1M + 1A)',
        '    By rigid folding, AB = √(6² + 2.5²) = 6.5. (1A)',
        '    sin ∠ABH = AH / AB = 4.9149 / 6.5 ⇒ ∠ABH ≈ 49.1° (1 d.p.). (1M + 1A)',
      ],
    },
    verifyKey: 'lq1_fold125',
  },
  {
    id: 'lq2',
    station: 4,
    marks: 6,
    jump: { station: 4, foldPhi: 60, edge: 'BD', t: 0.41 },
    title: { zh: '乙部長題 2｜動點最大仰角與三垂線定理 (6 分)', en: 'Section B Q2 | Moving Point Max Elevation (6 marks)' },
    prompt: {
      zh: '沿用預設紙卡並設 φ = 60°（A = (3, 3√3, −1.5)，H = (3, 0, −1.5)，B = (0, 0, −4)，D = (8, 0, 1)）。設 P 為線段 BD 上之動點。\n(a) 求 H 至線段 BD 之最短距離 HP*，並說明垂足 P* 是否落在線段 BD 上。(3 分)\n(b) 由此求直線 AP 與平面 BCD 間之最大夾角，並判斷是否有點令夾角超過 85°。(3 分)',
      en: 'Using the default card at φ = 60° (A = (3, 3√3, −1.5), H = (3, 0, −1.5), B = (0, 0, −4), D = (8, 0, 1)), let P move along segment BD.\n(a) Find the shortest distance HP* from H to BD and verify whether foot P* lies on segment BD. (3 marks)\n(b) Hence find the maximum angle between AP and plane BCD, and decide whether it can exceed 85°. (3 marks)',
    },
    steps: {
      zh: [
        '(a) 向量 BD = (8, 0, 5)，BH = (3, 0, 2.5)，|BD|² = 89。 (1M)',
        '    投影參數 t* = (BH · BD) / |BD|² = (24 + 12.5) / 89 = 36.5 / 89 ≈ 0.410 ∈ [0, 1]，故 P* 在線段 BD 上。 (1A)',
        '    最短距離 HP* = |BH × BD| / |BD| = |3×5 − 2.5×8| / √89 = 5 / √89 ≈ 0.530。 (1A)',
        '(b) AH = 3√3 ≈ 5.196，故 max ∠APH = tan⁻¹(AH / HP*) ≈ tan⁻¹(9.804) ≈ 84.2°。 (1M + 1A)',
        '    由於 84.2° < 85°，線段 BD 上不可能存在點 P 令仰角超過 85°。 (1A)',
      ],
      en: [
        '(a) BD = (8, 0, 5), BH = (3, 0, 2.5), |BD|² = 89. (1M)',
        '    Parameter t* = (BH · BD) / |BD|² = 36.5 / 89 ≈ 0.410 ∈ [0, 1], so foot P* lies on segment BD. (1A)',
        '    Shortest HP* = |3×5 − 2.5×8| / √89 = 5 / √89 ≈ 0.530. (1A)',
        '(b) With AH = 3√3 ≈ 5.196, max ∠APH = tan⁻¹(AH / HP*) ≈ 84.2°. (1M + 1A)',
        '    Since 84.2° < 85°, no point P on segment BD achieves an elevation over 85°. (1A)',
      ],
    },
    verifyKey: 'lq2_maxElev',
  },
  {
    id: 'lq3',
    station: 5,
    marks: 6,
    jump: { station: 5, mode: 'pyramid' },
    title: { zh: '乙部長題 3｜正四角錐體面角 vs 稜角 (6 分)', en: 'Section B Q3 | Square Pyramid Face vs Edge Angle (6 marks)' },
    prompt: {
      zh: '直立正四角錐體 V-ABCD 之底邊長為 6，垂直高 VO = 5。設 M 為 BC 中點。\n(a) 求側面 VBC 與底面 ABCD 之夾角 ∠VMO。(3 分)\n(b) 比較 ∠VMO 與側稜 VB 對底面之夾角 ∠VBO，並解釋為何前者必然更大。(3 分)',
      en: 'A right square pyramid V-ABCD has base side 6 and vertical height VO = 5. Let M be the midpoint of BC.\n(a) Find the dihedral angle ∠VMO between face VBC and base ABCD. (3 marks)\n(b) Compare ∠VMO with edge angle ∠VBO and explain why ∠VMO must always exceed ∠VBO. (3 marks)',
    },
    steps: {
      zh: [
        '(a) 因 VM ⊥ BC 且 OM ⊥ BC（M 為中點），所求夾角即 ∠VMO。 (1M)',
        '    OM = 6 / 2 = 3，故 tan ∠VMO = VO / OM = 5 / 3 ⇒ ∠VMO ≈ 59.0°。 (1M + 1A)',
        '(b) OB = √(3² + 3²) = 3√2 ≈ 4.243，故 ∠VBO = tan⁻¹(5 / 3√2) ≈ 49.7°。 (1M + 1A)',
        '    在任何正四角錐體中 OB = √2 · OM > OM，因 VO 相同，tan ∠VMO > tan ∠VBO ⇒ ∠VMO 必然大於 ∠VBO。 (1A)',
      ],
      en: [
        '(a) Since VM ⊥ BC and OM ⊥ BC at midpoint M, the true dihedral angle is ∠VMO. (1M)',
        '    OM = 6 / 2 = 3, so tan ∠VMO = 5 / 3 ⇒ ∠VMO ≈ 59.0°. (1M + 1A)',
        '(b) OB = √(3² + 3²) = 3√2 ≈ 4.243, so ∠VBO = tan⁻¹(5 / 3√2) ≈ 49.7°. (1M + 1A)',
        '    For every right square pyramid OB = √2 · OM > OM, so with shared height VO, ∠VMO > ∠VBO always. (1A)',
      ],
    },
    verifyKey: 'lq3_pyr',
  },
]);
