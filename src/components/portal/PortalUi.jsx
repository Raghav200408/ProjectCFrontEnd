import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Skeleton from "../Skeleton.jsx";
import { createPortal } from "react-dom";
import {
  LuCalendarDays, LuCalendarClock, LuCheck, LuChevronDown, LuChevronLeft,
  LuChevronRight, LuEye, LuPlus, LuUserRound, LuUsersRound, LuX,
} from "react-icons/lu";
import { FaCar, FaTools } from "react-icons/fa";
import { date, name } from "./portalFormat.js";
import { customerBookingStatusLabel } from "../../utils/bookingStatus.js";
import "../../styles/CustomerPortal.css";
import ReusableAgGrid from "../ReusableAgGrid.jsx";

const bookingActionItems = [
  { id: "add-service", label: "Add New Service", icon: LuPlus },
  { id: "ready-for-pickup", label: "Ready for Pickup", icon: LuCheck },
  { id: "confirm", label: "Confirm", icon: LuCheck },
  { id: "assign", label: "Assign Technician", icon: LuUserRound },
  { id: "reassign", label: "Reassign Technician", icon: LuUsersRound },
  { id: "view", label: "View Details", icon: LuEye },
  { id: "reschedule", label: "Reschedule", icon: LuCalendarClock },
  { id: "cancel", label: "Cancel Booking", icon: LuX },
];

export function BookingActions({ reference, disabled, updating, available, disabledReasons = {}, onAction }) {
  const id = useId();
  const trigger = useRef(null);
  const menu = useRef(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const reposition = (event) => {
      const popup = menu.current;
      const anchor = trigger.current;
      if (!popup?.matches(":popover-open") || !anchor || (event.target instanceof Node && popup.contains(event.target))) return;
      const bounds = anchor.getBoundingClientRect();
      const viewport = document.documentElement;
      if (bounds.bottom <= 0 || bounds.bottom >= viewport.clientHeight) {
        popup.hidePopover();
        return;
      }
      popup.style.left = `${Math.max(8, Math.min(bounds.left, viewport.clientWidth - popup.offsetWidth - 8))}px`;
      popup.style.top = `${bounds.bottom + 6}px`;
      popup.style.maxHeight = `${Math.max(32, viewport.clientHeight - bounds.bottom - 14)}px`;
    };
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    return () => {
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
    };
  }, [open]);

  const toggle = () => {
    const anchor = trigger.current;
    const popup = menu.current;
    if (popup.matches(":popover-open")) {
      popup.hidePopover();
      return;
    }

    const estimatedHeight = popup.querySelectorAll("button").length * 40 + 16;
    if (document.documentElement.clientHeight - anchor.getBoundingClientRect().bottom < estimatedHeight + 14) {
      anchor.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    }
    const bounds = anchor.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth;
    const width = Math.min(224, viewportWidth - 16);
    popup.style.width = `${width}px`;
    popup.style.left = `${Math.max(8, Math.min(bounds.left, viewportWidth - width - 8))}px`;
    popup.style.top = `${bounds.bottom + 6}px`;
    popup.style.maxHeight = `${Math.max(32, document.documentElement.clientHeight - bounds.bottom - 14)}px`;
    popup.showPopover({ source: anchor });
    popup.querySelector("button:enabled")?.focus({ preventScroll: true });
  };

  return (
    <>
      <button type="button" ref={trigger} className="booking-actions-trigger"
        aria-label={`Actions for booking ${reference}`} aria-expanded={open} aria-controls={id}
        aria-haspopup="dialog" disabled={disabled} onClick={toggle}>
        {updating ? "Updating…" : "Actions"} <LuChevronDown aria-hidden="true" />
      </button>
      <div id={id} ref={menu} popover="auto" role="dialog"
        className="booking-actions-popover" aria-label={`Booking ${reference}`}
        onToggle={(event) => setOpen(event.newState === "open")}>
        {bookingActionItems.filter(({ id: action }) => Object.hasOwn(available, action)).map(({ id: action, label, icon: Icon }) => (
          <button type="button" key={action} className={`booking-actions-item booking-actions-item--${action}`}
            disabled={!available[action]}
            onClick={() => {
              menu.current.hidePopover();
              trigger.current.focus({ preventScroll: true });
              onAction(action);
            }}>
            {action === "reschedule" ? <>{label} <Icon aria-hidden="true" /></> : <><Icon aria-hidden="true" /> <span>{label}{!available[action] && disabledReasons[action] && <small>{disabledReasons[action]}</small>}</span></>}
          </button>
        ))}
      </div>
    </>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="cp-page-header">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}

