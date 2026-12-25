/**
 * Client-side Kalvettu book → Word (.docx) export.
 * Readable document for editing/sharing — not a pixel-perfect A5 replica.
 */

import {
  AlignmentType,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
  convertMillimetersToTwip,
} from "docx";
import type { FamilyMember, MediaItem, Memorial, Tribute } from "@/lib/types";
import {
  THOTHIRAM_SECTIONS,
  resolveTributeBookStyle,
  type KalvettuBookConfig,
  type KalvettuSectionId,
  type SectionPageStyle,
  type ThothiramKey,
  sectionCanvasShouldRender,
} from "@/lib/kalvettu-book-config";
import { mergeEmptyThothiramWithDefaults } from "@/lib/kalvettu-hymn-defaults";
import {
  collectKavasamText,
  isKavasamBookPage,
} from "@/lib/book-kavasam";
import {
  orderBookTributes,
  splitTributeForBook,
} from "@/lib/book-tributes";
import {
  countTributeImages,
  isHtmlContent,
  listTributeMedia,
  splitTributeAv,
  stripHtml,
} from "@/lib/tribute-html";
import {
  RELATIONSHIP_GROUPS,
  groupLabel,
  sortByOrder,
  type RelationshipGroup,
} from "@/lib/family-groups";
import { formatDate } from "@/lib/utils";

export type KalvettuDocxFamilyGroup = {
  heading: string;
  lines: string[];
};

export type KalvettuDocxSection = {
  id: string;
  title: string;
  /** HTML body (tribute message, hymn rich text, etc.). */
  html?: string;
  /** Plain text body when HTML is not available. */
  plain?: string;
  /** Extra lines under the title (from / relationship / dates). */
  metaLines?: string[];
  /** Absolute https image URLs to embed when fetchable. */
  imageUrls?: string[];
  /** Structured family-tree groups (Parents, Spouse, …). */
  familyGroups?: KalvettuDocxFamilyGroup[];
};

export type KalvettuDocxExportContext = {
  memorial: Memorial;
  tributes: Tribute[];
  family: FamilyMember[];
  photos: MediaItem[];
  coverPhotos: MediaItem[];
  /** Book page ids currently selected in the print panel (order preserved). */
  selectedPageIds: string[];
};

const A5 = {
  width: convertMillimetersToTwip(148),
  height: convertMillimetersToTwip(210),
};

function isHttpUrl(url: string | null | undefined): boolean {
  return typeof url === "string" && /^https?:\/\//i.test(url);
}

function resolveMediaRef(
  ref: string | null | undefined,
  media: MediaItem[]
): string | null {
  if (!ref) return null;
  if (isHttpUrl(ref)) return ref;
  if (ref.startsWith("media:")) {
    const id = ref.slice("media:".length);
    const url = media.find((m) => m.mediaId === id)?.fileUrl;
    return isHttpUrl(url) ? url! : null;
  }
  // Static public paths are site-relative — skip embedding in Word.
  return null;
}

function sectionHeading(
  fallback: string,
  style?: SectionPageStyle | null
): string {
  if (style?.headingText !== undefined) return style.headingText;
  return fallback;
}

function canvasTextPlain(style?: SectionPageStyle | null): string {
  if (!sectionCanvasShouldRender(style)) return "";
  return (style?.customCanvas?.elements ?? [])
    .filter((e) => e.kind === "text" && e.text?.trim())
    .map((e) => e.text!.trim())
    .join("\n\n");
}

/**
 * Prefer formatted section HTML (admin rich editor), then plain field,
 * then freeform canvas text. Also attach the section page image when present.
 */
function sectionExportBody(
  plainFallback: string | null | undefined,
  style: SectionPageStyle | null | undefined,
  media: MediaItem[]
): Pick<KalvettuDocxSection, "html" | "plain" | "imageUrls"> {
  const rich = style?.richHtml?.trim() || "";
  const plain = (plainFallback ?? "").trim();
  const canvas = canvasTextPlain(style);
  const imageUrl = resolveMediaRef(style?.imageRef, media);
  const imageUrls = imageUrl ? [imageUrl] : undefined;

  if (rich && (stripHtml(rich).length > 0 || countTributeImages(rich) > 0)) {
    return {
      html: rich,
      // Keep plain as backup only when rich is image-only / empty of text.
      plain: stripHtml(rich).length > 0 ? undefined : plain || canvas || undefined,
      imageUrls,
    };
  }

  const body = plain || canvas;
  return {
    plain: body || undefined,
    imageUrls,
  };
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'");
}

