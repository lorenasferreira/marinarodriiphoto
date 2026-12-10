import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { publishedProjects, projectContent, projectSections } from "../../data/personalProjects";
import PhotoZoom from "../../components/PhotoZoom/PhotoZoom";
import useScrollReveal from "../../hooks/useScrollReveal";
import { galleryLayout } from "../../data/galleryLayout";
import "../../styles/gallery.css";
import "./PersonalProjects.css";

function Photograph({ image, language, sizes, ...props }) {
  const srcSet = sizes && image.small && image.smallWidth < image.width
    ? `${image.small} ${image.smallWidth}w, ${image.src} ${image.width}w`
    : undefined;
  return <img src={image.src} srcSet={srcSet} sizes={srcSet ? sizes : undefined}
    width={image.width} height={image.height}
    alt={image.translations?.[language]?.alt || image.alt} decoding="async" {...props} />;
}

function ProjectCover({ image, language, ...props }) {
  const { t } = useTranslation();
  return image
    ? <Photograph image={image} language={language} {...props} />
    : <div className="project-cover-placeholder">{t("projects.coverPlaceholder")}</div>;
}

function ProjectLightbox({ images, initialIndex, onClose, returnFocus }) {
  const { t, i18n } = useTranslation();
  const [index, setIndex] = useState(initialIndex);
  const dialog = useRef(null);
  const image = images[index];
  const move = step => setIndex(value => (value + step + images.length) % images.length);
  useEffect(() => {
    const trigger = returnFocus;
    const overflow = document.body.style.overflow;
    const node = dialog.current;
    document.body.style.overflow = "hidden";
    node.showModal();
    return () => { node.close(); document.body.style.overflow = overflow; trigger?.focus({ preventScroll: true }); };
  }, [returnFocus]);
  return createPortal(<dialog className="project-lightbox" ref={dialog} aria-label={t("gallery.viewer")} onCancel={event => { event.preventDefault(); onClose(); }} onKeyDown={event => {
    if (event.key === "Escape") { event.preventDefault(); onClose(); }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
      if (event.target.closest(".photo-viewer")) {
        dialog.current.querySelector(".project-controls button").focus({ preventScroll: true });
      }
    }
    if (event.key === "Tab") {
      const buttons = [...dialog.current.querySelectorAll("button")];
      if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons.at(-1).focus(); }
      else if (!event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0].focus(); }
    }
  }}>
    <button className="project-close" onClick={onClose} aria-label={t("gallery.close")} autoFocus>×</button>
    <PhotoZoom key={image.src} image={image} alt={image.translations?.[i18n.resolvedLanguage]?.alt || image.alt} />
    <div className="project-controls">
      <button onClick={() => move(-1)} aria-label={t("gallery.previous")}>←</button>
      <span aria-live="polite" aria-atomic="true">{t("gallery.position", { current: index + 1, total: images.length })}</span>
      <button onClick={() => move(1)} aria-label={t("gallery.next")}>→</button>
    </div>
  </dialog>, document.body);
}

export function UnavailableProject({ basePath = "/personal-projects" }) {
  const { t } = useTranslation();
  return <main id="top" className="projects-page projects-unavailable"><h1>{t("projects.unavailable")}</h1><Link className="project-link" to={basePath}>{t("projects.back")} <span aria-hidden="true">↗</span></Link></main>;
}

export function ProjectList({ projects, basePath, headingLevel = "h2" }) {
  const { t, i18n } = useTranslation();
  const Heading = headingLevel;
  return <div className="project-list">{projects.map(project => {
    const content = projectContent(project, i18n.resolvedLanguage);
    return <article className="project-preview" id={`project-${project.slug}`} key={project.id} data-reveal>
      <Link to={`${basePath}/${project.slug}`} state={{ fromProjectList: basePath }}
        aria-label={t("projects.viewNamed", { title: content.title })}>
        <ProjectCover image={project.coverImage} language={i18n.resolvedLanguage} sizes="(max-width: 768px) 87vw, 42vw" loading="lazy" />
        <div className="project-caption"><Heading>{content.title}</Heading><span aria-hidden="true">↗</span></div>
      </Link>
      {content.category && <p>{t(`projects.category.${content.category}`)}</p>}
      {content.subtitle && <p>{content.subtitle}</p>}
    </article>;
  })}</div>;
}

function EditorialSections({ sections, basePath }) {
  const { t } = useTranslation();
  if (!sections.length) return null;
  return <div className="project-editorial" id="project-results">{sections.map(({ id, entries }) =>
    <section className="project-editorial-section" key={id} aria-labelledby={id} data-section={id}>
      <h2 id={id}>{t(`projects.editorial.${id}`)}</h2>
      <ProjectList projects={entries} basePath={basePath} headingLevel="h3" />
    </section>
  )}</div>;
}

export function PersonalProjects() {
  return <ProjectsLanding sections={projectSections(publishedProjects())} basePath="/personal-projects" />;
}

