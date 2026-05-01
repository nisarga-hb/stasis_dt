/* ============================================
   STASIS DARK THEME - Content Script
   Injects dark-theme.css and handles dynamic
   content loading (Next.js client-side nav)
   ============================================ */

(function () {
    "use strict";

    // URL patterns for pages that already have their own dark theme
    const DARK_THEME_PAGES = [
        /^\/starter-projects(?!$)\/[^\/]+(\/[^\/]+)*$/, // e.g., /starter-projects/pathfinder/...
    ];

    // Check if current page already has a dark theme (skip heavy overrides)
    function isDarkThemePage() {
        const path = window.location.pathname;
        return DARK_THEME_PAGES.some((pattern) => pattern.test(path));
    }

    // Wait for the DOM to be ready
    function waitForDOM(callback) {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", callback);
        } else {
            callback();
        }
    }

    // Inject the CSS
    function injectDarkTheme() {
        // Avoid duplicate styles when manifest already injects main_css.css
        if (document.getElementById("stasis-dark-theme-stylesheet")) {
            return;
        }

        const existingThemeLink = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some(
            (node) => typeof node.href === "string" && node.href.includes("/main_css.css"),
        );
        if (existingThemeLink) {
            return;
        }

        const link = document.createElement("link");
        link.id = "stasis-dark-theme-stylesheet";
        link.rel = "stylesheet";
        link.type = "text/css";
        link.href = chrome.runtime.getURL("main_css.css");
        (document.head || document.documentElement).appendChild(link);
    }

    // Apply minimal dark mode class for already-dark pages
    function applyMinimalDarkMode() {
        document.documentElement.setAttribute("data-stasis-dark-theme", "minimal");
    }

    // Apply full dark mode class for light pages
    function applyFullDarkMode() {
        document.documentElement.setAttribute("data-stasis-dark-theme", "full");
    }

    // Handle Next.js client-side navigation (page change without reload)
    function observePageChanges() {
        let lastPath = window.location.pathname;

        // Observe the Next.js app container for changes
        const observer = new MutationObserver(() => {
            const currentPath = window.location.pathname;
            if (currentPath !== lastPath) {
                lastPath = currentPath;
                handlePageChange(currentPath);
            }
        });

        // Observe the #__next container
        const nextContainer = document.getElementById("__next");
        if (nextContainer) {
            observer.observe(nextContainer, {
                childList: true,
                subtree: true,
                attributes: true,
            });
        }

        // Also listen for Next.js route change events if available
        if (
            window.next &&
            window.next.router &&
            window.next.router.events &&
            typeof window.next.router.events.on === "function"
        ) {
            window.next.router.events.on("routeChangeComplete", (url) => {
                handlePageChange(new URL(url, window.location.origin).pathname);
            });
        }

        // Fallback: observe the entire body for large DOM changes
        const bodyObserver = new MutationObserver(() => {
            const currentPath = window.location.pathname;
            if (currentPath !== lastPath) {
                lastPath = currentPath;
                handlePageChange(currentPath);
            }
        });

        bodyObserver.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
        });
    }

    // Handle page change
    function handlePageChange(path) {
        const isDark = DARK_THEME_PAGES.some((pattern) => pattern.test(path));

        if (isDark) {
            applyMinimalDarkMode();
        } else {
            applyFullDarkMode();
        }

        // Re-inject CSS in case of dynamic content load
        injectDarkTheme();
    }

    // Initialize
    waitForDOM(() => {
        // Remove any existing dark theme markers
        document.documentElement.removeAttribute("data-stasis-dark-theme");

        const isDark = isDarkThemePage();

        if (isDark) {
            applyMinimalDarkMode();
        } else {
            applyFullDarkMode();
        }

        injectDarkTheme();
        observePageChanges();

        console.log("[Stasis Dark Theme] Extension loaded on", window.location.pathname);
    });
})();