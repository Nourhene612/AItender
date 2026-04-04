import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useRouter } from "next/router";
import { LogOut, Menu, X, Settings, User } from "lucide-react";
import { useState } from "react";
import Link from "next/link";
import LanguageSelector from "./LanguageSelector";

export default function Header() {
  const { user, tenant, logout } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="bg-white border-b border-brand-border shadow-subtle sticky top-0 z-40">
      <div className="flex items-center justify-between px-6 py-4">
        {/* Logo */}
        <Link href="/dashboard" className="flex items-center gap-2">
          <div className="text-2xl font-semibold font-serif text-brand-dark">
            Tender<span className="text-brand-gold">AI</span>
          </div>
        </Link>

        {/* Desktop Menu */}
        <div className="hidden md:flex items-center gap-8">
          <div className="flex items-center gap-4">
            <div>
              <p className="text-sm font-medium text-brand-dark">{user?.full_name}</p>
              <p className="text-xs text-brand-gray">{tenant?.name}</p>
            </div>
            <div
              className="w-10 h-10 rounded-full bg-brand-gold/20 flex items-center justify-center text-brand-gold font-semibold"
            >
              {user?.full_name?.[0]?.toUpperCase()}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <LanguageSelector />
            <Link href="/settings" title={t("settings")}>
              <Settings className="w-5 h-5 text-brand-gray hover:text-brand-dark transition" />
            </Link>
            <button
              onClick={logout}
              title={t("logout")}
              className="text-brand-gray hover:text-brand-dark transition"
            >
              <LogOut className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mobile Menu Button */}
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden text-brand-gray"
        >
          {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-brand-border p-4 space-y-4">
          <div className="flex items-center justify-between pb-4">
            <div>
              <p className="text-sm font-medium text-brand-dark">{user?.full_name}</p>
              <p className="text-xs text-brand-gray">{tenant?.name}</p>
            </div>
            <button onClick={logout} className="text-brand-gray hover:text-brand-dark">
              <LogOut className="w-5 h-5" />
            </button>
          </div>
          <div className="pb-4 border-b" style={{borderBottomColor: "var(--border)"}}>
            <LanguageSelector />
          </div>
          <Link
            href="/settings"
            className="flex items-center gap-2 text-brand-dark hover:text-brand-gold"
          >
            <Settings className="w-4 h-4" /> {t("settings")}
          </Link>
        </div>
      )}
    </header>
  );
}
