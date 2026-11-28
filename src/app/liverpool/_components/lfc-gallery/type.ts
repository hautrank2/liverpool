import type { Ref } from "react";

import type { GraphicsPreset, GraphicsQuality } from "./graphics";
import type { VisitorPreview, VisitorStyle } from "./visitor-style";
import type { SocialState } from "./social-types";

export type Vec2 = { x: number; z: number };

export type Vec3 = { x: number; y: number; z: number };

export type Box = { minX: number; maxX: number; minZ: number; maxZ: number };

export type LowerRoom = "dining" | "gym" | "recovery";

export type RoomId = "gallery" | "corridor" | "dressing" | "pitch" | "vip" | "stairs" | "lower" |
  "pitchTunnel" | "pitchLanding" | "anfieldTunnel" | "anfield" | LowerRoom;

export type StadiumDestination = "pitch" | "vip" | "lower" | "anfield";

export type ZoneId =
  | "entrance"
  | "trophies"
  | "timeline"
  | "legends"
  | "memorial"
  | "corridor"
  | "dressing";

export type Zone = { id: ZoneId; name: string; hint: string };

export type ExhibitKind =
  | "about"
  | "model"
  | "trophy"
  | "board"
  | "timeline"
  | "legend"
  | "memorial"
  | "sign"
  | "mural"
  | "squad"
  | "tactics"
  | "lockers"
  | "player";

export type PlayerPosition = "GK" | "DF" | "MF" | "FW";

export type Player = {
  number: number;
  name: string;
  /** Name printed on the shirt back. */
  shirtName: string;
  position: PlayerPosition;
  nationality: string;
  role?: string;
  photo: Photo;
};

export type Photo = {
  /** Local asset or the original publisher's image URL. */
  src: string;
  author: string;
  license?: { name: string; url: string };
  source: string;
  sourceLabel: string;
  caption: string;
  /** Point of the image (0–1) to keep centred, and how far to zoom in. */
  focus: { x: number; y: number; zoom: number };
};

/** Silhouette used for the painted legend portraits. */
export type PortraitPose = "arms-up" | "one-arm" | "arms-down" | "salute" | "cap";

export type TrophyShape =
  | "european-cup"
  | "league"
  | "fa-cup"
  | "league-cup"
  | "uefa-cup"
  | "super-cup"
  | "club-world-cup";

export type Exhibit = {
  id: string;
  zone: ZoneId;
  kind: ExhibitKind;
  kicker: string;
  title: string;
  years?: string;
  count?: number;
  /** Short line printed on the 3D panel; the info card shows it in full. */
  summary: string;
  facts: string[];
  /** Focal point of the exhibit in metres; the camera looks here. */
  anchor: Vec3;
  /** Floor-plane direction from the exhibit toward the visitor. */
  facing: Vec2;
  /** How far from the anchor the tour stops the camera. */
  distance: number;
  /** Width to keep in frame; narrow screens step back to fit it. */
  span: number;
  trophy?: TrophyShape;
  shirt?: string;
  shirtName?: string;
  pose?: PortraitPose;
  photo?: Photo;
  matchScore?: string;
  source?: string;
  playerNumber?: number;
  /** Locker group shown by a dressing-room exhibit. */
  position?: PlayerPosition;
};

export type Honour = { count: number; label: string };

export type MemorialEntry = { year: string; mark: string; title: string; line: string };

export type GalleryFonts = { display: string; body: string };

/** `sprint` runs forward, for touch screens that have no Shift key. */
export type MoveKey = "forward" | "back" | "left" | "right" | "turnLeft" | "turnRight" | "sprint";

export type Obstacle = (
  | { kind: "circle"; x: number; z: number; r: number }
  | { kind: "box"; minX: number; maxX: number; minZ: number; maxZ: number }
) & { height?: number };

export type Furniture = Pose & {
  label: string;
  footprint: Obstacle;
  height: number;
  /** Seating position can be offset to the edge of a tabletop. */
  seat: Vec2;
  seatOnly?: boolean;
};

export type FurniturePrompt = { label: string; seated: boolean; canSit: boolean; canJump: boolean };

export type RestroomPrompt = { inside: boolean; locked: boolean; open: boolean; moving: boolean; canLock: boolean };

export type ShotState = { charging: boolean; power: number; lofted: boolean };

export type Pose = { x: number; z: number; yaw: number };

export type GallerySceneOptions = {
  onSocialChange: (state: SocialState) => void;
  container: HTMLDivElement;
  fonts: GalleryFonts;
  fontsReady: Promise<void>;
  initialStyle: VisitorStyle;
  fromHarbour: boolean;
  graphics: GraphicsQuality;
  onGraphicsLevel: (level: GraphicsPreset) => void;
  onHarbourExit: () => void;
  onRenderError: () => void;
  reducedMotion: () => boolean;
  onInspect: (id: string) => void;
  onNearby: (id: string | null) => void;
  /** Mouse-look is active (pointer lock) or the cursor is free. */
  onLockChange: (locked: boolean) => void;
  onAvatarStatus: (status: "loading" | "error" | null) => void;
  onRoomChange: (room: RoomId) => void;
  onFurnitureChange: (prompt: FurniturePrompt | null) => void;
  onGoalChange: (scored: boolean) => void;
  onShotChange: (shot: ShotState) => void;
  onRestroomChange: (prompt: RestroomPrompt | null) => void;
  /** The visitor walked away from the exhibit they were looking at. */
  onUnfocus: () => void;
};

export type GalleryHandle = {
  sendChat: (text: string) => Promise<void>;
  greet: () => Promise<void>;
  ready: Promise<void>;
  previewReady: Promise<void>;
  setGraphics: (quality: GraphicsQuality) => void;
  walkToHarbour: () => void;
  focus: (id: string) => void;
  dismiss: () => void;
  reset: () => void;
  walkToStadium: (destination: StadiumDestination) => void;
  hold: (key: MoveKey, active: boolean) => void;
  lock: () => void;
  customize: (active: boolean) => void;
  style: (choice: VisitorStyle, frame: VisitorPreview) => void;
  tryKick: () => void;
  jump: () => void;
  interactFurniture: (action: "sit" | "jump") => void;
  punch: () => void;
  kick: () => void;
  chargeKick: (active: boolean, cancel?: boolean) => void;
  toggleLoft: () => void;
  interactRestroom: (action: "door" | "lock") => void;
  dispose: () => void;
};

export type AvatarCustomizerProps = {
  choice: VisitorStyle;
  /** First screen of a visit: the editor introduces the tour and starts it. */
  welcome: boolean;
  preparingTour: boolean;
  onChange: <K extends keyof VisitorStyle>(key: K, value: VisitorStyle[K]) => void;
  onReset: () => void;
  onDone: (event: MouseEvent) => void;
  onTryKick: () => void;
};

export type InfoCardProps = {
  exhibit: Exhibit;
  index: number;
  locked: boolean;
  onClose: () => void;
  onNext: () => void;
  onPrevious: () => void;
};

export type ExhibitListProps = {
  open: boolean;
  selectedId: string | null;
  listRef: Ref<HTMLElement>;
  onSelect: (id: string) => void;
  onClose: () => void;
};

export type LfcGalleryState = {
  ready: boolean;
  error: string | null;
  selectedId: string | null;
  nearbyId: string | null;
  locked: boolean;
  room: RoomId;
};
