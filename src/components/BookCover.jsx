import { cloneElement, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { getGoodreadsCover } from "../api/goodreadsCover.js";

/**
 * Visar coverImage om den finns. Saknas den, försöker vi hitta ett omslag
 * via Goodreads RSS-flöde innan vi faller tillbaka på `fallback`. Medan
 * uppslaget pågår visas en snurrande loader i samma box som `fallback`, och
 * själva bilden tonas in när den är klarladdad.
 *
 * `skipOwnLookup`/`loading` används av listvyer som redan slår upp flera
 * omslag i ett enda batch-anrop (se BookList) — då gör komponenten inget
 * eget anrop, men behöver få veta via `loading` om batchen fortfarande pågår.
 */
function BookCover({ coverImage, isbn, alt, imgClassName, fallback, skipOwnLookup = false, loading = false }) {
    const [ownLookupUrl, setOwnLookupUrl] = useState(null);
    const [ownLookupLoading, setOwnLookupLoading] = useState(false);
    const [imageLoaded, setImageLoaded] = useState(false);

    useEffect(() => {
        setOwnLookupUrl(null);
        setImageLoaded(false);

        if (coverImage || !isbn || skipOwnLookup) {
            setOwnLookupLoading(false);
            return;
        }

        let cancelled = false;
        setOwnLookupLoading(true);

        getGoodreadsCover(isbn).then((url) => {
            if (cancelled) return;
            setOwnLookupUrl(url);
            setOwnLookupLoading(false);
        });

        return () => {
            cancelled = true;
        };
    }, [coverImage, isbn, skipOwnLookup]);

    const resolvedUrl = coverImage || ownLookupUrl;
    const isLoading = loading || ownLookupLoading;

    if (!resolvedUrl) {
        return isLoading ? <CoverLoader fallback={fallback} /> : fallback;
    }

    return (
        <img
            ref={(node) => {
                // Cachade bilder kan redan vara klara när React hinner koppla på
                // onLoad, då triggas aldrig eventet. Kolla `complete` direkt.
                if (node?.complete) setImageLoaded(true);
            }}
            src={resolvedUrl}
            alt={alt}
            decoding="async"
            loading="lazy"
            onLoad={() => setImageLoaded(true)}
            className={`${imgClassName} transition-opacity duration-500 motion-reduce:transition-none ${
                imageLoaded ? "opacity-100" : "opacity-0"
            }`}
        />
    );
}

// Återanvänder fallback-boxens egna mått/styling (den varierar per anropare),
// och lägger bara på en centrerad, tillgänglig loading-indikator ovanpå.
function CoverLoader({ fallback }) {
    return cloneElement(fallback, {
        className: `${fallback.props.className ?? ""} flex items-center justify-center animate-pulse motion-reduce:animate-none`.trim(),
        children: (
            <span role="status" aria-label="Laddar omslag">
                <Loader2
                    size={16}
                    aria-hidden="true"
                    className="animate-spin motion-reduce:animate-none text-ink-700/40 dark:text-cream-300/40"
                />
            </span>
        ),
    });
}

export default BookCover;
