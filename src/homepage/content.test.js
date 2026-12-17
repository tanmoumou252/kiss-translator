import { homepageContent, languageOptions } from "./content";

describe("homepage content", () => {
  test("provides complete content for every homepage language", () => {
    languageOptions.forEach(({ value }) => {
      const content = homepageContent[value];

      expect(content.title).toBeTruthy();
      expect(content.subtitle).toBeTruthy();
      expect(content.videoTitle).toBeTruthy();
      expect(content.videoSubtitle).toBeTruthy();
      expect(content.videoLabel).toBeTruthy();
      expect(content.watchOnYouTube).toBeTruthy();
      expect(content.features).toHaveLength(8);
      expect(content.ecosystemProjects).toHaveLength(2);
      expect(content.ecosystemProjects.map(({ name }) => name)).toEqual([
        "kiss-worker",
        "kiss-rules",
      ]);
    });
  });
});