export function ProjectsLanding({ sections, basePath }) {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedSection = sections.find(({ id }) => id === searchParams.get("category"));
  const visibleSections = selectedSection ? [selectedSection] : sections;
  const filterRow = useRef(null);
  const root = useRef(null);
  useScrollReveal(root, selectedSection?.id);

  useLayoutEffect(() => {
    const row = filterRow.current;
    const active = row?.querySelector('[aria-pressed="true"]');
    if (!active) return;
    const rowBounds = row.getBoundingClientRect();
    const activeBounds = active.getBoundingClientRect();
    if (activeBounds.left < rowBounds.left + 5) {
      row.scrollLeft += activeBounds.left - rowBounds.left - 5;
    } else if (activeBounds.right > rowBounds.right - 5) {
      row.scrollLeft += activeBounds.right - rowBounds.right + 5;
    }
  }, [selectedSection, i18n.resolvedLanguage]);

  function selectSection(id) {
    const params = new URLSearchParams(searchParams);
    if (id) params.set("category", id);
    else params.delete("category");
    if (params.toString() !== searchParams.toString()) {
      setSearchParams(params, { replace: true, state: { keepScrollPosition: true } });
    }
  }

  return <main id="top" className="projects-page" ref={root}>
    <header className="projects-intro"><h1>{t("nav.personalProjects")}</h1><p>{t("projects.intro")}</p></header>
    {sections.length > 0 && <div className="project-filters">
      <p id="project-filter-label">{t("projects.filters.label")}</p>
      <div className="project-section-links" ref={filterRow} role="group" aria-labelledby="project-filter-label">
        <button type="button" aria-controls="project-results" aria-pressed={!selectedSection} onClick={() => selectSection(null)}>
          {t("projects.filters.all")}
        </button>
        {sections.map(({ id }) => <button type="button" key={id} aria-controls="project-results"
          aria-pressed={selectedSection?.id === id} onClick={() => selectSection(id)}>
          {t(`projects.editorial.${id}`)}
        </button>)}
      </div>
    </div>}
    {!sections.length && <section className="projects-empty">
      <p>{t("projects.empty")}</p>
      <Link className="project-link" to="/portfolio">{t("projects.portfolio")} <span aria-hidden="true">↗</span></Link>
    </section>}
    <EditorialSections sections={visibleSections} basePath={basePath} />
  </main>;
}

function ProjectVideos({ videos, group }) {
  const { t } = useTranslation();
  return videos.map((video, index) => video.group === group && <video
    className="project-video"
    data-reveal
    key={video.src}
    src={video.src}
    poster={video.poster}
    controls
    playsInline
    preload="none"
    aria-label={group ? t("projects.actVideo", { title: t(group) }) : t("projects.video", { number: index + 1 })}
  >
    {video.captions?.map(track => <track key={track.srcLang} kind="captions" {...track} />)}
  </video>);
}

function ProjectGroupHeading({ title }) {
  const separator = title.indexOf(" - ");
  return <h2>{separator < 0 ? title : <>
    {title.slice(0, separator)}<span className="project-heading-separator"> - </span>{title.slice(separator + 3)}
  </>}</h2>;
}

function PhotoVogueFeature({ images, profile, links, onOpen }) {
  const { t, i18n } = useTranslation();
  const language = i18n.resolvedLanguage;
  const approved = images.filter(image => image.officialUrl);
  const records = images.filter(image => !image.officialUrl);

  function imageButton(image, sizes, eager = false) {
    return <button type="button" className="photo-vogue-image-button" aria-haspopup="dialog"
      aria-label={t("projects.openImage", { number: images.indexOf(image) + 1 })}
      onClick={event => onOpen({ index: images.indexOf(image), trigger: event.currentTarget })}>
      <Photograph image={image} language={language} sizes={sizes}
        loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} />
    </button>;
  }

  return <div className="photo-vogue-feature">
    <div className="photo-vogue-spread">
      {approved.map((image, index) => <figure key={image.id}>
        {imageButton(image, "(max-width: 768px) 87vw, 42vw", index === 0)}
        <figcaption>
          <a className="project-link" href={image.officialUrl} target="_blank" rel="noopener noreferrer"
            aria-label={`${t("projects.photoVogue.photoLink")} — ${image.translations?.[language]?.alt || image.alt}`}>
            {t("projects.photoVogue.photoLink")} <span aria-hidden="true">↗</span>
          </a>
        </figcaption>
      </figure>)}
    </div>
    <div className="photo-vogue-context">
      <figure>
        <Photograph image={profile} language={language} sizes="(max-width: 768px) 87vw, 50vw" loading="lazy" />
        <figcaption>{t("projects.photoVogue.profileCaption")}</figcaption>
      </figure>
      <div>
        {links.map(({ labelKey, url }) => <a className="project-link photo-vogue-profile-link" key={url} href={url}
          target="_blank" rel="noopener noreferrer">
          {t(labelKey)} <span aria-hidden="true">↗</span>
        </a>)}
        {records.length > 0 && <details className="photo-vogue-archive">
          <summary>{t("projects.photoVogue.archiveCaption")}</summary>
          {records.map(image => <figure key={image.id}>{imageButton(image, "(max-width: 768px) 87vw, 26vw")}</figure>)}
        </details>}
      </div>
    </div>
  </div>;
}

