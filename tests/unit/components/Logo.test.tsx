import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Logo } from "@/components/brand/Logo";

describe("Logo", () => {
  it("renders lockup in both light and dark CSS variants with accessible BatchBook label", () => {
    const { container } = render(<Logo variant="lockup" />);
    const svgs = container.querySelectorAll("svg");
    expect(svgs.length).toBe(2);
    expect(svgs[0]).toHaveClass("dark:hidden");
    expect(svgs[1]).toHaveClass("hidden", "dark:block");
    expect(svgs[0]).toHaveAttribute("aria-label", "BatchBook");
    expect(svgs[0]).toHaveAttribute("viewBox", "0 0 274 64");
  });

  it("renders small mark geometry below 40px and standalone aria-label", () => {
    render(<Logo variant="mark" size={32} label="Platform Console" />);
    const imgs = screen.getAllByRole("img", { name: "Platform Console" });
    expect(imgs[0]).toHaveAttribute("width", "32");
    expect(imgs[0]).toHaveAttribute("height", "32");
    const circles = imgs[0].querySelectorAll("circle");
    expect(circles[0]).toHaveAttribute("r", "7.6");
  });

  it("renders bare and decorative aria-hidden marks, plus currentColor mono mode", () => {
    const { container: bareContainer } = render(<Logo variant="bare" size={48} decorative />);
    const bareSvg = bareContainer.querySelector("svg");
    expect(bareSvg).toHaveAttribute("aria-hidden", "true");
    expect(bareSvg?.querySelector("rect")).toBeNull();

    const { container: monoContainer } = render(<Logo variant="mark" color="mono" label="Mono" />);
    expect(monoContainer.querySelector("circle")).toHaveAttribute("fill", "currentColor");
  });
});
