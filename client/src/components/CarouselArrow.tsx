type Dir = "prev" | "next";

interface Props {
  dir: Dir;
  onClick: () => void;
  disabled?: boolean;
  hidden?: boolean;
  label?: string;
  className?: string;
}

const PATHS: Record<Dir, string> = {
  prev: "M14.5 5.5 8 12l6.5 6.5",
  next: "M9.5 5.5 16 12l-6.5 6.5",
};

/** Zoommer-style white circle + thin grey chevron. */
export default function CarouselArrow({
  dir,
  onClick,
  disabled = false,
  hidden = false,
  label,
  className = "",
}: Props) {
  const aria =
    label || (dir === "prev" ? "Previous" : "Next");

  return (
    <button
      type="button"
      className={`carousel-arrow carousel-arrow--${dir}${hidden ? " is-hidden" : ""}${className ? ` ${className}` : ""}`}
      aria-label={aria}
      disabled={disabled || hidden}
      onClick={onClick}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path
          d={PATHS[dir]}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
