const steps = [
  ["Create your account", "Register with an email you check often. Contest messages go there."],
  ["Read the rules", "Check the topic, eligibility and deadline on this page before you shoot."],
  ["Make your film", "Plan one clear idea. Write a short script, shoot, then edit."],
  ["Submit early", "Upload your video or share a Google Drive link from the student area."],
];

const checklist = [
  "Sound is clear and music does not cover voices",
  "You have permission from people who appear on screen",
  "Music, images and clips are yours or licensed for use",
  "Drive link opens for people other than you",
  "You watched the final export from start to end",
];

export default function StudentGuide() {
  return (
    <div className="guide" id="guide">
      <section>
        <h2>How to enter</h2>
        <ol className="cards">
          {steps.map(([title, body]) => (
            <li key={title}><h3>{title}</h3><p>{body}</p></li>
          ))}
        </ol>
      </section>
      <section>
        <h2>Before you submit</h2>
        {checklist.map((item) => (
          <label key={item}><input type="checkbox" /> {item}</label>
        ))}
        <a className="cta" href="/register">Start your entry</a>
      </section>
    </div>
  );
}