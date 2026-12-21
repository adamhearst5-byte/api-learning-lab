export function checkPublicPage(html: string) {
  // Refuse to package a private tutor or provider credential into the public edition.
  const head = html.split('</head>')[0]!;
  if (
    !head.includes("connect-src 'none'") ||
    head.includes('lab-tutor') ||
    /api\.anthropic\.com|ANTHROPIC_API_KEY|sk-ant-[A-Za-z0-9_-]{12,}/.test(html)
  )
    throw Error('Unsafe public tutor configuration');
}
