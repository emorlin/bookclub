import { useState } from "react";

/**
 * Visar coverImage om den finns och går att ladda, annars `fallback`.
 * Bilden tonas in när den är klarladdad. Går den inte att ladda (t.ex. en
 * inklistrad adress som slutat fungera) visas `fallback` i stället.
 */
function BookCover({ coverImage, alt, imgClassName, fallback }) {
    // Nollställs automatiskt när coverImage ändras, eftersom state nycklas på url:en.
    const [state, setState] = useState({ url: coverImage, loaded: false, failed: false });
    const current = state.url === coverImage ? state : { url: coverImage, loaded: false, failed: false };

    if (!coverImage || current.failed) return fallback;

    return (
        <img
            ref={(node) => {
                // Cachade bilder kan redan vara klara innan onLoad hinner kopplas på.
                if (node?.complete && node.naturalWidth > 0 && !current.loaded) {
                    setState({ url: coverImage, loaded: true, failed: false });
                }
            }}
            src={coverImage}
            alt={alt}
            decoding="async"
            loading="lazy"
            onLoad={() => setState({ url: coverImage, loaded: true, failed: false })}
            onError={() => setState({ url: coverImage, loaded: false, failed: true })}
            className={`${imgClassName} transition-opacity duration-500 motion-reduce:transition-none ${
                current.loaded ? "opacity-100" : "opacity-0"
            }`}
        />
    );
}

export default BookCover;
