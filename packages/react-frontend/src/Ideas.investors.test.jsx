import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import Ideas from "./Ideas";
import { getIdeas } from "./services/ideasAPi";
import { findInvestors } from "./services/analyzeIdea";
import { loadInvestorCache, saveInvestorCache } from "./services/investorCache";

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
vi.mock("./services/investorCache", () => ({
  loadInvestorCache: vi.fn(),
  saveInvestorCache: vi.fn(),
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
  id: "idea-1",
  title: "Tools",
  description: "Tool sharing",
  looking_for: "",
  is_public: false,
};
const result = {
  niche: "Tools",
  summary: "A match",
  note: "Verify details",
  investors: [{ name: "Alex", focus: "Tools" }],
};
beforeEach(() => {
  vi.resetAllMocks();
  getIdeas.mockResolvedValue([idea]);
});

async function openInvestors(user) {
  await user.click(await screen.findByRole("button", { name: "Open idea" }));
  await user.click(screen.getByRole("button", { name: "Investors" }));
}

it("uses a saved list without requesting Groq", async () => {
  loadInvestorCache.mockResolvedValue({
    result,
    savedAt: "2026-01-01T00:00:00Z",
    outdated: true,
  });
  const user = userEvent.setup();
  render(<Ideas />);
  await openInvestors(user);
  expect(await screen.findByText("Alex")).toBeInTheDocument();
  expect(
    screen.getByText(/idea has changed since this search/),
  ).toBeInTheDocument();
  expect(findInvestors).not.toHaveBeenCalled();
});

it("saves a successful result and keeps it when refresh fails", async () => {
  loadInvestorCache.mockResolvedValue(null);
  findInvestors
    .mockResolvedValueOnce(result)
    .mockRejectedValueOnce(new Error("Rate limit"));
  saveInvestorCache.mockResolvedValue("2026-01-01T00:00:00Z");
  const user = userEvent.setup();
  render(<Ideas />);
  await openInvestors(user);
  expect(await screen.findByText("Alex")).toBeInTheDocument();
  expect(saveInvestorCache).toHaveBeenCalledWith(idea, result);
  await user.click(screen.getByRole("button", { name: "Refresh" }));
  expect(await screen.findByText("Rate limit")).toBeInTheDocument();
  expect(screen.getByText("Alex")).toBeInTheDocument();
  expect(screen.getByText(/Saved/)).toBeInTheDocument();
});
