import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Logo } from "@/components/brand/Logo";

describe("Logo", () => {
  it("renders lockup with decorative aria-hidden mark and live serif wordmark", () => {
    const { container } = render(<Logo variant="lockup" productName="Custom Academy" />);
    expect(screen.getByText("Custom Academy")).toBeInTheDocument();
    expect(screen.getByText("Custom Academy")).toHaveClass("font-serif");
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("aria-hidden", "true");
  });

  it("renders standalone mark with accessible img role and label", () => {
    render(<Logo variant="mark" size={32} label="Platform Console" />);
    const img = screen.getByRole("img", { name: "Platform Console" });
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute("width", "32");
    expect(img).toHaveAttribute("height", "32");
  });

  it("supports mono and white color modes", () => {
    const { container: monoContainer } = render(<Logo variant="mark" color="mono" label="Mono" />);
    expect(monoContainer.querySelector("rect")).toHaveClass("stroke-current");

    const { container: whiteContainer } = render(<Logo variant="mark" color="white" label="White" />);
    expect(whiteContainer.querySelector("rect")).toHaveClass("stroke-white");
  });
});
