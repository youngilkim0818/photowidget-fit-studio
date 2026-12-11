// Built-in aesthetic wallpapers, cute SVG art photos, theme presets, and real scraped review insights.

function svgDataUrl(svgString) {
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgString.trim());
}

export const SAMPLE_PHOTOS = [
  {
    id: "bunny-ribbon",
    label: "리본 토끼",
    url: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#ffe6ef"/>
            <stop offset="100%" stop-color="#ffd1e3"/>
          </linearGradient>
        </defs>
        <rect width="600" height="600" fill="url(#bg)"/>
        <circle cx="110" cy="110" r="36" fill="#fff5f9" opacity="0.7"/>
        <circle cx="490" cy="140" r="24" fill="#fff5f9" opacity="0.7"/>
        <circle cx="480" cy="480" r="46" fill="#fff5f9" opacity="0.6"/>
        <!-- Ears -->
        <ellipse cx="245" cy="185" rx="38" ry="95" transform="rotate(-10 245 185)" fill="#ffffff" stroke="#f2a7c3" stroke-width="8"/>
        <ellipse cx="245" cy="190" rx="18" ry="62" transform="rotate(-10 245 190)" fill="#ffc2d9"/>
        <ellipse cx="355" cy="185" rx="38" ry="95" transform="rotate(10 355 185)" fill="#ffffff" stroke="#f2a7c3" stroke-width="8"/>
        <ellipse cx="355" cy="190" rx="18" ry="62" transform="rotate(10 355 190)" fill="#ffc2d9"/>
        <!-- Face -->
        <ellipse cx="300" cy="340" rx="135" ry="115" fill="#ffffff" stroke="#f2a7c3" stroke-width="8"/>
        <!-- Ribbon -->
        <path d="M300 232 L255 205 L262 252 Z" fill="#ff5d9e"/>
        <path d="M300 232 L345 205 L338 252 Z" fill="#ff5d9e"/>
        <circle cx="300" cy="230" r="14" fill="#ff3b8b"/>
        <!-- Eyes & Blush -->
        <ellipse cx="220" cy="355" rx="22" ry="13" fill="#ffb3cd" opacity="0.8"/>
        <ellipse cx="380" cy="355" rx="22" ry="13" fill="#ffb3cd" opacity="0.8"/>
        <circle cx="250" cy="332" r="11" fill="#4a3540"/>
        <circle cx="246" cy="328" r="3.5" fill="#ffffff"/>
        <circle cx="350" cy="332" r="11" fill="#4a3540"/>
        <circle cx="346" cy="328" r="3.5" fill="#ffffff"/>
        <path d="M290 352 Q300 364 310 352" fill="none" stroke="#4a3540" stroke-width="5" stroke-linecap="round"/>
        <text x="300" y="525" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="28" fill="#d95b8a">LUCKY BUNNY ♥</text>
      </svg>
    `),
  },
  {
    id: "cloud-sky",
    label: "몽글 구름하늘",
    url: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#8ec5fc"/>
            <stop offset="55%" stop-color="#c2e9fb"/>
            <stop offset="100%" stop-color="#eef8ff"/>
          </linearGradient>
        </defs>
        <rect width="600" height="600" fill="url(#sky)"/>
        <circle cx="465" cy="135" r="46" fill="#fff6cc" opacity="0.95"/>
        <g fill="#ffffff" opacity="0.96">
          <circle cx="190" cy="340" r="62"/>
          <circle cx="265" cy="310" r="82"/>
          <circle cx="355" cy="325" r="70"/>
          <circle cx="420" cy="355" r="52"/>
          <rect x="175" y="340" width="255" height="68" rx="34"/>
        </g>
        <text x="300" y="480" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="26" fill="#3a6ea5" letter-spacing="2">SOFT BREEZE</text>
      </svg>
    `),
  },
  {
    id: "fluffy-cat",
    label: "식빵 고양이",
    url: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
        <rect width="600" height="600" fill="#fff7e6"/>
        <rect x="36" y="36" width="528" height="528" rx="42" fill="none" stroke="#f3d5a5" stroke-width="6" stroke-dasharray="16 12"/>
        <!-- Cat ears -->
        <polygon points="195,250 215,155 275,220" fill="#ffe0b2" stroke="#c98a4b" stroke-width="8" stroke-linejoin="round"/>
        <polygon points="405,250 385,155 325,220" fill="#ffe0b2" stroke="#c98a4b" stroke-width="8" stroke-linejoin="round"/>
        <!-- Head -->
        <ellipse cx="300" cy="330" rx="135" ry="112" fill="#fff3df" stroke="#c98a4b" stroke-width="8"/>
        <!-- Stripes -->
        <path d="M282 224 L282 254 M300 220 L300 258 M318 224 L318 254" stroke="#e09f5a" stroke-width="8" stroke-linecap="round"/>
        <!-- Face -->
        <circle cx="248" cy="328" r="10" fill="#4a3623"/>
        <circle cx="352" cy="328" r="10" fill="#4a3623"/>
        <path d="M286 346 Q293 356 300 346 Q307 356 314 346" fill="none" stroke="#4a3623" stroke-width="5" stroke-linecap="round"/>
        <ellipse cx="215" cy="348" rx="18" ry="10" fill="#ffb5a7" opacity="0.7"/>
        <ellipse cx="385" cy="348" rx="18" ry="10" fill="#ffb5a7" opacity="0.7"/>
        <text x="300" y="510" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="27" fill="#b07239">lazy sunday 🐾</text>
      </svg>
    `),
  },
  {
    id: "cherry-cake",
    label: "체리 케이크",
    url: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
        <rect width="600" height="600" fill="#fdf2f7"/>
        <!-- Gingham subtle stripes -->
        <g fill="#f9d5e5" opacity="0.45">
          <rect x="0" y="0" width="600" height="60"/>
          <rect x="0" y="120" width="600" height="60"/>
          <rect x="0" y="240" width="600" height="60"/>
          <rect x="0" y="360" width="600" height="60"/>
          <rect x="0" y="480" width="600" height="60"/>
        </g>
        <circle cx="300" cy="320" r="175" fill="#ffffff" stroke="#f4b6cf" stroke-width="8"/>
        <rect x="195" y="290" width="210" height="115" rx="22" fill="#fff7fa" stroke="#e57ca6" stroke-width="7"/>
        <path d="M195 322 Q222 346 248 322 Q274 346 300 322 Q326 346 352 322 Q378 346 405 322" fill="none" stroke="#ff6b9d" stroke-width="8" stroke-linecap="round"/>
        <path d="M300 262 Q315 210 342 200" fill="none" stroke="#4f9d69" stroke-width="6" stroke-linecap="round"/>
        <circle cx="300" cy="272" r="24" fill="#ff3b6b"/>
        <circle cx="292" cy="265" r="6" fill="#ffffff" opacity="0.8"/>
        <text x="300" y="458" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="25" fill="#d94f82">CHERRY ON TOP</text>
      </svg>
    `),
  },
  {
    id: "midnight-moon",
    label: "미드나잇 문",
    url: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
        <defs>
          <linearGradient id="night" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#17193b"/>
            <stop offset="55%" stop-color="#2e2a6e"/>
            <stop offset="100%" stop-color="#4e3d94"/>
          </linearGradient>
        </defs>
        <rect width="600" height="600" fill="url(#night)"/>
        <circle cx="120" cy="130" r="4" fill="#fff5b8"/>
        <circle cx="480" cy="110" r="5" fill="#fff5b8"/>
        <circle cx="510" cy="260" r="3.5" fill="#ffffff"/>
        <circle cx="105" cy="410" r="4" fill="#ffffff"/>
        <circle cx="440" cy="470" r="4.5" fill="#fff5b8"/>
        <!-- Crescent moon -->
        <path d="M345 190 A115 115 0 1 0 415 385 A90 90 0 1 1 345 190 Z" fill="#ffe999"/>
        <text x="300" y="515" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="24" fill="#e0d9ff" letter-spacing="3">DREAMY NIGHT</text>
      </svg>
    `),
  },
  {
    id: "clover-luck",
    label: "행운 클로버",
    url: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600">
        <rect width="600" height="600" fill="#ebfbee"/>
        <g transform="translate(300,285)">
          <circle cx="-42" cy="-42" r="52" fill="#51cf66"/>
          <circle cx="42" cy="-42" r="52" fill="#51cf66"/>
          <circle cx="-42" cy="42" r="52" fill="#40c057"/>
          <circle cx="42" cy="42" r="52" fill="#40c057"/>
          <path d="M0 45 Q10 115 36 145" fill="none" stroke="#2f9e44" stroke-width="14" stroke-linecap="round"/>
        </g>
        <text x="300" y="515" text-anchor="middle" font-family="sans-serif" font-weight="800" font-size="26" fill="#2b8a3e">GOOD LUCK 🍀</text>
      </svg>
    `),
  },
];

