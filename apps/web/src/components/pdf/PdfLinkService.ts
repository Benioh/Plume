import type * as pdfjs from "pdfjs-dist";

export type PdfDestination = string | unknown[];

type LinkCallbacks = {
  jumpToDestination(dest: PdfDestination): Promise<void>;
  goToPage(pageNumber: number): void;
  getCurrentPage(): number;
  getRotation(): number;
};

export class PdfLinkService {
  externalLinkEnabled = true;
  eventBus = { dispatch: () => undefined };

  constructor(
    private pdf: pdfjs.PDFDocumentProxy,
    private callbacks: LinkCallbacks
  ) {}

  get pagesCount(): number {
    return this.pdf.numPages;
  }

  get page(): number {
    return this.callbacks.getCurrentPage();
  }

  set page(value: number) {
    this.goToPage(value);
  }

  get rotation(): number {
    return this.callbacks.getRotation();
  }

  set rotation(_value: number) {
    /* PdfPage renders with page-local rotation. */
  }

  get isInPresentationMode(): boolean {
    return false;
  }

  async goToDestination(dest: PdfDestination): Promise<void> {
    await this.callbacks.jumpToDestination(dest);
  }

  goToPage(value: number | string): void {
    const pageNumber = typeof value === "number" ? value : Number.parseInt(value, 10);
    if (!Number.isFinite(pageNumber)) return;
    this.callbacks.goToPage(Math.max(1, Math.min(this.pagesCount, pageNumber)));
  }

  addLinkAttributes(link: HTMLAnchorElement, url: string, newWindow = true): void {
    link.href = url;
    link.title = url;
    if (newWindow) {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
  }

  getDestinationHash(dest: unknown): string {
    const encoded = typeof dest === "string" ? encodeURIComponent(dest) : "";
    return this.getAnchorUrl(encoded ? `#dest=${encoded}` : "#");
  }

  getAnchorUrl(hash: string): string {
    const base = window.location.href.split("#")[0];
    return `${base}${hash || ""}`;
  }

  setHash(hash: string): void {
    const pageMatch = hash.match(/(?:^|[&#])page=(\d+)/i);
    if (pageMatch) {
      this.goToPage(Number(pageMatch[1]));
    }
  }

  executeNamedAction(action: string): void {
    switch (action) {
      case "NextPage":
        this.goToPage(this.page + 1);
        break;
      case "PrevPage":
        this.goToPage(this.page - 1);
        break;
      case "FirstPage":
        this.goToPage(1);
        break;
      case "LastPage":
        this.goToPage(this.pagesCount);
        break;
      default:
        break;
    }
  }

  executeSetOCGState(_action: object): void {
    /* Optional content groups are not exposed in the lightweight viewer. */
  }
}
