import { useCallback, useEffect, useState } from "react";
import { loadCustomerPortal } from "../../services/customerPortalService.js";
import { useSessionUser } from "../../services/session.js";

const EMPTY_DATA = {
  vehicles: [],
  bookings: [],
  catalogs: [],
  services: [],
};

export function usePortalData() {
  const user = useSessionUser();
  const customerId = user?.id ?? user?.userId;
  const role = user?.role;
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

    loadCustomerPortal(customerId, role)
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
  }, [customerId, role, requestKey]);

  return { data, loading, error, refresh, onRetry: refresh };
}
