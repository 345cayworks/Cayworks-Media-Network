// Layout dedicated to physical-display routes. Full-bleed black, no cursor,
// no scroll — rendered on kiosk hardware that should show only the ad.
export default function DisplayLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        background: "#000",
        color: "#fff",
        overflow: "hidden",
        cursor: "none",
        userSelect: "none",
      }}
    >
      {children}
    </div>
  );
}
