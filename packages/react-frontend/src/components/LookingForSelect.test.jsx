import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import LookingForSelect from "./LookingForSelect";

describe("LookingForSelect", () => {
  it("opens its options and sends the selected value to its parent", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    render(<LookingForSelect id="looking-for" value="" onChange={onChange} />);

    await user.click(screen.getByRole("button", { name: "Optional" }));
    await user.click(screen.getByRole("option", { name: "Developers" }));

    expect(onChange).toHaveBeenCalledWith("Developers");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("can be opened with ArrowDown and closed with Escape", async () => {
    const user = userEvent.setup();

    render(<LookingForSelect id="looking-for" value="" onChange={vi.fn()} />);

    const trigger = screen.getByRole("button", { name: "Optional" });
    await user.click(trigger);
    await user.keyboard("{Escape}");

    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("listbox")).toBeInTheDocument();
  });

  it("keeps a custom saved value available for editing", async () => {
    const user = userEvent.setup();

    render(
      <LookingForSelect
        id="looking-for"
        value="Researchers"
        onChange={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Researchers" }));

    expect(screen.getByRole("option", { name: "Researchers" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});
