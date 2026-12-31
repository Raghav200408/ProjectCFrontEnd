import { useCallback, useEffect, useState } from "react";
import { loadCustomerPortal } from "../../services/customerPortalService.js";
import { sameData, usePolling } from "../../hooks/usePolling.js";
import { useSessionUser } from "../../services/session.js";

const EMPTY_DATA = {
  vehicles: [],
  bookings: [],
  catalogs: [],
  services: [],
  invoices: [],
};

/** @param options.poll reload quietly every 30 s (customer dashboard and history show live job status). */
export function usePortalData({ poll = false, resources = ["vehicles", "bookings", "catalogs", "services"] } = {}) {
  const user = useSessionUser();
  const customerId = user?.id ?? user?.userId;
  const role = user?.role;
  const resourceKey = resources.join(",");
  const [data, setData] = useState(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [requestKey, setRequestKey] = useState(0);

  const refresh = useCallback(() => {
    setRequestKey((value) => value + 1);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    loadCustomerPortal(customerId, role, resourceKey.split(","))
      .then((result) => {
        if (active) setData(result);
      })
      .catch((failure) => {
        if (active) {
          setError(failure.message || "Unable to load account data.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [customerId, role, requestKey, resourceKey]);

  const lastUpdated = usePolling(async () => {
    const result = await loadCustomerPortal(customerId, role, resourceKey.split(","));
    setData((current) => (sameData(current, result) ? current : result));
  }, { interval: 30_000, enabled: poll && !loading && !error });

  return { data, loading, error, refresh, onRetry: refresh, lastUpdated };
}
