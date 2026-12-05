import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PricingSection } from "../../../components/marketing/PricingSection";
import { MARKETING_PLANS } from "../../../content/pricing";

describe("PricingSection (Step W)", () => {
  it("renders 'Pricing on request' and Book a demo when plans list is empty", () => {
    render(<PricingSection plans={[]} demoUrl="https://wa.me/94771234567" />);
    expect(screen.getByText("Pricing on request")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Book a demo" });
    expect(link).toHaveAttribute("href", "https://wa.me/94771234567");
  });

  it("renders plans and switches between Monthly and Yearly with savings", () => {
    render(<PricingSection plans={MARKETING_PLANS} demoUrl="https://wa.me/94771234567" />);
    expect(screen.getByText("Starter")).toBeInTheDocument();
    expect(screen.getByText("Growth")).toBeInTheDocument();
    expect(screen.getByText("Unlimited")).toBeInTheDocument();
    expect(screen.getByText(/LKR 5,000/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Yearly" }));
    expect(screen.getByText(/LKR 50,000/)).toBeInTheDocument();
    expect(screen.getByText(/Save LKR 10,000 per year/)).toBeInTheDocument();
  });
});
