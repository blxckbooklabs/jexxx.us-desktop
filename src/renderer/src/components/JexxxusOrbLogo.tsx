import wing6Orb from "../assets/wing6_orb.png";

type OrbSize = "sm" | "md" | "lg";

const SIZE_CLASS: Record<OrbSize, string> = {
  sm: "h-16 w-16",
  md: "h-28 w-28",
  lg: "h-36 w-36 md:h-44 md:w-44",
};

interface JexxxusOrbLogoProps {
  size?: OrbSize;
  className?: string;
}

/** Floating wing6 orb — matches jexxx.us hero + favicon. */
export default function JexxxusOrbLogo({
  size = "md",
  className = "",
}: JexxxusOrbLogoProps) {
  return (
    <img
      src={wing6Orb}
      alt="JEXXXUS"
      width={224}
      height={224}
      draggable={false}
      className={`animate-orb-float object-contain ${SIZE_CLASS[size]} ${className}`}
      style={{ filter: "drop-shadow(0 0 30px rgba(236, 72, 153, 0.4))" }}
    />
  );
}