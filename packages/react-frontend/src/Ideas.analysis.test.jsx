import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import Ideas from "./Ideas";
import { getIdeas } from "./services/ideasAPi";
import { analyzeIdea } from "./services/analyzeIdea";
import { loadAnalysisCache, saveAnalysisCache } from "./services/analysisCache";

vi.mock("./services/ideasAPi", () => ({
  getIdeas: vi.fn(),
  createIdea: vi.fn(),
  updateIdea: vi.fn(),
  setIdeaVisibility: vi.fn(),
  deleteIdea: vi.fn(),
}));
vi.mock("./services/analyzeIdea", () => ({
  analyzeIdea: vi.fn(),
  enhanceIdea: vi.fn(),
  findInvestors: vi.fn(),
}));
vi.mock("./services/analysisCache", async (importOriginal) => ({
  ...(await importOriginal()),
  loadAnalysisCache: vi.fn(),
  saveAnalysisCache: vi.fn(),
}));
vi.mock("./components/IdeaForm", () => ({ default: () => null }));
vi.mock("./components/FriendsSharedIdeas", () => ({ default: () => null }));
vi.mock("./components/FollowingFeed", () => ({ default: () => null }));
vi.mock("./components/IdeasTable", () => ({
  default: ({ ideas, onSelectIdea }) => (
    <button onClick={() => onSelectIdea(ideas[0])}>Open idea</button>
  ),
}));
vi.mock("./components/IdeaDetailModal", () => ({
  default: ({ children }) => <div>{children}</div>,
}));

const idea = {
  id: "idea",
  title: "Tool library",
  description: "Sharing tools",
  looking_for: "",
  is_public: false,
};
const result = {
  feasibility: { score: 7, summary: "Practical" },
  uniqueness: { score: 6, summary: "Novel" },
  quality: { score: 8, summary: "Strong" },
  strengths: ["Useful"],
  weaknesses: ["Cost"],
  suggestions: ["Test"],
};
beforeEach(() => {
  vi.resetAllMocks();
  getIdeas.mockResolvedValue([idea]);
});

async function openAnalysis(user) {
  await user.click(await screen.findByRole("button", { name: "Open idea" }));
  await user.click(screen.getByRole("button", { name: "Analyze" }));
}

it("uses a saved analysis without calling Groq and labels changed ideas", async () => {
  loadAnalysisCache.mockResolvedValue({
    result,
    savedAt: "2026-01-01T00:00:00Z",
    outdated: true,
  });
  const user = userEvent.setup();
  render(<Ideas />);
  await openAnalysis(user);
  expect(await screen.findByText("Practical")).toBeInTheDocument();
  expect(
    screen.getByText(/idea has changed since this analysis/),
  ).toBeInTheDocument();
  expect(analyzeIdea).not.toHaveBeenCalled();
});

it("saves an analysis and retains it if an explicit refresh fails", async () => {
  loadAnalysisCache.mockResolvedValue(null);
  analyzeIdea
    .mockResolvedValueOnce(result)
    .mockRejectedValueOnce(new Error("Rate limit"));
  saveAnalysisCache.mockResolvedValue("2026-01-01T00:00:00Z");
  const user = userEvent.setup();
  render(<Ideas />);
  await openAnalysis(user);
  expect(await screen.findByText("Practical")).toBeInTheDocument();
  expect(saveAnalysisCache).toHaveBeenCalledWith(idea, result);
  await user.click(screen.getByRole("button", { name: "Refresh" }));
  expect(await screen.findByText("Rate limit")).toBeInTheDocument();
  expect(screen.getByText("Practical")).toBeInTheDocument();
});

it("does not cache an incomplete analysis", async () => {
  loadAnalysisCache.mockResolvedValue(null);
  analyzeIdea.mockResolvedValue({ feasibility: {} });
  const user = userEvent.setup();
  render(<Ideas />);
  await openAnalysis(user);
  expect(
    await screen.findByText(/analysis was incomplete/),
  ).toBeInTheDocument();
  expect(saveAnalysisCache).not.toHaveBeenCalled();
});
