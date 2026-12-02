// @ts-check
import { defineConfig } from 'astro/config';
import relativeUrls from './integrations/relative-urls.mjs';

// https://docs.astro.build/en/reference/configuration-reference/
export default defineConfig({
  site: 'https://studioma.es',
  integrations: [relativeUrls()],
  trailingSlash: 'never',
  build: {
    inlineStylesheets: 'auto',
  },
  image: {
    responsiveStyles: true,
  },
  devToolbar: {
    enabled: false,
  },
});
