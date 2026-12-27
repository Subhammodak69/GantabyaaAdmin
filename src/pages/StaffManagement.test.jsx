import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import StaffManagement from "./StaffManagement";
import { apiCall } from "../utils/apiCall";

jest.mock("../context/AuthContext", () => ({
  useAuth: () => ({ user: { email: "admin@example.com", role: "ADMIN" } }),
}));

jest.mock("../utils/apiCall", () => ({
  apiCall: jest.fn(),
  handleApiError: jest.fn(),
}));

jest.mock("react-hot-toast", () => ({
  __esModule: true,
  default: { success: jest.fn(), error: jest.fn() },
}));

jest.mock("../component/common/Modal", () => ({ isOpen, children, footer }) => (
  isOpen ? <div>{children}{footer}</div> : null
));

jest.mock("../component/common/ActionMenu", () => ({ actions = [] }) => (
  <div>
    {actions.map((action) => (
      <button key={action.label} type="button" onClick={action.onClick}>
        {action.label}
      </button>
    ))}
  </div>
));

jest.mock("../component/common/SelectField", () => () => null);
jest.mock("../component/common/PaginationComponent", () => () => null);
jest.mock("../component/common/DragDropUpload", () => () => null);
jest.mock("../component/common/MediaPreviewModal", () => () => null);

const response = (body, ok = true) => ({
  ok,
  json: async () => body,
});

describe("StaffManagement deletion", () => {
  let staffDeleted;

  beforeEach(() => {
    staffDeleted = false;
    apiCall.mockImplementation((path, method) => {
      if (path.startsWith("/api/v1/admin/account?") && method === "GET") {
        return Promise.resolve(response({
          data: staffDeleted ? [] : [{
              id: "staff-1",
              name: "Test Staff",
              email: "staff@example.com",
              role: "STAFF",
              is_active: true,
            }],
          pagination: { total_items: staffDeleted ? 0 : 1 },
        }));
      }
      if (path === "/api/v1/admin/auth/otp/request" && method === "POST") {
        return Promise.resolve(response({ message: "OTP sent" }));
      }
      if (path === "/api/v1/admin/account/staff-1" && method === "DELETE") {
        staffDeleted = true;
        return Promise.resolve(response({ message: "Staff deleted" }));
      }
      throw new Error(`Unexpected API request: ${method} ${path}`);
    });
  });

  afterEach(() => jest.clearAllMocks());

  it("expands the staff card to reveal remaining details", async () => {
    render(<StaffManagement />);

    const expandButton = await screen.findByRole("button", { name: "Show 1 more detail" });
    expect(expandButton.getAttribute("aria-expanded")).toBe("false");

    fireEvent.click(expandButton);

    expect(expandButton.getAttribute("aria-expanded")).toBe("true");
    expect(expandButton.textContent).toBe("Show less");
  });

  it("requests a deletion-purpose OTP and submits it to the staff deletion endpoint", async () => {
    const startedAt = performance.now();
    render(<StaffManagement />);

    fireEvent.click((await screen.findAllByRole("button", { name: "Delete Staff" }))[0]);
    fireEvent.click(screen.getByRole("button", { name: "Send OTP" }));

    await waitFor(() => expect(apiCall).toHaveBeenCalledWith(
      "/api/v1/admin/auth/otp/request",
      "POST",
      { identifier: "admin@example.com", purpose: "DELETE_ACCOUNT" },
    ));

    fireEvent.change(await screen.findByPlaceholderText("Enter 6-digit OTP passcode"), {
      target: { value: "123456" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Confirm Delete" }));

    await waitFor(() => expect(apiCall).toHaveBeenCalledWith(
      "/api/v1/admin/account/staff-1",
      "DELETE",
      { identifier: "admin@example.com", otp: "123456" },
    ));
    await waitFor(() => expect(screen.getByText("No staff records found.")).toBeTruthy());

    const elapsedMs = performance.now() - startedAt;
    expect(Number.isFinite(elapsedMs)).toBe(true);
    console.info(`Mocked staff-delete UI flow completed in ${elapsedMs.toFixed(1)} ms`);
  });
});
