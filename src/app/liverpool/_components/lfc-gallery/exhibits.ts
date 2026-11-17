import {
  ANFIELD_TABLE,
  arcSpot,
  centreTrophySpot,
  CORRIDOR,
  corridorSpot,
  DOORS,
  DRESSING,
  FLAME_STAND,
  GALLERY,
  LOCKER,
  lockerGroupSpot,
  lockerSlot,
  TACTICS_BOARD,
  wallSpot,
} from "./layout";
import { CLUB_SQUAD_URL, squadPhoto } from "./squad-photos";
import { SEASON_STATS } from "./season-stats";
import type {
  Exhibit,
  Honour,
  MemorialEntry,
  Photo,
  Player,
  PlayerPosition,
  Zone,
} from "./type";

export const DATA_AS_OF = "Danh hiệu đối chiếu ngày 10/11/2026";

export const ZONES: Zone[] = [
  { id: "entrance", name: "Sảnh vào", hint: "Giới thiệu và mô hình sân Anfield" },
  { id: "trophies", name: "Phòng cúp", hint: "Premier League và Cúp C1 ở trung tâm" },
  { id: "timeline", name: "Dòng thời gian", hint: "Tường trái · 1892 → 2025" },
  { id: "legends", name: "Huyền thoại", hint: "Tường phải · cầu thủ và HLV" },
  { id: "memorial", name: "Tưởng niệm", hint: "Cạnh lối vào" },
  {
    id: "corridor",
    name: "Hành lang",
    hint: "Ảnh cầu thủ và những trận đấu đáng nhớ",
  },
  {
    id: "dressing",
    name: "Phòng thay đồ",
    hint: "Đội hình hiện tại · mùa 2026–27",
  },
];

export const SQUAD_SOURCE =
  "Đội một nam theo Liverpool FC · 10/11/2026";

export const COACH = "Andoni Iraola";

export const CAPTAIN = "Virgil van Dijk";

const player = (
  number: number,
  name: string,
  shirtName: string,
  position: PlayerPosition,
  slug: Parameters<typeof squadPhoto>[0],
  nationality: string,
  role?: string,
): Player => ({ number, name, shirtName, position, nationality, role, photo: squadPhoto(slug, name) });

// The club's men's team page, excluding its separate On Loan and Forever sections.
export const SQUAD: Player[] = [
  player(1, "Alisson Becker", "ALISSON", "GK", "alisson-becker", "Brazil", "Đội phó"),
  player(25, "Giorgi Mamardashvili", "MAMARDASHVILI", "GK", "giorgi-mamardashvili", "Gruzia"),
  player(28, "Freddie Woodman", "WOODMAN", "GK", "freddie-woodman", "Anh"),
  player(56, "Vítězslav Jaroš", "JAROŠ", "GK", "vitezslav-jaros", "Séc"),
  player(95, "Harvey Davies", "DAVIES", "GK", "harvey-davies", "Anh"),
  player(2, "Joe Gomez", "GOMEZ", "DF", "joe-gomez", "Anh", "Đội phó"),
  player(4, "Virgil van Dijk", "VAN DIJK", "DF", "virgil-van-dijk", "Hà Lan", "Đội trưởng"),
  player(5, "Jérémy Jacquet", "JACQUET", "DF", "jeremy-jacquet", "Pháp"),
  player(6, "Milos Kerkez", "KERKEZ", "DF", "milos-kerkez", "Hungary"),
  player(12, "Conor Bradley", "BRADLEY", "DF", "conor-bradley", "Bắc Ireland"),
  player(15, "Giovanni Leoni", "LEONI", "DF", "giovanni-leoni", "Ý"),
  player(21, "Kostas Tsimikas", "TSIMIKAS", "DF", "kostas-tsimikas", "Hy Lạp"),
  player(30, "Jeremie Frimpong", "FRIMPONG", "DF", "jeremie-frimpong", "Hà Lan"),
  player(33, "Ronald Araújo", "ARAÚJO", "DF", "ronald-araujo", "Uruguay", "Mượn từ Barcelona"),
  player(44, "Luke Chambers", "CHAMBERS", "DF", "luke-chambers", "Anh"),
  player(3, "Wataru Endo", "ENDO", "MF", "wataru-endo", "Nhật Bản"),
  player(7, "Florian Wirtz", "WIRTZ", "MF", "florian-wirtz", "Đức"),
  player(8, "Dominik Szoboszlai", "SZOBOSZLAI", "MF", "dominik-szoboszlai", "Hungary", "Đội phó"),
  player(10, "Alexis Mac Allister", "MAC ALLISTER", "MF", "alexis-mac-allister", "Argentina"),
  player(38, "Ryan Gravenberch", "GRAVENBERCH", "MF", "ryan-gravenberch", "Hà Lan"),
  player(42, "Trey Nyoni", "NYONI", "MF", "trey-nyoni", "Anh"),
  player(53, "James McConnell", "McCONNELL", "MF", "james-mcconnell", "Anh"),
  player(9, "Alexander Isak", "ISAK", "FW", "alexander-isak", "Thụy Điển"),
  player(14, "Federico Chiesa", "CHIESA", "FW", "federico-chiesa", "Ý"),
  player(18, "Cody Gakpo", "GAKPO", "FW", "cody-gakpo", "Hà Lan"),
  player(22, "Hugo Ekitiké", "EKITIKÉ", "FW", "hugo-ekitike", "Pháp"),
  player(23, "Víctor Muñoz", "MUÑOZ", "FW", "victor-munoz", "Tây Ban Nha"),
  player(29, "Bradley Barcola", "BARCOLA", "FW", "bradley-barcola", "Pháp"),
  player(67, "Lewis Koumas", "KOUMAS", "FW", "lewis-koumas", "Xứ Wales"),
  player(73, "Rio Ngumoha", "NGUMOHA", "FW", "rio-ngumoha", "Anh"),
  player(76, "Jayden Danns", "DANNS", "FW", "jayden-danns", "Anh"),
];

