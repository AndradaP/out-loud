import { useEffect, useState } from "react";

import { sharedFileUrl, SharedPhotoUrls } from "@/lib/boards/photo-urls";

type Props = { boardId: string; file: string; alt: string; asAdmin?: boolean; first?: boolean };

/**
 * The board in the middle of its preview picture, without the coloured sides. `first` is for
 * the ones on the screen when the page opens, which shouldn't wait for anything else.
 */
export function PreviewImage({ boardId, file, alt, asAdmin = false, first = false }: Props) {
  const [url, setUrl] = useState(asAdmin ? null : sharedFileUrl(boardId, file));
  useEffect(() => {
    if (!asAdmin) {
      setUrl(sharedFileUrl(boardId, file));
      return;
    }
    const source = new SharedPhotoUrls(boardId, true);
    let active = true;
    source
      .get(file)
      .then((found) => active && setUrl(found))
      .catch((error: unknown) => console.warn(error));
    return () => {
      active = false;
      source.dispose();
    };
  }, [boardId, file, asAdmin]);

  return (
    <div className="aspect-[4/5] w-full overflow-hidden rounded-[3px] bg-lilac shadow-soft outline outline-1 outline-border">
      {url && (
        <img
          src={url}
          alt={alt}
          loading={first ? "eager" : "lazy"}
          fetchPriority={first ? "high" : "auto"}
          className="size-full object-cover"
        />
      )}
    </div>
  );
}
