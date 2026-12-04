import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  createIdeaComment,
  deleteIdeaComment,
  getIdeaComments,
} from "../services/commentsApi";
import IdeaComments from "./IdeaComments";

vi.mock("../services/commentsApi", () => ({
  createIdeaComment: vi.fn(),
  deleteIdeaComment: vi.fn(),
  getIdeaComments: vi.fn(),
}));

const savedComment = {
  id: "comment-1",
  user_id: "user-1",
  author_username: "Taryn",
  content: "Helpful feedback",
  created_at: "2026-01-15T12:00:00.000Z",
};

describe("IdeaComments", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads and labels the current user's existing comment", async () => {
    getIdeaComments.mockResolvedValueOnce([savedComment]);

    render(<IdeaComments ideaId="idea-1" currentUserId="user-1" />);

    expect(await screen.findByText("Helpful feedback")).toBeInTheDocument();
    expect(screen.getByText("You")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });

  it("posts a trimmed comment and clears the draft", async () => {
    const user = userEvent.setup();
    getIdeaComments.mockResolvedValueOnce([]);
    createIdeaComment.mockResolvedValueOnce(savedComment);

    render(<IdeaComments ideaId="idea-1" currentUserId="user-1" />);
    await screen.findByText("No comments yet. Start the conversation.");

    const input = screen.getByLabelText("Add a comment");
    await user.type(input, "  Helpful feedback  ");
    await user.click(screen.getByRole("button", { name: "Post comment" }));

    expect(createIdeaComment).toHaveBeenCalledWith(
      "idea-1",
      "Helpful feedback",
    );
    expect(input).toHaveValue("");
    expect(screen.getByText("Helpful feedback")).toBeInTheDocument();
  });

  it("removes a comment after the current user deletes it", async () => {
    const user = userEvent.setup();
    getIdeaComments.mockResolvedValueOnce([savedComment]);
    deleteIdeaComment.mockResolvedValueOnce();

    render(<IdeaComments ideaId="idea-1" currentUserId="user-1" />);
    await screen.findByText("Helpful feedback");
    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(deleteIdeaComment).toHaveBeenCalledWith("comment-1");
    expect(screen.queryByText("Helpful feedback")).not.toBeInTheDocument();
  });

  it("shows a loading error from the comments service", async () => {
    getIdeaComments.mockRejectedValueOnce(
      new Error("Could not load comments."),
    );

    render(<IdeaComments ideaId="idea-1" currentUserId="user-1" />);

    expect(
      await screen.findByText("Could not load comments."),
    ).toBeInTheDocument();
  });
});
