import { describe, expect, it, vi } from "vitest";
import { bindPrivatePreviewPrivacy } from "./invitationPreviewPrivacy";

class FakeDocument extends EventTarget {
  visibilityState = "visible";
}

describe("private invitation preview visibility", () => {
  it("hides on background and reveals when the document becomes visible", () => {
    const windowTarget = new EventTarget();
    const documentTarget = new FakeDocument();
    const onHide = vi.fn();
    const onReveal = vi.fn();
    const cleanup = bindPrivatePreviewPrivacy(windowTarget, documentTarget, onHide, onReveal);

    documentTarget.visibilityState = "hidden";
    documentTarget.dispatchEvent(new Event("visibilitychange"));
    expect(onHide).toHaveBeenCalledOnce();
    expect(onReveal).not.toHaveBeenCalled();

    documentTarget.visibilityState = "visible";
    documentTarget.dispatchEvent(new Event("visibilitychange"));
    expect(onReveal).toHaveBeenCalledOnce();
    cleanup();
  });

  it("hides on pagehide even when visibilitychange was not delivered", () => {
    const windowTarget = new EventTarget();
    const documentTarget = new FakeDocument();
    const onHide = vi.fn();
    const onReveal = vi.fn();
    const cleanup = bindPrivatePreviewPrivacy(windowTarget, documentTarget, onHide, onReveal);

    windowTarget.dispatchEvent(new Event("pagehide"));
    expect(onHide).toHaveBeenCalledOnce();

    windowTarget.dispatchEvent(new Event("pageshow"));
    expect(onReveal).toHaveBeenCalledOnce();
    cleanup();
  });

  it("does not repeat callbacks for duplicate background lifecycle events", () => {
    const windowTarget = new EventTarget();
    const documentTarget = new FakeDocument();
    const onHide = vi.fn();
    const onReveal = vi.fn();
    const cleanup = bindPrivatePreviewPrivacy(windowTarget, documentTarget, onHide, onReveal);

    documentTarget.visibilityState = "hidden";
    documentTarget.dispatchEvent(new Event("visibilitychange"));
    windowTarget.dispatchEvent(new Event("pagehide"));
    expect(onHide).toHaveBeenCalledOnce();

    documentTarget.visibilityState = "visible";
    documentTarget.dispatchEvent(new Event("visibilitychange"));
    windowTarget.dispatchEvent(new Event("pageshow"));
    expect(onReveal).toHaveBeenCalledOnce();
    cleanup();
  });

  it("starts hidden without exposing a preview when mounted in the background", () => {
    const windowTarget = new EventTarget();
    const documentTarget = new FakeDocument();
    documentTarget.visibilityState = "hidden";
    const onHide = vi.fn();
    const onReveal = vi.fn();
    const cleanup = bindPrivatePreviewPrivacy(windowTarget, documentTarget, onHide, onReveal);

    expect(onHide).not.toHaveBeenCalled();
    documentTarget.visibilityState = "visible";
    windowTarget.dispatchEvent(new Event("pageshow"));
    expect(onReveal).toHaveBeenCalledOnce();
    cleanup();
  });


  it("clears a private preview on pagehide and requests a fresh preview on return", () => {
    const windowTarget = new EventTarget();
    const documentTarget = new FakeDocument();
    let preview: string | null = "private scene contents";
    let refreshCount = 0;
    const cleanup = bindPrivatePreviewPrivacy(
      windowTarget,
      documentTarget,
      () => { preview = null; },
      () => { refreshCount += 1; },
    );

    windowTarget.dispatchEvent(new Event("pagehide"));
    expect(preview).toBeNull();
    expect(refreshCount).toBe(0);

    windowTarget.dispatchEvent(new Event("pageshow"));
    expect(refreshCount).toBe(1);
    cleanup();
  });

  it("removes lifecycle listeners on cleanup", () => {
    const windowTarget = new EventTarget();
    const documentTarget = new FakeDocument();
    const onHide = vi.fn();
    const onReveal = vi.fn();
    const cleanup = bindPrivatePreviewPrivacy(windowTarget, documentTarget, onHide, onReveal);

    cleanup();
    documentTarget.visibilityState = "hidden";
    documentTarget.dispatchEvent(new Event("visibilitychange"));
    windowTarget.dispatchEvent(new Event("pagehide"));
    expect(onHide).not.toHaveBeenCalled();
    expect(onReveal).not.toHaveBeenCalled();
  });
});