type InlineRun = { text: string; bold?: boolean; italics?: boolean };

function collectInlineRuns(
  node: Node,
  marks: { bold?: boolean; italics?: boolean } = {}
): InlineRun[] {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = decodeHtmlEntities(node.textContent ?? "");
    if (!text) return [];
    return [{ text, bold: marks.bold, italics: marks.italics }];
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return [];
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (tag === "br") {
    return [{ text: "\n", bold: marks.bold, italics: marks.italics }];
  }
  if (tag === "script" || tag === "style" || tag === "audio" || tag === "video") {
    return [];
  }
  const next = {
    bold: marks.bold || tag === "strong" || tag === "b",
    italics: marks.italics || tag === "em" || tag === "i",
  };
  const out: InlineRun[] = [];
  el.childNodes.forEach((child) => {
    out.push(...collectInlineRuns(child, next));
  });
  return out;
}

function mergeRuns(runs: InlineRun[]): InlineRun[] {
  const merged: InlineRun[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const last = merged[merged.length - 1];
    if (
      last &&
      Boolean(last.bold) === Boolean(run.bold) &&
      Boolean(last.italics) === Boolean(run.italics) &&
      !last.text.endsWith("\n") &&
      !run.text.startsWith("\n")
    ) {
      last.text += run.text;
    } else {
      merged.push({ ...run });
    }
  }
  return merged;
}

function runsToTextRuns(runs: InlineRun[]): TextRun[] {
  const out: TextRun[] = [];
  for (const run of mergeRuns(runs)) {
    const parts = run.text.split("\n");
    parts.forEach((part, i) => {
      if (part) {
        out.push(
          new TextRun({
            text: part,
            bold: run.bold,
            italics: run.italics,
            size: 22,
            font: "Times New Roman",
          })
        );
      }
      if (i < parts.length - 1) {
        out.push(new TextRun({ break: 1 }));
      }
    });
  }
  return out.length
    ? out
    : [new TextRun({ text: "", size: 22, font: "Times New Roman" })];
}

/** Convert simple HTML into Word paragraphs (p/div/li/br + bold/italic). */
export function htmlToDocxParagraphs(html: string): Paragraph[] {
  if (!html.trim()) return [];
  if (typeof window === "undefined") {
    const plain = stripHtml(html);
    return plain
      ? [
          new Paragraph({
            spacing: { after: 160 },
            children: [
              new TextRun({ text: plain, size: 22, font: "Times New Roman" }),
            ],
          }),
        ]
      : [];
  }

  const doc = new DOMParser().parseFromString(
    `<div id="root">${html}</div>`,
    "text/html"
  );
  const root = doc.getElementById("root");
  if (!root) return [];

  const blocks: Paragraph[] = [];
  const pushBlock = (el: Element) => {
    const runs = collectInlineRuns(el);
    const text = runs.map((r) => r.text).join("").trim();
    if (!text) return;
    blocks.push(
      new Paragraph({
        spacing: { after: 160 },
        children: runsToTextRuns(runs),
      })
    );
  };

  const blockTags = new Set([
    "p",
    "div",
    "li",
    "h1",
    "h2",
    "h3",
    "h4",
    "blockquote",
    "figure",
  ]);

  let sawBlock = false;
  root.childNodes.forEach((child) => {
    if (child.nodeType !== Node.ELEMENT_NODE) return;
    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (blockTags.has(tag)) {
      sawBlock = true;
      if (tag === "li") {
        const runs = collectInlineRuns(el);
        blocks.push(
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({ text: "• ", size: 22, font: "Times New Roman" }),
              ...runsToTextRuns(runs),
            ],
          })
        );
      } else {
        pushBlock(el);
      }
    } else if (tag === "ul" || tag === "ol") {
      sawBlock = true;
      el.querySelectorAll(":scope > li").forEach((li) => {
        const runs = collectInlineRuns(li);
        blocks.push(
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({ text: "• ", size: 22, font: "Times New Roman" }),
              ...runsToTextRuns(runs),
            ],
          })
        );
      });
    }
  });

  if (!sawBlock) {
    const runs = collectInlineRuns(root);
    const text = runs.map((r) => r.text).join("").trim();
    if (text) {
      blocks.push(
        new Paragraph({
          spacing: { after: 160 },
          children: runsToTextRuns(runs),
        })
      );
    }
  }

  return blocks;
}

