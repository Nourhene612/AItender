import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect } from "react";
import { appWithTranslation } from "next-i18next";
import { AuthProvider } from "../context/AuthContext";
import { LanguageProvider } from "../context/LanguageContext";
import { Toaster } from "react-hot-toast";
import "../styles/globals.css";

function App({ Component, pageProps }) {
  const router = useRouter();
  const locale = router.locale || 'fr';

  // ── Appliquer la direction RTL au changement de locale ──────────────────
  useEffect(() => {
    const dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.dir = dir;
    document.documentElement.lang = locale;
  }, [locale]);

  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <LanguageProvider>
        <AuthProvider>
          <Component {...pageProps} />
          <Toaster position="bottom-right" />
        </AuthProvider>
      </LanguageProvider>
    </>
  );
}

export default appWithTranslation(App);
