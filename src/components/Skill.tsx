import {
  siReact, siNextdotjs, siTypescript, siJavascript, siHtml5, siCss, siNodedotjs, siPython, siFastapi,
  siDjango, siMongodb, siDocker, siGithubactions, siPytest, siFigma, siGit, siClaude, siSocketdotio,
} from "simple-icons";

const ICONS: Record<string, { path: string }> = {
  "React": siReact, "React Native": siReact, "Next.js": siNextdotjs, "TypeScript": siTypescript,
  "JavaScript": siJavascript, "HTML": siHtml5, "CSS": siCss, "Node.js": siNodedotjs, "Python": siPython,
  "FastAPI": siFastapi, "Django": siDjango, "MongoDB": siMongodb, "Docker": siDocker,
  "GitHub Actions": siGithubactions, "pytest": siPytest, "Figma": siFigma, "Git": siGit,
  "Claude Code": siClaude, "WebSockets": siSocketdotio,
};

export default function Skill({ name }: { name: string }) {
  const icon = ICONS[name];
  return (
    <li className="skill">
      {icon && (
        <svg viewBox="0 0 24 24" aria-hidden focusable="false"><path d={icon.path} /></svg>
      )}
      {name}
    </li>
  );
}