export function Empty({ text }) {
  return (
    <div className="cp-empty">
      <FaTools />
      <strong>{text}</strong>
      <span>Your information will appear here when available.</span>
    </div>
  );
}

export function Status({ value }) {
  return (
    <span className={`cp-status cp-status--${value}`}>
      {customerBookingStatusLabel(value)}
    </span>
  );
}

export function Stat({ icon, label, value }) {
  return (
    <article className="cp-stat">
      <span>{icon}</span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
      </div>
    </article>
  );
}

export function VehicleCard({ vehicle, children }) {
  return (
    <article className="cp-vehicle-card">
      <div className="cp-car-art">
        {vehicle.imageBase64
          ? <img src={vehicle.imageBase64} alt={`${vehicle.make} ${vehicle.model}`} />
          : <FaCar />}
      </div>
      <div>
        <h3>
          {vehicle.make} {vehicle.model}
        </h3>
        <p>{vehicle.registrationNumber || "Registration pending"}</p>
        <span>
          {vehicle.manufacturingYear}
          {vehicle.variant ? ` · ${vehicle.variant}` : ""}
        </span>
      </div>
      {children}
    </article>
  );
}

export function BookingTable({ rows, actionColumns = [], pageSize }) {
  if (!rows.length) return <Empty text="No bookings found" />;

  return (
    <div className="cp-table-wrap">
      <ReusableAgGrid
        pageSize={pageSize}
        label="Bookings"
        headers={["Booking", "Vehicle", "Service", "Date", "Status", ...actionColumns.map((column) => column.label)]}
        rows={rows.map((booking) => ({
              id: booking.id,
              cells: [
                <div key="cell-0"><b>{booking.bookingReference}</b></div>,
                booking.vehicle
                  ? `${booking.vehicle.make} ${booking.vehicle.model}`
                  : `Vehicle #${booking.vehicleId}`,
                name(booking.service),
                date(booking.preferredDate),
                <div key="cell-4"><Status value={booking.status} />{booking.rescheduledAt && <small className="booking-rescheduled-note">Rescheduled appointment</small>}</div>,
                ...actionColumns.map((column) => (
                column.render(booking)
              )),
              ],
            }))}
      />
    </div>
  );
}

export function PortalPageState({ loading, error, onRetry, children }) {
  if (loading)
    return <Skeleton variant="form" label="Loading your AutoCare account" />;
  if (error) {
    return (
      <div className="cp-error">
        <strong>We could not load this page.</strong>
        <span>{error}</span>
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      </div>
    );
  }
  return children;
}

const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const monthFormat = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });
const dayFormat = new Intl.DateTimeFormat("en", { dateStyle: "full" });

