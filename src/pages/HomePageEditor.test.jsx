import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import HomePageEditor from "./HomePageEditor";
import { apiCall } from "../utils/apiCall";

jest.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: { role: "ADMIN" } }),
}));

jest.mock("../utils/apiCall", () => ({
  apiCall: jest.fn(),
}));

jest.mock("../context/ThemeContext", () => ({
  useTheme: () => ({ theme: "light" }),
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
      if (path.endsWith("/section-types")) {
        return Promise.resolve(response([
          {
            type: "hero",
            label: "Hero and tour search",
            defaultProps: { link: "/tours" },
            schema: {
              type: "object",
              properties: {
                props: {
                  type: "object",
                  properties: { link: { type: "string" } },
                },
              },
            },
          },
        ]));
      }
      if (path.endsWith("/versions?page=1&page_size=50")) {
        return Promise.resolve(response({
          items: [{
            id: "version-1",
            status: "published",
            createdAt: "2026-12-01T10:00:00Z",
            note: "Published from draft",
          }],
        }));
      }
      if (path.endsWith("/versions/version-1/restore") && method === "POST") {
        return Promise.resolve(response({
          rowVersion: 4,
          config: { version: 1, theme: {}, seo: {}, sections: [] },
        }));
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

  it("adds a section with the custom dropdown and filters the section list", async () => {
    render(<HomePageEditor />);

    const sectionType = await screen.findByRole("combobox", { name: "Section type" });
    fireEvent.keyDown(sectionType, { key: "ArrowDown", code: "ArrowDown" });

    const option = await screen.findByRole("option", { name: "Hero and tour search" });
    fireEvent.click(option);

    fireEvent.click(screen.getByRole("button", { name: "Add section" }));
    expect(await screen.findByText("Visible on the home page · hero")).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Link" })).toBeTruthy();

    const search = screen.getByRole("searchbox", { name: "Search sections" });
    fireEvent.change(search, { target: { value: "not-a-section" } });
    expect(screen.getByText("No sections match your search")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clear section search" }));
    expect(screen.getByText("Visible on the home page · hero")).toBeTruthy();
  });

  it("uses custom theme dropdowns and keeps default logo controls usable", async () => {
    render(<HomePageEditor />);
    await screen.findByTitle("Home page draft preview (desktop)");
    fireEvent.click(screen.getByRole("tab", { name: "Theme" }));

    const fontFamily = screen.getByRole("combobox", { name: "Font Family" });
    expect(screen.getByRole("combobox", { name: "Default Mode" })).toBeTruthy();
    expect(screen.getByRole("combobox", { name: "Button Style" })).toBeTruthy();
    expect(document.querySelectorAll("select")).toHaveLength(0);
    fireEvent.keyDown(fontFamily, { key: "ArrowDown", code: "ArrowDown" });
    fireEvent.click(await screen.findByRole("option", { name: "Inter" }));
    expect(screen.getByText("Inter")).toBeTruthy();

    expect(screen.getByRole("img", { name: "Gantabyaa logo preview" }).getAttribute("src"))
      .toBe("https://gantabyaa.com/gantabyaa-transparent-192.png");
    expect(screen.getByRole("img", { name: "Gantabyaa favicon preview" }).getAttribute("src"))
      .toBe("https://gantabyaa.com/favicon.png");

    fireEvent.click(screen.getByRole("button", { name: "Use the site logo" }));

    expect(screen.getByRole("textbox", { name: "Logo" }).value).toBe("https://gantabyaa.com/gantabyaa-transparent-192.png");

    fireEvent.click(screen.getByRole("button", { name: "Use the site favicon" }));

    expect(screen.getByRole("textbox", { name: "Favicon" }).value).toBe("https://gantabyaa.com/favicon.png");
  });

  it("uses an in-page modal to confirm and cancel restoring a version", async () => {
    render(<HomePageEditor />);
    await screen.findByTitle("Home page draft preview (desktop)");
    fireEvent.click(screen.getByRole("tab", { name: "Versions" }));

    fireEvent.click(await screen.findByRole("button", { name: "Restore to draft" }));
    expect(await screen.findByRole("dialog", { name: "Restore version to draft?" })).toBeTruthy();
    expect(screen.getByText("This replaces the current draft only. It will not change the live home page.")).toBeTruthy();
    expect(apiCall).not.toHaveBeenCalledWith(
      "/api/v1/admin/home-page/versions/version-1/restore",
      "POST",
      { rowVersion: 3 },
      {},
      {},
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Restore version to draft?" })).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Restore to draft" }));
    fireEvent.click(await screen.findByRole("button", { name: "Restore version" }));
    await waitFor(() => {
      expect(apiCall).toHaveBeenCalledWith(
        "/api/v1/admin/home-page/versions/version-1/restore",
        "POST",
        { rowVersion: 3 },
        {},
        {},
      );
    });
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Restore version to draft?" })).toBeNull());
  });
});

function response(data) {
  return {
    ok: true,
    json: async () => ({ success: true, data }),
  };
}