function plainToParagraphs(plain: string): Paragraph[] {
  return plain
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map(
      (line) =>
        new Paragraph({
          spacing: { after: 160 },
          children: [
            new TextRun({ text: line, size: 22, font: "Times New Roman" }),
          ],
        })
    );
}

async function fetchImageBytes(
  url: string
): Promise<{ data: Uint8Array; type: "jpg" | "png" | "gif" | "bmp" } | null> {
  try {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) return null;
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.length < 24 || buf.length > 8_000_000) return null;
    const ct = (res.headers.get("content-type") || "").toLowerCase();
    let type: "jpg" | "png" | "gif" | "bmp" = "jpg";
    if (ct.includes("png") || url.toLowerCase().includes(".png")) type = "png";
    else if (ct.includes("gif") || url.toLowerCase().includes(".gif")) type = "gif";
    else if (ct.includes("bmp")) type = "bmp";
    return { data: buf, type };
  } catch {
    return null;
  }
}

async function imageParagraphs(urls: string[] | undefined): Promise<Paragraph[]> {
  if (!urls?.length) return [];
  const out: Paragraph[] = [];
  for (const url of urls) {
    if (!isHttpUrl(url)) {
      out.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [
            new TextRun({
              text: "[Image unavailable in Word export]",
              italics: true,
              size: 18,
              color: "78716C",
            }),
          ],
        })
      );
      continue;
    }
    const img = await fetchImageBytes(url);
    if (!img) {
      out.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [
            new TextRun({
              text: "[Image could not be embedded]",
              italics: true,
              size: 18,
              color: "78716C",
            }),
          ],
        })
      );
      continue;
    }
    out.push(
      new Paragraph({
        spacing: { before: 120, after: 160 },
        alignment: AlignmentType.CENTER,
        children: [
          new ImageRun({
            type: img.type,
            data: img.data,
            transformation: { width: 320, height: 240 },
            altText: {
              title: "Kalvettu image",
              description: "Exported image",
              name: "image",
            },
          }),
        ],
      })
    );
  }
  return out;
}

function headingParagraph(title: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { after: 200 },
    children: [
      new TextRun({
        text: title,
        bold: true,
        size: 28,
        font: "Times New Roman",
        color: "7F1D1D",
      }),
    ],
  });
}

function metaParagraph(line: string): Paragraph {
  return new Paragraph({
    spacing: { after: 80 },
    children: [
      new TextRun({
        text: line,
        italics: true,
        size: 20,
        font: "Times New Roman",
        color: "57534E",
      }),
    ],
  });
}

function subheadingParagraph(text: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120 },
    children: [
      new TextRun({
        text,
        bold: true,
        size: 24,
        font: "Times New Roman",
        color: "7F1D1D",
      }),
    ],
  });
}

function bulletParagraph(text: string): Paragraph {
  return new Paragraph({
    spacing: { after: 80 },
    indent: { left: convertMillimetersToTwip(4) },
    children: [
      new TextRun({
        text: `• ${text}`,
        size: 22,
        font: "Times New Roman",
      }),
    ],
  });
}

function familyMemberLine(p: FamilyMember): string {
  const bits = [p.fullName];
  if (p.relationship?.trim()) bits.push(p.relationship.trim());
  if (p.isLiving === false) bits.push("(late)");
  return bits.length === 1 ? bits[0] : `${bits[0]} — ${bits.slice(1).join(" · ")}`;
}

/** Readable, grouped family-tree section for Word export. */
export function buildFamilyTreeDocxSection(
  memorial: Memorial,
  family: FamilyMember[]
): KalvettuDocxSection {
  const groups: KalvettuDocxFamilyGroup[] = [];

  groups.push({
    heading: "Memorial",
    lines: [
      `${memorial.fullName}${
        memorial.tamilName?.trim() ? ` (${memorial.tamilName.trim()})` : ""
      }`,
    ],
  });

  for (const g of RELATIONSHIP_GROUPS) {
    const members = sortByOrder(
      family.filter(
        (m) => (m.relationshipGroup ?? "other") === (g.value as RelationshipGroup)
      )
    );
    if (members.length === 0) continue;
    groups.push({
      heading: groupLabel(g.value),
      lines: members.map(familyMemberLine),
    });
  }

  return {
    id: "family",
    title: "வம்சாவளி · Family Tree",
    metaLines:
      family.length === 0
        ? ["No family members listed."]
        : [`${family.length} relative${family.length === 1 ? "" : "s"}`],
    familyGroups: family.length > 0 ? groups : undefined,
  };
}

