# Fix the dashboard routing issue

The signed-in app is one URL, `/dashboard`. Clicking the sidebar changes a React state value and swaps the component inside `DashboardLayout`. The address bar stays on `/dashboard`, so refresh, back, and bookmarks always reopen the dashboard home.

The public site already uses React Router (`BrowserRouter` in `src/main.jsx`, routes in `src/App.jsx`). This guide only changes the signed-in area so each sidebar screen has its own path, the same way Hintmatrix does (`~/Projects/Training/Hintmatrix-Project`).

## What is broken today

1. `src/App.jsx` registers a single signed-in route: `path="/dashboard"`.
2. `src/Sidebar.jsx` renders `<button>` elements. `onClick` calls `onSelect(item.id)`.
3. `src/DashboardLayout.jsx` stores that id in `activeItem` and picks a page with a long chain of conditionals.
4. Dashboard cards, the customer portal, and technician job open/back do the same thing through `onSelect`, `onOpenJob`, and `onBack`.

Nothing in that chain calls `navigate`, so the URL never changes.

## Target shape

Follow Hintmatrix’s `src/App.jsx` and `src/Layout/Layout.jsx`:

- A pathless parent route renders the shell (`DashboardLayout`).
- Each screen is a sibling child with its own path (`/bookings`, `/book`, …).
- The shell renders `<Outlet />` where the page used to be chosen by `activeItem`.
- The sidebar uses `<NavLink to="/bookings">`. The URL is the source of truth for which page is showing and which link is active.
- `ProtectedRoute` reads the stored token and role during render and redirects when they do not match the route.

```text
click NavLink
  -> browser URL becomes /bookings
  -> ProtectedRoute checks token and role
  -> DashboardLayout (navbar + sidebar)
  -> Outlet renders Bookings
```

Clicking Bookings goes to `/bookings`. It does not go to `/dashboard/bookings`.

## Route map

Public routes stay outside the shell:

| Path | Screen |
| --- | --- |
| `/` | Marketing site (`Header`, `Home`, `Contact`) |
| `/learn-more` | Learn more |
| `/login` | Auth |
| `/register` | Auth |
| `/forgot-password` | Auth |
| `/unauthorized` | Short page for a signed-in user who opened a role they do not have |

One pathless route wraps `ProtectedRoute` around `DashboardLayout`. Each child has its own path and its own `ProtectedRoute` with `allowedRoles`:

| Path | Roles | What `App.jsx` renders |
| --- | --- | --- |
| `/dashboard` | customer, manager, technician | `Dashboard` (role switch) |
| `/book` | customer, manager | `Book` (role switch) |
| `/bookings` | customer, manager | `Bookings` (role switch) |
| `/job-board` | manager | `JobBoard` |
| `/customers` | manager | `Customers` |
| `/technicians` | manager | `Technicians` |
| `/vehicles` | customer, manager | `Vehicles` (role switch) |
| `/history` | customer, manager | `History` (role switch) |
| `/services` | customer, manager | `Services` (role switch) |
| `/invoices` | customer | `Invoices` |
| `/support` | customer | `Support` |
| `/profile` | customer, manager, technician | `Profile` (role switch) |
| `/parts` | technician | `PartsRequests` |
| `/job-history` | technician | `JobHistory` |
| `/jobs/:bookingId` | technician | `TechnicianJobDetails` |

Sidebar item ids already match these paths (`book`, `bookings`, `job-board`, and so on). Login still goes to `/dashboard`. Unknown URLs still redirect to `/`.

## One component on the route, one screen per role

`src/pages/CustomerPortal.jsx` is a switcher. It takes a `section` prop and picks an inner function: `Dashboard`, `BookService`, `MyBookings`, `Vehicles`, `Services`, `History`, `Invoices`, `Support`, or `Profile`. That file goes away. `App.jsx` puts one component on each path. No route reads `useLocation` to decide which section to show.

When more than one role can open a path, that route component does not draw the page. It reads `useSessionUser()` and returns the screen for that role:

```jsx
export default function Dashboard() {
  const user = useSessionUser();

  switch (user.role) {
    case "customer":
      return <CustomerDashboard />;
    case "manager":
      return <ManagerDashboard />;
    case "technician":
      return <TechnicianDashboard />;
    default:
      return <Navigate to="/unauthorized" replace />;
  }
}
```

