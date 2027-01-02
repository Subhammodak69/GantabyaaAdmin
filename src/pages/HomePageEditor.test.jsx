import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import HomePageEditor, { resolveClientPreviewBase } from "./HomePageEditor";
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

const DEFAULT_CONFIG = {
  version: 1,
  theme: {
    primary: "#0094DA",
    secondary: "#1B2D4B",
    accent: "#F26522",
    fontFamily: "Poppins",
    borderRadius: 16,
    logo: "https://gantabyaa.com/gantabyaa-transparent-192.png",
    favicon: "https://gantabyaa.com/favicon.ico",
    buttonStyle: "rounded",
    defaultMode: "light",
  },
  seo: {
    title: "Default page title",
    description: "Default SEO description",
    ogImage: "https://gantabyaa.com/gantabyaa_og.png",
  },
  sections: [],
};

describe("HomePageEditor", () => {
  jest.setTimeout(15000);

  const originalClientBase = process.env.REACT_APP_CLIENT_BASE;
  let sectionTypesResponse;
  let versionsResponse;

  beforeEach(() => {
    process.env.REACT_APP_CLIENT_BASE = "https://client.example";
    versionsResponse = {
      items: [{
        id: "version-1",
        status: "published",
        createdAt: "2026-12-01T10:00:00Z",
        note: "Published from draft",
      }],
    };
    sectionTypesResponse = [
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
      {
        type: "image_text",
        label: "Image and story",
        defaultProps: { image: "", video: "" },
        widgets: { image: "image", video: "text" },
        schema: {
          type: "object",
          properties: {
            props: {
              type: "object",
              properties: {
                image: { type: "string" },
                video: { type: "string" },
              },
            },
          },
        },
      },
    ];
    apiCall.mockImplementation((path, method, body) => {
      if (path.endsWith("/draft") && method === "GET") {
        return Promise.resolve(response({
          rowVersion: 3,
          config: { version: 1, theme: {}, seo: {}, sections: [] },
        }));
      }
      if (path.endsWith("/default") && method === "GET") {
        return Promise.resolve(response(DEFAULT_CONFIG));
      }
      if (path.endsWith("/section-types")) {
        return Promise.resolve(response(sectionTypesResponse));
      }
      if (path.endsWith("/versions?page=1&page_size=50")) {
        return Promise.resolve(response(versionsResponse));
      }
      if (path.endsWith("/versions/version-1/restore") && method === "POST") {
        return Promise.resolve(response({
          rowVersion: 4,
          config: { version: 1, theme: {}, seo: {}, sections: [] },
        }));
      }
      if (path.endsWith("/versions") && method === "DELETE") {
        const deletedIds = body.versionIds;
        versionsResponse.items = versionsResponse.items.filter((version) => !deletedIds.includes(version.id));
        return Promise.resolve(response({ deletedCount: deletedIds.length }));
      }
      if (path.endsWith("/preview-token") && method === "POST") {
        return Promise.resolve(response({ token: "signed-preview" }));
      }
      if (path.endsWith("/media") && method === "GET") {
        return Promise.resolve(response({ items: [], total: 0 }));
      }
      if (path.endsWith("/media") && method === "POST") {
        return Promise.resolve(response({
          id: "video-1",
          url: "https://cdn.example/story.mp4",
          mimeType: "video/mp4",
        }));
      }
      throw new Error(`Unexpected API request: ${method} ${path}`);
    });
  });

  afterEach(() => {
    if (originalClientBase === undefined) delete process.env.REACT_APP_CLIENT_BASE;
    else process.env.REACT_APP_CLIENT_BASE = originalClientBase;
    jest.clearAllMocks();
  });

  it("uses the local client app for local development previews", () => {
    expect(resolveClientPreviewBase("https://gantabyaa.com", "localhost", "development"))
      .toBe("http://localhost:3001");
    expect(resolveClientPreviewBase("http://localhost:3002", "localhost", "development"))
      .toBe("http://localhost:3002");
    expect(resolveClientPreviewBase("https://gantabyaa.com", "admin.gantabyaa.com", "production"))
      .toBe("https://gantabyaa.com");
  });

  it("opens a draft preview automatically after loading the editor", async () => {
    render(<HomePageEditor />);

    const preview = await screen.findByTitle("Home page draft preview (desktop)");
    const postMessage = jest.spyOn(preview.contentWindow, "postMessage");

    expect(preview.getAttribute("src")).toBe("https://client.example/?preview=signed-preview");
    expect(apiCall).toHaveBeenCalledWith(
      "/api/v1/admin/home-page/preview-token",
      "POST",
      { rowVersion: 3 },
      {},
      {},
    );

    fireEvent.load(preview);
    await waitFor(() => expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        type: "GANTABYAA_HOME_PREVIEW_UPDATE",
        config: expect.objectContaining({ sections: [] }),
      }),
      "https://client.example",
    ));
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

    const enabledCheckbox = screen.getByRole("checkbox", { name: "Enable Hero and tour search" });
    fireEvent.click(enabledCheckbox);
    expect(screen.getByText("Hidden from the home page · hero")).toBeTruthy();
    fireEvent.click(enabledCheckbox);

    const search = screen.getByRole("searchbox", { name: "Search sections" });
    fireEvent.change(search, { target: { value: "not-a-section" } });
    expect(screen.getByText("No sections match your search")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Clear section search" }));
    expect(screen.getByText("Visible on the home page · hero")).toBeTruthy();
  });

  it("reorders sections by dragging a section onto another section", async () => {
    render(<HomePageEditor />);
    await screen.findByTitle("Home page draft preview (desktop)");

    const addSection = screen.getByRole("button", { name: "Add section" });
    fireEvent.click(addSection);
    fireEvent.click(addSection);
    fireEvent.click(addSection);

    await waitFor(() => expect(document.querySelectorAll("[data-section-id]")).toHaveLength(3));
    const initialArticles = Array.from(document.querySelectorAll("[data-section-id]"));
    const initialIds = initialArticles.map((article) => article.dataset.sectionId);
    const dataTransfer = {
      effectAllowed: "move",
      dropEffect: "move",
      setData: jest.fn(),
      getData: jest.fn(() => ""),
    };

    const dragHandle = initialArticles[0].querySelector('[aria-label^="Drag "]');
    fireEvent.dragStart(dragHandle, { dataTransfer });
    fireEvent.dragOver(initialArticles[2], { dataTransfer });
    fireEvent.drop(initialArticles[2], { dataTransfer });

    await waitFor(() => {
      const reorderedIds = Array.from(document.querySelectorAll("[data-section-id]"))
        .map((article) => article.dataset.sectionId);
      expect(reorderedIds).toEqual([initialIds[1], initialIds[2], initialIds[0]]);
    });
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

    fireEvent.change(screen.getByRole("textbox", { name: "Logo Alt" }), { target: { value: "Gantabyaa logo" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Favicon Alt" }), { target: { value: "Gantabyaa favicon" } });
    expect(screen.getByRole("img", { name: "Gantabyaa logo" }).getAttribute("src"))
      .toBe("https://gantabyaa.com/gantabyaa-transparent-192.png");
    expect(screen.getByRole("img", { name: "Gantabyaa favicon" }).getAttribute("src"))
      .toBe("https://gantabyaa.com/favicon.ico");

    fireEvent.click(screen.getByRole("button", { name: "Use the site logo" }));

    expect(screen.getByRole("textbox", { name: "Logo" }).value).toBe("https://gantabyaa.com/gantabyaa-transparent-192.png");

    fireEvent.click(screen.getByRole("button", { name: "Use the site favicon" }));

    expect(screen.getByRole("textbox", { name: "Favicon" }).value).toBe("https://gantabyaa.com/favicon.ico");
  });

  it("adds a video file upload control to the image and story section", async () => {
    render(<HomePageEditor />);

    const sectionType = await screen.findByRole("combobox", { name: "Section type" });
    fireEvent.keyDown(sectionType, { key: "ArrowDown", code: "ArrowDown" });
    fireEvent.click(await screen.findByRole("option", { name: "Image and story" }));
    fireEvent.click(screen.getByRole("button", { name: "Add section" }));

    fireEvent.click(await screen.findByRole("button", { name: "Choose Video" }));

    const videoInput = await waitFor(() => document.querySelector('input[type="file"][accept="video/*"]'));
    expect(videoInput).toBeTruthy();
    expect(screen.getByRole("button", { name: "Upload video" })).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox", { name: "Alt text" }), { target: { value: "Waves rolling onto the shore" } });

    const videoFile = new File(["video"], "story.mp4", { type: "video/mp4" });
    fireEvent.change(videoInput, { target: { files: [videoFile] } });

    await waitFor(() => expect(apiCall).toHaveBeenCalledWith(
      "/api/v1/admin/home-page/media",
      "POST",
      expect.any(FormData),
      {},
      {},
    ));
    const uploadBody = apiCall.mock.calls.find(([path, method]) => path.endsWith("/media") && method === "POST")[2];
    expect(uploadBody.get("file")).toBe(videoFile);
    expect(uploadBody.get("alt_text")).toBe("Waves rolling onto the shore");
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Home page media" })).toBeNull());
    expect(screen.getByRole("textbox", { name: "Video" }).value).toBe("https://cdn.example/story.mp4");
    expect(screen.getByRole("textbox", { name: "Video Alt" }).value).toBe("Waves rolling onto the shore");
  });

  it("adds the journey image and video section when the server omits it", async () => {
    sectionTypesResponse = [{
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
    }];

    render(<HomePageEditor />);

    const sectionType = await screen.findByRole("combobox", { name: "Section type" });
    fireEvent.keyDown(sectionType, { key: "ArrowDown", code: "ArrowDown" });
    expect(await screen.findByRole("option", { name: "Image and story" })).toBeTruthy();
    fireEvent.click(await screen.findByRole("option", { name: "Image and story" }));
    fireEvent.click(screen.getByRole("button", { name: "Add section" }));

    expect(await screen.findByRole("button", { name: "Choose Image" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Choose Video" })).toBeTruthy();
    expect(screen.getByRole("textbox", { name: "Body" }).value)
      .toBe("We create thoughtful journeys that bring you closer to the places, people, and moments that matter.");
    expect(screen.getByRole("textbox", { name: "Image Alt" }).value)
      .toBe("A scenic Gantabyaa travel journey");
    expect(screen.getByRole("textbox", { name: "Image Label" }).value)
      .toBe("Curated travel experiences");
  });

  it("uses an in-page modal to confirm and cancel restoring a version", async () => {
    render(<HomePageEditor />);
    await screen.findByTitle("Home page draft preview (desktop)");

    const versionsTab = screen.getByRole("tab", { name: "Versions" });
    const editorPanel = versionsTab.parentElement.nextElementSibling;
    editorPanel.scrollTop = 160;
    fireEvent.click(versionsTab);
    await waitFor(() => expect(editorPanel.scrollTop).toBe(0));
    expect(screen.getByRole("heading", { name: "Version history" })).toBeTruthy();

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

  it("only shows selection checkboxes on demand and deletes selected archived versions", async () => {
    versionsResponse = {
      items: [
        ...versionsResponse.items,
        ...Array.from({ length: 38 }, (_, index) => ({
          id: `version-${index + 2}`,
          status: "archived",
          createdAt: new Date(Date.UTC(2026, 11, index + 2)).toISOString(),
          note: index === 0 ? "Older version" : index === 1 ? "Another older version" : `Archived version ${index + 1}`,
        })),
      ],
    };
    render(<HomePageEditor />);
    await screen.findByTitle("Home page draft preview (desktop)");
    fireEvent.click(screen.getByRole("tab", { name: "Versions" }));

    expect(screen.queryByRole("checkbox", { name: "Select archived version version-2" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Select versions" }));
    const firstArchivedCheckbox = await screen.findByRole("checkbox", { name: "Select archived version version-2" });
    expect(screen.getByRole("checkbox", { name: "Select archived version version-3" })).toBeTruthy();
    expect(screen.queryByRole("checkbox", { name: "Select archived version version-1" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Select all" }));
    expect(firstArchivedCheckbox.checked).toBe(true);
    expect(screen.getByRole("checkbox", { name: "Select archived version version-3" }).checked).toBe(true);
    expect(screen.getByRole("button", { name: "Delete 38 selected versions" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Deselect all" }));
    expect(firstArchivedCheckbox.checked).toBe(false);
    expect(screen.getByRole("checkbox", { name: "Select archived version version-3" }).checked).toBe(false);

    fireEvent.click(firstArchivedCheckbox);
    expect(screen.getByTitle("Home page draft preview (desktop)")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Home page editor" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Delete 1 selected version" }));

    expect(await screen.findByRole("dialog", { name: "Delete selected versions?" })).toBeTruthy();
    expect(screen.getByText(/Permanently delete the 1 selected archived version/)).toBeTruthy();
    expect(screen.getByText(/current published version and draft will not be deleted/)).toBeTruthy();
    expect(apiCall).not.toHaveBeenCalledWith(
      "/api/v1/admin/home-page/versions",
      "DELETE",
      { versionIds: ["version-2"] },
      {},
      {},
    );

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Delete selected versions?" })).toBeNull());

    fireEvent.click(screen.getByRole("button", { name: "Delete 1 selected version" }));
    fireEvent.click(await screen.findByRole("button", { name: "Delete 1 version(s)" }));
    await waitFor(() => expect(apiCall).toHaveBeenCalledWith(
      "/api/v1/admin/home-page/versions",
      "DELETE",
      { versionIds: ["version-2"] },
      {},
      {},
    ));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Delete selected versions?" })).toBeNull());
    expect(screen.getByText("Another older version")).toBeTruthy();
    expect(screen.queryByText("Older version")).toBeNull();
    expect(versionsResponse.items.filter((version) => version.status === "archived")).toHaveLength(37);
  });

  it("resets theme and SEO fields from the canonical default config", async () => {
    render(<HomePageEditor />);
    await screen.findByTitle("Home page draft preview (desktop)");

    fireEvent.click(screen.getByRole("tab", { name: "Theme" }));
    fireEvent.change(screen.getByLabelText("Primary"), { target: { value: "#6400dc" } });
    fireEvent.click(screen.getByRole("tab", { name: "SEO" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Title" }), { target: { value: "Customized title" } });

    fireEvent.click(screen.getByRole("button", { name: "Reset to default" }));
    fireEvent.click(screen.getByRole("button", { name: "Reset draft" }));

    await waitFor(() => expect(apiCall).toHaveBeenCalledWith(
      "/api/v1/admin/home-page/default",
      "GET",
      null,
      {},
      { cache: "no-store" },
    ));
    expect(screen.getByText("Unsaved changes")).toBeTruthy();
    await waitFor(() => expect(screen.getByRole("tab", { name: "Theme" }).getAttribute("aria-selected")).toBe("true"));
    expect(screen.getByLabelText("Primary").value.toLowerCase()).toBe("#0094da");
    expect(screen.getByLabelText("Secondary").value.toLowerCase()).toBe("#1b2d4b");
    expect(screen.getByLabelText("Accent").value.toLowerCase()).toBe("#f26522");
    expect(screen.getByText("Poppins")).toBeTruthy();
    expect(screen.getByText("light")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "SEO" }));
    expect(screen.getByRole("textbox", { name: "Title" }).value).toBe("Default page title");
    expect(screen.getByRole("textbox", { name: "Description" }).value).toBe("Default SEO description");
  });
});

function response(data) {
  return {
    ok: true,
    json: async () => ({ success: true, data }),
  };
}