export const WALLPAPER_PRESETS = [
  {
    id: "wp-peach-aura",
    label: "피치 오라",
    iconTint: "#ff85b3",
    url: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1950">
        <defs>
          <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#ffdde9"/>
            <stop offset="50%" stop-color="#fff0f5"/>
            <stop offset="100%" stop-color="#ffe2d1"/>
          </linearGradient>
          <radialGradient id="b1" cx="0.75" cy="0.25" r="0.45">
            <stop offset="0%" stop-color="#ff9ec4" stop-opacity="0.55"/>
            <stop offset="100%" stop-color="#ff9ec4" stop-opacity="0"/>
          </radialGradient>
          <radialGradient id="b2" cx="0.2" cy="0.75" r="0.5">
            <stop offset="0%" stop-color="#ffc09f" stop-opacity="0.5"/>
            <stop offset="100%" stop-color="#ffc09f" stop-opacity="0"/>
          </radialGradient>
        </defs>
        <rect width="900" height="1950" fill="url(#g1)"/>
        <rect width="900" height="1950" fill="url(#b1)"/>
        <rect width="900" height="1950" fill="url(#b2)"/>
      </svg>
    `),
  },
  {
    id: "wp-pure-white-grid",
    label: "퓨어 화이트 모눈 (시계 가독성 테스트용!)",
    iconTint: "#748ffc",
    url: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1950">
        <defs>
          <pattern id="grid" width="60" height="60" patternUnits="userSpaceOnUse">
            <rect width="60" height="60" fill="#fcfdff"/>
            <path d="M 60 0 L 0 0 0 60" fill="none" stroke="#e6ecfa" stroke-width="2"/>
          </pattern>
        </defs>
        <rect width="900" height="1950" fill="url(#grid)"/>
      </svg>
    `),
  },
  {
    id: "wp-sky-pastel",
    label: "소다 스카이",
    iconTint: "#4dabf7",
    url: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1950">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#74b9ff"/>
            <stop offset="48%" stop-color="#bae1ff"/>
            <stop offset="100%" stop-color="#f2f9ff"/>
          </linearGradient>
        </defs>
        <rect width="900" height="1950" fill="url(#sky)"/>
        <g fill="#ffffff" opacity="0.55">
          <circle cx="160" cy="640" r="130"/>
          <circle cx="310" cy="610" r="160"/>
          <circle cx="470" cy="650" r="120"/>
          <circle cx="730" cy="1280" r="170"/>
          <circle cx="570" cy="1320" r="130"/>
        </g>
      </svg>
    `),
  },
  {
    id: "wp-butter-gingham",
    label: "버터 체크 다꾸",
    iconTint: "#f59f00",
    url: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1950">
        <defs>
          <pattern id="ging" width="120" height="120" patternUnits="userSpaceOnUse">
            <rect width="120" height="120" fill="#fffdf2"/>
            <rect width="60" height="120" fill="#ffec99" opacity="0.45"/>
            <rect width="120" height="60" fill="#ffec99" opacity="0.45"/>
          </pattern>
        </defs>
        <rect width="900" height="1950" fill="url(#ging)"/>
      </svg>
    `),
  },
  {
    id: "wp-midnight-star",
    label: "미드나잇 퍼플",
    iconTint: "#9775fa",
    url: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1950">
        <defs>
          <linearGradient id="mn" x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0%" stop-color="#12132e"/>
            <stop offset="50%" stop-color="#242054"/>
            <stop offset="100%" stop-color="#3c2d78"/>
          </linearGradient>
        </defs>
        <rect width="900" height="1950" fill="url(#mn)"/>
        <g fill="#fff6cc" opacity="0.8">
          <circle cx="140" cy="240" r="4"/>
          <circle cx="740" cy="310" r="5"/>
          <circle cx="480" cy="520" r="3"/>
          <circle cx="210" cy="890" r="5"/>
          <circle cx="790" cy="960" r="4"/>
          <circle cx="340" cy="1420" r="4"/>
          <circle cx="670" cy="1610" r="5"/>
        </g>
      </svg>
    `),
  },
  {
    id: "wp-matcha-clover",
    label: "말차 클로버",
    iconTint: "#40c057",
    url: svgDataUrl(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 1950">
        <defs>
          <linearGradient id="mc" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#d8f5a2"/>
            <stop offset="50%" stop-color="#ebfbee"/>
            <stop offset="100%" stop-color="#c3fae8"/>
          </linearGradient>
        </defs>
        <rect width="900" height="1950" fill="url(#mc)"/>
      </svg>
    `),
  },
];