export const POSITION_NAMES: Record<PlayerPosition, string> = {
  GK: "Thủ môn",
  DF: "Hậu vệ",
  MF: "Tiền vệ",
  FW: "Tiền đạo",
};

export const playersAt = (position: PlayerPosition) =>
  SQUAD.filter((item) => item.position === position);

const playerLine = (item: Player) =>
  `${item.number} · ${item.name}` + (item.role ? ` (${item.role})` : "");

export const lockerPlayerId = (number: number) => `locker-player-${number}`;

const PREMIER_LEAGUE_TITLES = ["2019–20", "2024–25"];
const FIRST_DIVISION_TITLES = 18;
const TOP_FLIGHT_TITLES = FIRST_DIVISION_TITLES + PREMIER_LEAGUE_TITLES.length;

export const HONOURS: Honour[] = [
  { count: PREMIER_LEAGUE_TITLES.length, label: "Premier League" },
  { count: FIRST_DIVISION_TITLES, label: "First Division" },
  { count: 6, label: "Cúp C1 châu Âu" },
  { count: 8, label: "FA Cup" },
  { count: 10, label: "Cúp Liên đoàn" },
  { count: 3, label: "UEFA Cup" },
  { count: 4, label: "Siêu cúp châu Âu" },
  { count: 1, label: "Club World Cup" },
  { count: 16, label: "Siêu cúp Anh" },
];

export const MEMORIAL: MemorialEntry[] = [
  { year: "1985", mark: "39", title: "Heysel", line: "Brussels · 29/5/1985" },
  {
    year: "1989",
    mark: "97",
    title: "Hillsborough",
    line: "Sheffield · 15/4/1989",
  },
  { year: "2025", mark: "20", title: "Diogo Jota", line: "1996 – 2025" },
];

const LICENSES = {
  "CC BY 2.0": "https://creativecommons.org/licenses/by/2.0/",
  "CC BY-SA 2.0": "https://creativecommons.org/licenses/by-sa/2.0/",
  "CC BY-SA 3.0": "https://creativecommons.org/licenses/by-sa/3.0/",
  "CC BY-SA 4.0": "https://creativecommons.org/licenses/by-sa/4.0/",
  CC0: "https://creativecommons.org/publicdomain/zero/1.0/",
} as const;

/** Photo from Wikimedia Commons, stored locally and cropped on the panel. */
const commons = (
  id: string,
  file: string,
  author: string,
  license: keyof typeof LICENSES,
  caption: string,
  focus: Photo["focus"],
): Photo => ({
  src: `/images/liverpool/legends/${id}.jpg`,
  author,
  license: { name: license, url: LICENSES[license] },
  source: `https://commons.wikimedia.org/wiki/File:${file}`,
  sourceLabel: "Wikimedia Commons",
  caption,
  focus,
});

const clubArchivePhoto = (
  src: string,
  source: string,
  caption: string,
  focus: Photo["focus"],
): Photo => ({
  src,
  author: "Liverpool FC",
  source,
  sourceLabel: "Tư liệu Liverpool FC",
  caption,
  focus,
});

const TIMELINE_START_Z = -7.2;
const TIMELINE_STEP = 1.75;
const LEGEND_START_Z = -6.2;
const LEGEND_STEP = 1.75;

const timeline = (index: number) => ({
  zone: "timeline" as const,
  kind: "timeline" as const,
  distance: 2.5,
  span: 1.5,
  ...wallSpot("left", TIMELINE_START_Z + index * TIMELINE_STEP),
});

const legend = (index: number) => ({
  zone: "legends" as const,
  kind: "legend" as const,
  distance: 2.5,
  span: 1.5,
  ...wallSpot("right", LEGEND_START_Z + index * LEGEND_STEP),
});

const trophy = (degrees: number) => ({
  zone: "trophies" as const,
  kind: "trophy" as const,
  distance: 1.85,
  span: 1.0,
  ...arcSpot(degrees),
});

const corridorPanel = (wall: "north" | "south", x: number) => ({
  zone: "corridor" as const,
  distance: 2.2,
  span: 1.25,
  ...corridorSpot(wall, x),
});

