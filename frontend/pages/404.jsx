import Link from 'next/link'
import { useRouter } from 'next/router'
import { useTranslation } from 'next-i18next'
import { serverSideTranslations } from 'next-i18next/serverSideTranslations'

export default function NotFound() {
  const router = useRouter()
  const { t } = useTranslation(['errors', 'common'])

  const handleDashboard = () => {
    router.push('/dashboard')
  }

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center px-4">
      <div className="max-w-md w-full text-center">
        {/* Status Code */}
        <div className="mb-12">
          <p className="text-8xl md:text-9xl font-bold bg-gradient-to-r from-slate-500 to-slate-700 bg-clip-text text-transparent">
            404
          </p>
        </div>

        {/* Content */}
        <h1 className="text-4xl md:text-5xl font-bold text-white mb-6">
          {t("errors:pages.not_found.title")}
        </h1>
        <p className="text-slate-400 text-lg mb-12 leading-relaxed">
          {t("errors:pages.not_found.description")}
        </p>

        {/* CTA Button */}
        <button
          onClick={handleDashboard}
          className="inline-block bg-blue-600 hover:bg-blue-700 text-white font-semibold py-4 px-10 rounded-lg transition-all duration-200 mb-6 transform hover:-translate-y-1 hover:shadow-lg"
        >
          {t("errors:pages.not_found.button")}
        </button>

        {/* Back Link */}
        <p className="text-slate-400">
          <Link href="/" className="text-blue-500 hover:text-blue-400 transition-colors font-semibold">
            {t("errors:pages.not_found.home_link")}
          </Link>
        </p>
      </div>
    </div>
  )
}

export const getStaticProps = async ({ locale }) => ({
  props: {
    ...(await serverSideTranslations(locale ?? 'fr', [
      'errors',
      'common',
    ])),
  },
});
