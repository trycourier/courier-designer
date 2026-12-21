import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WhatsappAuthenticationLayout } from "./WhatsappAuthentication";

describe("WhatsappAuthenticationLayout", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("draws WhatsApp's message for the defaults: security sentence on, no expiry", () => {
    render(<WhatsappAuthenticationLayout settings={{}} />);
    const message = screen.getByTestId("whatsapp-authentication-message");

    expect(message.textContent).toContain("data.code is your verification code.");
    expect(message.querySelector(".courier-variable-chip")?.textContent).toBe("data.code");
    expect(message.textContent).toContain("For your security, do not share this code.");
    expect(message.textContent).not.toContain("Expires in");
    expect(message.textContent).toContain("Copy code");
  });

  it("draws the expiry footer and leaves out a turned-off security sentence", () => {
    render(
      <WhatsappAuthenticationLayout
        settings={{ securityRecommendation: false, codeExpirationMinutes: 1 }}
      />
    );
    const message = screen.getByTestId("whatsapp-authentication-message");

    expect(message.textContent).not.toContain("For your security");
    expect(message.textContent).toContain("Expires in 1 minute.");
  });

  it("turns the expiry on at 10 minutes, saves a value a second after typing stops, and never one out of range", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const { rerender } = render(<WhatsappAuthenticationLayout settings={{}} onChange={onChange} />);

    fireEvent.click(screen.getByRole("switch", { name: "Code expiry footer" }));
    expect(onChange).toHaveBeenLastCalledWith({ codeExpirationMinutes: 10 });

    rerender(
      <WhatsappAuthenticationLayout settings={{ codeExpirationMinutes: 10 }} onChange={onChange} />
    );
    onChange.mockClear();
    const input = screen.getByLabelText("Code expiry in minutes");

    fireEvent.change(input, { target: { value: "91" } });
    expect(screen.getByText("A whole number from 1 to 90.")).toBeTruthy();
    act(() => vi.advanceTimersByTime(1000));
    expect(onChange).not.toHaveBeenCalled();
    expect(input).toHaveValue(91);

    fireEvent.change(input, { target: { value: "9" } });
    fireEvent.change(input, { target: { value: "90" } });
    act(() => vi.advanceTimersByTime(999));
    expect(onChange).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith({ codeExpirationMinutes: 90 });
  });

  it("saves a valid value at once when the field loses focus, and only once", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    render(
      <WhatsappAuthenticationLayout settings={{ codeExpirationMinutes: 10 }} onChange={onChange} />
    );
    const input = screen.getByLabelText("Code expiry in minutes");

    fireEvent.change(input, { target: { value: "45" } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith({ codeExpirationMinutes: 45 });

    act(() => vi.advanceTimersByTime(1000));
    expect(onChange).toHaveBeenCalledTimes(1);

    fireEvent.change(input, { target: { value: "999" } });
    fireEvent.blur(input);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("saves a pending value when the field goes away before the second is up", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const { unmount } = render(
      <WhatsappAuthenticationLayout settings={{ codeExpirationMinutes: 10 }} onChange={onChange} />
    );

    fireEvent.change(screen.getByLabelText("Code expiry in minutes"), {
      target: { value: "45" },
    });
    unmount();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith({ codeExpirationMinutes: 45 });

    act(() => vi.advanceTimersByTime(1000));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("saves nothing on unmount when nothing is pending", () => {
    const onChange = vi.fn();
    const { unmount } = render(
      <WhatsappAuthenticationLayout settings={{ codeExpirationMinutes: 10 }} onChange={onChange} />
    );

    fireEvent.change(screen.getByLabelText("Code expiry in minutes"), {
      target: { value: "999" },
    });
    unmount();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("doesn't restart the wait when the parent re-renders", () => {
    vi.useFakeTimers();
    const onChange = vi.fn();
    const { rerender } = render(
      <WhatsappAuthenticationLayout settings={{ codeExpirationMinutes: 10 }} onChange={onChange} />
    );

    fireEvent.change(screen.getByLabelText("Code expiry in minutes"), {
      target: { value: "20" },
    });
    act(() => vi.advanceTimersByTime(600));
    rerender(
      <WhatsappAuthenticationLayout
        settings={{ codeExpirationMinutes: 10 }}
        onChange={(next) => onChange(next)}
      />
    );
    act(() => vi.advanceTimersByTime(400));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith({ codeExpirationMinutes: 20 });
  });

  it("removes the lifetime when turned off", () => {
    const onChange = vi.fn();
    render(
      <WhatsappAuthenticationLayout
        settings={{ securityRecommendation: true, messageSendTtlSeconds: 60 }}
        onChange={onChange}
      />
    );

    fireEvent.click(screen.getByRole("switch", { name: "Message lifetime" }));
    expect(onChange).toHaveBeenLastCalledWith({ securityRecommendation: true });
  });

  it("shows no options while read-only", () => {
    render(<WhatsappAuthenticationLayout settings={{}} readOnly />);

    expect(screen.queryByRole("switch")).toBeNull();
    expect(screen.getByTestId("whatsapp-authentication-message")).toBeTruthy();
  });
});
