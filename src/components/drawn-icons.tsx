/**
 * Animated icons drawn for BLUBLUB, for the icons useAnimations doesn't have (a cake, an egg, a
 * flame, a gamepad…). They behave like the useAnimations ones in ./icons.tsx: same line weight and
 * size, they play once on hover with a mouse or on tap on phones (or when they appear, with
 * `autoplay`), and they sit still otherwise. The motion is in src/icons.css; reduced motion
 * turns it off.
 *
 * The shapes are Lucide's (ISC licence, © Lucide Contributors; the same drawings the app showed
 * before), split into parts so each part can move on its own.
 */
import { useCallback, useEffect, useRef, type ReactNode } from "react";
import type { IconProps } from "@/components/icons";
import { cn } from "@/lib/utils";

/** Phones and tablets: no hover, so icons animate when tapped. */
const touch =
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(hover: none)").matches;

function drawn(name: string, art: ReactNode) {
  const slug = name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
  function Icon({
    size,
    strokeWidth: _strokeWidth,
    fill: _fill,
    autoplay,
    className,
    style,
    onMouseEnter,
    onClick,
    ...rest
  }: IconProps) {
    const ref = useRef<HTMLSpanElement>(null);
    const play = useCallback(() => {
      const el = ref.current;
      if (!el) return;
      el.classList.remove("dx-play");
      void el.offsetWidth; // restart the animation even if it is still running
      el.classList.add("dx-play");
    }, []);
    useEffect(() => {
      if (autoplay) play();
    }, [autoplay, play]);
    return (
      <span
        ref={ref}
        className={cn("ua-icon dx-icon", `dx-${slug}`, className)}
        style={{
          display: "inline-block",
          ...(size === undefined ? {} : { width: size, height: size }),
          ...style,
        }}
        onMouseEnter={(e) => {
          if (!touch) play();
          onMouseEnter?.(e);
        }}
        onClick={(e) => {
          if (touch) play();
          onClick?.(e);
        }}
        {...rest}
      >
        <svg
          viewBox="-4 -4 32 32"
          width="100%"
          height="100%"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {art}
        </svg>
      </span>
    );
  }
  Icon.displayName = name;
  return Icon;
}

/** The heart inside BookHeart. */
const HEART =
  "M8.62 9.8A2.25 2.25 0 1 1 12 6.836a2.25 2.25 0 1 1 3.38 2.966l-2.626 2.856a.998.998 0 0 1-1.507 0z";

export const ArrowDownAZ = drawn(
  "ArrowDownAZ",
  <>
    <g className="dx-a">
      <path d="m3 16 4 4 4-4" />
      <path d="M7 20V4" />
    </g>
    <g className="dx-b">
      <path d="M20 8h-5" />
      <path d="M15 10V6.5a2.5 2.5 0 0 1 5 0V10" />
    </g>
    <path className="dx-c" d="M15 14h5l-5 6h5" />
  </>,
);

export const ArrowUpDown = drawn(
  "ArrowUpDown",
  <>
    <g className="dx-a">
      <path d="m21 16-4 4-4-4" />
      <path d="M17 20V4" />
    </g>
    <g className="dx-b">
      <path d="m3 8 4-4 4 4" />
      <path d="M7 4v16" />
    </g>
  </>,
);

export const BookHeart = drawn(
  "BookHeart",
  <>
    <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20" />
    <path className="dx-a" d={HEART} />
  </>,
);

export const Cake = drawn(
  "Cake",
  <>
    <path d="M20 21v-8a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8" />
    <path className="dx-d" d="M4 16s.5-1 2-1 2.5 2 4 2 2.5-2 4-2 2.5 2 4 2 2-1 2-1" />
    <path d="M2 21h20" />
    <path d="M7 8v3" />
    <path d="M12 8v3" />
    <path d="M17 8v3" />
    <path className="dx-a" d="M7 4h.01" />
    <path className="dx-b" d="M12 4h.01" />
    <path className="dx-c" d="M17 4h.01" />
  </>,
);

export const CalendarHeart = drawn(
  "CalendarHeart",
  <>
    <path d="M12.127 22H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5.125" />
    <path
      className="dx-a"
      d="M14.62 18.8A2.25 2.25 0 1 1 18 15.836a2.25 2.25 0 1 1 3.38 2.966l-2.626 2.856a.998.998 0 0 1-1.507 0z"
    />
    <path className="dx-b" d="M16 2v4" />
    <path d="M3 10h18" />
    <path className="dx-c" d="M8 2v4" />
  </>,
);

export const CalendarPlus = drawn(
  "CalendarPlus",
  <>
    <g className="dx-a">
      <path d="M16 19h6" />
      <path d="M19 16v6" />
    </g>
    <path className="dx-b" d="M16 2v4" />
    <path d="M21 12.598V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h8.5" />
    <path d="M3 10h18" />
    <path className="dx-c" d="M8 2v4" />
  </>,
);

