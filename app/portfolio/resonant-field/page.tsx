import { ResonantFieldBook, type BookPage } from "./resonant-field-book";
import "./resonant-field.css";
import { PortfolioShowcase } from "../../portfolio-showcase";

export const metadata = {
  title: "Resonant Field — Sonic Objects Unbound",
  description:
    "Resonant Field is an interactive sound installation exploring Helmholtz resonance, beating frequencies, spatial instability and audience participation.",
};

const projectPages: BookPage[] = [
  { page: 1, title: "Resonant Field — Sonic Objects Unbound", chapter: "Cover", chapterNumber: "00" },
  { page: 2, title: "Contents", chapter: "Index", chapterNumber: "00" },
  { page: 3, title: "Overview", chapter: "Overview", chapterNumber: "01" },
  { page: 4, title: "Introduction", chapter: "Overview", chapterNumber: "01" },
  { page: 5, title: "Wolf Tone", chapter: "Overview", chapterNumber: "01" },
  { page: 6, title: "Technological Development", chapter: "Technology", chapterNumber: "02" },
  { page: 7, title: "Inspired by Musical Instruments", chapter: "Technology", chapterNumber: "02" },
  { page: 8, title: "Projects Reference", chapter: "Technology", chapterNumber: "02" },
  { page: 9, title: "Helmholtz Resonance + Beating Sounds", chapter: "Technology", chapterNumber: "02" },
  { page: 10, title: "Edge Effect", chapter: "Technology", chapterNumber: "02" },
  { page: 11, title: "Sizes of Resonators", chapter: "Technology", chapterNumber: "02" },
  { page: 12, title: "Shape and Material of Resonators", chapter: "Technology", chapterNumber: "02" },
  { page: 13, title: "Airbag Structure", chapter: "Technology", chapterNumber: "02" },
  { page: 14, title: "Design Development", chapter: "Design", chapterNumber: "03" },
  { page: 15, title: "Begin Again — Reference", chapter: "Design", chapterNumber: "03" },
  { page: 16, title: "Cosmic Harmony — Reference", chapter: "Design", chapterNumber: "03" },
  { page: 17, title: "Initial Installation System", chapter: "Design", chapterNumber: "03" },
  { page: 18, title: "Airbag System", chapter: "Design", chapterNumber: "03" },
  { page: 19, title: "Interaction System", chapter: "Design", chapterNumber: "03" },
  { page: 20, title: "Model Derivation", chapter: "Design", chapterNumber: "03" },
  { page: 21, title: "Final Installation System", chapter: "Design", chapterNumber: "03" },
  { page: 22, title: "Installation Views", chapter: "Design", chapterNumber: "03" },
  { page: 23, title: "Rotational Stage", chapter: "Design", chapterNumber: "03" },
  { page: 24, title: "Physical Model Building", chapter: "Design", chapterNumber: "03" },
  { page: 25, title: "3D Model Rendering", chapter: "Design", chapterNumber: "03" },
  { page: 26, title: "Detail Display", chapter: "Design", chapterNumber: "03" },
  {
    page: 27,
    title: "Resonant Field — Film",
    chapter: "Design",
    chapterNumber: "03",
    filmHref: "https://vimeo.com/1187444117?share=copy&fl=sv&fe=ci",
  },
  { page: 28, title: "Performance", chapter: "Performance", chapterNumber: "04" },
  { page: 29, title: "Spatial Setup", chapter: "Performance", chapterNumber: "04" },
  { page: 30, title: "Audience Behavior", chapter: "Performance", chapterNumber: "04" },
  { page: 31, title: "Instrument Explorations", chapter: "Appendix", chapterNumber: "A" },
  { page: 32, title: "Wearable + Organismic Explorations", chapter: "Appendix", chapterNumber: "A" },
  { page: 33, title: "Resonant Field — Final Installation", chapter: "Appendix", chapterNumber: "A" },
];

export default function ResonantFieldPage() {
  return <PortfolioShowcase projectId="resonant-field" />;
}
