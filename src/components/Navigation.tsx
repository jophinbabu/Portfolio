"use client";

import { Menu, Moon, Sun, X } from "lucide-react";
import { useState } from "react";

const LINKS = [
  ["#work", "Work"],
  ["#about", "About"],
  ["#experience", "Experience"],
];

export default function Navigation() {
  const [open, setOpen] = useState(false);

  // Every visit starts in light mode, so the choice is not saved.
  const toggleTheme = () => {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  };

  return (
    <header className="site-header" onKeyDown={(e) => e.key === "Escape" && setOpen(false)}>
      <div className="wrap site-header-row">
        <a href="#main" className="brand" aria-label="Jophin Babu, home" onClick={() => setOpen(false)}>jb<span className="accent-dot">.</span></a>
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
          <a className="pill pill-dark pill-small" href="#contact">Let&apos;s talk <span aria-hidden>↗</span></a>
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
