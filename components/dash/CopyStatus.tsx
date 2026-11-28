// Screen-reader announcement for copy buttons, plus a visible note when the browser blocks the clipboard.
export default function CopyStatus({ status, failed }: { status: string; failed: boolean }) {
  return (
    <>
      <p className="sr" aria-live="polite">{status}</p>
      {failed && <p className="err" role="alert">Copy was blocked by the browser. Select the text and copy it by hand.</p>}
    </>
  );
}
