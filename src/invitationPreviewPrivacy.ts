export interface PrivatePreviewDocument extends EventTarget {
  readonly visibilityState: string;
}

/**
 * Hides sensitive invitation previews when the page leaves the foreground.
 * The initial hidden state is reflected by the component's state initializer;
 * callbacks only run for subsequent visibility transitions.
 */
export function bindPrivatePreviewPrivacy(
  windowTarget: EventTarget,
  documentTarget: PrivatePreviewDocument,
  onHide: () => void,
  onReveal: () => void,
): () => void {
  let hidden = documentTarget.visibilityState !== "visible";

  const hide = () => {
    if (hidden) return;
    hidden = true;
    onHide();
  };

  const reveal = () => {
    if (!hidden) return;
    hidden = false;
    onReveal();
  };

  const onVisibilityChange = () => {
    if (documentTarget.visibilityState === "visible") reveal();
    else hide();
  };

  const onPageShow = () => {
    if (documentTarget.visibilityState === "visible") reveal();
  };

  documentTarget.addEventListener("visibilitychange", onVisibilityChange);
  windowTarget.addEventListener("pagehide", hide);
  windowTarget.addEventListener("pageshow", onPageShow);

  return () => {
    documentTarget.removeEventListener("visibilitychange", onVisibilityChange);
    windowTarget.removeEventListener("pagehide", hide);
    windowTarget.removeEventListener("pageshow", onPageShow);
  };
}
