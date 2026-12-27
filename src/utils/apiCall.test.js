import {
  apiCall,
  ADMIN_API_REQUEST_FINISHED,
  ADMIN_API_REQUEST_STARTED,
} from "./apiCall";

function response(status, data) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  };
}

describe("apiCall session refresh", () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    window.__session_refresh_lock__ = null;
    localStorage.clear();
    localStorage.setItem("admin_data", JSON.stringify({
      access_token: "expired-access",
      refresh_token: "current-refresh",
    }));
    localStorage.setItem("access_token", "expired-access");
    localStorage.setItem("refresh_token", "current-refresh");
  });

  afterEach(() => {
    global.fetch = originalFetch;
    window.__session_refresh_lock__ = null;
    localStorage.clear();
  });

  it("shares one refresh across concurrent protected requests", async () => {
    let protectedRequestCount = 0;
    let refreshRequestCount = 0;

    global.fetch = jest.fn(async (url) => {
      if (url.endsWith("/api/v1/sessions/refresh")) {
        refreshRequestCount += 1;
        return response(200, {
          data: {
            access_token: "renewed-access",
            refresh_token: "rotated-refresh",
            expires_in: 900,
          },
        });
      }

      protectedRequestCount += 1;
      return protectedRequestCount <= 2
        ? response(401, { message: "expired" })
        : response(200, { data: "ok" });
    });

    const [first, second] = await Promise.all([
      apiCall("/api/v1/admin/test", "GET"),
      apiCall("/api/v1/admin/test", "GET"),
    ]);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(refreshRequestCount).toBe(1);
    expect(localStorage.getItem("refresh_token")).toBe("rotated-refresh");
  });

  it("publishes the request lifecycle with the current route", async () => {
    window.history.replaceState({}, "", "/dashboard");
    let resolveFetch;
    global.fetch = jest.fn(() => new Promise((resolve) => {
      resolveFetch = resolve;
    }));
    const onStarted = jest.fn();
    const onFinished = jest.fn();
    window.addEventListener(ADMIN_API_REQUEST_STARTED, onStarted);
    window.addEventListener(ADMIN_API_REQUEST_FINISHED, onFinished);

    try {
      const request = apiCall("/api/v1/admin/dashboard");

      expect(onStarted).toHaveBeenCalledTimes(1);
      expect(onStarted.mock.calls[0][0].detail).toMatchObject({
        pathname: "/dashboard",
        method: "GET",
      });
      expect(onFinished).not.toHaveBeenCalled();

      resolveFetch(response(200, { data: {} }));
      await request;

      expect(onFinished).toHaveBeenCalledTimes(1);
      expect(onFinished.mock.calls[0][0].detail).toEqual(onStarted.mock.calls[0][0].detail);
    } finally {
      window.removeEventListener(ADMIN_API_REQUEST_STARTED, onStarted);
      window.removeEventListener(ADMIN_API_REQUEST_FINISHED, onFinished);
    }
  });
});
