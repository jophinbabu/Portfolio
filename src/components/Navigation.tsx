"use client";

import { Menu, Moon, Sun, X } from "lucide-react";
import { useState } from "react";
import { portfolioAssets } from "@/lib/portfolioAssets";

const LINKS = [
  ["#work", "Work"],
  ["#experience", "Experience"],
  ["#contact", "Contact"],
];

export default function Navigation() {
  const [open, setOpen] = useState(false);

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
    <header className="site-header" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <div className="wrap site-header-row">
        <a href="#main" className="brand" onClick={() => setOpen(false)}>Jophin Babu</a>
        <nav id="site-nav" aria-label="Main" className="site-nav" data-open={open}>
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>
          ))}
        </nav>
        <div className="header-actions">
          <button type="button" className="icon-button" onClick={toggleTheme} aria-label="Switch between light and dark theme">
            <Moon className="icon-moon" size={18} aria-hidden />
            <Sun className="icon-sun" size={18} aria-hidden />
          </button>
          <a className="button button-primary button-small" href={portfolioAssets.resume} target="_blank" rel="noopener noreferrer">
            Resume
          </a>
          <button
            type="button"
            className="icon-button menu-button"
            aria-expanded={open}
            aria-controls="site-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
          </button>
        </div>
      </div>
    </header>
  );
}