Use this same `switch` for every shared path. The route file has no markup and no `if` chain. Each `case` returns that role’s component. A role the route does not list falls through to `/unauthorized`.

| Route file (the `<Route element>`) | Role | Screen file | Where the screen comes from |
| --- | --- | --- | --- |
| `src/pages/Dashboard.jsx` | customer | `src/pages/CustomerDashboard.jsx` | `Dashboard` in `CustomerPortal.jsx` |
| | manager | `src/pages/ManagerDashboard.jsx` | Already its own file |
| | technician | `src/pages/TechnicianDashboard.jsx` | Already its own file |
| `src/pages/Book.jsx` | customer | `src/pages/CustomerBook.jsx` | `BookService` in `CustomerPortal.jsx`. Both roles use that form today, so each role file starts with a copy of it. |
| | manager | `src/pages/ManagerBook.jsx` | Same `BookService` form, in its own file |
| `src/pages/Bookings.jsx` | customer | `src/pages/CustomerBookings.jsx` | Customer branch of the current `Bookings.jsx` |
| | manager | `src/pages/ManagerBookings.jsx` | Manager branch of the current `Bookings.jsx` |
| `src/pages/Vehicles.jsx` | customer | `src/pages/CustomerVehicles.jsx` | `Vehicles` in `CustomerPortal.jsx` (customer title and add-vehicle button) |
| | manager | `src/pages/ManagerVehicles.jsx` | Same function, manager title, no add button |
| `src/pages/History.jsx` | customer | `src/pages/CustomerHistory.jsx` | `History` in `CustomerPortal.jsx` |
| | manager | `src/pages/ManagerHistory.jsx` | Same function, manager subtitle |
| `src/pages/Services.jsx` | customer | `src/pages/CustomerServices.jsx` | `Services` in `CustomerPortal.jsx` |
| | manager | `src/pages/ManagerServices.jsx` | Already its own file |
| `src/pages/Profile.jsx` | customer | `src/pages/CustomerProfile.jsx` | Customer branch of `Profile` in `CustomerPortal.jsx` |
| | manager | `src/pages/ManagerProfile.jsx` | Manager branch of that `Profile` function |
| | technician | `src/pages/TechnicianProfile.jsx` | Technician branch of that `Profile` function |

`Book.jsx`, `Bookings.jsx`, `Vehicles.jsx`, `History.jsx`, `Services.jsx`, and `Profile.jsx` match `Dashboard.jsx`: a `switch (user.role)` and a `return` of the role screen. For example:

```jsx
export default function Book() {
  const user = useSessionUser();

  switch (user.role) {
    case "customer":
      return <CustomerBook />;
    case "manager":
      return <ManagerBook />;
    default:
      return <Navigate to="/unauthorized" replace />;
  }
}
```

```jsx
export default function Bookings() {
  const user = useSessionUser();

  switch (user.role) {
    case "customer":
      return <CustomerBookings />;
    case "manager":
      return <ManagerBookings />;
    default:
      return <Navigate to="/unauthorized" replace />;
  }
}
```

```jsx
export default function Vehicles() {
  const user = useSessionUser();

  switch (user.role) {
    case "customer":
      return <CustomerVehicles />;
    case "manager":
      return <ManagerVehicles />;
    default:
      return <Navigate to="/unauthorized" replace />;
  }
}
```

```jsx
export default function History() {
  const user = useSessionUser();

  switch (user.role) {
    case "customer":
      return <CustomerHistory />;
    case "manager":
      return <ManagerHistory />;
    default:
      return <Navigate to="/unauthorized" replace />;
  }
}
```

```jsx
export default function Services() {
  const user = useSessionUser();

  switch (user.role) {
    case "customer":
      return <CustomerServices />;
    case "manager":
      return <ManagerServices />;
    default:
      return <Navigate to="/unauthorized" replace />;
  }
}
```

```jsx
export default function Profile() {
  const user = useSessionUser();

  switch (user.role) {
    case "customer":
      return <CustomerProfile />;
    case "manager":
      return <ManagerProfile />;
    case "technician":
      return <TechnicianProfile />;
    default:
      return <Navigate to="/unauthorized" replace />;
  }
}
```

