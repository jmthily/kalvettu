"use client";

import { useEffect, useState, type RefObject } from "react";
import { flushSync } from "react-dom";
import {
  buildFamilyTreeDocxSection,
  buildKalvettuDocxSections,
  downloadKalvettuDocx,
} from "@/lib/kalvettu-docx-export";
import {
  clearPrintBookPageScales,
  resetPrintFamilyTrees,
  scalePrintBookPages,
  scalePrintFamilyTrees,
} from "@/components/book/book-print";
import type { BookPage } from "@/components/book/book-page";
import type { FamilyMember, MediaItem, Memorial, Tribute } from "@/lib/types";

export function useBookPrint({
  pages,
  memorial,
  family,
  photos,
  coverPhotos,
  tributes,
  slug,
  openPrintOptions,
  printRootRef,
  stopReading,
}: {
  pages: BookPage[];
  memorial: Memorial;
  family: FamilyMember[];
  photos: MediaItem[];
  coverPhotos: MediaItem[];
  tributes: Tribute[];
  slug: string;
  openPrintOptions: boolean;
  printRootRef: RefObject<HTMLDivElement | null>;
  stopReading: () => void;
}) {
  const [showPrintOptions, setShowPrintOptions] = useState(openPrintOptions);
  const [printSectionIds, setPrintSectionIds] = useState<string[]>([]);
  /** When true, print job is family-tree-only (landscape-friendly). */
  const [familyOnlyPrint, setFamilyOnlyPrint] = useState(false);
  /** Book print paper size (family-only print always uses A4 landscape). */
  const [printPaperSize, setPrintPaperSize] = useState<"a5" | "a4">("a5");
  const [docxBusy, setDocxBusy] = useState(false);
  const [docxError, setDocxError] = useState<string | null>(null);

  // Keep print selection in sync with available book pages.
  // Default: include Cover (with photo) once — skip Portrait when Cover is present
  // so name/photo do not print twice.
  useEffect(() => {
    const ids = pages.map((p) => p.id);
    setPrintSectionIds((prev) => {
      const withoutDupPortrait = (list: string[]) =>
        list.filter(
          (id) => !(id === "portrait" && list.includes("cover"))
        );
      if (prev.length === 0) return withoutDupPortrait(ids);
      const kept = prev.filter((id) => ids.includes(id));
      const added = ids.filter((id) => !prev.includes(id));
      return withoutDupPortrait([...kept, ...added]);
    });
  }, [pages]);

  const familyPage = pages.find((p) => p.id === "family");
  const printPages = (() => {
    if (familyOnlyPrint) return pages.filter((p) => p.id === "family");
    const selected = pages.filter((p) => printSectionIds.includes(p.id));
    // Cover already shows memorial identity + photo — drop duplicate portrait.
    if (selected.some((p) => p.id === "cover")) {
      return selected.filter((p) => p.id !== "portrait");
    }
    return selected;
  })();
  const printIncludesCover = printPages.some((p) => p.id === "cover");

  function runPrint(opts: { familyOnly: boolean; paperSize?: "a5" | "a4" }) {
    const landscape = opts.familyOnly;
    const paperSize = opts.paperSize ?? printPaperSize;
    stopReading();

    // Commit print mode before opening the dialog so we never print the cover
    // (or stale section selection) instead of the family tree.
    flushSync(() => {
      setFamilyOnlyPrint(opts.familyOnly);
    });

    const pageStyleId = "kalvettu-print-page-size";
    document.getElementById(pageStyleId)?.remove();
    document.body.classList.remove(
      "print-family-landscape",
      "print-kalvettu-a5",
      "print-kalvettu-a4"
    );

    const style = document.createElement("style");
    style.id = pageStyleId;
    if (landscape) {
      document.body.classList.add("print-family-landscape");
      // Slightly tighter margins to fit wide partner-sibling rows.
      style.textContent = "@page { size: A4 landscape; margin: 0.3in; }";
    } else if (paperSize === "a4") {
      document.body.classList.add("print-kalvettu-a4");
      // A5 leaf centered on A4 — useful when the printer only has A4 paper.
      style.textContent = "@page { size: A4 portrait; margin: 0; }";
    } else {
      document.body.classList.add("print-kalvettu-a5");
      // Exact A5 leaf — one book page per printed page, no extra browser margins.
      style.textContent = "@page { size: A5 portrait; margin: 0; }";
    }
    document.head.appendChild(style);

    const cleanup = () => {
      const root = printRootRef.current;
      if (root) {
        resetPrintFamilyTrees(root);
        clearPrintBookPageScales(root);
      }
      document.body.classList.remove(
        "print-family-landscape",
        "print-kalvettu-a5",
        "print-kalvettu-a4"
      );
      document.getElementById(pageStyleId)?.remove();
      setFamilyOnlyPrint(false);
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);

    // Mount → measure → scale → print.
    window.setTimeout(() => {
      const root = printRootRef.current;
      if (landscape) {
        if (root) {
          root.classList.add("book-print-only--measure");
          root.style.width = "3200px";
          void root.offsetWidth;
        }
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            if (root) scalePrintFamilyTrees(root, landscape);
            window.setTimeout(() => window.print(), 100);
          });
        });
      } else {
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            if (root) scalePrintBookPages(root);
            // Keep measure class through print so layout matches PDF; print CSS
            // forces visibility. Clear width override so A5 CSS sizes apply.
            if (root) {
              root.style.width = "";
            }
            window.setTimeout(() => window.print(), 120);
          });
        });
      }
    }, 120);
  }

  function printAsPdf() {
    if (printSectionIds.length === 0) return;
    runPrint({ familyOnly: false, paperSize: printPaperSize });
  }

  function printFamilyTreeSeparately() {
    if (!familyPage) return;
    runPrint({ familyOnly: true });
  }

  function printBookWithoutFamily() {
    const withoutFamily = pages.map((p) => p.id).filter((id) => id !== "family");
    if (withoutFamily.length === 0) return;
    setPrintSectionIds(withoutFamily);
    setFamilyOnlyPrint(false);
    // Wait for React to drop the family page from the print DOM, then print.
    window.setTimeout(
      () => runPrint({ familyOnly: false, paperSize: printPaperSize }),
      40
    );
  }

  function togglePrintSection(id: string) {
    setPrintSectionIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function downloadWordDocx() {
    if (printSectionIds.length === 0 || docxBusy) return;
    setDocxBusy(true);
    setDocxError(null);
    try {
      // Preserve the order shown in the print checklist / book pages.
      const orderedIds = pages
        .map((p) => p.id)
        .filter((id) => printSectionIds.includes(id));
      const sections = buildKalvettuDocxSections({
        memorial,
        tributes,
        family,
        photos,
        coverPhotos,
        selectedPageIds: orderedIds,
      });
      await downloadKalvettuDocx({
        memorialName: memorial.fullName,
        slug: slug || memorial.slug || "kalvettu",
        sections,
      });
    } catch (err) {
      setDocxError(
        err instanceof Error
          ? err.message
          : "Could not create the Word document."
      );
    } finally {
      setDocxBusy(false);
    }
  }

  async function downloadFamilyTreeWord() {
    if (!familyPage || docxBusy) return;
    setDocxBusy(true);
    setDocxError(null);
    try {
      const section = buildFamilyTreeDocxSection(memorial, family);
      await downloadKalvettuDocx({
        memorialName: memorial.fullName,
        slug: slug || memorial.slug || "kalvettu",
        sections: [section],
        filename: `${slug || memorial.slug || "kalvettu"}-family-tree.docx`,
        subtitle: "வம்சாவளி · Family tree (Word export)",
      });
    } catch (err) {
      setDocxError(
        err instanceof Error
          ? err.message
          : "Could not create the family tree Word document."
      );
    } finally {
      setDocxBusy(false);
    }
  }

  return {
    showPrintOptions,
    setShowPrintOptions,
    printSectionIds,
    setPrintSectionIds,
    familyOnlyPrint,
    printPaperSize,
    setPrintPaperSize,
    docxBusy,
    docxError,
    familyPage,
    printPages,
    printIncludesCover,
    printAsPdf,
    printFamilyTreeSeparately,
    printBookWithoutFamily,
    togglePrintSection,
    downloadWordDocx,
    downloadFamilyTreeWord,
  };
}
