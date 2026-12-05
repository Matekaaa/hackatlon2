// Remounts on every navigation, so each page settles in with one soft
// fade-up (a plain fade under reduced motion).
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
