/**
 * The app's icons: animated icons from useAnimations (https://useanimations.com, the MIT-licensed
 * `react-useanimations` package), under the same names the app used before (Lucide's), so
 * `import { Heart } from "@/components/icons"` drops in where `lucide-react` was.
 *
 * - Size and colour work like before: `className="size-4 text-primary"` (icons follow the text
 *   colour; without a size class they are 24px).
 * - They animate on hover with a mouse, and on tap on phones (hover can't happen there).
 *   Nothing loops by itself, so screens stay calm.
 * - Two-state icons show their state: Play / Pause, Plus / X, Volume2 / VolumeX, Heart (pass
 *   `fill` for a filled heart).
 * - Icons useAnimations doesn't have (a cake, an egg, a flame, a gamepad, sparkles…) are drawn
 *   and animated for BLUBLUB in ./drawn-icons.tsx and behave the same way (listed at the end).
 *   Note `playPause` starts as "pause": Play is its end state (`true`).
 */
import type { CSSProperties, HTMLAttributes } from "react";
import UseAnimations, { type Animation, type Interaction } from "react-useanimations";
import arrowLeftAnim from "react-useanimations/lib/arrowLeft";
import arrowRightAnim from "react-useanimations/lib/arrowRight";
import boxAnim from "react-useanimations/lib/box";
import calendarAnim from "react-useanimations/lib/calendar";
import cameraAnim from "react-useanimations/lib/camera";
import checkAnim from "react-useanimations/lib/check";
import chevronDownAnim from "react-useanimations/lib/chevronDown";
import chevronLeftAnim from "react-useanimations/lib/chevronLeft";
import chevronRightAnim from "react-useanimations/lib/chevronRight";
import chevronUpAnim from "react-useanimations/lib/chevronUp";
import circleAnim from "react-useanimations/lib/circle";
import copyAnim from "react-useanimations/lib/copy";
import crosshairAnim from "react-useanimations/lib/crosshair";
import editAnim from "react-useanimations/lib/edit";
import externalLinkAnim from "react-useanimations/lib/externalLink";
import flagAnim from "react-useanimations/lib/flag";
import giftAnim from "react-useanimations/lib/gift";
import gridAnim from "react-useanimations/lib/grid";
import heartAnim from "react-useanimations/lib/heart";
import helpAnim from "react-useanimations/lib/help";
import homeAnim from "react-useanimations/lib/home";
import imageAnim from "react-useanimations/lib/image";
import keyAnim from "react-useanimations/lib/key";
import layersAnim from "react-useanimations/lib/layers";
import lockAnim from "react-useanimations/lib/lock";
import mapAnim from "react-useanimations/lib/map";
import mapPinAnim from "react-useanimations/lib/mapPin";
import maximize2Anim from "react-useanimations/lib/maximize2";
import menuAnim from "react-useanimations/lib/menu";
import messageCircleAnim from "react-useanimations/lib/messageCircle";
import microphoneAnim from "react-useanimations/lib/microphone";
import minimize2Anim from "react-useanimations/lib/minimize2";
import minusAnim from "react-useanimations/lib/minus";
import moreHorizontalAnim from "react-useanimations/lib/moreHorizontal";
import moreVerticalAnim from "react-useanimations/lib/moreVertical";
import navigationAnim from "react-useanimations/lib/navigation";
import notificationAnim from "react-useanimations/lib/notification";
import playPauseAnim from "react-useanimations/lib/playPause";
import plusToXAnim from "react-useanimations/lib/plusToX";
import rotateCcwAnim from "react-useanimations/lib/rotateCcw";
import rotateCwAnim from "react-useanimations/lib/rotateCw";
import searchToXAnim from "react-useanimations/lib/searchToX";
import sendAnim from "react-useanimations/lib/send";
import shareAnim from "react-useanimations/lib/share";
import sidebarAnim from "react-useanimations/lib/sidebar";
import squareAnim from "react-useanimations/lib/square";
import targetAnim from "react-useanimations/lib/target";
import trash2Anim from "react-useanimations/lib/trash2";
import userAnim from "react-useanimations/lib/user";
import usersAnim from "react-useanimations/lib/users";
import volumeAnim from "react-useanimations/lib/volume";
import { cn } from "@/lib/utils";

export type IconProps = Omit<HTMLAttributes<HTMLSpanElement>, "children"> & {
  /** Width and height (Lucide-style); usually set with a size class instead. */
  size?: number | string;
  /** Kept for Lucide compatibility; the animated icons use their own line weight. */
  strokeWidth?: number | string;
  /** A filled look where the icon has one (Heart). */
  fill?: string;
  /** Play the animation once when the icon appears (e.g. the tab you just opened). */
  autoplay?: boolean;
};

/** Phones and tablets: no hover, so icons animate when tapped. */
const touch =
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(hover: none)").matches;

function interactionFor(animation: Animation, active: boolean | null): Interaction {
  if (active !== null) return "click-toggle"; // a state, shown by `active`, not by clicks
  if (touch) return "click-replay";
  const own = animation.interaction ?? "click-replay";
  return own === "loop" || own === "hover-loop" ? "hover-replay" : own;
}

