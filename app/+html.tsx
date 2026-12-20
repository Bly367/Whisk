import { ScrollViewStyleReset } from 'expo-router/html';
import type { ReactNode } from 'react';

import { WHISK_WEB_CSP } from '@/lib/extension/csp';

export default function Root({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta name="viewport" content="width=device-width, initial-scale=1, shrink-to-fit=no" />
        {}
        <meta httpEquiv="Content-Security-Policy" content={WHISK_WEB_CSP} />

        {}
        <ScrollViewStyleReset />

        {}
        <style dangerouslySetInnerHTML={{ __html: responsiveBackground }} />
        {}
      </head>
      <body>{children}</body>
    </html>
  );
}

const responsiveBackground = `
body {
  background-color: #F6E9DE;
}
@media (prefers-color-scheme: dark) {
  body {
    background-color: #1C1914;
  }
}`;
