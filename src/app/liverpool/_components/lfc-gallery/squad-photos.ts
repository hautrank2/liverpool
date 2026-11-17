import type { Photo } from "./type";

export const CLUB_SQUAD_URL = "https://www.liverpoolfc.com/teams/mens-team";

// CDN assets from the club's player profiles. Jaroš's photo is from the club's
// June 2025 contract announcement.
const assets = {
  "alisson-becker":
    "5CEGeevZGBvAA5zNQ9cYx5/31b98bde600b3c5db16ad05eea1904cb/alisson-becker-hero-image.jpg",
  "giorgi-mamardashvili":
    "dbwaDC2ELDpDAtu8lHr1P/84a7861a03ccf851cf06c799a3e66337/giorgi-mamardashvili-hero-image.jpg",
  "freddie-woodman":
    "5tDE3PK8KQr0oL8PMXnBrT/b42c8bae864ed38590fab77a9a172276/freddie-woodman-hero-image.jpg",
  "vitezslav-jaros":
    "4MnglIGPQA3wLKckIFS3yu/8a22d90a0f81f43db3a3bf9c3ca83788/vitezslav-jaros-anno-18062025_b883594765955cb6770ea1b2590fb257.jpg",
  "harvey-davies":
    "2d0JmKse6T4qt66hk2Ry1f/df1ddf27ee98e0da6eb955d7d2f678dc/harvey-davies-hero-image.jpg",
  "joe-gomez":
    "3OrPcx0rCj5OqztQ0o0tNx/adf975257ed18e142146ae055f3e624f/joe-gomez-hero-image.jpg",
  "virgil-van-dijk":
    "3fgCKD486xvUX9dd8ZUCns/77746e0876717bc7180e960506ff17f8/virgil-van-dijk-hero-image.jpg",
  "jeremy-jacquet":
    "1bIjEMcCIGbemaWLuykDEN/3bb46c1b8928e151abebcdbe4accdcff/jeremy-jacquet-hero-image.jpg",
  "milos-kerkez":
    "3uKfUVwQbt018xODS8l5Rh/a5756e18d43b28b4dab8506617fbb2d7/milos-kerkez-hero-image.jpg",
  "conor-bradley":
    "2Ry9fKV2ytY6wMmZwvLLvq/179d2a416fb6bfc92e822029a8303b20/conor-bradley-hero-image.jpg",
  "giovanni-leoni":
    "5U0DrfKq7IdAmMjoB6xInC/4ccf76850419bd389406d40f190f911a/giovanni-leoni-hero-image.jpg",
  "kostas-tsimikas":
    "7Euo6BthLKWXoxdnbBnS02/832be66f3f00be3a8fb656a238901d26/kostas-tsimikas-hero-image.jpg",
  "jeremie-frimpong":
    "4A1BUmx2mjvMVcDnzgu0Pr/455a7a20dc5961575568d660c2371d68/jeremie-frimpong-hero-image.jpg",
  "ronald-araujo":
    "52uztpMbttbEcicpNPrNnL/ed5f5e9c56319c429c626aeb1c9f685e/ronald-araujo-hero-image.jpg",
  "luke-chambers":
    "5VxKfRiNwgEEEVwaLOKfup/5c0b8a1cffc955462c76aa467cf17985/luke-chambers-hero-image.jpg",
  "wataru-endo":
    "66VhlPgqVBI7Ho7JSirkaS/d594fda33b3306dd36e72e8f47087015/wataru-endo-hero-image.jpg",
  "florian-wirtz":
    "6085H6wrCRnwjZxgLOWJ04/defc00147d03203321adca8cc53348c2/florian-wirtz-hero-image.jpg",
  "dominik-szoboszlai":
    "6JvBmGKOwg4qOwhJ3dJX5Y/958f996fb1a829a47f97b5a20e4513a5/dominik-szoboszlai-hero-image.jpg",
  "alexis-mac-allister":
    "5IVdjUaaUBg1MfVgxlmjq9/87c17312b1744e023922a89769ab6950/alexis-mac-allister-hero-image.jpg",
  "ryan-gravenberch":
    "6fIh1K4tn54ywKzS7Y2pO8/d84c2815a536824b53e69f9d1852398a/ryan-gravenberch-hero-image.jpg",
  "trey-nyoni":
    "2g78YjGqcgzfbVXojmFi5O/2be34e5f8ad6152aaff29b0d4a7cd4c5/trey-nyoni-hero-image.jpg",
  "james-mcconnell":
    "3uhNaXjU4vlvexHXPKbtU0/f7c6b1978e03bc3d5d51a856de88ae27/james-mcconnell-hero-image.jpg",
  "alexander-isak":
    "6n56DZ2jV4O05PR2SpT88s/6be433dcda7804254245edf26af9adb3/alexander-isak-hero-image.jpg",
  "federico-chiesa":
    "3TKCd5xw0leF8W7xRXBTOZ/6784ed547ea74386690b15ef8e1fad65/federico-chiesa-hero-image.jpg",
  "cody-gakpo":
    "7n4Md2wu26otpXfTxgrTjV/71e3a32ad8e22553050b552fb214f1e5/cody-gakpo-hero-image.jpg",
  "hugo-ekitike":
    "4iMPlLST60EvV0ksl7jVDF/0a2972cb4bd9ade80d66908d06136a92/hugo-ekitike-hero-image.jpg",
  "victor-munoz":
    "6gkWyYBKzrk12t2SzjIaxD/bdcc55d7c741196f449abcab3f09e716/victor-munoz-hero-image.jpg",
  "bradley-barcola":
    "70u7khhf7va1ZuXEN1KbGR/32c88ff82e113f7bbc32dcf74b8547bf/bradley-barcola-hero-image.jpg",
  "lewis-koumas":
    "5QnrYsJD6W6thLzats7DkS/8ce4eeac3812837bb18451c47c4f16e8/lewis-koumas-hero-image.jpg",
  "rio-ngumoha":
    "3fc8ttK7UXaeq7MgqBHqIU/7a1e4a5586d225caa4b8fe8ba90db3d5/rio-ngumoha-hero-image.jpg",
  "jayden-danns":
    "5cI5dY2btQTWk6QFB2ZImK/e57e6c563795aa8d1a0e52e68adf8b79/jayden-danns-hero-image.jpg",
};

export const squadPhoto = (slug: keyof typeof assets, name: string): Photo => {
  const contractPhoto = slug === "vitezslav-jaros";
  return {
    src: `https://contentfulproxy.stadion.io/rm6ms1yxue4m/${assets[slug]}?fm=webp&w=544`,
    author: "Liverpool FC",
    source: contractPhoto
      ? "https://lfcbeta.liverpoolfc.com/news/vitezslav-jaros-signs-new-lfc-deal-and-joins-ajax-season-long-loan"
      : `${CLUB_SQUAD_URL}/${slug}`,
    sourceLabel: contractPhoto ? "Thông báo của CLB" : "Hồ sơ chính thức",
    caption: name,
    focus: { x: 0.5, y: 0.5, zoom: 1 },
  };
};
