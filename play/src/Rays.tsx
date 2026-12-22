/** Slowly turning rays of light behind a prize. */
export function Rays() {
  return (
    <span
      aria-hidden
      className="pointer-events-none absolute left-1/2 top-1/2 -z-10 size-[150%] -translate-1/2"
    >
      <span
        className="block size-full animate-[spin_24s_linear_infinite] rounded-full"
        style={{
          background:
            'repeating-conic-gradient(rgb(255 205 60 / .75) 0 15deg, rgb(255 240 170 / .35) 15deg 30deg)',
          mask: 'radial-gradient(closest-side, #000 35%, transparent)',
        }}
      />
    </span>
  );
}
