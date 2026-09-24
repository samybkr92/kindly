'use client';

import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { uploadMedia, UploadError } from '@/lib/media/upload-client';
import { vibeChrome, type Vibe } from '@/lib/chat/vibes';
import { CloseIcon, HeartIcon, ImageIcon, SendIcon } from '@/components/ui/icons';

export interface ComposerHandle {
  addFiles: (files: FileList | File[]) => void;
  focus: () => void;
}

interface Upload {
  id: string;
  preview: string;
  video: boolean;
  pct: number;
  error: string | null;
  file: File;
}

const MAX_AT_ONCE = 10;

/**
 * The message bar, Instagram-style: a round field with the gallery on the
 * left and Send on the right (a quick heart while it is empty). Photos and
 * videos upload straight away — pick them, paste them or drop them on the
 * thread — and each is sent as its own message the moment it lands.
 */
export const Composer = forwardRef<
  ComposerHandle,
  {
    conversationId: string;
    vibe: Vibe;
    onSendText: (text: string) => void;
    onSendMedia: (url: string) => Promise<boolean>;
    onTyping: () => void;
  }
>(function Composer({ conversationId, vibe, onSendText, onSendMedia, onTyping }, ref) {
  const [text, setText] = useState('');
  const [uploads, setUploads] = useState<Upload[]>([]);
  const area = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const chrome = vibeChrome(vibe);

  useImperativeHandle(ref, () => ({ addFiles, focus: () => area.current?.focus() }));

  function patch(id: string, p: Partial<Upload>) {
    setUploads((list) => list.map((u) => (u.id === id ? { ...u, ...p } : u)));
  }

  async function run(u: Upload) {
    patch(u.id, { pct: 2, error: null });
    try {
      const res = await uploadMedia(u.file, 'message', (pct) => patch(u.id, { pct }), { conversationId });
      const sent = await onSendMedia(res.url);
      if (!sent) throw new UploadError('Could not send that. Try again.');
      URL.revokeObjectURL(u.preview);
      setUploads((list) => list.filter((x) => x.id !== u.id));
    } catch (err) {
      patch(u.id, { error: err instanceof Error && err.message ? err.message : 'Upload failed.' });
    }
  }

  function addFiles(files: FileList | File[]) {
    const picked = Array.from(files)
      .filter((f) => f.type.startsWith('image/') || f.type.startsWith('video/') || /\.(heic|heif|mov)$/i.test(f.name))
      .slice(0, MAX_AT_ONCE);
    const next = picked.map<Upload>((file) => ({
      id: crypto.randomUUID(),
      preview: URL.createObjectURL(file),
      video: file.type.startsWith('video/') || /\.mov$/i.test(file.name),
      pct: 0,
      error: null,
      file,
    }));
    setUploads((list) => [...list, ...next]);
    // One at a time, in the order picked, so they arrive in that order.
    void next.reduce((p, u) => p.then(() => run(u)), Promise.resolve());
  }

  function submit() {
    const value = text.trim();
    if (!value) return;
    onSendText(value);
    setText('');
    if (area.current) area.current.style.height = '';
  }

  function grow(el: HTMLTextAreaElement) {
    el.style.height = '';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }

  const empty = text.trim().length === 0;

  return (
    <div className="mx-auto w-full max-w-3xl">
      {uploads.length > 0 && (
        <ul className="k-no-scrollbar mb-2 flex gap-2 overflow-x-auto px-1">
          {uploads.map((u) => (
            <li key={u.id} className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-2xl bg-black/20">
              {u.video ? (
                <video src={u.preview} muted playsInline className="h-full w-full object-cover" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={u.preview} alt="" className="h-full w-full object-cover" />
              )}
              {u.error ? (
                <button
                  type="button"
                  onClick={() => run(u)}
                  title={u.error}
                  className="absolute inset-0 flex items-center justify-center bg-black/60 px-1 text-center text-[11px] font-bold leading-tight text-white"
                >
                  Retry
                </button>
              ) : (
                <span className="absolute inset-0 flex items-end bg-black/25">
                  <span className="h-1 bg-white transition-[width] duration-300" style={{ width: `${u.pct}%` }} />
                </span>
              )}
              {u.error && (
                <button
                  type="button"
                  aria-label="Remove"
                  onClick={() => {
                    URL.revokeObjectURL(u.preview);
                    setUploads((list) => list.filter((x) => x.id !== u.id));
                  }}
                  className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-white"
                >
                  <CloseIcon size={12} />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {uploads.some((u) => u.error) && (
        <p className="mb-1.5 px-2 text-[12px] font-medium text-[#ff3b30]">
          {uploads.find((u) => u.error)?.error}
        </p>
      )}

      <div
        className="flex items-end gap-1.5 rounded-[26px] p-1.5"
        style={{ background: chrome.field, color: chrome.ink, ['--ph' as string]: chrome.muted }}
      >
        <button
          type="button"
          aria-label="Send a photo or video"
          onClick={() => picker.current?.click()}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-95"
          style={{ background: vibe.mine, color: vibe.mineText }}
        >
          <ImageIcon size={19} />
        </button>
        <input
          ref={picker}
          type="file"
          accept="image/*,video/*"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) addFiles(e.target.files);
            e.target.value = '';
          }}
        />

        <textarea
          ref={area}
          rows={1}
          value={text}
          maxLength={4000}
          placeholder="Message…"
          aria-label="Message"
          enterKeyHint="send"
          onChange={(e) => {
            setText(e.target.value);
            grow(e.target);
            if (e.target.value) onTyping();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          onPaste={(e) => {
            const files = Array.from(e.clipboardData.files);
            if (files.length) {
              e.preventDefault();
              addFiles(files);
            }
          }}
          className="max-h-[132px] min-h-[36px] flex-1 resize-none bg-transparent px-1.5 py-[7px] text-[16px] leading-[22px] outline-none placeholder:[color:var(--ph)]"
        />

        {empty ? (
          <button
            type="button"
            aria-label="Send a heart"
            onClick={() => onSendText('❤️')}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-90"
          >
            <HeartIcon size={24} />
          </button>
        ) : (
          <button
            type="button"
            aria-label="Send"
            onMouseDown={(e) => e.preventDefault()}
            onClick={submit}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition active:scale-90"
            style={{ background: vibe.mine, color: vibe.mineText }}
          >
            <SendIcon size={20} />
          </button>
        )}
      </div>
    </div>
  );
});
