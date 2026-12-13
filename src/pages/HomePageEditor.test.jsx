import React from "react";
import { render, screen } from "@testing-library/react";
import HomePageEditor from "./HomePageEditor";
import { apiCall } from "../utils/apiCall";

jest.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: { role: "ADMIN" } }),
}));

jest.mock("../utils/apiCall", () => ({
  apiCall: jest.fn(),
}));

describe("HomePageEditor", () => {
  const originalClientBase = process.env.REACT_APP_CLIENT_BASE;

  beforeEach(() => {
    process.env.REACT_APP_CLIENT_BASE = "https://client.example";
    apiCall.mockImplementation((path, method) => {
      if (path.endsWith("/draft") && method === "GET") {
        return Promise.resolve(response({
          rowVersion: 3,
          config: { version: 1, theme: {}, seo: {}, sections: [] },
        }));
      }
      if (path.endsWith("/section-types")) return Promise.resolve(response([]));
      if (path.endsWith("/versions?page=1&page_size=50")) {
        return Promise.resolve(response({ items: [] }));
      }
      if (path.endsWith("/preview-token") && method === "POST") {
        return Promise.resolve(response({ token: "signed-preview" }));
      }
      throw new Error(`Unexpected API request: ${method} ${path}`);
    });
  });

  afterEach(() => {
    if (originalClientBase === undefined) delete process.env.REACT_APP_CLIENT_BASE;
    else process.env.REACT_APP_CLIENT_BASE = originalClientBase;
    jest.clearAllMocks();
  });

  it("opens a draft preview automatically after loading the editor", async () => {
    render(<HomePageEditor />);

    const preview = await screen.findByTitle("Home page draft preview (desktop)");

    expect(preview.getAttribute("src")).toBe("https://client.example/?preview=signed-preview");
    expect(apiCall).toHaveBeenCalledWith(
      "/api/v1/admin/home-page/preview-token",
      "POST",
      { rowVersion: 3 },
      {},
      {},
    );
  });
});

function response(data) {
  return {
    ok: true,
    json: async () => ({ success: true, data }),
  };
}
