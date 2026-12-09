/** Small "● Live · updated 10:42:05" note that tells the customer the page updates by itself. */
function LiveUpdateNote({ lastUpdated, className = "" }) {
  return (
    <span className={`live-update-note ${className}`} title="This page checks for updates every few seconds.">
      <i aria-hidden="true" />
      Live{lastUpdated ? ` · updated ${lastUpdated.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}` : ""}
    </span>
  );
}

export default LiveUpdateNote;
