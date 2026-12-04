import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import "./Footer.css";
import { whatsappUrl } from "../../data/contact";

function Footer() {
  const { t } = useTranslation();
  const currentYear = new Date().getFullYear();

  return (
    <footer className="site-footer">
      <div className="footer-editorial">
        <div className="footer-main">
          <div className="footer-identity">
            <Link className="footer-brand" to="/" aria-label={t("ui.homeLabel")}>
              <img src="/assets/images/ui/logo-black.png" alt="" />
              <span>Marina Rodrigues</span>
            </Link>
            <p className="footer-description">{t("footer.description")}</p>
          </div>
          <div className="footer-contact">
            <div className="footer-socials">
              <a href={whatsappUrl(t("gallery.whatsapp.message"))} aria-label="WhatsApp" target="_blank" rel="noopener noreferrer">
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                  <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.6-6.1c-.3-.2-1.5-.8-1.7-.8-.2-.1-.4-.2-.6.1l-.8 1c-.1.2-.3.2-.6.1-1.5-.7-2.5-1.5-3.5-3.1-.3-.5.3-.5.8-1.5.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.5-.6-.5H8c-.2 0-.4.1-.6.3-.3.3-.9.9-.9 2.1 0 1.3.9 2.5 1.1 2.7.1.2 1.8 2.8 4.5 3.9 1.7.7 2.4.8 3.3.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2l-.6-.4Z"/>
                </svg>
              </a>
              <a href="https://www.instagram.com/mrodriiphoto/" aria-label="Instagram" target="_blank" rel="noopener noreferrer">
                <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.4" cy="6.7" r="1" fill="currentColor" stroke="none" />
                </svg>
              </a>
            </div>
            <p>{t("about.editorial.location")}</p>
          </div>
        </div>
        <div className="footer-bottom">
          <p className="footer-copy">© {currentYear} Marina Rodrigues. All rights reserved.</p>
          <a className="footer-credit" href="https://lorenaferreira.dev" target="_blank" rel="noopener noreferrer">Website designed &amp; developed by Lorena Ferreira</a>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
