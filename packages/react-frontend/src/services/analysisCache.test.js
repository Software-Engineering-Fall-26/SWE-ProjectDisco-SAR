import { beforeEach, expect, it, vi } from "vitest";
import { loadAnalysisCache, saveAnalysisCache } from "./analysisCache";
import { supabase } from "../supabaseClient";
vi.mock("../supabaseClient", () => ({ supabase: { from: vi.fn() } }));
const idea = {
  id: "i",
  title: "New title",
  description: "Idea",
  looking_for: "",
};
const rating = { score: 7, summary: "Solid" };
const result = {
  feasibility: rating,
  uniqueness: rating,
  quality: rating,
  strengths: ["Strength"],
  weaknesses: ["Weakness"],
  suggestions: ["Next step"],
};
beforeEach(() => vi.resetAllMocks());

it("ignores malformed cached results so they cannot break the page", async () => {
  supabase.from.mockReturnValue({
    select() {
      return this;
    },
    eq() {
      return this;
    },
    maybeSingle: vi.fn().mockResolvedValue({
      data: { result: { strengths: null } },
      error: null,
    }),
  });
  expect(await loadAnalysisCache(idea)).toBeNull();
});

it("marks results as outdated when the idea changes", async () => {
  supabase.from.mockReturnValue({
    select() {
      return this;
    },
    eq() {
      return this;
    },
    maybeSingle: vi.fn().mockResolvedValue({
      data: {
        result,
        idea_title: "Old title",
        idea_description: "Idea",
        idea_looking_for: "",
        saved_at: "2026-01-01",
      },
      error: null,
    }),
  });
  expect((await loadAnalysisCache(idea)).outdated).toBe(true);
});

it("does not save invalid analyses", async () => {
  await expect(saveAnalysisCache(idea, {})).rejects.toThrow(/incomplete/);
  expect(supabase.from).not.toHaveBeenCalled();
});
