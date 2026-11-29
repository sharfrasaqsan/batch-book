import React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  TimeInput12h,
  parse24hTo12h,
  format12hTo24h,
} from "@/components/ui/TimeInput12h";

describe("TimeInput12h (AM/PM)", () => {
  it("converts 24h strings to 12h AM/PM accurately", () => {
    expect(parse24hTo12h("00:15")).toEqual({ hour12: 12, minute: 15, period: "AM" });
    expect(parse24hTo12h("09:30")).toEqual({ hour12: 9, minute: 30, period: "AM" });
    expect(parse24hTo12h("12:00")).toEqual({ hour12: 12, minute: 0, period: "PM" });
    expect(parse24hTo12h("16:45")).toEqual({ hour12: 4, minute: 45, period: "PM" });
  });

  it("converts 12h AM/PM back to 24h strings accurately", () => {
    expect(format12hTo24h(12, 0, "AM")).toBe("00:00");
    expect(format12hTo24h(9, 5, "AM")).toBe("09:05");
    expect(format12hTo24h(12, 30, "PM")).toBe("12:30");
    expect(format12hTo24h(4, 45, "PM")).toBe("16:45");
  });

  it("emits 24h string when user changes hour, minute, or AM/PM", () => {
    const onChange = vi.fn();
    render(<TimeInput12h value="14:30" onChange={onChange} />);

    const hourSelect = screen.getByLabelText("Hour") as HTMLSelectElement;
    const minSelect = screen.getByLabelText("Minute") as HTMLSelectElement;
    const periodSelect = screen.getByLabelText("AM or PM") as HTMLSelectElement;

    expect(hourSelect.value).toBe("2");
    expect(minSelect.value).toBe("30");
    expect(periodSelect.value).toBe("PM");

    fireEvent.change(periodSelect, { target: { value: "AM" } });
    expect(onChange).toHaveBeenCalledWith("02:30");

    fireEvent.change(hourSelect, { target: { value: "5" } });
    expect(onChange).toHaveBeenCalledWith("17:30");
  });
});