export function ProjectDetail({ project, basePath = "/personal-projects", previous, next }) {
  const { t, i18n } = useTranslation();
  const { state } = useLocation();
  const navigate = useNavigate();
  const [opened, setOpened] = useState(null);
  const content = projectContent(project, i18n.resolvedLanguage);
  const root = useRef(null);
  useScrollReveal(root, project.slug);
  const gallery = project.galleryImages ?? [];
  const language = i18n.resolvedLanguage;
  const imagesById = new Map(gallery.map(image => [image.id || image.src, image]));
  const groups = (project.imageGroups ?? [{ ids: [...imagesById.keys()] }]).map(group => ({
    ...group,
    layout: galleryLayout(group.ids.map(id => imagesById.get(id)), Boolean(project.imageGroups)),
  }));
  const viewerImages = project.photoVogueProfile ? gallery : groups.flatMap(({ layout }) => layout.map(({ image }) => image));
  const paragraphs = text => text?.split("\n\n").map(paragraph => <p key={paragraph}>{paragraph}</p>);
  const backToProjectList = {
    to: `${basePath}#project-${project.slug}`,
    onClick(event) {
      if (state?.fromProjectList !== basePath || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      navigate(-1);
    },
  };

  return <main id="top" className="projects-page project-detail" data-project={project.slug} ref={root}>
    <Link className="project-link project-back" {...backToProjectList}>← {t("projects.back")}</Link>
    <header className="projects-intro">
      <h1>{content.title}</h1>
      {content.category && <p>{t(`projects.category.${content.category}`)}</p>}
      {content.subtitle && <p>{content.subtitle}</p>}
    </header>
    {project.photoVogueProfile
      ? <PhotoVogueFeature images={viewerImages} profile={project.photoVogueProfile} links={content.externalLinks ?? []} onOpen={setOpened} />
      : <ProjectCover image={project.coverImage} language={language} sizes="87vw" fetchPriority="high" data-reveal
        style={project.coverImage && { "--cover-ratio": project.coverImage.width / project.coverImage.height }} />}
    {(content.description || content.awardDetails || content.credits?.length > 0 || content.externalLinks?.length > 0) && <div className="project-statement" data-reveal>
      {paragraphs(content.description)}
      {content.awardDetails && <section>
        <h2>{content.awardTitle}</h2>
        {paragraphs(content.awardDetails)}
      </section>}
      {content.credits?.length > 0 && <section><h2>{t("projects.credits")}</h2>{content.credits.map(credit => <p key={credit}>{credit}</p>)}</section>}
      {!project.photoVogueProfile && content.externalLinks?.length > 0 && <div className="project-external-links">
        {content.externalLinks.map(({ labelKey, url }) => <a className="project-link" key={url} href={url}
          target="_blank" rel="noopener noreferrer">
          {t(labelKey)} <span aria-hidden="true">↗</span>
        </a>)}
      </div>}
    </div>}
    <ProjectVideos videos={project.videos ?? []} />
    {!project.photoVogueProfile && groups.map(({ titleKey, layout }) => <div className="project-image-group" key={titleKey || "gallery"}>
      {titleKey && <ProjectGroupHeading title={t(titleKey)} />}
      {titleKey && <ProjectVideos videos={project.videos ?? []} group={titleKey} />}
      {layout.length > 0 && <div className="project-gallery photo-gallery">{layout.map(({ image, placement }) => {
        const index = viewerImages.indexOf(image);
        return <figure key={image.id || image.src} className={placement} data-reveal>
          <button type="button" aria-haspopup="dialog"
            aria-label={t("projects.openImage", { number: index + 1 })}
            onClick={event => setOpened({ index, trigger: event.currentTarget })}>
            <Photograph image={image} language={language} loading="lazy"
              sizes={placement === "landscape" ? "87vw" : "(max-width: 639px) 87vw, 42vw"} />
          </button>
        </figure>;
      })}</div>}
    </div>)}
    <nav className="project-navigation" aria-label={t("nav.personalProjects")}>
      {previous && <Link className="project-link" rel="prev" to={`${basePath}/${previous.slug}`}>← {projectContent(previous, language).title}</Link>}
      <Link className="project-link" {...backToProjectList}>{t("projects.back")}</Link>
      {next && <Link className="project-link" rel="next" to={`${basePath}/${next.slug}`}>{projectContent(next, language).title} →</Link>}
    </nav>
    {opened !== null && <ProjectLightbox images={viewerImages} initialIndex={opened.index} returnFocus={opened.trigger} onClose={() => setOpened(null)} />}
  </main>;
}

export function PersonalProject() {
  const { slug } = useParams();
  const projects = publishedProjects();
  const project = projects.find(item => item.slug === slug);
  const personal = projects.filter(item => !item.section);
  const index = personal.indexOf(project);
  return project
    ? <ProjectDetail key={slug} project={project} previous={personal[index - 1]} next={index >= 0 ? personal[index + 1] : undefined} />
    : <UnavailableProject />;
}