export const THEME_TEMPLATES = [
  {
    id: "theme-peach",
    name: "🍑 피치 하이틴 세트",
    wallpaperId: "wp-peach-aura",
    iconStyle: "tinted",
    topDim: false,
    clockTone: "dark",
    placed: [
      {
        slotRow: 0,
        slotCol: 0,
        size: "2x2",
        widget: {
          id: "w-preset-1",
          name: "리본 토끼 액자",
          type: "photo",
          size: "2x2",
          photoUrl: SAMPLE_PHOTOS[0].url,
          frame: "sticker",
          zoom: 1,
          panX: 0,
          panY: 0,
          bgColor: "#ffe6ef",
          textColor: "#4a3540",
        },
      },
      {
        slotRow: 0,
        slotCol: 2,
        size: "2x2",
        widget: {
          id: "w-preset-2",
          name: "여름방학 디데이",
          type: "dday",
          size: "2x2",
          photoUrl: SAMPLE_PHOTOS[3].url,
          title: "여름방학 ♥",
          targetDate: "2027-01-15",
          bgColor: "#ff85b3",
          textColor: "#ffffff",
          zoom: 1,
          panX: 0,
          panY: 0,
        },
      },
      {
        slotRow: 2,
        slotCol: 0,
        size: "4x2",
        widget: {
          id: "w-preset-3",
          name: "12월 핑크 달력",
          type: "calendar",
          size: "4x2",
          bgColor: "#fff8fb",
          accentColor: "#ff5d9e",
          textColor: "#3d2c35",
          highlightDay: 25,
          title: "DECEMBER",
        },
      },
    ],
  },
  {
    id: "theme-white-sky",
    name: "☁️ 클린 화이트·블루",
    wallpaperId: "wp-sky-pastel",
    iconStyle: "tinted",
    topDim: false,
    clockTone: "light",
    placed: [
      {
        slotRow: 0,
        slotCol: 0,
        size: "4x2",
        widget: {
          id: "w-sky-1",
          name: "구름 와이드 액자",
          type: "photo",
          size: "4x2",
          photoUrl: SAMPLE_PHOTOS[1].url,
          frame: "clean",
          zoom: 1.05,
          panX: 0,
          panY: 0,
          bgColor: "#d0ebff",
          textColor: "#1c3d5a",
        },
      },
      {
        slotRow: 2,
        slotCol: 0,
        size: "2x2",
        widget: {
          id: "w-sky-2",
          name: "투명 여백 슬롯",
          type: "transparent",
          size: "2x2",
        },
      },
      {
        slotRow: 2,
        slotCol: 2,
        size: "2x2",
        widget: {
          id: "w-sky-3",
          name: "오늘의 다짐 메모",
          type: "memo",
          size: "2x2",
          memoText: "천천히 해도 괜찮아,\n오늘 할 일 하나씩! ✨",
          bgColor: "#ffffff",
          accentColor: "#4dabf7",
          textColor: "#213547",
        },
      },
    ],
  },
  {
    id: "theme-cozy-cat",
    name: "🐱 버터 다꾸 고양이",
    wallpaperId: "wp-butter-gingham",
    iconStyle: "tinted",
    topDim: false,
    clockTone: "dark",
    placed: [
      {
        slotRow: 0,
        slotCol: 0,
        size: "2x2",
        widget: {
          id: "w-cat-1",
          name: "식빵 고양이 폴라로이드",
          type: "photo",
          size: "2x2",
          photoUrl: SAMPLE_PHOTOS[2].url,
          frame: "polaroid",
          caption: "my little cat",
          zoom: 1,
          panX: 0,
          panY: 0,
          bgColor: "#fff7e6",
          textColor: "#5c4028",
        },
      },
      {
        slotRow: 0,
        slotCol: 2,
        size: "2x2",
        widget: {
          id: "w-cat-2",
          name: "다꾸 메모장",
          type: "memo",
          size: "2x2",
          memoText: "🥛 우유 사기\n📚 다이어리 쓰기\n🍀 일찍 자기",
          bgColor: "#fff9db",
          accentColor: "#f59f00",
          textColor: "#4a3623",
        },
      },
      {
        slotRow: 2,
        slotCol: 0,
        size: "4x2",
        widget: {
          id: "w-cat-3",
          name: "행운 클로버 배너",
          type: "photo",
          size: "4x2",
          photoUrl: SAMPLE_PHOTOS[5].url,
          frame: "rounded",
          zoom: 1.05,
          panX: 0,
          panY: -5,
          bgColor: "#ebfbee",
          textColor: "#2b8a3e",
        },
      },
    ],
  },
  {
    id: "theme-midnight",
    name: "🌙 미드나잇 감성",
    wallpaperId: "wp-midnight-star",
    iconStyle: "dark",
    topDim: false,
    clockTone: "light",
    placed: [
      {
        slotRow: 0,
        slotCol: 0,
        size: "2x2",
        widget: {
          id: "w-mid-1",
          name: "초승달 밤하늘",
          type: "photo",
          size: "2x2",
          photoUrl: SAMPLE_PHOTOS[4].url,
          frame: "clean",
          zoom: 1,
          panX: 0,
          panY: 0,
          bgColor: "#1f1d47",
          textColor: "#ffffff",
        },
      },
      {
        slotRow: 0,
        slotCol: 2,
        size: "2x2",
        widget: {
          id: "w-mid-2",
          name: "콘서트 D-Day",
          type: "dday",
          size: "2x2",
          photoUrl: "",
          title: "콘서트 가는 날",
          targetDate: "2026-12-26",
          bgColor: "#2c2563",
          textColor: "#ffe999",
          zoom: 1,
          panX: 0,
          panY: 0,
        },
      },
      {
        slotRow: 2,
        slotCol: 0,
        size: "4x2",
        widget: {
          id: "w-mid-3",
          name: "밤감성 달력",
          type: "calendar",
          size: "4x2",
          bgColor: "#221e4a",
          accentColor: "#b197fc",
          textColor: "#f3f0ff",
          highlightDay: 31,
          title: "DECEMBER",
        },
      },
    ],
  },
];