function icon(name: string, animation: Animation, state: boolean | null) {
  function Icon({
    size,
    strokeWidth: _strokeWidth,
    fill,
    autoplay,
    className,
    style,
    ...rest
  }: IconProps) {
    const filled = !!fill && fill !== "none";
    const active = state === null ? (filled ? true : null) : state || filled;
    // Empty width/height let size classes (size-4, h-5 w-5…) decide.
    const box: CSSProperties =
      size === undefined ? { width: "", height: "" } : { width: size, height: size };
    return (
      <UseAnimations
        animation={animation}
        interaction={interactionFor(animation, active)}
        {...(active === null ? {} : { active })}
        {...(autoplay ? { autoplay: true, loop: false } : {})}
        size="100%"
        className={cn("ua-icon", className)}
        style={{ ...box, ...style }}
        {...rest}
      />
    );
  }
  Icon.displayName = name;
  return Icon;
}

export const ArrowLeft = icon("ArrowLeft", arrowLeftAnim, null);
export const ArrowRight = icon("ArrowRight", arrowRightAnim, null);
export const Bell = icon("Bell", notificationAnim, null);
export const Box = icon("Box", boxAnim, null);
export const CalendarDays = icon("CalendarDays", calendarAnim, null);
export const Camera = icon("Camera", cameraAnim, null);
export const Check = icon("Check", checkAnim, null);
export const ChevronDown = icon("ChevronDown", chevronDownAnim, null);
export const ChevronDownIcon = icon("ChevronDownIcon", chevronDownAnim, null);
export const ChevronLeft = icon("ChevronLeft", chevronLeftAnim, null);
export const ChevronLeftIcon = icon("ChevronLeftIcon", chevronLeftAnim, null);
export const ChevronRight = icon("ChevronRight", chevronRightAnim, null);
export const ChevronRightIcon = icon("ChevronRightIcon", chevronRightAnim, null);
export const ChevronUp = icon("ChevronUp", chevronUpAnim, null);
export const Circle = icon("Circle", circleAnim, null);
export const Copy = icon("Copy", copyAnim, null);
export const Crosshair = icon("Crosshair", crosshairAnim, null);
export const ExternalLink = icon("ExternalLink", externalLinkAnim, null);
export const Flag = icon("Flag", flagAnim, null);
export const Gift = icon("Gift", giftAnim, null);
export const GripVertical = icon("GripVertical", moreVerticalAnim, null);
export const Heart = icon("Heart", heartAnim, false);
export const HelpCircle = icon("HelpCircle", helpAnim, null);
export const Home = icon("Home", homeAnim, null);
export const Image = icon("Image", imageAnim, null);
export const KeyRound = icon("KeyRound", keyAnim, null);
export const Layers = icon("Layers", layersAnim, null);
export const LayoutGrid = icon("LayoutGrid", gridAnim, null);
export const Lock = icon("Lock", lockAnim, false);
export const Map = icon("Map", mapAnim, null);
export const MapPin = icon("MapPin", mapPinAnim, null);
export const Maximize2 = icon("Maximize2", maximize2Anim, null);
export const Menu = icon("Menu", menuAnim, false);
export const MessageCircle = icon("MessageCircle", messageCircleAnim, null);
export const Mic = icon("Mic", microphoneAnim, null);
export const Minimize2 = icon("Minimize2", minimize2Anim, null);
export const Minus = icon("Minus", minusAnim, null);
export const MoreHorizontal = icon("MoreHorizontal", moreHorizontalAnim, null);
export const Navigation = icon("Navigation", navigationAnim, null);
export const PanelLeft = icon("PanelLeft", sidebarAnim, null);
export const Pause = icon("Pause", playPauseAnim, false);
export const Pencil = icon("Pencil", editAnim, null);
export const Play = icon("Play", playPauseAnim, true);
export const Plus = icon("Plus", plusToXAnim, false);
export const RotateCcw = icon("RotateCcw", rotateCcwAnim, null);
export const RotateCw = icon("RotateCw", rotateCwAnim, null);
export const Search = icon("Search", searchToXAnim, false);
export const Send = icon("Send", sendAnim, null);
export const Share2 = icon("Share2", shareAnim, null);
export const Square = icon("Square", squareAnim, null);
export const Target = icon("Target", targetAnim, null);
export const Trash2 = icon("Trash2", trash2Anim, null);
export const UserRound = icon("UserRound", userAnim, null);
export const Users = icon("Users", usersAnim, null);
export const Volume2 = icon("Volume2", volumeAnim, false);
export const VolumeX = icon("VolumeX", volumeAnim, true);
export const X = icon("X", plusToXAnim, true);

// Icons useAnimations doesn't have, drawn and animated for BLUBLUB.
export {
  ArrowDownAZ,
  ArrowUpDown,
  BookHeart,
  Cake,
  CalendarHeart,
  CalendarPlus,
  Clapperboard,
  Droplets,
  Egg,
  Flame,
  Gamepad2,
  HeartHandshake,
  HeartPulse,
  ImagePlus,
  Images,
  ListChecks,
  Mail,
  MapPinOff,
  MessageCircleHeart,
  MessageCircleQuestionMark,
  Paintbrush,
  Palette,
  PawPrint,
  Pin,
  Receipt,
  Rows3,
  Sparkles,
  Sprout,
  UserCog,
  Utensils,
  UtensilsCrossed,
  Wallet,
} from "@/components/drawn-icons";
