import { Html, Head, Main, NextScript } from 'next/document'

export default function Document({ locale = 'fr' }) {
  const dir = locale === 'ar' ? 'rtl' : 'ltr'
  const isArabic = locale === 'ar'

  return (
    <Html lang={locale} dir={dir}>
      <Head>
        {/* Fonts */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Sora:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&family=Plus+Jakarta+Sans:wght@300;400;500;600&family=JetBrains+Mono:wght@400;500&family=Noto+Sans+Arabic:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
        {/* Style for RTL text direction */}
        {isArabic && (
          <style>{`
            * {
              direction: rtl;
              text-align: right;
            }
            [dir="ltr"], 
            [dir="ltr"] * {
              direction: ltr;
              text-align: left;
            }
            /* Arabic font for RTL */
            html[lang="ar"],
            html[lang="ar"] body {
              font-family: 'Noto Sans Arabic', 'Plus Jakarta Sans', sans-serif;
            }
          `}</style>
        )}
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  )
}

Document.getInitialProps = async (ctx) => {
  const initialProps = await ctx.defaultGetInitialProps(ctx)
  const locale = ctx.locale || 'fr'
  
  return {
    ...initialProps,
    locale,
  }
}
