import { Download, ExternalLink, Loader2, Share2, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  blobToDataUrl,
  canShareFile,
  downloadBlob,
  isAndroidDevice,
  isInAppBrowser,
  openInAndroidChrome,
  shareFile,
} from "@/lib/archive/download";
import { renderPosterBlob } from "@/lib/archive/render";
import type { ThemeId, YearData } from "@/lib/archive/types";
import { useArchive } from "./ArchiveProvider";

interface Ready {
  blob: Blob;
  url: string;
  previewSrc: string;
  file: File;
  width: number;
  height: number;
  shareable: boolean;
}

export function ExportDialog({
  open,
  onOpenChange,
  year,
  theme,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  year: YearData;
  theme: ThemeId;
}) {
  const { images } = useArchive();
  const [status, setStatus] = useState<"working" | "ready" | "error">("working");
  const [error, setError] = useState("");
  const [ready, setReady] = useState<Ready | null>(null);
  const filename = `최애아카이브-${year.year}.png`;
  const inApp = isInAppBrowser();
  const android = isAndroidDevice();

  useEffect(() => {
    if (!open) return;
    let alive = true;
    let url: string | null = null;
    setStatus("working");
    setReady(null);
    // Generate first; the save/share buttons then run synchronously on tap (needed on iOS/Android).
    renderPosterBlob(year, theme, images)
      .then(async (r) => {
        if (!alive) return;
        url = URL.createObjectURL(r.blob);
        // In Android in-app browsers (X/KakaoTalk), long-pressing a data URL image saves reliably whereas blob: often fails.
        const previewSrc = inApp ? ((await blobToDataUrl(r.blob)) ?? url) : url;
        if (!alive) return;
        const file = new File([r.blob], filename, { type: "image/png" });
        setReady({ ...r, url, previewSrc, file, shareable: canShareFile(file) });
        setStatus("ready");
      })
      .catch((e: unknown) => {
        if (!alive) return;
        setError(e instanceof Error ? e.message : "이미지를 만들지 못했어요.");
        setStatus("error");
      });
    return () => {
      alive = false;
      if (url) {
        const u = url;
        setTimeout(() => URL.revokeObjectURL(u), 60_000);
      }
    };
    // Snapshot the poster when the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onDownload = async () => {
    if (!ready) return;
    if (inApp && android && ready.shareable) {
      const r = await shareFile(ready.file, `${year.year} 최애 연말결산`);
      if (r === "shared" || r === "cancelled") return;
    }
    downloadBlob(ready.blob, filename);
    if (inApp && android) {
      toast.info("인앱 브라우저에서 저장이 안 되면 위 이미지를 길게 눌러 저장하거나 크롬으로 열어 주세요.");
    } else {
      toast.success("PNG 파일을 저장했어요");
    }
  };

  const onShare = async () => {
    if (!ready) return;
    const r = await shareFile(ready.file, `${year.year} 최애 연말결산`);
    if (r === "failed") {
      toast.error("공유하지 못해서 파일로 저장할게요.");
      downloadBlob(ready.blob, filename);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-xl overflow-y-auto rounded-[24px] border border-[var(--border-soft)] bg-white p-5 shadow-[0_12px_32px_rgba(0,0,0,0.08)]">
        <DialogHeader>
          <DialogTitle className="text-xl font-black">이미지로 저장하기</DialogTitle>
          <DialogDescription>
            고화질 PNG로 만들었어요. 미리보기와 똑같은 디자인이에요.
          </DialogDescription>
        </DialogHeader>

        {inApp ? (
          <div className="rounded-2xl bg-[var(--yellow-soft)] px-3.5 py-3 text-[12px] font-semibold leading-relaxed text-[var(--ink-black)]">
            <p>
              트위터·카톡 인앱 브라우저에서는 <strong>PNG 다운로드</strong>가 막힐 수 있어요.
              아래 이미지를 <strong>길게 눌러 저장</strong>하거나 <strong>공유하기</strong>를 이용해 주세요.
            </p>
            {android ? (
              <Button
                variant="outline"
                size="sm"
                className="mt-2 h-8 bg-white text-[12px]"
                onClick={openInAndroidChrome}
              >
                <ExternalLink aria-hidden="true" />
                크롬으로 열기
              </Button>
            ) : null}
          </div>
        ) : null}

        <div className="paper-dots grid min-h-48 place-items-center overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--bg-input)] p-3">
          {status === "working" ? (
            <p className="flex items-center gap-2 text-[15px] font-bold" role="status">
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
              포스터를 그리는 중…
            </p>
          ) : status === "error" ? (
            <p className="flex items-start gap-2 text-[14px] font-bold text-destructive" role="alert">
              <TriangleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
              {error}
            </p>
          ) : ready ? (
            <img
              src={ready.previewSrc}
              alt={`${year.year} 최애 연말결산 완성 이미지`}
              className="max-h-[48dvh] w-auto rounded-lg shadow-soft"
            />
          ) : null}
        </div>

        {ready ? (
          <p className="text-center text-[12px] font-semibold text-muted-foreground">
            {ready.width} × {ready.height}px · {(ready.blob.size / 1024 / 1024).toFixed(1)}MB
            <br />
            저장이 안 되면 위 이미지를 길게 눌러 저장하거나 ‘공유하기’를 눌러 주세요.
          </p>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row">
          {ready?.shareable ? (
            <Button variant="pop" size="lg" className="flex-1" onClick={onShare}>
              <Share2 aria-hidden="true" />
              공유하기
            </Button>
          ) : null}
          <Button
            variant="popInk"
            size="lg"
            className="flex-1"
            onClick={onDownload}
            disabled={status !== "ready"}
          >
            <Download aria-hidden="true" />
            PNG 다운로드
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