Paths with a single role have no switch. `App.jsx` renders that screen directly:

| Path | Screen file | Where it comes from |
| --- | --- | --- |
| `/job-board` | `src/pages/JobBoard.jsx` | Already its own file |
| `/customers` | `src/pages/Customers.jsx` | Already its own file |
| `/technicians` | `src/pages/Technicians.jsx` | Already its own file |
| `/invoices` | `src/pages/Invoices.jsx` | `Invoices` in `CustomerPortal.jsx` |
| `/support` | `src/pages/Support.jsx` | `Support` in `CustomerPortal.jsx` |
| `/parts` | `src/pages/PartsRequests.jsx` | The welcome placeholder `DashboardLayout` shows today |
| `/job-history` | `src/pages/JobHistory.jsx` | Move `src/components/Jobhistory.jsx` here |
| `/jobs/:bookingId` | `src/pages/TechnicianJobDetails.jsx` | Already its own file. Booking id comes from `useParams`. |
| `/unauthorized` | `src/pages/Unauthorized.jsx` | New page |

`MyBookings` inside `CustomerPortal.jsx` is not a route. The customer bookings screen is the customer branch of `Bookings.jsx`, which moves to `CustomerBookings.jsx`. Delete `MyBookings` when the portal file is split.

### Shared pieces, not a router

Several portal screens share helpers that are not pages. Move those into `src/components/portal/` and import them from the new pages:

- `portalFormat.js` — `money`, `date`, `name`, `statusLabel`
- `PortalUi.jsx` — `PageHeader`, `Empty`, `Status`, `Stat`, `VehicleCard`, `BookingTable`
- `usePortalData.js` — the load that `CustomerPortal` does today (`loadCustomerPortal(customerId, role)`), plus loading and error UI

Each role screen calls `usePortalData()` itself (or skips it when it does not need the data). `Support` does not use that payload. `CustomerProfile`, `ManagerProfile`, and `TechnicianProfile` keep their own `/api/users/:id/...-profile` request. `CustomerBook`, `ManagerBook`, and `CustomerVehicles` keep the add-vehicle modal in their own file. The route switch files do not call `usePortalData()`.

After the split, nothing imports `CustomerPortal.jsx`. Delete it.

## Step 1 — Persist the session

Today only the token is stored (`authTokenCar` in `src/services/apiClient.js`). `user` and `role` live in React state in `App` and are passed into `DashboardLayout`. The guard and the sidebar need to read them without that prop chain.

Add a small session module, for example `src/services/session.js`:

- Keep the token in `authTokenCar` through the existing `setToken` / `getToken` / `clearToken`.
- `setSessionUser(user)` writes:
  - `role` as a plain string (`customer`, `manager`, or `technician`)
  - `user` as JSON with id, name, email, and role
  - the token is not copied into the user JSON
- `clearSession()` removes the token, `role`, and `user`.
- `getRole()` and `getSessionUser()` read those keys.
- `useSessionUser()` uses `useSyncExternalStore` over that storage. Login, the `/me` refresh, and a profile save call `setSessionUser`, and every subscriber re-renders. That is how the navbar name stays current after a profile edit. There is no `user` prop and no outlet context.

Call `setSessionUser` in two places:

- After a successful login in `src/AuthPage.jsx` (the same moment `onLogin` runs today).
- In the existing refresh effect in `src/App.jsx`: `getCurrentUser()` then `setSessionUser`. On `401` or `403`, call `clearSession()` instead of only `clearToken()`.

`useEffect` stays only in that refresh check. `ProtectedRoute` does not use `useEffect`.

## Step 2 — Add `ProtectedRoute` and `/unauthorized`

New file `src/components/ProtectedRoute/ProtectedRoute.jsx`, matching Hintmatrix’s component:

```jsx
export default function ProtectedRoute({ children, allowedRoles = [] }) {
  const location = useLocation();

  if (!getToken()) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(getRole())) {
    return (
      <Navigate to="/unauthorized" replace state={{ from: location.pathname }} />
    );
  }

  return children;
}
```

- No token: redirect to `/login`.
- Token present, role not in `allowedRoles`: redirect to `/unauthorized`.
- `allowedRoles` omitted or empty: any signed-in role is allowed.

