export default function Marquee({ text }: { text: string }) {
  return (
    <div className="marquee">
      <span className="sr-only">{text}</span>
      <div aria-hidden="true">
        {[0, 1].map((half) => (
          <span key={half}>{`${text} ◆ `.repeat(4)}</span>
        ))}
      </div>
    </div>
  );
}