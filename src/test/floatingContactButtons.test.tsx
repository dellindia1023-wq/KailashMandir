import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import FloatingContactButtons from "@/components/FloatingContactButtons";

describe("FloatingContactButtons", () => {
  it("does not render a direct tel: call button and preserves WhatsApp and Instagram", () => {
    const { container } = render(<FloatingContactButtons />);

    const telLinks = container.querySelectorAll('a[href^="tel:"]');
    expect(telLinks).toHaveLength(0);
    expect(screen.queryByLabelText(/call temple helpline/i)).toBeNull();

    expect(screen.getByLabelText("Contact on WhatsApp")).toBeTruthy();
    expect(screen.getByLabelText("Open Instagram")).toBeTruthy();
  });
});