async function appendSection(
  children: Paragraph[],
  section: KalvettuDocxSection,
  addPageBreak: boolean
): Promise<void> {
  if (addPageBreak) {
    children.push(new Paragraph({ children: [new PageBreak()] }));
  }
  children.push(headingParagraph(section.title));
  for (const line of section.metaLines ?? []) {
    if (line.trim()) children.push(metaParagraph(line.trim()));
  }
  if (section.familyGroups?.length) {
    for (const group of section.familyGroups) {
      children.push(subheadingParagraph(group.heading));
      for (const line of group.lines) {
        if (line.trim()) children.push(bulletParagraph(line.trim()));
      }
    }
  } else if (section.html?.trim()) {
    children.push(...htmlToDocxParagraphs(section.html));
  } else if (section.plain?.trim()) {
    children.push(...plainToParagraphs(section.plain));
  }
  children.push(...(await imageParagraphs(section.imageUrls)));
}

export async function buildKalvettuDocxBlob(
  memorialName: string,
  sections: KalvettuDocxSection[],
  opts?: { subtitle?: string }
): Promise<Blob> {
  const children: Paragraph[] = [];
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 320 },
      children: [
        new TextRun({
          text: memorialName,
          bold: true,
          size: 36,
          font: "Times New Roman",
          color: "7F1D1D",
        }),
      ],
    })
  );
  children.push(
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 400 },
      children: [
        new TextRun({
          text:
            opts?.subtitle ??
            "கல்வெட்டு · Kalvettu book (Word export)",
          size: 20,
          italics: true,
          font: "Times New Roman",
          color: "78716C",
        }),
      ],
    })
  );

  for (let i = 0; i < sections.length; i++) {
    await appendSection(children, sections[i], true);
  }

  if (sections.length === 0) {
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: "No sections selected.",
            italics: true,
            size: 22,
          }),
        ],
      })
    );
  }

  const doc = new Document({
    creator: "Kalvettu",
    title: `${memorialName} — Kalvettu`,
    description: "Readable Word export of the Kalvettu memorial book",
    sections: [
      {
        properties: {
          page: {
            size: {
              width: A5.width,
              height: A5.height,
            },
            margin: {
              top: convertMillimetersToTwip(14),
              bottom: convertMillimetersToTwip(14),
              left: convertMillimetersToTwip(14),
              right: convertMillimetersToTwip(14),
            },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}

export async function downloadKalvettuDocx(opts: {
  memorialName: string;
  slug: string;
  sections: KalvettuDocxSection[];
  /** Defaults to `{slug}-kalvettu.docx`. */
  filename?: string;
  subtitle?: string;
}): Promise<void> {
  const blob = await buildKalvettuDocxBlob(opts.memorialName, opts.sections, {
    subtitle: opts.subtitle,
  });
  const filename =
    opts.filename || `${opts.slug || "kalvettu"}-kalvettu.docx`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function tributeImageUrls(message: string): string[] {
  return listTributeMedia(message)
    .filter((m) => m.kind === "image" && isHttpUrl(m.src))
    .map((m) => m.src);
}

function tributeExportSection(
  t: Tribute,
  bookCfg: KalvettuBookConfig,
  title: string
): KalvettuDocxSection {
  const style = resolveTributeBookStyle(bookCfg.tributesBook, t.tributeId);
  const from = style.fromName?.trim() || t.name?.trim() || "Tribute";
  const { textHtml } = splitTributeAv(t.message ?? "");
  const meta: string[] = [];
  if (style.showMeta !== false) {
    const bits: string[] = [];
    if (style.showRelationship !== false && t.relationship?.trim()) {
      bits.push(t.relationship.trim());
    }
    if (style.showLocation !== false && t.location?.trim()) {
      bits.push(t.location.trim());
    }
    if (style.showDate !== false && t.createdAt) {
      bits.push(formatDate(t.createdAt));
    }
    if (bits.length) meta.push(bits.join(" · "));
  }
  const hasAv =
    listTributeMedia(t.message ?? []).filter(
      (m) => m.kind === "audio" || m.kind === "video"
    ).length > 0;
  if (hasAv) {
    meta.push(
      "Voice/video recording attached on the online memorial (not embedded in Word)."
    );
  }

  return {
    id: `tribute-${t.tributeId}`,
    title,
    metaLines: [`Tribute from ${from}`, ...meta],
    html: textHtml,
    imageUrls: tributeImageUrls(t.message ?? ""),
  };
}

/**
 * Build ordered Word sections for the currently selected book page ids.
 * Prefers memorial/tribute data fields over scraping the React print DOM.
 */
export function buildKalvettuDocxSections(
  ctx: KalvettuDocxExportContext
): KalvettuDocxSection[] {
  const { memorial, tributes, family, photos, coverPhotos, selectedPageIds } =
    ctx;
  const bookCfg: KalvettuBookConfig = memorial.bookConfig ?? {};
  const sections: KalvettuDocxSection[] = [];
  const mediaForResolve = [...coverPhotos, ...photos];

  const bookTributes = orderBookTributes(
    tributes,
    memorial.bookTributeMode,
    memorial.bookTributeIds
  );

  const photoMode = memorial.bookPhotoMode ?? "all";
  const selectedPhotoIds = memorial.bookSelectedPhotoIds ?? [];
  const bookPhotos =
    photoMode === "selected"
      ? photos.filter((p) => selectedPhotoIds.includes(p.mediaId))
      : photos;

  const coverMode = memorial.bookCoverMode ?? "profile";
  const coverFromGallery =
    coverMode === "media" && memorial.bookCoverMediaId
      ? coverPhotos.find((p) => p.mediaId === memorial.bookCoverMediaId)
          ?.fileUrl
      : null;
  const coverImageUrl =
    coverMode === "none"
      ? null
      : coverMode === "media"
        ? coverFromGallery || null
        : memorial.profilePhotoUrl || null;

  const thothiramCfg = mergeEmptyThothiramWithDefaults(bookCfg.thothiram ?? {}, {
    panchapuranam: memorial.bookPanchapuranam ?? undefined,
    sivapuranam: memorial.bookSivapuranam ?? undefined,
  });

  for (const pageId of selectedPageIds) {
    if (pageId === "cover") {
      const honorific =
        memorial.gender === "male"
          ? "Late Mr."
          : memorial.gender === "female"
            ? "Late Mrs."
            : "Late";
      const lines = [
        `${honorific} ${memorial.fullName}`,
        memorial.tamilName?.trim() || "",
        memorial.dateOfBirth || memorial.dateOfPassing
          ? `${memorial.dateOfBirth ? formatDate(memorial.dateOfBirth) : "—"} – ${
              memorial.dateOfPassing ? formatDate(memorial.dateOfPassing) : "—"
            }`
          : "",
      ].filter(Boolean);
      sections.push({
        id: pageId,
        title: "Front cover",
        plain: lines.join("\n"),
        imageUrls:
          coverImageUrl && isHttpUrl(coverImageUrl)
            ? [coverImageUrl]
            : undefined,
      });
      continue;
    }

    if (pageId === "samarpanam") {
      const style = bookCfg.sectionStyles?.samarpanam;
      sections.push({
        id: pageId,
        title: sectionHeading("சமர்ப்பணம்", style),
        ...sectionExportBody(memorial.bookSamarpanam, style, mediaForResolve),
      });
      continue;
    }

    if (pageId === "memorial-cover") {
      const inner = bookCfg.innerCover;
      const lines = [
        memorial.fullName,
        memorial.tamilName?.trim() || "",
        inner?.leftLabel && inner?.leftDate
          ? `${inner.leftLabel}: ${inner.leftDate}`
          : memorial.dateOfBirth
            ? `மண்ணில்: ${formatDate(memorial.dateOfBirth)}`
            : "",
        inner?.rightLabel && inner?.rightDate
          ? `${inner.rightLabel}: ${inner.rightDate}`
          : memorial.dateOfPassing
            ? `விண்ணில்: ${formatDate(memorial.dateOfPassing)}`
            : "",
        inner?.thithiVenba?.trim() || "",
        inner?.pageText?.trim() || "",
      ].filter(Boolean);
      const portraitUrl = memorial.profilePhotoUrl;
      sections.push({
        id: pageId,
        title: "Memorial portrait · திதி வெண்பா",
        plain: lines.join("\n\n"),
        imageUrls:
          portraitUrl && isHttpUrl(portraitUrl) ? [portraitUrl] : undefined,
      });
      continue;
    }

    if (isKavasamBookPage(pageId)) {
      if (pageId !== "thothiram-skanthaSashtiKavasam") continue;
      const saved = thothiramCfg.skanthaSashtiKavasam;
      sections.push({
        id: pageId,
        title: "ஸ்கந்த சஷ்டி கவசம்",
        plain: collectKavasamText(saved),
      });
      continue;
    }

    if (pageId.startsWith("thothiram-")) {
      const rest = pageId.replace(/^thothiram-/, "");
      const contMatch = /^(.*?)-cont-/.exec(rest);
      const key = (contMatch ? contMatch[1] : rest) as ThothiramKey;
      const sec = THOTHIRAM_SECTIONS.find((s) => s.key === key);
      const saved = thothiramCfg[key];
      if (contMatch) {
        const contId = rest.slice(contMatch[0].length);
        const cont = (saved?.continuationPages ?? []).find(
          (c) => c.id === contId
        );
        sections.push({
          id: pageId,
          title:
            cont?.title?.trim() ||
            `${sec?.tamilTitle ?? key} (தொடர்ச்சி)`,
          ...sectionExportBody(
            cont?.text,
            cont?.formatting,
            mediaForResolve
          ),
        });
      } else {
        const secId = `thothiram.${key}` as KalvettuSectionId;
        const style =
          bookCfg.sectionStyles?.[secId] ?? saved?.formatting ?? undefined;
        const body = sectionExportBody(
          saved?.text,
          style,
          mediaForResolve
        );
        const deityUrl = resolveMediaRef(
          style?.imageRef ?? saved?.formatting?.imageRef ?? saved?.deityImage,
          mediaForResolve
        );
        sections.push({
          id: pageId,
          title: sectionHeading(sec?.tamilTitle ?? key, style),
          html: body.html,
          plain: body.plain,
          imageUrls: body.imageUrls ?? (deityUrl ? [deityUrl] : undefined),
        });
      }
      continue;
    }

    if (pageId === "bio" || /^bio-p\d+$/.test(pageId)) {
      if (sections.some((section) => section.id === "bio" || /^bio-p\d+$/.test(section.id))) {
        continue;
      }
      const style = bookCfg.sectionStyles?.biography;
      const bioParts = [memorial.biography?.trim(), memorial.lifeHistory?.trim()].filter(
        Boolean
      ) as string[];
      const bio = bioParts.join("\n\n");
      const bioExport = sectionExportBody(bio, style, mediaForResolve);
      if (bioParts.some((part) => isHtmlContent(part))) {
        bioExport.html = bioParts.join("<p></p>");
        bioExport.plain = stripHtml(bio) || undefined;
      }
      sections.push({
        id: "bio",
        title: sectionHeading("Biography", style),
        ...bioExport,
      });
      continue;
    }

    if (pageId === "media") {
      const urls = bookPhotos
        .map((p) => p.fileUrl)
        .filter((u): u is string => isHttpUrl(u))
        .slice(0, 12);
      sections.push({
        id: pageId,
        title: "Media",
        plain:
          bookPhotos.length === 0
            ? "No photos selected for this Kalvettu."
            : `${bookPhotos.length} photo(s) included in the book.${
                urls.length < bookPhotos.length
                  ? " Some images could not be embedded."
                  : ""
              }`,
        imageUrls: urls,
      });
      continue;
    }

    if (pageId.startsWith("tribute-shared-")) {
      const ids = pageId.replace(/^tribute-shared-/, "").split("+");
      const leaf = ids
        .map((id) => bookTributes.find((t) => t.tributeId === id))
        .filter((t): t is Tribute => Boolean(t));
      for (const t of leaf) {
        const style = resolveTributeBookStyle(
          bookCfg.tributesBook,
          t.tributeId
        );
        const from = style.fromName?.trim() || t.name?.trim() || "Tribute";
        sections.push(tributeExportSection(t, bookCfg, `Tribute from ${from}`));
      }
      continue;
    }

    if (pageId.startsWith("tribute-")) {
      const raw = pageId.replace(/^tribute-/, "");
      const tributeId = raw.replace(/-p\d+$/, "");
      const t = bookTributes.find((x) => x.tributeId === tributeId);
      if (!t) continue;
      const style = resolveTributeBookStyle(bookCfg.tributesBook, t.tributeId);
      const from = style.fromName?.trim() || t.name?.trim() || "Tribute";
      const partMatch = /-p(\d+)$/.exec(raw);
      if (partMatch) {
        const part = Number(partMatch[1]);
        const parts = splitTributeForBook(t, style);
        const slice = parts.find((p) => p.part === part);
        sections.push({
          id: pageId,
          title: `Tribute from ${from}${part > 1 ? " (continued)" : ""}`,
          html: slice?.content,
          imageUrls:
            part === 1 ? tributeImageUrls(t.message ?? "") : undefined,
        });
      } else {
        sections.push(
          tributeExportSection(t, bookCfg, `Tribute from ${from}`)
        );
      }
      continue;
    }

    if (pageId === "nanri-navilal-ta") {
      const style = bookCfg.sectionStyles?.nanriNavilalTamil;
      sections.push({
        id: pageId,
        title: sectionHeading("நன்றி நவிலல்", style),
        ...sectionExportBody(
          bookCfg.nanriNavilalTamil || memorial.bookNanriNavilal,
          style,
          mediaForResolve
        ),
      });
      continue;
    }

    if (pageId === "acknowledgements-en") {
      const style = bookCfg.sectionStyles?.acknowledgementsEnglish;
      sections.push({
        id: pageId,
        title: sectionHeading("Acknowledgements", style),
        ...sectionExportBody(
          bookCfg.acknowledgementsEnglish,
          style,
          mediaForResolve
        ),
      });
      continue;
    }

    if (pageId === "oorchirappu") {
      const style = bookCfg.sectionStyles?.oorchirappu;
      sections.push({
        id: pageId,
        title: sectionHeading("ஊர்ச்சிறப்பு", style),
        ...sectionExportBody(bookCfg.oorchirappu, style, mediaForResolve),
      });
      continue;
    }

    if (pageId === "mudivurai") {
      const style = bookCfg.sectionStyles?.mudivurai;
      sections.push({
        id: pageId,
        title: sectionHeading("முடிவுரை", style),
        ...sectionExportBody(
          memorial.bookMudivurai,
          style,
          mediaForResolve
        ),
      });
      continue;
    }

    if (pageId === "family") {
      sections.push(buildFamilyTreeDocxSection(memorial, family));
      continue;
    }

    if (pageId === "back-cover") {
      const design = bookCfg.backCover;
      const texts =
        design?.elements
          ?.filter((e) => e.kind === "text" && e.text?.trim())
          .map((e) => e.text!.trim()) ?? [];
      sections.push({
        id: pageId,
        title: design?.pageTitle?.trim() || "Back cover · கீதாசாரம்",
        plain: texts.join("\n\n") || "Back cover",
      });
      continue;
    }

    if (pageId.startsWith("custom-")) {
      const customId = pageId.replace(/^custom-/, "");
      const cp = (bookCfg.customPages ?? []).find((c) => c.id === customId);
      if (!cp) continue;
      sections.push({
        id: pageId,
        title: cp.title?.trim() || "Custom page",
        ...sectionExportBody(cp.text, cp.style, mediaForResolve),
      });
      continue;
    }

    if (pageId.startsWith("extra-")) {
      const without = pageId.replace(/^extra-/, "");
      const extras = bookCfg.sectionExtraPages ?? {};
      for (const [sectionKey, pages] of Object.entries(extras)) {
        const prefix = `${sectionKey}-`;
        if (!without.startsWith(prefix)) continue;
        const contId = without.slice(prefix.length);
        const cont = (pages ?? []).find((p) => p.id === contId);
        if (!cont) continue;
        sections.push({
          id: pageId,
          title:
            cont.title?.trim() ||
            sectionHeading(`${sectionKey} (extra page)`, cont.formatting),
          ...sectionExportBody(cont.text, cont.formatting, mediaForResolve),
        });
        break;
      }
    }
  }

  return sections.filter((s) => {
    if (
      s.id === "cover" ||
      s.id === "memorial-cover" ||
      s.id === "back-cover" ||
      s.id === "family" ||
      s.id === "media"
    ) {
      return true;
    }
    const hasText = Boolean(
      (s.plain && s.plain.trim()) ||
        (s.html &&
          (stripHtml(s.html).length > 0 || countTributeImages(s.html) > 0))
    );
    const hasImages = Boolean(s.imageUrls?.length);
    return hasText || hasImages || Boolean(s.metaLines?.length);
  });
}
