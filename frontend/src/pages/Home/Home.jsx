import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import useScrollReveal from "../../hooks/useScrollReveal";
import "./Home.css";
import usePublicPortfolio from "../Portfolio/usePublicPortfolio";
import { categoryCover } from "../Portfolio/categoryCovers";
import { Link } from "react-router-dom";

const desktopImages = [
  "/assets/images/hero-desktop/hero-01.webp",
  "/assets/images/hero-desktop/hero-02.jpg",
  "/assets/images/hero-desktop/hero-03.jpg",
  "/assets/images/hero-desktop/hero-04.jpg",
  "/assets/images/hero-desktop/hero-05.jpg",
];

const selectedWorks = [
  { type: "editorial-artistic", label: "editorial" },
  { type: "portraits", label: "portrait" },
  { type: "publicity", label: "publicity" },
  { type: "events-bts", label: "bts" },
];

const mobileImages = [
  "/assets/images/hero-mobile/hero-01.jpg",
  "/assets/images/hero-mobile/hero-02.jpg",
  "/assets/images/hero-mobile/hero-03.jpg",
  "/assets/images/hero-mobile/hero-04.jpg",
  "/assets/images/hero-mobile/hero-05.jpg",
  "/assets/images/hero-mobile/hero-06.jpg",
  "/assets/images/hero-mobile/hero-07.jpg",
];

function Home() {
  const { t } = useTranslation();
  const root = useRef(null);
  useScrollReveal(root);
  const { photos, order, covers } = usePublicPortfolio();
  const works = order.length ? order.map(category => selectedWorks.find(work => work.type === category)) : selectedWorks;

  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [currentIndex, setCurrentIndex] = useState(0);

  const images = isMobile ? mobileImages : desktopImages;

  function nextSlide() {
    setCurrentIndex((prevIndex) => (prevIndex + 1) % images.length);
  }

  function prevSlide() {
    setCurrentIndex(
      (prevIndex) => (prevIndex - 1 + images.length) % images.length,
    );
  }

  function goToSlide(index) {
    setCurrentIndex(index);
  }

  useEffect(() => {
    let previousMobile = window.innerWidth <= 768;
    const handleResize = () => {
      const mobile = window.innerWidth <= 768;
      if (previousMobile !== mobile) {
        setIsMobile(mobile);
        setCurrentIndex(0);
        previousMobile = mobile;
      }
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  useEffect(() => {
    const intervalId = setInterval(() => {
      setCurrentIndex((prevIndex) => (prevIndex + 1) % images.length);
    }, 5000);

    return () => {
      clearInterval(intervalId);
    };
  }, [images.length]);

  return (
    <main className="home-page" ref={root}>
      <section className="hero" id="home">
        <img
          className="hero-image"
          src={images[currentIndex]}
          alt={t("hero.imageAlt", { number: currentIndex + 1 })}
        />

        <div className="hero-metadata">
          <span>{t("hero.location")}</span>
          <span className="hero-frame">
            {t("hero.frame")} {String(currentIndex + 1).padStart(2, "0")} / {String(images.length).padStart(2, "0")}
          </span>
        </div>

        <div className="hero-controls">
          <button
            className="hero-arrow prev"
            type="button"
            aria-label={t("hero.previous")}
            onClick={prevSlide}
          >
            ‹
          </button>

          <button
            className="hero-arrow next"
            type="button"
            aria-label={t("hero.next")}
            onClick={nextSlide}
          >
            ›
          </button>
        </div>

        <div className="hero-dots">
          {images.map((_, index) => (
            <button
              key={index}
              type="button"
              className={`hero-dot ${index === currentIndex ? "active" : ""}`}
              aria-label={t("hero.goToSlide", { number: index + 1 })}
              aria-current={index === currentIndex ? "true" : undefined}
              onClick={() => goToSlide(index)}
            />
          ))}
        </div>

        <div className="hero-overlay"></div>

        <div className="hero-content">
          <div className="script">{t("hero.script")}</div>

          <h1>{t("hero.title")}</h1>

          <div className="subtitle">{t("hero.subtitle")}</div>

        </div>

        <Link to="/packages" className="hero-cta">
          {t("hero.cta")} <span aria-hidden="true">↗</span>
        </Link>
      </section>
      <section className="home-introduction" aria-labelledby="home-about-title">
        <figure className="home-introduction-photo photo-hover" data-reveal>
          <img src="/assets/images/about/portrait-client.webp" alt={t("home.about.imageAlt")} loading="lazy" decoding="async" />
        </figure>
        <div className="home-introduction-copy" data-reveal style={{ "--reveal-delay": "80ms" }}>
          <p className="home-eyebrow">{t("home.about.label")}</p>
          <h2 id="home-about-title">{t("home.about.title")}</h2>
          <p className="home-body">{t("home.about.paragraph1")}</p>
          <p className="home-body">{t("home.about.paragraph2")}</p>
          <Link className="home-editorial-link" to="/about">
            {t("home.about.cta")} <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>

      <section className="home-selected" aria-labelledby="home-works-title">
        <header className="home-selected-header" data-reveal>
          <p className="home-eyebrow">{t("home.works.label")}</p>
          <h2 id="home-works-title">{t("home.works.title")}</h2>
        </header>
        <div className="home-works-list">
          {works.map((work, index) => {
            const cover = covers.find(photo => photo.category === work.type) ?? categoryCover(photos, work.type);
            return (
              <article className="home-work" key={work.type} aria-labelledby={`home-work-${work.type}`}>
                <figure className="home-work-photo" data-reveal>
                  <div className="photo-hover">
                    {cover
                      ? <img src={cover.src} srcSet={cover.srcSet} sizes="(max-width: 768px) 90vw, 55vw"
                          alt={cover.altText?.trim() || t(`packages.${work.label}.alt`)} loading="lazy" decoding="async" />
                      : <div className="home-cover-placeholder" aria-hidden="true" />}
                  </div>
                  <figcaption>
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <span>{t(`portfolio.${work.type}.subtitle`)}</span>
                  </figcaption>
                </figure>
                <div className="home-work-copy" data-reveal style={{ "--reveal-delay": "80ms" }}>
                  <p className="home-eyebrow">{t("home.works.category")}</p>
                  <h3 id={`home-work-${work.type}`}>{t(`packages.${work.label}.title`)}</h3>
                  <p className="home-body">{t(`portfolio.${work.type}.text`)}</p>
                  <Link className="home-editorial-link" to={`/portfolio/${work.type}`}>
                    {t("home.works.view")} <span className="home-sr-only">— {t(`packages.${work.label}.title`)}</span><span aria-hidden="true">↗</span>
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
        <div className="home-portfolio-cta" data-reveal>
          <Link className="home-editorial-link" to="/packages">
            {t("home.works.cta")} <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>

      <section className="home-contact" aria-labelledby="home-contact-title">
        <div data-reveal>
          <p className="home-eyebrow">{t("nav.contact")}</p>
          <h2 id="home-contact-title">{t("home.contact.title")}</h2>
          <p className="home-body">{t("home.contact.text")}</p>
          <Link className="home-editorial-link" to="/contact">
            {t("home.contact.cta")} <span aria-hidden="true">↗</span>
          </Link>
        </div>
      </section>
    </main>
  );
}

export default Home;