export const EXHIBITS: Exhibit[] = [
  {
    id: "about",
    zone: "entrance",
    kind: "about",
    kicker: "Sảnh vào",
    title: "Phòng triển lãm Liverpool FC",
    summary:
      "Không gian 3D do người hâm mộ dựng để kể lại hành trình của câu lạc bộ thành phố cảng nước Anh.",
    facts: [
      "Kéo chuột hoặc vuốt để nhìn quanh. Dùng W A S D để đi, Space để nhảy và bấm vào hiện vật để xem chi tiết.",
      "Cửa sau lưng dẫn ra hành lang, nối sang phòng thay đồ của đội hình 2026–27.",
      "Mô hình cúp và sân là hình mô phỏng; ảnh huyền thoại lấy từ Wikimedia Commons theo giấy phép tự do.",
      "Trang không liên kết chính thức với Liverpool FC. " + DATA_AS_OF + ".",
    ],
    anchor: { x: 6.5, y: 1.85, z: GALLERY.maxZ - 0.02 },
    facing: { x: 0, z: -1 },
    distance: 2.7,
    span: 2.4,
  },
  {
    id: "anfield",
    zone: "entrance",
    kind: "model",
    kicker: "Mô hình sân",
    title: "Anfield",
    years: "Sân nhà từ 1892",
    summary:
      "Anfield mở cửa năm 1884 cho Everton; khi Everton rời đi năm 1892, Liverpool ra đời ngay tại đây.",
    facts: [
      "Khán đài Kop xây năm 1906, đặt tên theo đồi Spion Kop trong Chiến tranh Boer.",
      "Bốn khán đài: Kop, Main Stand, Sir Kenny Dalglish Stand và Anfield Road.",
      "Sau khi mở rộng khán đài Anfield Road năm 2024, sức chứa vào khoảng 61.000 chỗ.",
      "Tấm biển “This Is Anfield” trong đường hầm được Bill Shankly cho treo để nhắc đối thủ họ đang ở đâu.",
    ],
    anchor: { x: ANFIELD_TABLE.x, y: 1.0, z: ANFIELD_TABLE.z },
    facing: { x: 0, z: 1 },
    distance: 2.4,
    span: 2.4,
  },
  {
    id: "european-cup",
    zone: "trophies",
    kind: "trophy",
    trophy: "european-cup",
    kicker: "Cúp C1 · Champions League",
    title: "European Cup",
    count: 6,
    years: "1977 · 1978 · 1981 · 1984 · 2005 · 2019",
    summary: "Sáu lần lên đỉnh châu Âu — nhiều nhất trong các câu lạc bộ Anh.",
    facts: [
      "1977, Rome: thắng Borussia Mönchengladbach 3–1.",
      "1978, Wembley: thắng Club Brugge 1–0, bàn của Kenny Dalglish.",
      "1981, Paris: thắng Real Madrid 1–0, bàn của Alan Kennedy.",
      "1984, Rome: hòa AS Roma 1–1, thắng 4–2 trên chấm luân lưu.",
      "2005, Istanbul: hòa AC Milan 3–3 sau khi bị dẫn 0–3, thắng luân lưu.",
      "2019, Madrid: thắng Tottenham 2–0.",
      "Sau lần thứ năm (2005), Liverpool được UEFA cho giữ vĩnh viễn một chiếc cúp.",
    ],
    ...centreTrophySpot(1.24),
    distance: 2.3,
    span: 1.3,
  },
  {
    id: "league",
    zone: "trophies",
    kind: "trophy",
    trophy: "league",
    kicker: "Ngoại hạng Anh · EPL",
    title: "Premier League",
    count: PREMIER_LEAGUE_TITLES.length,
    years: PREMIER_LEAGUE_TITLES.join(" · "),
    summary:
      `${PREMIER_LEAGUE_TITLES.length} chức vô địch Premier League, góp vào tổng số ${TOP_FLIGHT_TITLES} chức vô địch hạng đấu cao nhất nước Anh.`,
    facts: [
      "Danh hiệu đầu tiên đến ở mùa 1900–01.",
      "Từ 1972–73 đến 1989–90: 11 chức vô địch trong 18 mùa.",
      "2019–20: Premier League đầu tiên, khép lại 30 năm chờ đợi dưới thời Jürgen Klopp.",
      "2024–25: mùa đầu của Arne Slot, cân bằng kỷ lục 20 lần vô địch nước Anh.",
    ],
    source: "https://www.premierleague.com/en/premier-league-explained",
    ...centreTrophySpot(-1.24),
    distance: 2.3,
    span: 1.3,
  },
  {
    id: "fa-cup",
    ...trophy(180),
    trophy: "fa-cup",
    kicker: "FA Cup",
    title: "Cúp FA",
    count: 8,
    years: "1965 · 1974 · 1986 · 1989 · 1992 · 2001 · 2006 · 2022",
    summary:
      "Giải cúp lâu đời nhất thế giới — Liverpool phải chờ tới năm 1965 mới có lần đầu.",
    facts: [
      "1965: thắng Leeds United 2–1 sau hiệp phụ.",
      "1986: thắng Everton 3–1, hoàn tất cú đúp cùng chức vô địch quốc gia.",
      "1989: lại thắng Everton 3–2 sau hiệp phụ, vài tuần sau thảm họa Hillsborough.",
      "2006: “trận chung kết của Gerrard”, hòa West Ham 3–3 và thắng luân lưu.",
      "2022: hòa Chelsea 0–0, thắng 6–5 trên chấm luân lưu.",
    ],
  },
  {
    id: "league-cup",
    ...trophy(140),
    trophy: "league-cup",
    kicker: "League Cup",
    title: "Cúp Liên đoàn Anh",
    count: 10,
    years: "1981 · 1982 · 1983 · 1984 · 1995 · 2001 · 2003 · 2012 · 2022 · 2024",
    summary: "Kỷ lục 10 lần vô địch, trong đó có bốn năm liền từ 1981 đến 1984.",
    facts: [
      "1995: hai bàn của Steve McManaman giúp thắng Bolton 2–1.",
      "2001: thắng Birmingham trên chấm luân lưu, mở màn cú ăn ba cúp.",
      "2012: thắng Cardiff City trên chấm luân lưu.",
      "2022: thắng Chelsea 11–10 trong loạt luân lưu dài kỷ lục.",
      "2024: thắng Chelsea 1–0 sau hiệp phụ, cú đánh đầu của Virgil van Dijk.",
    ],
  },
  {
    id: "uefa-cup",
    ...trophy(90),
    trophy: "uefa-cup",
    kicker: "UEFA Cup · Europa League",
    title: "Cúp UEFA",
    count: 3,
    years: "1973 · 1976 · 2001",
    summary: "Ba lần đăng quang ở đấu trường châu Âu thứ hai.",
    facts: [
      "1973: thắng Borussia Mönchengladbach 3–2 sau hai lượt — danh hiệu châu Âu đầu tiên.",
      "1976: thắng Club Brugge 4–3 sau hai lượt.",
      "2001: thắng Alavés 5–4 bằng bàn thắng vàng ở Dortmund.",
    ],
  },
  {
    id: "super-cup",
    ...trophy(40),
    trophy: "super-cup",
    kicker: "UEFA Super Cup",
    title: "Siêu cúp châu Âu",
    count: 4,
    years: "1977 · 2001 · 2005 · 2019",
    summary:
      "Trận tranh cúp giữa nhà vô địch Cúp C1 và nhà vô địch đấu trường châu Âu thứ hai.",
    facts: [
      "1977: thắng Hamburg tổng tỉ số 7–1, có trận lượt về 6–0 ở Anfield.",
      "2001: thắng Bayern Munich 3–2 ở Monaco.",
      "2005: thắng CSKA Moscow 3–1 sau hiệp phụ.",
      "2019: hòa Chelsea 2–2 ở Istanbul, thắng luân lưu.",
    ],
  },
  {
    id: "club-world-cup",
    ...trophy(0),
    trophy: "club-world-cup",
    kicker: "FIFA Club World Cup",
    title: "Club World Cup",
    count: 1,
    years: "2019",
    summary: "Lần đầu tiên Liverpool là nhà vô địch thế giới cấp câu lạc bộ.",
    facts: [
      "Chung kết ở Doha, Qatar ngày 21/12/2019.",
      "Thắng Flamengo 1–0 sau hiệp phụ, bàn của Roberto Firmino.",
      "Khép lại năm 2019 với Champions League, Siêu cúp châu Âu và Club World Cup.",
    ],
  },
  {
    id: "honours",
    zone: "trophies",
    kind: "board",
    kicker: "Bảng danh hiệu",
    title: "Bộ sưu tập danh hiệu",
    summary: `${TOP_FLIGHT_TITLES} chức vô địch hạng đấu cao nhất nước Anh gồm ${FIRST_DIVISION_TITLES} First Division và ${PREMIER_LEAGUE_TITLES.length} Premier League. ${DATA_AS_OF}.`,
    facts: [
      ...HONOURS.map(({ count, label }) => `${count} · ${label}`),
      "Trong 16 Siêu cúp Anh (Charity/Community Shield) có 5 lần đồng sở hữu.",
    ],
    source: "https://www.liverpoolfc.com/history/honours",
    anchor: { x: 0, y: 2.75, z: GALLERY.minZ + 0.02 },
    facing: { x: 0, z: 1 },
    distance: 4.2,
    span: 5.8,
  },
  {
    id: "year-1892",
    ...timeline(0),
    kicker: "1892",
    title: "Ra đời ở Anfield",
    summary:
      "Everton rời Anfield sau tranh chấp với chủ sân John Houlding. Ông lập câu lạc bộ mới ngày 3/6/1892.",
    facts: [
      "Đội hình đầu tiên gần như toàn cầu thủ Scotland — biệt danh “team of Macs”.",
      "Mùa đầu tiên chơi ở Lancashire League.",
      "Năm 1893 được nhận vào Football League, bắt đầu từ Hạng Nhì.",
    ],
  },
  {
    id: "year-1959",
    ...timeline(1),
    kicker: "1959",
    title: "Bill Shankly đến",
    summary:
      "Tháng 12/1959, Shankly nhận một đội đang chơi ở Hạng Nhì và biến Liverpool thành thế lực.",
    facts: [
      "Lên hạng Nhất năm 1962.",
      "Vô địch quốc gia 1964, 1966, 1973; FA Cup 1965 và 1974.",
      "Lập “Boot Room” — căn phòng nhỏ nơi ban huấn luyện bàn chiến thuật.",
    ],
  },
  {
    id: "year-1977",
    ...timeline(2),
    kicker: "1977",
    title: "Bob Paisley chinh phục châu Âu",
    summary:
      "Người trợ lý thầm lặng của Shankly giành ba Cúp C1 trong chín mùa dẫn dắt.",
    facts: [
      "Cúp C1 các năm 1977, 1978 và 1981.",
      "6 chức vô địch quốc gia, UEFA Cup 1976 và 3 Cúp Liên đoàn.",
      "Dẫn dắt đội từ 1974 đến 1983.",
    ],
  },
  {
    id: "year-1984",
    ...timeline(3),
    kicker: "1984",
    title: "Cú ăn ba của Joe Fagan",
    summary:
      "Mùa đầu tiên của Fagan: vô địch quốc gia, Cúp Liên đoàn và Cúp C1.",
    facts: [
      "Chung kết Cúp C1 ở Rome, thắng AS Roma ngay trên sân của họ.",
      "Cúp Liên đoàn giành được sau trận đá lại với Everton.",
    ],
  },
  {
    id: "year-1986",
    ...timeline(4),
    kicker: "1986",
    title: "Dalglish vừa đá vừa dẫn dắt",
    summary:
      "Mùa đầu làm cầu thủ kiêm HLV, Kenny Dalglish mang về cú đúp vô địch quốc gia và FA Cup.",
    facts: [
      "Chung kết FA Cup 1986 là trận derby Merseyside với Everton.",
      "Thêm hai chức vô địch quốc gia vào các năm 1988 và 1990.",
    ],
  },
  {
    id: "year-2001",
    ...timeline(5),
    kicker: "2001",
    title: "Cú ăn ba cúp của Houllier",
    summary:
      "Gérard Houllier đưa về Cúp Liên đoàn, FA Cup và UEFA Cup chỉ trong khoảng ba tháng.",
    facts: [
      "Chung kết FA Cup: Michael Owen ghi hai bàn cuối trận, ngược dòng Arsenal 2–1.",
      "Chung kết UEFA Cup: thắng Alavés 5–4 bằng bàn thắng vàng.",
    ],
  },
  {
    id: "year-2005",
    ...timeline(6),
    kicker: "2005",
    title: "Đêm Istanbul",
    summary:
      "Bị AC Milan dẫn 0–3 sau hiệp một, Liverpool ghi ba bàn trong sáu phút rồi thắng trên chấm luân lưu.",
    facts: [
      "Gerrard, Šmicer và Xabi Alonso ghi bàn ở các phút 54, 56 và 60.",
      "Jerzy Dudek cản phá cú sút quyết định của Andriy Shevchenko.",
      "HLV: Rafael Benítez.",
    ],
  },
  {
    id: "year-2019",
    ...timeline(7),
    kicker: "2019–20",
    title: "Kỷ nguyên Klopp",
    summary:
      "Jürgen Klopp (2015–2024) đưa Liverpool trở lại đỉnh châu Âu, thế giới rồi nước Anh.",
    facts: [
      "Champions League, Siêu cúp châu Âu và Club World Cup trong năm 2019.",
      "Premier League 2019–20: vô địch khi còn bảy vòng đấu.",
      "Thêm FA Cup 2022 và Cúp Liên đoàn 2022, 2024.",
    ],
  },
  {
    id: "year-2025",
    ...timeline(8),
    kicker: "2025",
    title: "Danh hiệu thứ 20",
    summary:
      "Mùa đầu tiên của Arne Slot kết thúc bằng chức vô địch Premier League, cân bằng kỷ lục 20 lần.",
    facts: [
      "Đăng quang sau trận thắng Tottenham 5–1 ở Anfield ngày 27/4/2025.",
      "Mohamed Salah giành Chiếc giày vàng Premier League lần thứ tư.",
    ],
  },
  {
    id: "shankly",
    pose: "salute",
    photo: commons(
      "shankly",
      "Bill_Shankly_statue,_Anfield_2018.jpg",
      "Rodhullandemu",
      "CC BY-SA 4.0",
      "Tượng Bill Shankly ở Anfield, ảnh chụp năm 2018",
      { x: 0.5, y: 0.2, zoom: 1 },
    ),
    ...legend(0),
    kicker: "HLV · 1959–1974",
    title: "Bill Shankly",
    summary: "Người đặt nền móng cho Liverpool hiện đại.",
    facts: [
      "3 chức vô địch quốc gia, 2 FA Cup và 1 UEFA Cup.",
      "Đưa đội từ Hạng Nhì lên đỉnh bóng đá Anh.",
      "Cổng Shankly Gates ở Anfield mang tên ông.",
    ],
  },
  {
    id: "paisley",
    pose: "cap",
    photo: commons(
      "paisley",
      "Paisley_cu,_Bob_Paisley_statue,_Anfield.jpg",
      "Rodhullandemu",
      "CC BY-SA 4.0",
      "Cận cảnh tượng Bob Paisley cõng Emlyn Hughes ở Anfield, ảnh chụp năm 2020",
      { x: 0.47, y: 0.45, zoom: 1 },
    ),
    ...legend(1),
    kicker: "HLV · 1974–1983",
    title: "Bob Paisley",
    summary:
      "Từ cầu thủ, nhân viên vật lý trị liệu, trợ lý rồi trở thành HLV trưởng.",
    facts: [
      "3 Cúp C1: 1977, 1978 và 1981.",
      "6 chức vô địch quốc gia trong 9 mùa.",
      "Paisley Gateway ở Anfield tưởng nhớ ông.",
    ],
  },
  {
    id: "dalglish",
    shirtName: "DALGLISH",
    pose: "arms-up",
    photo: commons(
      "dalglish",
      "Kenny_Dalglish_1980s_(cropped).jpg",
      "Jim Wall",
      "CC BY-SA 2.0",
      "Kenny Dalglish trong trận Stoke City – Liverpool, khoảng 1983–84",
      { x: 0.5, y: 0.22, zoom: 1.25 },
    ),
    ...legend(2),
    shirt: "7",
    kicker: "Số 7 · 1977–1990",
    title: "Kenny Dalglish",
    summary:
      "“King Kenny” đến thay Kevin Keegan năm 1977 và trở thành biểu tượng.",
    facts: [
      "Ghi bàn duy nhất ở chung kết Cúp C1 1978.",
      "HLV các giai đoạn 1985–1991 và 2011–2012.",
      "Khán đài Sir Kenny Dalglish Stand mang tên ông từ 2017.",
    ],
  },
  {
    id: "rush",
    shirtName: "RUSH",
    pose: "one-arm",
    photo: commons(
      "rush",
      "Ian_Rush.jpg",
      "Jarvin",
      "CC BY-SA 3.0",
      "Ian Rush trong trận giao hữu của Liverpool Legends ở Stavanger, 2008",
      { x: 0.55, y: 0.45, zoom: 1 },
    ),
    ...legend(3),
    shirt: "9",
    kicker: "Số 9 · 1980–87, 1988–96",
    title: "Ian Rush",
    summary: "Chân sút vĩ đại nhất lịch sử câu lạc bộ.",
    facts: [
      "346 bàn trên mọi đấu trường — kỷ lục của CLB.",
      "25 bàn vào lưới Everton, kỷ lục derby Merseyside.",
      "Ghi hai bàn ở mỗi trận chung kết FA Cup 1986 và 1989.",
    ],
  },
  {
    id: "gerrard",
    shirtName: "GERRARD",
    pose: "one-arm",
    photo: commons(
      "gerrard",
      "Steven_Gerrard,_2014_(cropped).jpg",
      "Eddie Janssens",
      "CC BY-SA 2.0",
      "Steven Gerrard trong trận giao hữu với Borussia Dortmund, 2014",
      { x: 0.4, y: 0.22, zoom: 1.2 },
    ),
    ...legend(4),
    shirt: "8",
    kicker: "Số 8 · 1998–2015",
    title: "Steven Gerrard",
    summary: "Cậu bé lớn lên ở Huyton trở thành đội trưởng huyền thoại.",
    facts: [
      "710 trận, 186 bàn thắng.",
      "Đội trưởng từ 2003 đến 2015.",
      "Ghi bàn mở màn cuộc ngược dòng ở Istanbul 2005.",
    ],
  },
  {
    id: "carragher",
    shirtName: "CARRAGHER",
    pose: "arms-down",
    photo: commons(
      "carragher",
      "Jamie_Carragher_Liverpool_vs_Bolton_2011.jpg",
      "Danny Molyneux",
      "CC BY 2.0",
      "Jamie Carragher trong trận Liverpool – Bolton, 27/8/2011",
      { x: 0.5, y: 0.25, zoom: 1 },
    ),
    ...legend(5),
    shirt: "23",
    kicker: "Số 23 · 1996–2013",
    title: "Jamie Carragher",
    summary: "Trung vệ trọn đời một màu áo, đến từ Bootle.",
    facts: [
      "737 trận — nhiều thứ hai lịch sử CLB.",
      "Trụ cột hàng thủ đêm Istanbul 2005 dù bị chuột rút.",
    ],
  },
  {
    id: "salah",
    shirtName: "SALAH",
    pose: "arms-up",
    photo: commons(
      "salah",
      "Mo_Salah_2018_(cropped).jpg",
      "Kevin Walsh",
      "CC BY 2.0",
      "Mohamed Salah khởi động cùng Liverpool, tháng 8/2018",
      { x: 0.47, y: 0.37, zoom: 1.8 },
    ),
    ...legend(6),
    shirt: "11",
    kicker: "Số 11 · 2017–2026",
    title: "Mohamed Salah",
    summary: "Cỗ máy ghi bàn người Ai Cập.",
    facts: [
      "32 bàn Premier League ngay mùa đầu tiên 2017–18.",
      "4 lần giành Chiếc giày vàng Premier League: 2017–18, 2018–19, 2021–22 và 2024–25.",
      "Mở tỉ số ở chung kết Champions League 2019.",
      "Rời Liverpool tháng 7/2026, chuyển tới Trabzonspor.",
    ],
  },
  {
    id: "van-dijk",
    shirtName: "VAN DIJK",
    pose: "arms-down",
    photo: commons(
      "van-dijk",
      "Virgil_van_Dijk_06042025_(2).jpg",
      "Timmy96",
      "CC0",
      "Virgil van Dijk đến sân Craven Cottage, 6/4/2025",
      { x: 0.5, y: 0.25, zoom: 1.6 },
    ),
    ...legend(7),
    shirt: "4",
    kicker: "Số 4 · gia nhập 2018",
    title: "Virgil van Dijk",
    summary: "Trung vệ đã thay đổi cả hàng thủ Liverpool.",
    facts: [
      "Gia nhập từ Southampton tháng 1/2018.",
      "Cầu thủ hay nhất năm của PFA mùa 2018–19.",
      "Đội trưởng từ 2023, ghi bàn quyết định ở chung kết Cúp Liên đoàn 2024.",
    ],
  },
  {
    id: "memorial",
    zone: "memorial",
    kind: "memorial",
    kicker: "Tưởng niệm",
    title: "Những người đã ra đi",
    summary:
      "Ngọn lửa vĩnh cửu tưởng nhớ những người hâm mộ và thành viên câu lạc bộ đã mất.",
    facts: [
      "Heysel, 29/5/1985: 39 người thiệt mạng, phần lớn là cổ động viên Juventus, trước chung kết Cúp C1 ở Brussels.",
      "Hillsborough, 15/4/1989: 97 cổ động viên Liverpool qua đời tại bán kết FA Cup ở Sheffield.",
      "Năm 2016, phiên điều tra kết luận các nạn nhân Hillsborough bị giết trái pháp luật và hành vi của người hâm mộ không góp phần gây ra thảm họa.",
      "Diogo Jota qua đời ngày 3/7/2025 trong tai nạn giao thông ở Tây Ban Nha cùng em trai André Silva. Liverpool treo vĩnh viễn áo số 20.",
    ],
    anchor: { x: FLAME_STAND.x, y: 1.9, z: GALLERY.maxZ - 0.02 },
    facing: { x: 0, z: -1 },
    distance: 3.2,
    span: 2.8,
  },
  {
    id: "shankly-gates",
    zone: "corridor",
    kind: "mural",
    kicker: "Hành lang",
    title: "Cổng Shankly",
    years: "1982",
    summary:
      "Tranh tường mô phỏng cổng sắt dựng ở Anfield năm 1982 để tưởng nhớ Bill Shankly.",
    facts: [
      "Dòng chữ “You'll Never Walk Alone” uốn trên đỉnh cổng.",
      "Hành lang này nối phòng trưng bày với phòng thay đồ của đội hiện tại.",
    ],
    anchor: { x: DOORS.gallery.x, y: 1.9, z: CORRIDOR.maxZ - 0.02 },
    facing: { x: 0, z: -1 },
    distance: 2.4,
    span: 3.4,
  },
  {
    id: "saint-etienne-1977",
    ...corridorPanel("south", 4.3),
    kind: "timeline",
    kicker: "Anfield · 1977",
    title: "Đêm Saint-Étienne",
    years: "Tháng 3/1977",
    matchScore: "3–1",
    photo: clubArchivePhoto(
      "https://contentfulproxy.stadion.io/rm6ms1yxue4m/7wpznZVSCVV3vaf5YWzRiY/9420a873b27855b89d912c419df0f9bf/liverpool-greatest-67-david-fairclough_8320b4c191e53810175213ea52c37eec.jpg?fm=webp&w=640",
      "https://www.liverpoolfc.com/news/liverpools-greatest-no67-david-fairclough",
      "David Fairclough trong màu áo Liverpool",
      { x: 0.59, y: 0.4, zoom: 1.65 },
    ),
    summary: "David Fairclough vào sân từ ghế dự bị và ghi bàn quyết định trước Saint-Étienne.",
    facts: [
      "Liverpool thắng 3–1 ở lượt về tứ kết Cúp C1 và đi tiếp với tổng tỉ số 3–2.",
      "Mùa giải ấy khép lại với chức vô địch Cúp C1 đầu tiên của Liverpool.",
    ],
  },
  {
    id: "dortmund-2001",
    ...corridorPanel("north", 8.7),
    kind: "timeline",
    kicker: "Dortmund · 2001",
    title: "Chung kết gặp Alavés",
    years: "16/5/2001",
    matchScore: "5–4",
    photo: clubArchivePhoto(
      "https://contentfulproxy.stadion.io/rm6ms1yxue4m/2RsDwYRhpZ964A3cmKtyJ6/d76364ae7bcfbeedd6d078c521940f9f/gary-mcallister-feature-20082024-2.jpg?fm=webp&w=640",
      "https://lfcbeta.liverpoolfc.com/news/my-liverpool-story-gary-mcallister",
      "Gary McAllister nâng cúp UEFA năm 2001",
      { x: 0.5, y: 0.37, zoom: 1 },
    ),
    summary: "Liverpool giành Cúp UEFA sau trận chung kết chín bàn thắng tại Westfalenstadion.",
    facts: [
      "Jordi Cruyff gỡ hòa 4–4 cuối hiệp hai và đưa trận đấu vào hiệp phụ.",
      "Bàn phản lưới của Delfí Geli ở phút 116 kết thúc trận theo luật bàn thắng vàng.",
    ],
    source: "https://www.uefa.com/uefaeuropaleague/news/0254-0d7b1e978a65-a92fb6106c91-1000--2000-01-liverpool-prevail-in-nine-goal-thriller/",
  },
  {
    id: "dudek",
    ...corridorPanel("south", 13.1),
    kind: "legend",
    kicker: "Người gác đền Istanbul",
    title: "Jerzy Dudek",
    years: "2001–2007",
    shirt: "1",
    shirtName: "DUDEK",
    photo: commons(
      "dudek",
      "Jerzy_Dudek_(483145329).jpg",
      "Agnieszka Mieszczak",
      "CC BY 2.0",
      "Jerzy Dudek khởi động trước trận gặp Manchester City, tháng 4/2007",
      { x: 0.56, y: 0.5, zoom: 1.7 },
    ),
    summary: "Thủ môn người Ba Lan góp công lớn trong trận chung kết Cúp C1 năm 2005.",
    facts: [
      "Dudek cản hai cú dứt điểm liên tiếp của Andriy Shevchenko cuối hiệp phụ.",
      "Anh cản thêm hai quả luân lưu trước AC Milan để Liverpool giành Cúp C1 lần thứ năm.",
    ],
    source: "https://www.liverpoolfc.com/info/jerzy-dudek",
  },
  {
    id: "origi",
    ...corridorPanel("north", 17.5),
    kind: "legend",
    kicker: "Những bàn thắng quyết định",
    title: "Divock Origi",
    years: "2015–2022",
    shirt: "27",
    shirtName: "ORIGI",
    photo: commons(
      "origi",
      "Divock_Origi_(25273591916)_(cropped).jpg",
      "Paul Robinson",
      "CC BY-SA 2.0",
      "Divock Origi khởi động trước trận gặp Augsburg, tháng 2/2016",
      { x: 0.5, y: 0.25, zoom: 1 },
    ),
    summary: "Tiền đạo người Bỉ để lại dấu ấn trong hành trình vô địch Champions League 2018–19.",
    facts: [
      "Origi ghi bàn đầu và bàn cuối trong trận thắng Barcelona 4–0 tại Anfield.",
      "Anh ghi bàn ấn định tỉ số 2–0 trước Tottenham ở trận chung kết tại Madrid.",
    ],
    source: "https://www.liverpoolfc.com/news/liverpools-greatest-no55-divock-origi",
  },
  {
    id: "this-is-anfield",
    zone: "corridor",
    kind: "sign",
    kicker: "Lối xuống sân",
    title: "This Is Anfield",
    summary:
      "Tấm biển treo phía trên lối cầu thủ đi từ phòng thay đồ ra sân.",
    facts: [
      "Bill Shankly cho treo biển để nhắc đối thủ họ đang thi đấu ở đâu.",
      "Nhiều cầu thủ Liverpool chạm tay vào biển trước khi ra sân.",
      "Đi qua cánh cửa bên dưới để vào phòng thay đồ.",
    ],
    anchor: { x: DOORS.dressing.x, y: 2.85, z: CORRIDOR.minZ + 0.02 },
    facing: { x: 0, z: 1 },
    distance: 3.0,
    span: 3.0,
  },
  {
    id: "squad-board",
    zone: "dressing",
    kind: "squad",
    kicker: "Phòng thay đồ",
    title: "Đội hình 2026–27",
    summary: `HLV ${COACH} · đội trưởng ${CAPTAIN}. ${SQUAD_SOURCE}.`,
    facts: [
      `${SQUAD.length} cầu thủ đội một, không tính các cầu thủ đang được cho mượn.`,
      "Đội phó: Alisson Becker, Joe Gomez và Dominik Szoboszlai.",
      "Bấm vào ghế, áo hoặc bảng tên để xem hồ sơ từng cầu thủ.",
      `Bàn thắng và kiến tạo chỉ tính tại ${SEASON_STATS.competition} ${SEASON_STATS.season}, qua ${SEASON_STATS.matches} trận của Liverpool.`,
      "Chỗ ngồi trong phòng 3D được sắp theo nhóm vị trí.",
    ],
    source: CLUB_SQUAD_URL,
    anchor: { x: 18.3, y: 1.95, z: DRESSING.maxZ - 0.02 },
    facing: { x: 0, z: -1 },
    distance: 2.8,
    span: 3.2,
  },
  {
    id: "coach",
    zone: "dressing",
    kind: "tactics",
    kicker: "Ban huấn luyện",
    title: COACH,
    years: "Từ tháng 6/2026",
    summary:
      "Andoni Iraola được bổ nhiệm ngày 4/6/2026 với hợp đồng hai năm, thay Arne Slot.",
    facts: [
      "Arne Slot rời CLB ngày 30/5/2026 sau hai mùa, gồm chức vô địch Premier League 2024–25.",
      "Bảng chiến thuật giữa phòng chỉ là hình minh họa, không phải sơ đồ thật của đội.",
    ],
    anchor: { x: TACTICS_BOARD.x, y: 1.5, z: TACTICS_BOARD.z },
    facing: { x: 0, z: 1 },
    distance: 2.4,
    span: 2.0,
  },
  ...(["GK", "DF", "MF", "FW"] as const).flatMap((position): Exhibit[] => {
    const players = playersAt(position);
    const name = POSITION_NAMES[position];
    const group: Exhibit = {
      id: `lockers-${position.toLowerCase()}`,
      zone: "dressing",
      kind: "lockers",
      position,
      kicker: "Tủ đồ",
      title: name,
      count: players.length,
      summary: `${players.length} tủ đồ của nhóm ${name.toLowerCase()} mùa 2026–27.`,
      facts: players.map(playerLine),
      distance: 3.0,
      span: Math.min(4.4, players.length * 0.85),
      ...lockerGroupSpot(position, players.length),
    };
    return [
      group,
      ...players.map((item, index): Exhibit => ({
        id: lockerPlayerId(item.number),
        zone: "dressing",
        kind: "player",
        kicker: `Số ${item.number} · ${name}`,
        title: item.name,
        playerNumber: item.number,
        shirt: String(item.number),
        summary: `${name} của Liverpool FC mùa 2026–27.`,
        facts: [`Quốc tịch: ${item.nationality}`, ...(item.role ? [item.role] : [])],
        photo: item.photo,
        distance: 2.3,
        span: LOCKER.width,
        ...lockerSlot(position, index),
      })),
    ];
  }),
];

export const exhibitById = (id: string | null) =>
  EXHIBITS.find((exhibit) => exhibit.id === id) ?? null;

export const zoneName = (exhibit: Exhibit) =>
  ZONES.find((zone) => zone.id === exhibit.zone)?.name ?? "";
