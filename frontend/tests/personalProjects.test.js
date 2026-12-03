import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { test } from "node:test";
import { isPublishable, personalProjects, projectContent, projectSections, publishedProjects } from "../src/data/personalProjects.js";

const drafts = JSON.parse(readFileSync(new URL("../../docs/content/personal-project-drafts.json", import.meta.url)));
const languages = ["pt", "en", "es", "ca"];

const projects = publishedProjects();

test("the public catalogue follows the approved section and project order", () => {
  assert.equal(projects.filter(project => !project.section).length, 6);
  assert.deepEqual(projectSections(projects).map(({ id, entries }) => [id, entries.map(project => project.slug)]), [
    ["magazines", ["vogue", "vrse", "selin"]],
    ["personal", ["rosalia", "whats-your-story", "ticiani", "danilo-pride-2026", "pure-colours", "melanina"]],
    ["honorableMention", ["mudar"]],
    ["exhibitions", ["palau", "monad"]],
  ]);
  assert.equal(new Set(projects.map(project => project.slug)).size, personalProjects.length);
  assert.ok(personalProjects.every(isPublishable));
});

test("publishing requires both explicit approval and published status", () => {
  assert.ok(drafts.every(project => project.status === "draft" && !project.releaseAuthorized));
  const approved = projects[0];
  assert.deepEqual(publishedProjects([
    ...drafts,
    { ...approved, status: "draft" },
    { ...approved, releaseAuthorized: false },
  ]), []);
});

test("every public project has localized copy, localized image text and existing responsive media", () => {
  for (const project of projects) {
    for (const language of languages) {
      const content = projectContent(project, language);
      assert.ok(content.title && content.description, `${project.slug} (${language})`);
      if (language !== "pt") assert.ok(project.translations[language].description);
      if (project.awardTitle) assert.ok(content.awardTitle && content.awardDetails);
      if (project.slug === "mudar") assert.ok((language === "pt" ? project : project.translations[language]).subtitle);
    }
    const ids = project.galleryImages.map(image => image.id);
    if (project.imageGroups) assert.deepEqual(project.imageGroups.flatMap(group => group.ids), ids);
    for (const image of [project.coverImage, ...project.galleryImages]) {
      assert.ok(image.width > 0 && image.height > 0 && image.smallWidth > 0 && image.alt);
      for (const language of languages.slice(1)) assert.ok(image.translations[language].alt);
      assertMedia(image.src);
      assertMedia(image.small);
    }
    for (const video of project.videos ?? []) {
      assertMedia(video.src);
      assertMedia(video.poster);
      for (const caption of video.captions ?? []) assertMedia(caption.src);
      if (video.group) assert.ok(project.imageGroups?.some(group => group.titleKey === video.group), video.src);
    }
  }
});

test("Rosalía pairs both films with their translated act headings", () => {
  const project = projects.find(project => project.slug === "rosalia");
  assert.deepEqual(project.videos.map(video => video.group), [
    "projects.rosalia.actOne", "projects.rosalia.actTwo",
  ]);
  for (const language of languages) {
    const labels = JSON.parse(readFileSync(new URL(`../src/i18n/locales/${language}.json`, import.meta.url)));
    assert.ok(project.videos.every(video => labels[video.group]));
  }
});

function assertMedia(path) {
  assert.ok(path.startsWith("/assets/artistic-release/"));
  assert.ok(statSync(new URL(`../public${path}`, import.meta.url)).size > 0, path);
}
