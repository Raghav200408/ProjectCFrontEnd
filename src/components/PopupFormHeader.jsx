import { LuClipboardList, LuX } from "react-icons/lu";

export default function PopupFormHeader({
  title, subtitle, titleId, titleTabIndex, icon: Icon = LuClipboardList,
  closeLabel = "Close dialog", onClose, disabled,
}) {
  return (
    <header className="popup-form-header">
      <div className="popup-form-heading">
        <span className="popup-form-icon"><Icon aria-hidden="true" /></span>
        <div>
          <h2 id={titleId} tabIndex={titleTabIndex}>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
      <button type="button" className="popup-form-close" aria-label={closeLabel} disabled={disabled} onClick={onClose}>
        <LuX aria-hidden="true" />
      </button>
    </header>
  );
}
