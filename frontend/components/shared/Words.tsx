// Text that resolves out of a blur one word at a time. Must sit inside
// <Reveal group>, which starts it. Spaces stay as real text between the
// spans, so wrapping, copying and screen readers all behave normally.
export function Words({ text, start = 0 }: { text: string; start?: number }) {
  return text.split(" ").map((word, i) => (
    <span key={i}>
      {i > 0 && " "}
      <span className="reveal-word" style={{ "--i": start + i } as React.CSSProperties}>
        {word}
      </span>
    </span>
  ));
}