export const DEFAULT_APPS = [
  { name: "메시지", emoji: "💬", color: "#51cf66" },
  { name: "카메라", emoji: "📷", color: "#868e96" },
  { name: "사진", emoji: "🌸", color: "#ff85b3" },
  { name: "뮤직", emoji: "🎵", color: "#ff6b6b" },
  { name: "캘린더", emoji: "📅", color: "#4dabf7" },
  { name: "메모", emoji: "📝", color: "#fcc419" },
  { name: "날씨", emoji: "⛅", color: "#74c0fc" },
  { name: "지도", emoji: "🧭", color: "#63e6be" },
  { name: "시계", emoji: "⏰", color: "#495057" },
  { name: "포토위젯", emoji: "✨", color: "#cc5de8" },
  { name: "쇼핑", emoji: "🛍️", color: "#ffa8a8" },
  { name: "설정", emoji: "⚙️", color: "#adb5bd" },
  { name: "북스", emoji: "📖", color: "#ff922b" },
  { name: "메일", emoji: "✉️", color: "#339af0" },
  { name: "하트", emoji: "💖", color: "#f06595" },
  { name: "별자리", emoji: "🔮", color: "#845ef7" },
  { name: "파일", emoji: "📁", color: "#5c7cfa" },
  { name: "영상", emoji: "🎬", color: "#fa5252" },
  { name: "게임", emoji: "🎮", color: "#20c997" },
  { name: "사파리", emoji: "🌐", color: "#22b8cf" },
  { name: "팟캐스트", emoji: "🎧", color: "#be4bdb" },
  { name: "계산기", emoji: "🧮", color: "#fab005" },
  { name: "보이스", emoji: "🎙️", color: "#e64980" },
  { name: "지갑", emoji: "💳", color: "#343a40" },
];