Add a short `/unauthorized` page that says the account cannot open that screen and links back to `/dashboard`.

## Step 3 — Register the routes in `src/App.jsx`

Leave `/`, `/learn-more`, `/login`, `/register`, and `/forgot-password` as they are. Add `/unauthorized`. Replace the single `/dashboard` route with a pathless layout and the children from the table above.

```jsx
<Route
  element={
    <ProtectedRoute>
      <DashboardLayout />
    </ProtectedRoute>
  }
>
  <Route path="/dashboard" element={<ProtectedRoute allowedRoles={["customer", "manager", "technician"]}><Dashboard /></ProtectedRoute>} />
  <Route path="/book" element={<ProtectedRoute allowedRoles={["customer", "manager"]}><Book /></ProtectedRoute>} />
  <Route path="/bookings" element={<ProtectedRoute allowedRoles={["customer", "manager"]}><Bookings /></ProtectedRoute>} />
  <Route path="/job-board" element={<ProtectedRoute allowedRoles={["manager"]}><JobBoard /></ProtectedRoute>} />
  <Route path="/customers" element={<ProtectedRoute allowedRoles={["manager"]}><Customers /></ProtectedRoute>} />
  <Route path="/technicians" element={<ProtectedRoute allowedRoles={["manager"]}><Technicians /></ProtectedRoute>} />
  <Route path="/vehicles" element={<ProtectedRoute allowedRoles={["customer", "manager"]}><Vehicles /></ProtectedRoute>} />
  <Route path="/history" element={<ProtectedRoute allowedRoles={["customer", "manager"]}><History /></ProtectedRoute>} />
  <Route path="/services" element={<ProtectedRoute allowedRoles={["customer", "manager"]}><Services /></ProtectedRoute>} />
  <Route path="/invoices" element={<ProtectedRoute allowedRoles={["customer"]}><Invoices /></ProtectedRoute>} />
  <Route path="/support" element={<ProtectedRoute allowedRoles={["customer"]}><Support /></ProtectedRoute>} />
  <Route path="/profile" element={<ProtectedRoute allowedRoles={["customer", "manager", "technician"]}><Profile /></ProtectedRoute>} />
  <Route path="/parts" element={<ProtectedRoute allowedRoles={["technician"]}><PartsRequests /></ProtectedRoute>} />
  <Route path="/job-history" element={<ProtectedRoute allowedRoles={["technician"]}><JobHistory /></ProtectedRoute>} />
  <Route path="/jobs/:bookingId" element={<ProtectedRoute allowedRoles={["technician"]}><TechnicianJobDetails /></ProtectedRoute>} />
</Route>
<Route path="*" element={<Navigate to="/" replace />} />
```

`DashboardLayout` takes no `user`, `onLogout`, or `onUserChange` props.

Each `element` above is that route’s component. For a path shared by more than one role, that component is the `switch` file (`Dashboard`, `Book`, `Bookings`, `Vehicles`, `History`, `Services`, `Profile`), not the role screen. Do not pass a `section` prop, and do not render `CustomerPortal` on any path. Split the portal file before wiring these routes, using the file list in “One component on the route, one screen per role”.

The `authStatus === "checking"` loading state can stay around the pathless layout while `/me` is in flight, so a refresh does not flash the login redirect before the token is verified.

## Step 4 — Turn `DashboardLayout` into a shell

In `src/DashboardLayout.jsx`:

- Delete `activeItem`, `selectedAssignment`, and the page conditional.
- Delete the page imports. Pages are rendered by the routes, not by this file.
- Keep the mobile menu state and the Escape-to-close effect.
- Render `<Outlet />` inside `<main className="app-content">`. Do not pass context through the outlet.
- Navbar and sidebar take no `user`, `role`, `onLogout`, or `onSelect` props.
- Logout lives in the navbar: `clearSession()` then `navigate("/login")`. The navbar reads the name with `useSessionUser()`.

```jsx
<main className="app-content">
  <Outlet />
</main>
```

## Step 5 — Switch the sidebar to `NavLink`

In `src/Sidebar.jsx`, replace each `<button onClick={() => onSelect(item.id)}>` with a link:

