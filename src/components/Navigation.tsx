"use client";

import { Moon, Sun } from "lucide-react";
import { portfolioAssets } from "@/lib/portfolioAssets";

export default function Navigation() {
  const toggleTheme = () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try {
      localStorage.setItem("portfolio-theme", next);
    } catch {
      // Storage can be blocked; the theme still changes for this visit.
    }
  };

  return (
    <header className="site-header">
      <div className="wrap site-header-row">
        <a href="#main" className="brand">Jophin Babu</a>
        <nav aria-label="Main" className="site-nav">
          <a href="#work">Work</a>
          <a href="#experience">Experience</a>
          <a href="#contact">Contact</a>
          <a className="nav-resume" href={portfolioAssets.resume} target="_blank" rel="noopener noreferrer">
            Resume
          </a>
          <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label="Switch between light and dark theme">
            <Moon className="icon-moon" size={18} aria-hidden />
            <Sun className="icon-sun" size={18} aria-hidden />
          </button>
        </nav>
      </div>
    </header>
  );
}