function dateKey(date) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${String(date.getFullYear()).padStart(4, "0")}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function monthOf(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function CalendarInput({ type = "date", value = "", onChange, name, min, max, disabled, readOnly, holidays, disableSundays = false, ...props }) {
  const popover = useRef(null);
  const trigger = useRef(null);
  const field = useRef(null);
  const id = useId();
  const [today, setToday] = useState(() => dateKey(new Date()));
  const [selectedDate, selectedTime = ""] = (value || "").split("T");
  const [month, setMonth] = useState(() => monthOf(new Date()));
  const [draftDate, setDraftDate] = useState("");
  const [draftTime, setDraftTime] = useState("");
  const [open, setOpen] = useState(false);
  const inline = open === "inline";
  const withTime = type === "datetime-local";
  const closedReason = (date) => holidays?.get(date) || (disableSundays && new Date(`${date}T12:00:00`).getDay() === 0 ? "Closed on Sunday" : "");
  const canChoose = (date) => (!min || date >= min.slice(0, 10)) && (!max || date <= max.slice(0, 10)) && !closedReason(date);
  const canApplyTime = draftDate && draftTime && canChoose(draftDate)
    && (!min || `${draftDate}T${draftTime}` >= min)
    && (!max || `${draftDate}T${draftTime}` <= max);

  useLayoutEffect(() => {
    if (!open) return;
    const popup = popover.current;
    const control = field.current;
    if (!inline) popup.showPopover();

    const placeCalendar = () => {
      const rect = control.getBoundingClientRect();
      const viewport = document.documentElement;
      const gap = 8;
      const below = Math.max(0, viewport.clientHeight - rect.bottom - 2 * gap);
      const above = Math.max(0, rect.top - 2 * gap);
      const panel = control.closest("section, article, dialog");
      const panelRect = panel?.getBoundingClientRect();
      let minLeft = gap;
      let maxLeft = viewport.clientWidth - popup.offsetWidth - gap;
      if (panelRect) {
        const panelMin = Math.max(minLeft, panelRect.left + gap);
        const panelMax = Math.min(maxLeft, panelRect.right - popup.offsetWidth - gap);
        if (panelMin <= panelMax) {
          minLeft = panelMin;
          maxLeft = panelMax;
        }
      }
      const left = rect.right - popup.offsetWidth;
      popup.style.left = Math.max(minLeft, Math.min(left, maxLeft)) + "px";
      const useAbove = below < popup.scrollHeight && above > below;
      const height = Math.min(popup.scrollHeight + 2, useAbove ? above : below);
      popup.style.maxHeight = (useAbove ? above : below) + "px";
      popup.style.top = (useAbove ? rect.top - gap - height : rect.bottom + gap) + "px";
    };

    const dismissOutside = (event) => {
      if (!control.contains(event.target) && !popup.contains(event.target)) setOpen(false);
    };

    if (inline) {
      popup.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    } else {
      const availableBelow = document.documentElement.clientHeight - control.getBoundingClientRect().bottom;
      if (availableBelow < popup.offsetHeight + 16) {
        control.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
      }
      placeCalendar();
      window.addEventListener("resize", placeCalendar);
      window.addEventListener("scroll", placeCalendar, true);
    }
    document.addEventListener("pointerdown", dismissOutside);
    const firstDay = popup.querySelector('.calendar-days button[aria-pressed="true"]:enabled')
      ?? popup.querySelector('.calendar-days button[aria-current="date"]:enabled')
      ?? popup.querySelector(".calendar-days button:enabled");
    firstDay?.focus({ preventScroll: true });
    return () => {
      if (!inline) {
        popup.hidePopover();
        window.removeEventListener("resize", placeCalendar);
        window.removeEventListener("scroll", placeCalendar, true);
      }
      document.removeEventListener("pointerdown", dismissOutside);
    };
  }, [inline, open]);

  const closeCalendar = () => {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  };

  const toggleCalendar = (event) => {
    event.preventDefault();
    if (disabled || readOnly || field.current.querySelector("input").matches(":disabled")) return;
    if (open) {
      closeCalendar();
      return;
    }

    const currentDate = dateKey(new Date());
    setToday(currentDate);
    const initial = selectedDate || (min && currentDate < min.slice(0, 10) ? min.slice(0, 10)
      : max && currentDate > max.slice(0, 10) ? max.slice(0, 10) : currentDate);
    setMonth(monthOf(new Date(`${initial}T12:00:00`)));
    setDraftDate(selectedDate && canChoose(selectedDate) ? selectedDate : "");
    setDraftTime(selectedTime);
    setOpen(field.current.closest("dialog[open]") ? "inline" : "popover");
  };

  const commit = (nextValue) => {
    const target = { name, value: nextValue, type };
    closeCalendar();
    onChange?.({ target, currentTarget: target });
  };

  const chooseDate = (date) => {
    if (withTime) setDraftDate(date);
    else commit(date);
  };

  const previous = new Date(month.getFullYear(), month.getMonth(), 0);
  const next = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const selected = withTime ? draftDate : selectedDate;

  const calendar = (
    <span className="calendar-popover" data-compact="" id={id} ref={popover} popover={inline ? undefined : "manual"} role="dialog"
      aria-labelledby={id + "-title"} onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        closeCalendar();
      }} onClick={(event) => event.stopPropagation()}>
      <span className="calendar-dialog-header">
        <strong id={id + "-title"}>{withTime ? "Choose date and time" : "Choose a date"}</strong>
        <button type="button" aria-label="Close calendar" onClick={closeCalendar}><LuX aria-hidden="true" /></button>
      </span>
      <span className="calendar-month">
        <button type="button" aria-label="Previous month" disabled={!!min && dateKey(previous) < min.slice(0, 10)}
          onClick={() => setMonth(monthOf(previous))}><LuChevronLeft aria-hidden="true" /></button>
        <strong aria-live="polite">{monthFormat.format(month)}</strong>
        <button type="button" aria-label="Next month" disabled={!!max && dateKey(next) > max.slice(0, 10)}
          onClick={() => setMonth(next)}><LuChevronRight aria-hidden="true" /></button>
      </span>
      <span className="calendar-days" onKeyDown={(event) => {
        const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
        if (!offset) return;
        const buttons = [...event.currentTarget.querySelectorAll("button")];
        const following = buttons[buttons.indexOf(event.target) + offset];
        event.preventDefault();
        if (following && !following.disabled) following.focus();
      }}>
        {weekdays.map((day) => <span key={day} className="calendar-weekday" aria-hidden="true">{day}</span>)}
        {Array.from({ length: month.getDay() }, (_, index) => <span key={`blank-${index}`} />)}
        {Array.from({ length: days }, (_, index) => {
          const day = new Date(month.getFullYear(), month.getMonth(), index + 1);
          const key = dateKey(day);
          const closed = closedReason(key);
          const showAvailability = disableSundays || holidays;
          return <button type="button" key={key} aria-label={`${dayFormat.format(day)}${showAvailability ? closed ? `, ${closed}` : ", working day" : ""}`}
            title={showAvailability ? closed || "Working day" : undefined} className={showAvailability ? closed ? "calendar-closed-day" : "calendar-working-day" : undefined}
            aria-current={key === today ? "date" : undefined} aria-pressed={key === selected}
            disabled={!canChoose(key)} onClick={() => chooseDate(key)}>{index + 1}</button>;
        })}
      </span>
      {(disableSundays || holidays) && <span className="calendar-legend"><span>Working day</span><span>Closed: Sunday / holiday</span></span>}
      <span className="calendar-actions">
        <button type="button" disabled={!canChoose(today)} onClick={() => {
          setMonth(monthOf(new Date()));
          chooseDate(today);
        }}>Today</button>
        <button type="button" onClick={() => commit("")}>Clear</button>
      </span>
      {withTime && <span className="calendar-time">
        <input type="time" aria-label="Time" value={draftTime} min={draftDate === today ? min?.slice(11) : undefined}
          onChange={(event) => setDraftTime(event.target.value)} />
        <button type="button" disabled={!canApplyTime}
          onClick={() => commit(`${draftDate}T${draftTime}`)}>Apply</button>
      </span>}
    </span>
  );

  return (
    <span className="calendar-field" ref={field}>
      <span className="calendar-input-control">
        <input {...props} type={type} name={name} value={value} min={min} max={max}
          disabled={disabled} readOnly={readOnly} onChange={onChange} />
        <span className="calendar-trigger" ref={trigger} role="button"
          tabIndex={disabled || readOnly ? -1 : 0} aria-label="Open calendar"
          aria-controls={open ? id : undefined} aria-haspopup="dialog" aria-expanded={Boolean(open)}
          aria-disabled={disabled || readOnly} onClick={toggleCalendar}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") toggleCalendar(event);
          }}>
          <LuCalendarDays aria-hidden="true" />
        </span>
      </span>
      {open && (inline ? calendar : createPortal(calendar, document.body))}
    </span>
  );
}

const serviceCatalogFilters = [
  ["All", "All"],
  ["Package", "Packages"],
  ["Service", "Individual services"],
];

export function ServiceCatalogToolbar({ filter, onFilter, count }) {
  return (
    <div className="services-catalog-toolbar">
      <div className="services-catalog-filters" role="group" aria-label="Filter services">
        {serviceCatalogFilters.map(([value, label]) => (
          <button key={value} type="button" aria-pressed={filter === value}
            onClick={() => onFilter(value)}>{label}</button>
        ))}
      </div>
      <span role="status">{count} shown</span>
    </div>
  );
}
