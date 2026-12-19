(function () {
  var isInIframe = window.self !== window.top;
  var HEX_RE = /^#[0-9a-fA-F]{6}$/;
  var PRESETS = {
    a: { p400: "#fb923c", p500: "#f97316", p600: "#ef4444", p700: "#dc2626" },
    b: { p400: "#60a5fa", p500: "#3b82f6", p600: "#6366f1", p700: "#4f46e5" },
    c: { p400: "#4ade80", p500: "#22c55e", p600: "#14b8a6", p700: "#0d9488" },
    d: { p400: "#c084fc", p500: "#a855f7", p600: "#ec4899", p700: "#db2777" }
  };

  function applyThemeToDOM(theme) {
    document.documentElement.classList.remove("light", "dark");
    document.documentElement.classList.add(theme);
    document.documentElement.setAttribute("data-theme", theme);
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", theme === "dark" ? "#020617" : "#f8fafc");
    }
  }

  function applyCachedAppearance(raw) {
    if (!raw || typeof raw !== "object") return;
    var root = document.documentElement;
    var paletteId = typeof raw.paletteId === "string" && ["a", "b", "c", "d", "custom"].indexOf(raw.paletteId) !== -1
      ? raw.paletteId
      : "a";
    root.setAttribute("data-palette", paletteId);

    var colors = PRESETS[paletteId] || PRESETS.a;
    if (paletteId === "custom" && raw.customColors && typeof raw.customColors === "object") {
      colors = {
        p400: HEX_RE.test(raw.customColors.primary400 || "") ? raw.customColors.primary400 : PRESETS.a.p400,
        p500: HEX_RE.test(raw.customColors.primary500 || "") ? raw.customColors.primary500 : PRESETS.a.p500,
        p600: HEX_RE.test(raw.customColors.primary600 || "") ? raw.customColors.primary600 : PRESETS.a.p600,
        p700: HEX_RE.test(raw.customColors.primary700 || "") ? raw.customColors.primary700 : PRESETS.a.p700
      };
    }

    root.style.setProperty("--primary-400", colors.p400);
    root.style.setProperty("--primary-500", colors.p500);
    root.style.setProperty("--primary-600", colors.p600);
    root.style.setProperty("--primary-700", colors.p700);
    root.style.setProperty("--primary-gradient", "linear-gradient(135deg, " + colors.p500 + " 0%, " + colors.p600 + " 100%)");

    if (["compact", "balanced", "rounded"].indexOf(raw.borderRadius) !== -1) {
      root.setAttribute("data-radius", raw.borderRadius);
    }
    if (["glass", "solid", "outlined"].indexOf(raw.surfaceStyle) !== -1) {
      root.setAttribute("data-surface", raw.surfaceStyle);
    }
    if (["subtle", "vivid", "hidden"].indexOf(raw.gridPattern) !== -1) {
      root.setAttribute("data-grid", raw.gridPattern);
    }
    if (["sans", "tech"].indexOf(raw.headingStyle) !== -1) {
      root.setAttribute("data-heading-style", raw.headingStyle);
    }
    if (["compact", "normal", "comfortable"].indexOf(raw.fontScale) !== -1) {
      root.setAttribute("data-font-scale", raw.fontScale);
    }
    if (typeof raw.cursorBlink === "boolean") {
      root.setAttribute("data-cursor-blink", String(raw.cursorBlink));
    }
  }

  var initialTheme = "dark";
  try {
    var cachedAppearanceRaw = window.localStorage.getItem("foschidesk_site_appearance");
    var parsedAppearance = null;
    if (cachedAppearanceRaw) {
      parsedAppearance = JSON.parse(cachedAppearanceRaw);
      applyCachedAppearance(parsedAppearance);
      if (parsedAppearance && (parsedAppearance.defaultTheme === "light" || parsedAppearance.defaultTheme === "dark")) {
        initialTheme = parsedAppearance.defaultTheme;
      }
    }

    var saved = window.localStorage.getItem("foschidesk_theme");
    if (saved === "light" || saved === "dark") {
      initialTheme = saved;
    }
  } catch (e) {
    /* Ignore storage access errors */
  }

  applyThemeToDOM(initialTheme);

  if (isInIframe) {
    window.addEventListener("message", function (event) {
      if (event.source !== window.parent) return;
      if (event.data && typeof event.data.theme === "string") {
        var theme = event.data.theme;
        if (theme === "light" || theme === "dark") {
          applyThemeToDOM(theme);
        }
      }
    });
  }
})();
