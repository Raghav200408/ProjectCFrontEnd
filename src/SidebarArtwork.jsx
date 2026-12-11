import artwork from "./assets/sidebar-artwork-paths.json";

export default function SidebarArtwork() {
  return (
    <svg
      className="sidebar-artwork"
      viewBox={artwork.viewBox}
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      {artwork.shapes.map(({ fill, d }) => (
        <path key={fill} fill={fill} fillRule="evenodd" d={d} />
      ))}
    </svg>
  );
}