export const Clapperboard = drawn(
  "Clapperboard",
  <>
    <g className="dx-a">
      <path d="m12.296 3.464 3.02 3.956" />
      <path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z" />
      <path d="m6.18 5.276 3.1 3.899" />
    </g>
    <path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </>,
);

export const Droplets = drawn(
  "Droplets",
  <>
    <path
      className="dx-a"
      d="M7 16.3c2.2 0 4-1.83 4-4.05 0-1.16-.57-2.26-1.71-3.19S7.29 6.75 7 5.3c-.29 1.45-1.14 2.84-2.29 3.76S3 11.1 3 12.25c0 2.22 1.8 4.05 4 4.05z"
    />
    <path
      className="dx-b"
      d="M12.56 6.6A10.97 10.97 0 0 0 14 3.02c.5 2.5 2 4.9 4 6.5s3 3.5 3 5.5a6.98 6.98 0 0 1-11.91 4.97"
    />
  </>,
);

export const Egg = drawn(
  "Egg",
  <g className="dx-a">
    <path d="M12 2C8 2 4 8 4 14a8 8 0 0 0 16 0c0-6-4-12-8-12" />
    <path className="dx-b" pathLength={1} d="M8.5 12.5l2 1.6 1.6-2.2 1.8 1.7 1.6-1.4" />
  </g>,
);

export const Flame = drawn(
  "Flame",
  <path
    className="dx-a"
    d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"
  />,
);

export const Gamepad2 = drawn(
  "Gamepad2",
  <g className="dx-a">
    <g className="dx-b">
      <line x1="6" x2="10" y1="11" y2="11" />
      <line x1="8" x2="8" y1="9" y2="13" />
    </g>
    <line className="dx-c" x1="15" x2="15.01" y1="12" y2="12" />
    <line className="dx-d" x1="18" x2="18.01" y1="10" y2="10" />
    <path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" />
  </g>,
);

export const HeartHandshake = drawn(
  "HeartHandshake",
  <path
    className="dx-a"
    d="M19.414 14.414C21 12.828 22 11.5 22 9.5a5.5 5.5 0 0 0-9.591-3.676.6.6 0 0 1-.818.001A5.5 5.5 0 0 0 2 9.5c0 2.3 1.5 4 3 5.5l5.535 5.362a2 2 0 0 0 2.879.052 2.12 2.12 0 0 0-.004-3 2.124 2.124 0 1 0 3-3 2.124 2.124 0 0 0 3.004 0 2 2 0 0 0 0-2.828l-1.881-1.882a2.41 2.41 0 0 0-3.409 0l-1.71 1.71a2 2 0 0 1-2.828 0 2 2 0 0 1 0-2.828l2.823-2.762"
  />,
);

export const HeartPulse = drawn(
  "HeartPulse",
  <>
    <path
      className="dx-a"
      d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"
    />
    <path className="dx-b" pathLength={1} d="M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27" />
  </>,
);

export const ImagePlus = drawn(
  "ImagePlus",
  <>
    <g className="dx-a">
      <path d="M16 5h6" />
      <path d="M19 2v6" />
    </g>
    <path d="M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5" />
    <path className="dx-b" d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    <circle className="dx-c" cx="9" cy="9" r="2" />
  </>,
);

export const Images = drawn(
  "Images",
  <>
    <path className="dx-b" d="M4 8a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2" />
    <g className="dx-a">
      <path d="m22 11-1.296-1.296a2.4 2.4 0 0 0-3.408 0L11 16" />
      <circle className="dx-c" cx="13" cy="7" r="1" fill="currentColor" />
      <rect x="8" y="2" width="14" height="14" rx="2" />
    </g>
  </>,
);

export const ListChecks = drawn(
  "ListChecks",
  <>
    <path className="dx-c" d="M13 5h8" />
    <path className="dx-d" d="M13 12h8" />
    <path className="dx-e" d="M13 19h8" />
    <path className="dx-b" pathLength={1} d="m3 17 2 2 4-4" />
    <path className="dx-a" pathLength={1} d="m3 7 2 2 4-4" />
  </>,
);

export const MapPinOff = drawn(
  "MapPinOff",
  <>
    <g className="dx-a">
      <path d="M12.75 7.09a3 3 0 0 1 2.16 2.16" />
      <path d="M17.072 17.072c-1.634 2.17-3.527 3.912-4.471 4.727a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 1.432-4.568" />
      <path d="M8.475 2.818A8 8 0 0 1 20 10c0 1.183-.31 2.377-.81 3.533" />
      <path d="M9.13 9.13a3 3 0 0 0 3.74 3.74" />
    </g>
    <path className="dx-b" pathLength={1} d="m2 2 20 20" />
  </>,
);

const BUBBLE =
  "M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719";

export const MessageCircleHeart = drawn(
  "MessageCircleHeart",
  <g className="dx-a">
    <path d={BUBBLE} />
    <path
      className="dx-b"
      d="M7.828 13.07A3 3 0 0 1 12 8.764a3 3 0 0 1 5.004 2.224 3 3 0 0 1-.832 2.083l-3.447 3.62a1 1 0 0 1-1.45-.001z"
    />
  </g>,
);

