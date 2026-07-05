export default function Mascot({ size = 118 }) {
  return (
    <svg
      className="mascot-float"
      width={size}
      height={size}
      viewBox="0 0 118 118"
      aria-hidden="true"
    >
      <ellipse cx="59" cy="108" rx="34" ry="7" fill="rgba(0,0,0,0.12)" />
      <rect x="24" y="60" width="70" height="42" rx="12" fill="#ffffff" />
      <rect x="30" y="66" width="58" height="26" rx="4" fill="#0c443c" />
      <circle cx="59" cy="38" r="30" fill="#ffffff" />
      <circle cx="49" cy="36" r="4.5" className="mascot-eye" fill="#14211a" />
      <circle cx="69" cy="36" r="4.5" className="mascot-eye" fill="#14211a" />
      <path
        d="M50 48 Q59 54 68 48"
        stroke="#14211a"
        strokeWidth="3"
        fill="none"
        strokeLinecap="round"
      />
      <rect x="53" y="4" width="12" height="12" rx="3" fill="#ffb020" />
      <circle cx="59" cy="4" r="4" fill="#ffb020" />
      <rect x="18" y="55" width="10" height="24" rx="5" fill="#ffffff" />
      <rect x="90" y="55" width="10" height="24" rx="5" fill="#ffffff" />
    </svg>
  );
}
