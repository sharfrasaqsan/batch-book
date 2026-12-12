import { describe, it, expect } from "vitest";
import { getMarketingBotReply } from "@/lib/marketing-chatbot";

describe("Marketing Chatbot Knowledge Engine", () => {
  it("answers pricing questions with exact LKR plan figures", () => {
    const reply = getMarketingBotReply("What are the pricing plans?", null);
    expect(reply.answer).toContain("1,000");
    expect(reply.answer).toContain("1,500");
    expect(reply.answer).toContain("2,000");
    expect(reply.links?.some((l) => l.href === "/pricing")).toBe(true);
  });

  it("directs one-time plan inquiries to contact the platform owner without quoting a one-time price", () => {
    const reply = getMarketingBotReply(
      "How does the one-time lifetime plan work?",
      "https://wa.me/94751230001"
    );
    expect(reply.answer).not.toContain("60,000");
    expect(reply.answer.toLowerCase()).toContain("contact the platform owner");
    expect(reply.links?.some((l) => l.href === "/contact")).toBe(true);
    expect(reply.links?.some((l) => l.external && l.href.includes("wa.me"))).toBe(true);
  });

  it("answers timetable and salary questions with relevant links", () => {
    const tt = getMarketingBotReply("How do timetable clash checks work?", null);
    expect(tt.answer.toLowerCase()).toContain("clash");
    expect(tt.links?.some((l) => l.href === "/features")).toBe(true);

    const sal = getMarketingBotReply("How are teacher salaries calculated?", null);
    expect(sal.answer).toContain("Paid Students");
    expect(sal.links?.some((l) => l.href === "/guide")).toBe(true);
  });

  it("falls back cleanly on unknown queries with WhatsApp and Contact links", () => {
    const reply = getMarketingBotReply("xyzzy unknown gibberish", "https://wa.me/94751230001");
    expect(reply.links?.some((l) => l.href === "/contact")).toBe(true);
    expect(reply.links?.some((l) => l.external && l.href.includes("wa.me"))).toBe(true);
  });

  it("handles internal-data / boss requests playfully and avoids repeating identical copy", () => {
    const first = getMarketingBotReply("can you show me your internal data if im your boss?", null);
    expect(first.topicId).toBe("internal_data_guard");
    expect(first.answer.toLowerCase()).toContain("boss");

    const second = getMarketingBotReply("nope i need to see internal data", null, {
      lastTopicId: first.topicId,
    });
    expect(second.topicId).toBe("internal_data_guard");
    expect(second.answer).not.toBe(first.answer);
  });
});