export const MessageCircleQuestionMark = drawn(
  "MessageCircleQuestionMark",
  <g className="dx-a">
    <path d={BUBBLE} />
    <g className="dx-b">
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
      <path d="M12 17h.01" />
    </g>
  </g>,
);

export const Paintbrush = drawn(
  "Paintbrush",
  <>
    <g className="dx-a">
      <path d="m14.622 17.897-10.68-2.913" />
      <path d="M18.376 2.622a1 1 0 1 1 3.002 3.002L17.36 9.643a.5.5 0 0 0 0 .707l.944.944a2.41 2.41 0 0 1 0 3.408l-.944.944a.5.5 0 0 1-.707 0L8.354 7.348a.5.5 0 0 1 0-.707l.944-.944a2.41 2.41 0 0 1 3.408 0l.944.944a.5.5 0 0 0 .707 0z" />
      <path d="M9 8c-1.804 2.71-3.97 3.46-6.583 3.948a.507.507 0 0 0-.302.819l7.32 8.883a1 1 0 0 0 1.185.204C12.735 20.405 16 16.792 16 15" />
    </g>
  </>,
);

export const Palette = drawn(
  "Palette",
  <g className="dx-a">
    <path d="M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z" />
    <circle className="dx-b" cx="13.5" cy="6.5" r=".5" fill="currentColor" />
    <circle className="dx-c" cx="17.5" cy="10.5" r=".5" fill="currentColor" />
    <circle className="dx-e" cx="6.5" cy="12.5" r=".5" fill="currentColor" />
    <circle className="dx-d" cx="8.5" cy="7.5" r=".5" fill="currentColor" />
  </g>,
);

export const PawPrint = drawn(
  "PawPrint",
  <>
    <circle className="dx-b" cx="11" cy="4" r="2" />
    <circle className="dx-c" cx="18" cy="8" r="2" />
    <circle className="dx-d" cx="20" cy="16" r="2" />
    <path
      className="dx-a"
      d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"
    />
  </>,
);

export const Pin = drawn(
  "Pin",
  <g className="dx-a">
    <path d="M12 17v5" />
    <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
  </g>,
);

export const Mail = drawn(
  "Mail",
  <>
    <rect width="20" height="16" x="2" y="4" rx="2" />
    <path className="dx-a" d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7" />
  </>,
);

export const Receipt = drawn(
  "Receipt",
  <g className="dx-a">
    <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
    <g className="dx-b">
      <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" />
      <path d="M12 17.5v-11" />
    </g>
  </g>,
);

export const Rows3 = drawn(
  "Rows3",
  <>
    <rect width="18" height="18" x="3" y="3" rx="2" />
    <path className="dx-a" d="M21 9H3" />
    <path className="dx-b" d="M21 15H3" />
  </>,
);

export const Sparkles = drawn(
  "Sparkles",
  <>
    <path
      className="dx-a"
      d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"
    />
    <g className="dx-b">
      <path d="M20 2v4" />
      <path d="M22 4h-4" />
    </g>
    <circle className="dx-c" cx="4" cy="20" r="2" />
  </>,
);

export const Sprout = drawn(
  "Sprout",
  <>
    <g className="dx-a">
      <path d="M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3" />
      <path className="dx-b" d="M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4" />
    </g>
    <path d="M5 21h14" />
  </>,
);

export const UserCog = drawn(
  "UserCog",
  <>
    <path d="M10 15H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <g className="dx-a">
      <path d="m14.305 16.53.923-.382" />
      <path d="m15.228 13.852-.923-.383" />
      <path d="m16.852 12.228-.383-.923" />
      <path d="m16.852 17.772-.383.924" />
      <path d="m19.148 12.228.383-.923" />
      <path d="m19.53 18.696-.382-.924" />
      <path d="m20.772 13.852.924-.383" />
      <path d="m20.772 16.148.924.383" />
      <circle cx="18" cy="15" r="3" />
    </g>
  </>,
);

export const Utensils = drawn(
  "Utensils",
  <>
    <g className="dx-a">
      <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
      <path d="M7 2v20" />
    </g>
    <path className="dx-b" d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
  </>,
);

export const UtensilsCrossed = drawn(
  "UtensilsCrossed",
  <>
    <g className="dx-a">
      <path d="m16 2-2.3 2.3a3 3 0 0 0 0 4.2l1.8 1.8a3 3 0 0 0 4.2 0L22 8" />
      <path d="m2.1 21.8 6.4-6.3" />
      <path d="m19 5-7 7" />
    </g>
    <path
      className="dx-b"
      d="M15 15 3.3 3.3a4.2 4.2 0 0 0 0 6l7.3 7.3c.7.7 2 .7 2.8 0L15 15Zm0 0 7 7"
    />
  </>,
);

export const Wallet = drawn(
  "Wallet",
  <>
    <circle className="dx-b" cx="13" cy="5" r="2.5" />
    <g className="dx-a">
      <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
      <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
    </g>
  </>,
);
