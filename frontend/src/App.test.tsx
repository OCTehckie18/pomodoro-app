import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "./App";

beforeEach(() => {
  localStorage.clear();
  window.matchMedia =
    window.matchMedia ??
    ((q: string) =>
      ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList);
});

describe("App", () => {
  it("renders the timer at 25:00 with Start", () => {
    render(<App />);
    expect(screen.getByTestId("clock")).toHaveTextContent("25:00");
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
  });

  it("switches between Start, Pause and Resume", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.click(screen.getByRole("button", { name: "Pause" }));
    expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
  });

  it("adds, completes and deletes a task", () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText("New task"), { target: { value: "Write tests" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    const checkbox = screen.getByRole("checkbox", { name: "Write tests" });
    fireEvent.click(checkbox);
    expect(checkbox).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: /Delete task Write tests/ }));
    expect(screen.queryByText("Write tests")).not.toBeInTheDocument();
  });

  it("persists tasks to localStorage", () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText("New task"), { target: { value: "Persist me" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    expect(localStorage.getItem("focusflow:tasks")).toContain("Persist me");
  });

  it("switching to the break tab changes the clock", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("tab", { name: "Short break" }));
    expect(screen.getByTestId("clock")).toHaveTextContent("05:00");
  });
});
