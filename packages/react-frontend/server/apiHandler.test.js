import { describe, expect, it, vi } from "vitest";
import { createIdeaApiHandler } from "./apiHandler";
import { AnalysisError } from "./groq";

function response() {
  return {
    setHeader: vi.fn(),
    status: vi.fn().mockReturnThis(),
    json: vi.fn(),
  };
}

describe("idea API request handling", () => {
  it("rejects malformed JSON without calling the AI handler", async () => {
    const handle = vi.fn();
    const res = response();
    await createIdeaApiHandler(handle, "Unavailable")(
      { method: "POST", body: "{", headers: {} },
      res,
    );
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: "Request body must be JSON.",
    });
    expect(handle).not.toHaveBeenCalled();
  });

  it("returns expected errors but hides unexpected server details", async () => {
    const handle = vi
      .fn()
      .mockRejectedValueOnce(new AnalysisError("Sign in.", 401))
      .mockRejectedValueOnce(new Error("private server details"));
    const endpoint = createIdeaApiHandler(handle, "Unavailable");
    const first = response();
    const second = response();
    await endpoint({ method: "POST", headers: {} }, first);
    await endpoint({ method: "POST", headers: {} }, second);
    expect(first.status).toHaveBeenCalledWith(401);
    expect(first.json).toHaveBeenCalledWith({ error: "Sign in." });
    expect(second.status).toHaveBeenCalledWith(500);
    expect(second.json).toHaveBeenCalledWith({ error: "Unavailable" });
  });

  it("rejects non-POST methods", async () => {
    const res = response();
    await createIdeaApiHandler(vi.fn(), "Unavailable")({ method: "GET" }, res);
    expect(res.status).toHaveBeenCalledWith(405);
    expect(res.setHeader).toHaveBeenCalledWith("Allow", "POST");
  });
});
