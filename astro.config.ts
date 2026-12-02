
import {
  defineConfig,
  envField,
  fontProviders,
  svgoOptimizer,
} from "astro/config";
import tailwindcss from "@tailwindcss/vite";
import mdx from "@astrojs/mdx";
import sitemap from "@astrojs/sitemap";
import { unified } from "@astrojs/markdown-remark";
import remarkToc from "remark-toc";
import remarkCollapse from "remark-collapse";
import rehypeCallouts from "rehype-callouts";
import {
  transformerNotationDiff,
  transformerNotationHighlight,
  transformerNotationWordHighlight,
} from "@shikijs/transformers";
import { transformerFileName } from "./src/utils/transformers/fileName";
import config from "./astro-paper.config";

// ONOCRA — Central German translation registry.
import { hasGermanTranslation } from "./src/data/translatedRoutes";

// ONOCRA SEO sitemap exclusions.
// These exclusions do not remove pages from the website.
const sitemapExcludedPaths = [
  "/404/",
  "/search/",
  "/archives/",
  "/tags/",
  "/posts/",
  "/internet/article-preview/",
];

export default defineConfig({
  site: config.site.url,

  integrations: [
    mdx(),

    sitemap({
      filter: page => {
        const pathname = new URL(page).pathname;

        // ONOCRA multilingual SEO:
        // Exclude German fallback pages that do not yet
        // contain verified German translations.
        const isGermanRoute =
          /^\/de(?:\/|$)/.test(pathname);

        if (
          isGermanRoute &&
          !hasGermanTranslation(pathname)
        ) {
          return false;
        }

        // Apply the same SEO rules to English and German.
        const localizedPath =
          pathname.replace(/^\/de(?=\/|$)/, "") || "/";

        // Normalize trailing slashes.
        const normalizedPath =
          localizedPath.replace(/\/+$/, "") + "/";

        // Exclude utility, preview and legacy template pages.
        return !sitemapExcludedPaths.some(
          excluded =>
            normalizedPath === excluded ||
            normalizedPath.startsWith(excluded)
        );
      },
    }),
  ],

  // ONOCRA site-wide language routing.
  // English remains the unprefixed default route.
  // German uses /de/... .
  // Until a German page exists, Astro rewrites the matching
  // English page at the German URL instead of returning a 404.
  i18n: {
    locales: ["en", "de"],
    defaultLocale: "en",
    routing: {
      prefixDefaultLocale: false,
      fallbackType: "rewrite",
    },
    fallback: {
      de: "en",
    },
  },

  markdown: {
    processor: unified({
      remarkPlugins: [
        remarkToc,
        [remarkCollapse, { test: "Table of contents" }],
      ],
      rehypePlugins: [rehypeCallouts],
    }),
    shikiConfig: {
      themes: { light: "min-light", dark: "night-owl" },
      defaultColor: false,
      wrap: false,
      transformers: [
        transformerFileName({ style: "v2", hideDot: false }),
        transformerNotationHighlight(),
        transformerNotationWordHighlight(),
        transformerNotationDiff({ matchAlgorithm: "v3" }),
      ],
    },
  },

  vite: {
    plugins: [tailwindcss()],
  },

  fonts: [
    {
      name: "Manrope",
      cssVariable: "--font-manrope",
      provider: fontProviders.google(),
      fallbacks: ["Arial", "sans-serif"],
      weights: [400, 500, 600, 700, 800],
      styles: ["normal"],
      formats: ["woff", "woff2"],
    },
  ],

  env: {
    schema: {
      PUBLIC_GOOGLE_SITE_VERIFICATION: envField.string({
        access: "public",
        context: "client",
        optional: true,
      }),
    },
  },

  experimental: {
    svgOptimizer: svgoOptimizer(),
  },
});