export const DOCK_APPS = [
  { name: "전화", emoji: "📞", color: "#40c057" },
  { name: "사파리", emoji: "🌐", color: "#339af0" },
  { name: "카톡", emoji: "💛", color: "#ffd43b" },
  { name: "뮤직", emoji: "🎵", color: "#ff6b81" },
];

export const REVIEW_EVIDENCE = {
  totalScraped: 885,
  iosCount: 869,
  androidCount: 16,
  recentCount: 577,
  painClusters: [
    { label: "적용 실패 시 광고 재시청·피로 루프", count: 183 },
    { label: "위젯 설정·홈화면 적용 방법 혼란", count: 157 },
    { label: "아이콘 테두리·프로파일 설치 어려움", count: 100 },
    { label: "기종별 사진 잘림·시계 가독성 불일치", count: 63 },
    { label: "업데이트 후 위젯 초기화·하얀 화면", count: 51 },
  ],
  quotes: [
    {
      meta: "App Store · 2026-11-11 · 5★",
      text: "너무나도 좋은데 하나! 테마 꾸미기가 넘 어려워염!ㅜㅜ 이것 어떻게 하죠?",
    },
    {
      meta: "App Store · 2026-10-09 · 3★",
      text: "아이폰 18프로로 바꾼 뒤 앱 테두리 불일치 현상이나 기존에 쓰던 사진들이 잘리는 거 보니 왜 자꾸 잘리는지 모르겠어요..",
    },
    {
      meta: "Google Play · 2026-11-18 · 5★",
      text: "갤럭시 아이콘이 아이콘팩 사진보다 둥글어서 예쁘게 적용이 안 돼요ㅠ",
    },
    {
      meta: "App Store · 2026-08-12 · 5★",
      text: "위젯을 설치하는 과정에서 너무 오래 걸리고 자꾸만 이상하게 돼서 쉽게 안 되는 경우가 많아 맨날 시도하다가 포기합니다…",
    },
    {
      meta: "App Store · 2024-04-08 · 5★",
      text: "주로 흰색 배경을 사용하는데 글씨 색이 흰색이어서 꾸밀 때 배터리, 시간이 안 보여서 꾸밀 수가 없습니다 ㅠㅠ",
    },
    {
      meta: "App Store · 2026-06-11 · 5★",
      text: "오늘 깔았는데 이해도 안 되고 제가 생각했던 거랑 너무 달라요. 결국 하지도 못했어요.",
    },
  ],
};