```jsx
<NavLink
  to={`/${item.id}`}
  end
  className={({ isActive }) => `sidebar-link ${isActive ? "is-active" : ""}`}
  onClick={onClose}
>
  <span className="sidebar-icon">{item.icon}</span>
  <span className="sidebar-label">{item.label}</span>
</NavLink>
```

- `end` keeps `/dashboard` from staying active on every other path.
- Active styling comes from `NavLink`’s `isActive`. Delete the `activeItem` prop.
- Filter items with `getRole()` from the session module. Delete the `role` prop.
- Keep `onClose` so the mobile drawer still closes after a click.
- Give each list item a key that includes the role, because several ids (`book`, `profile`) appear once per role.

## Step 6 — Replace in-page navigation

These call sites currently change `activeItem`. Point them at the real path with `useNavigate` inside the new page files:

| File | Current call | New navigation |
| --- | --- | --- |
| `src/pages/CustomerDashboard.jsx` | `onSelect("book")`, `onSelect("vehicles")` | `navigate("/book")`, `navigate("/vehicles")` |
| `src/pages/CustomerBook.jsx` and `src/pages/ManagerBook.jsx` | `onSelect("bookings")` after a successful submit | `navigate("/bookings")` |
| `src/pages/CustomerServices.jsx` | `onSelect("book")` on “Book now” and “Book this package” | `navigate("/book")` |
| `src/pages/ManagerDashboard.jsx` | `onSelect(metric.section)`, `onSelect("job-board")`, `onSelect("bookings")` | `navigate("/bookings")` or `navigate("/job-board")` |
| `src/pages/TechnicianDashboard.jsx` | `onOpenJob(job)` | `navigate(`/jobs/${job.bookingId}`)` |
| `src/pages/TechnicianJobDetails.jsx` | `onBack` | `navigate("/dashboard")`; read `bookingId` with `useParams()` |

The role screens call `useSessionUser()` and drop the `user` prop. The switch files also call `useSessionUser()`, and they only use `user.role`. After a profile save in `CustomerProfile.jsx`, `ManagerProfile.jsx`, or `TechnicianProfile.jsx`, call `setSessionUser` with the updated record so the navbar updates.

## What to delete

- `activeItem` and `setActiveItem` in `DashboardLayout`.
- The `user` / `onLogout` / `onUserChange` props on `DashboardLayout`.
- `onSelect` on the sidebar, manager dashboard, and every page split out of the portal.
- `onOpenJob` and the `selectedAssignment` state. The job id lives in `/jobs/:bookingId`.
- The page-switching conditional in `DashboardLayout`.
- `src/pages/CustomerPortal.jsx`, including the `section` map and `MyBookings`.
- Role checks inside a page that more than one role shares. Those checks move into the route `switch`. `CustomerBookings` does not also test `user.role === "manager"`.

## How to check it

1. Log in as a manager. The URL is `/dashboard`, and `ManagerDashboard` is the screen.
2. Click Bookings. The URL becomes `/bookings` and `ManagerBookings` is shown. The Bookings link has `is-active`.
3. Open `/book`, `/vehicles`, `/history`, `/services`, and `/profile`. The manager screen renders for each (`ManagerBook`, `ManagerVehicles`, `ManagerHistory`, `ManagerServices`, `ManagerProfile`).
4. Click Job Board, Customers, and Technicians. Each click changes the path and the page.
5. Refresh on `/bookings`. `ManagerBookings` loads again, still behind the guard.
6. Use the browser Back button. It returns to the previous screen, not a stuck `/dashboard`.
7. Log in as a customer. `/dashboard` renders `CustomerDashboard`. `/book` renders `CustomerBook`. `/bookings` renders `CustomerBookings`. `/job-board` redirects to `/unauthorized`.
8. Log in as a technician. `/dashboard` renders `TechnicianDashboard`. `/profile` renders `TechnicianProfile`. Open a job. The URL is `/jobs/<bookingId>`. Back returns to `/dashboard`. Refresh keeps that job. `/book` redirects to `/unauthorized`.
9. Log out. Token, role, and user are gone, and the next protected URL redirects to `/login`.
10. Open `/` and `/learn-more` while logged out. The marketing pages still render.
